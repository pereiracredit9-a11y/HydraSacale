// Perfil completo em ZIP: identidade, avatar, feed, stories e destaques no mesmo
// formato que o Criador lê ("seu-estudio-perfil" v1 + pastas por tipo de mídia).
// Roda na página de extensão (o host_permissions do Instagram leva o cookie da
// sessão), então a leitura é a mesma que o site faria na aba logada.
(() => {
  const APP_ID = '936619743392459';
  const PREFIXO = 'perfil';
  const LIMITE_POSTES = 500;
  const LIMITE_DESTAQUES = 60;
  const LIMITE_MIDIA = 300 * 1024 ** 2;
  const CONCORRENCIA = 4;

  const aviso = (lista, texto) => { const t = String(texto || '').trim(); if (t && !lista.includes(t)) lista.push(t); };

  async function ler(url) {
    const r = await fetch(url, { credentials: 'include', headers: { 'x-ig-app-id': APP_ID, 'x-requested-with': 'XMLHttpRequest' } });
    if (r.status === 401 || r.status === 403) throw Error('O Instagram pediu login. Abra instagram.com nesta conta e tente de novo.');
    if (r.status === 429) throw Error('O Instagram limitou as leituras agora. Espere alguns minutos e tente de novo.');
    if (!r.ok) throw Error('O Instagram não devolveu os dados (' + r.status + ').');
    return r.json();
  }

  function normalizarUsuario(valor) {
    const bruto = String(valor || '').trim();
    if (!bruto) throw Error('Informe o @ ou o link do perfil.');
    const porLink = bruto.match(/instagram\.com\/([A-Za-z0-9._]{1,30})/i);
    const usuario = String(porLink ? porLink[1] : bruto).replace(/^@/, '').toLowerCase();
    if (!/^[a-z0-9._]{1,30}$/.test(usuario) || ['accounts', 'explore', 'direct', 'stories', 'reels', 'p'].includes(usuario)) {
      throw Error('Use o @ do perfil (ex.: lucas.martins) ou o link do perfil.');
    }
    return usuario;
  }

  async function identidade(usuario) {
    const d = await ler('/api/v1/users/web_profile_info/?username=' + encodeURIComponent(usuario));
    const u = d?.data?.user;
    if (!u?.id) throw Error('Não achei @' + usuario + ' nesta sessão do Instagram.');
    return u;
  }

  async function feed(id, progresso) {
    const itens = [];
    let cursor = '';
    while (itens.length < LIMITE_POSTES) {
      const d = await ler('/api/v1/feed/user/' + id + '/?count=24' + (cursor ? '&max_id=' + encodeURIComponent(cursor) : ''));
      const lote = Array.isArray(d?.items) ? d.items : [];
      if (!lote.length) break;
      itens.push(...lote);
      cursor = d?.next_max_id || '';
      progresso?.('feed', itens.length);
      if (!cursor || d?.more_available === false) break;
    }
    return itens.slice(0, LIMITE_POSTES);
  }

  async function stories(id) {
    const d = await ler('/api/v1/feed/user/' + id + '/story/');
    return Array.isArray(d?.reel?.items) ? d.reel.items : [];
  }

  async function destaques(id) {
    const tray = await ler('/api/v1/highlights/' + id + '/highlights_tray/');
    const lista = Array.isArray(tray?.tray) ? tray.tray.filter((t) => t?.id) : [];
    const saida = [];
    for (const t of lista.slice(0, LIMITE_DESTAQUES)) {
      try {
        const d = await ler('/api/v1/feed/reels_media/?reel_ids=' + encodeURIComponent(t.id));
        const reel = d?.reels_media?.[0] || d?.reels?.[t.id];
        if (reel?.items?.length) saida.push({ nome: String(t.title || 'destaque').slice(0, 40), itens: reel.items });
      } catch { /* um destaque privado não derruba o resto */ }
    }
    return saida;
  }

  const melhor = (candidatos) => {
    const lista = (candidatos || []).filter(Boolean);
    lista.sort((a, b) => (b.width * b.height || 0) - (a.width * a.height || 0));
    return lista[0] || null;
  };

  async function baixarMidia(url) {
    const r = await fetch(url, { credentials: 'include' });
    if (!r.ok) throw Error('Mídia indisponível (' + r.status + ').');
    const tipo = String(r.headers.get('content-type') || '').toLowerCase();
    const blob = await r.blob();
    if (blob.size > LIMITE_MIDIA) throw Error('Mídia acima de 300 MB.');
    const ext = /video/.test(tipo) ? 'mp4' : /png/.test(tipo) ? 'png' : 'jpg';
    return { bytes: new Uint8Array(await blob.arrayBuffer()), ext };
  }

  // Uma "fonte" é um item do Instagram; devolve as mídias e a legenda que o
  // Criador usa na prévia e no Story.
  function fontesDe(item) {
    const filhos = Array.isArray(item.carousel_media) && item.carousel_media.length ? item.carousel_media : [item];
    return filhos.map((f) => {
      const video = f.video_versions ? melhor(f.video_versions) : null;
      const foto = melhor(f.image_versions2?.candidates) || melhor(item.image_versions2?.candidates);
      const alvo = video || foto;
      return alvo ? { url: alvo.url, video: !!video, esperadas: filhos.length } : null;
    }).filter(Boolean);
  }

  async function comLimite(tarefas, limite = CONCORRENCIA) {
    const resultados = new Array(tarefas.length);
    let proximo = 0;
    const operarios = Array.from({ length: Math.min(limite, tarefas.length) }, async () => {
      while (proximo < tarefas.length) {
        const i = proximo++;
        resultados[i] = await tarefas[i]();
      }
    });
    await Promise.all(operarios);
    return resultados;
  }

  function pastaDe(nome) {
    return String(nome || 'destaque').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).toLowerCase() || 'destaque';
  }

  const tabela = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) { let c = i; for (let n = 0; n < 8; n++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
    return t;
  })();
  function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = (c >>> 8) ^ tabela[(c ^ b[i]) & 255]; return (c ^ 0xffffffff) >>> 0; }

  // ZIP sem compressão: as mídias já vêm comprimidas, então só o índice cresce.
  function zip(arquivos) {
    const partes = [], central = [];
    let deslocamento = 0;
    for (const a of arquivos) {
      const nome = new TextEncoder().encode(a.nome);
      const bytes = a.bytes instanceof Uint8Array ? a.bytes : new Uint8Array(a.bytes);
      const crc = crc32(bytes), tamanho = bytes.length;
      const local = new Uint8Array(30 + nome.length), lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint32(14, crc, true); lv.setUint32(18, tamanho, true); lv.setUint32(22, tamanho, true);
      lv.setUint16(26, nome.length, true);
      local.set(nome, 30);
      partes.push(local, bytes);
      const cd = new Uint8Array(46 + nome.length), cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, tamanho, true); cv.setUint32(24, tamanho, true);
      cv.setUint16(28, nome.length, true); cv.setUint32(42, deslocamento, true);
      cd.set(nome, 46);
      central.push(cd);
      deslocamento += local.length + tamanho;
    }
    const total = central.reduce((n, p) => n + p.length, 0);
    const fim = new Uint8Array(22), fv = new DataView(fim.buffer);
    fv.setUint32(0, 0x06054b50, true);
    fv.setUint16(8, arquivos.length, true); fv.setUint16(10, arquivos.length, true);
    fv.setUint32(12, total, true); fv.setUint32(16, deslocamento, true);
    return new Blob([...partes, ...central, fim], { type: 'application/zip' });
  }

  async function capturar(entrada = {}) {
    const usuario = normalizarUsuario(entrada.usuario);
    const querer = { avatar: true, feed: true, stories: true, destaques: true, ...(entrada.opcoes || {}) };
    const progresso = typeof entrada.progresso === 'function' ? entrada.progresso : () => {};
    const avisos = [];
    progresso('identidade', 0);
    const u = await identidade(usuario);
    const perfil = {
      usuario,
      nome: String(u.full_name || '').slice(0, 80),
      bio: String(u.biography || '').slice(0, 150),
      categoria: String(u.category_name || u.business_category_name || '').slice(0, 80),
      foto: '',
    };

    const arquivos = [];
    const adicionar = async (nome, url) => {
      const { bytes, ext } = await baixarMidia(url);
      const caminho = PREFIXO + '/' + nome.replace(/\.[^.]+$/, '') + '.' + ext;
      arquivos.push({ nome: caminho, bytes });
      return caminho.slice(PREFIXO.length + 1);
    };

    if (querer.avatar) {
      const url = u.profile_pic_url_hd || u.profile_pic_url;
      if (url) {
        try { perfil.foto = await adicionar('avatares/perfil', url); }
        catch (e) { aviso(avisos, 'Avatar: ' + e.message); }
      }
    }

    const posts = [];
    if (querer.feed) {
      let itens = [];
      try { itens = await feed(u.id, (_, n) => progresso('feed', n)); }
      catch (e) { aviso(avisos, 'Feed: ' + e.message); }
      progresso('feed', itens.length);
      const tarefas = itens.map((item) => async () => {
        const lista = fontesDe(item);
        if (!lista.length) return null;
        const id = String(item.code || item.pk || '').slice(0, 60);
        if (!id) return null;
        const midias = [];
        for (const [i, fonte] of lista.entries()) {
          try { midias.push(await adicionar('feed/' + id + '_' + (i + 1), fonte.url)); }
          catch (e) { aviso(avisos, 'Post ' + id + ': ' + e.message); }
        }
        if (!midias.length) return null;
        return {
          id,
          legenda: String(item.caption?.text || '').slice(0, 2200),
          data: Number(item.taken_at) || 0,
          tipo: 'post',
          midias,
          midiasEsperadas: lista.length,
        };
      });
      const prontos = await comLimite(tarefas);
      for (const p of prontos) if (p) posts.push(p);
      progresso('midias', arquivos.length);
    }

    const guardadas = [];
    const guardarStory = async (item, destino, destaque) => {
      const lista = fontesDe(item);
      if (!lista.length) return;
      const chave = String(item.pk || item.id || Math.random().toString(36).slice(2));
      const midias = [];
      for (const [i, fonte] of lista.entries()) {
        try { midias.push(await adicionar(destino + '/' + chave + '_' + (i + 1), fonte.url)); }
        catch (e) { aviso(avisos, 'Story ' + chave + ': ' + e.message); }
      }
      if (!midias.length) return;
      guardadas.push({
        id: chave.slice(0, 60),
        legenda: String(item.caption?.text || '').slice(0, 2200),
        data: Number(item.taken_at) || 0,
        tipo: destaque ? 'destaque' : 'story',
        ...(destaque ? { destaque } : {}),
        midias,
        midiasEsperadas: lista.length,
      });
    };

    if (querer.stories) {
      try {
        const atual = await stories(u.id);
        for (const item of atual) await guardarStory(item, 'stories', '');
        progresso('stories', atual.length);
      } catch (e) { aviso(avisos, 'Stories: ' + e.message); }
    }

    if (querer.destaques) {
      try {
        for (const d of await destaques(u.id)) {
          const nome = pastaDe(d.nome);
          for (const item of d.itens) await guardarStory(item, 'destaques/' + nome, d.nome);
          progresso('destaques', d.itens.length);
        }
      } catch (e) { aviso(avisos, 'Destaques: ' + e.message); }
    }

    const manifesto = {
      formato: 'seu-estudio-perfil',
      versao: 1,
      concluido: true,
      avisos,
      perfil,
      posts: [...posts, ...guardadas],
    };
    arquivos.unshift({ nome: PREFIXO + '/perfil-estudio.json', bytes: new TextEncoder().encode(JSON.stringify(manifesto, null, 2)) });
    const blob = zip(arquivos);
    progresso('pronto', arquivos.length);
    return { usuario, blob, manifesto, arquivos: arquivos.length, bytes: blob.size, nome: 'perfil-' + usuario + '.zip' };
  }

  globalThis.EstudioPerfilArquivo = { capturar, zip, normalizarUsuario, _teste: { crc32, fontesDe, pastaDe } };
})();
