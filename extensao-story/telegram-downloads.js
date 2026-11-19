/* Apenas downloads nativos pedidos pela extensão. Não lê a sessão nem envia mensagens. */
(() => {
  const key = 'estudio-download-telegram-v1';
  let memoria = null, fila = Promise.resolve();
  const serial = fn => { const p = fila.then(fn, fn); fila = p.catch(() => {}); return p; };
  async function ler() { return chrome.storage.session ? (await chrome.storage.session.get(key))[key] || null : memoria; }
  async function salvar(v) { memoria = v; if (chrome.storage.session) await chrome.storage.session.set({[key]:v}); }
  function pasta(v) {
    const s = String(v || '').normalize('NFKC').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/^[.\s]+|[.\s]+$/g,'').slice(0,90);
    if (!s || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s)) throw Error('Use outro nome de pasta.');
    return 'Seu Estudio/' + s;
  }
  function urlPermitida(raw) {
    try { const u = new URL(raw); return u.protocol === 'blob:' ? u.origin === 'https://web.telegram.org' : u.origin === 'https://web.telegram.org' && /^\/k\/d\/\d+$/.test(u.pathname); } catch { return false; }
  }
  function permitido(sender) { try { const u = new URL(sender.url); return sender.id === chrome.runtime.id && Number.isInteger(sender.tab?.id) && u.origin === 'https://web.telegram.org' && u.pathname.startsWith('/k/'); } catch { return false; } }
  async function tratar(m, sender) {
    if (!permitido(sender)) throw Error('Origem não autorizada.');
    const atual = await ler();
    if (m.acao === 'preparar') {
      if (atual?.fase === 'baixando' && atual.downloadId != null) {
        const item=(await chrome.downloads.search({id:atual.downloadId}))[0];
        if (!item || ['complete','interrupted'].includes(item.state)) { atual.fase=item?.state==='complete'?'concluido':'erro'; await salvar(atual); }
      }
      if (atual && ['aguardando','baixando'].includes(atual.fase)) throw Error('Há um download pendente. Aguarde sua conclusão ou cancele no Chrome antes de começar outro.');
      if (!/^[\w-]{1,80}$/.test(m.sessao || '') || !/^\d{1,20}$/.test(m.mid || '') || !['imagem','video'].includes(m.media)) throw Error('Pedido inválido.');
      const v = {token:crypto.randomUUID(),sessao:m.sessao,tab:sender.tab.id,mid:m.mid,media:m.media,pasta:pasta(m.pasta),ordem:Math.max(1,Math.floor(Number(m.ordem)||1)),fase:'aguardando',urls:[],downloadId:null};
      await salvar(v); return v;
    }
    if (!atual || atual.tab !== sender.tab.id || atual.sessao !== m.sessao || atual.token !== m.token) throw Error('Este download pertence a outra operação.');
    if (m.acao === 'url') {
      if (!urlPermitida(m.url)) throw Error('URL de download não permitida.');
      if (atual.fase === 'aguardando' && !atual.urls.includes(m.url)) { atual.urls.push(m.url); await salvar(atual); }
    } else if (m.acao === 'estado' && atual.downloadId != null && atual.fase === 'baixando') {
      const item = (await chrome.downloads.search({id:atual.downloadId}))[0];
      if (item?.state === 'complete') { atual.fase = 'concluido'; atual.arquivo = item.filename; await salvar(atual); }
      else if (!item || item.state === 'interrupted') { atual.fase = 'erro'; atual.erro = item?.error || 'Download interrompido.'; await salvar(atual); }
    } else if (m.acao === 'cancelar') {
      if (atual.downloadId != null && atual.fase === 'baixando') await chrome.downloads.cancel(atual.downloadId);
      atual.fase = 'cancelado'; await salvar(atual);
    } else if (m.acao !== 'estado') throw Error('Comando desconhecido.');
    return atual;
  }
  chrome.runtime.onMessage.addListener((m,sender,reply) => {
    if (m?.tipo !== 'ESTUDIO_TELEGRAM_DOWNLOAD') return;
    serial(() => tratar(m,sender)).then(estado => reply({ok:true,estado}), e => reply({ok:false,erro:e.message})); return true;
  });
  chrome.downloads.onDeterminingFilename.addListener((item,suggest) => {
    // O observador do DOM registra a URL exata do iframe/âncora do Telegram.
    // Não associa downloads somente por horário, extensão ou nome.
    const nomeFunil = globalThis.EstudioFunilZip?.nome(item.url); // o ZIP do funil tem o próprio nome (funil-zip-background.js)
    if (nomeFunil) { suggest({ filename: nomeFunil, conflictAction: "uniquify" }); return; }
    (async () => {
      if (!urlPermitida(item.url)) return suggest();
      for (let i=0;i<20;i++) {
        const achou = await serial(async () => {
          const v = await ler();
          if (!v || v.fase !== 'aguardando' || !v.urls.includes(item.url)) return false;
          const ext = /\.([a-z0-9]{1,8})$/i.exec(item.filename || '')?.[1]?.toLowerCase() || (v.media === 'video' ? 'mp4' : 'jpg');
          const filename = `${v.pasta}/${String(v.ordem).padStart(6,'0')}-${v.mid}.${ext}`;
          v.downloadId = item.id; v.fase = 'baixando'; await salvar(v);
          suggest({filename,conflictAction:'uniquify'}); return true;
        });
        if (achou) return;
        const v = await ler(); if (!v || v.fase !== 'aguardando') break;
        await new Promise(r=>setTimeout(r,100));
      }
      suggest();
    })().catch(()=>suggest());
    return true;
  });
  chrome.tabs?.onUpdated?.addListener((id,change)=>{
    if(change.status!=='loading')return;
    serial(async()=>{
      const v=await ler(); if(!v||v.tab!==id||!['aguardando','baixando'].includes(v.fase))return;
      if(v.downloadId!=null)await chrome.downloads.cancel(v.downloadId).catch(()=>{});
      v.fase='cancelado';await salvar(v);
    }).catch(()=>{});
  });
  globalThis.EstudioTelegramDownloads = {pasta,urlPermitida};
})();
