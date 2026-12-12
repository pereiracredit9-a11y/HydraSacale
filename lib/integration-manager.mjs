import {validarFotoConta} from './account-photo.mjs';
import path from "node:path";
import os from "node:os";
import { promises as fs } from "node:fs";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { Estudio } from "./estudio.mjs";
import { Zernio } from "./zernio.mjs";
import { InstagramOAuthService, oauthSettings } from './instagram-oauth-service.mjs';
import { InstagramStore } from './instagram-store.mjs';
import { InstagramProvider } from './instagram-provider.mjs';
import { cifrarSessaoMeta, decifrarSessaoMeta } from "./meta-session.mjs";
import { gravarJSON, lerJSON, pastas, idValido } from "./util.mjs";
import { semNuvem } from "./supabase.mjs";
import { impressaoEstado, linhaAgenda, chaveAgenda } from "./contexto-agenda.mjs";

const falha = (m, status = 400) => Object.assign(new Error(m), { status });
const digest = (s) => createHash("sha256").update(String(s)).digest("hex").slice(0, 24);
export class IntegrationManager {
  constructor(base, { env = process.env, client, makeClient = (key) => new Zernio(key), officialService, officialRequest = fetch } = {}) {
    this.base = base; this.env = env; this.cloud = !semNuvem(env) && (env.VERCEL === "1" || env.ESTUDIO_NUVEM === "1"); this.makeClient = makeClient;
    // Usa o mesmo projeto escolhido pelo login e pelo fluxo OAuth.
    const url = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
    const chaveAdmin = env.ESTUDIO_SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
    this.db = client || (this.cloud && url && chaveAdmin ? createClient(url, chaveAdmin, { auth: { persistSession: false, autoRefreshToken: false } }) : null);
    const settings = oauthSettings({ ...env, ESTUDIO_SUPABASE_SERVICE_ROLE_KEY: chaveAdmin });
    // Modo local/teste não cria cliente do Supabase: sem isso o painel tentava falar com a nuvem e caía em instagram_storage_unavailable.
    const oauthDb = semNuvem(env) ? null : this.db || (url && chaveAdmin && settings.encryptionKey.length >= 32 ? createClient(url, chaveAdmin, { auth: { persistSession: false, autoRefreshToken: false } }) : null);
    this.official = officialService || (oauthDb && settings.encryptionKey.length >= 32 ? new InstagramOAuthService({ settings, store: new InstagramStore(oauthDb) }) : null);
    this.officialStorage = oauthDb?.storage; this.officialRequest = officialRequest;
    this.localFile = path.join(base.dados, "integracoes-privadas.json");
    this.instancias = new Map(); this.carregando = new Map(); this.fila = Promise.resolve();
  }
  async segredo() {
    if (this.key) return this.key;
    const key = this.env.ZERNIO_TOKEN_ENCRYPTION_KEY || this.env.INSTAGRAM_TOKEN_ENCRYPTION_KEY;
    if (key?.length >= 32) return this.key = key;
    if (this.cloud) throw falha("Configure ZERNIO_TOKEN_ENCRYPTION_KEY (mínimo 32 caracteres) no servidor.", 503);
    const file = path.join(this.base.dados, "integracoes-chave.json");
    let d = await lerJSON(file, null); if (!d) { d = { segredo: randomBytes(32).toString("base64url") }; await gravarJSON(file, d); }
    return this.key = d.segredo;
  }
  async banco(query) {
    if (!this.db) throw falha("Configure o Supabase administrativo e aplique a migração 004 para armazenar as integrações na nuvem.", 503);
    const { data, error } = await query;
    if (error) {
      if (error.code === "PGRST202" || /estudio_alerta_entregas|estudio_reservar_alertas/.test(error.message || "")) throw falha("Aplique supabase/migracao-005-alertas.sql no Supabase para ativar a fila de notificações na nuvem.", 503);
      if (/Invalid API key|Invalid JWT/i.test(error.message || "") || ["PGRST301", "PGRST302", "PGRST303"].includes(error.code)) {
        throw falha("A credencial administrativa do Supabase foi recusada. Confira se ESTUDIO_SUPABASE_SERVICE_ROLE_KEY pertence ao mesmo projeto do login e refaça o deploy.", 503);
      }
      if (error.code === "42501") throw falha("O servidor não tem permissão para acessar as integrações. Confira a chave administrativa do Supabase e as permissões da migração 004.", 503);
      if (["PGRST205", "42P01"].includes(error.code)) throw falha("As tabelas de integrações não foram encontradas na API do Supabase. Aplique supabase/migracao-004-integracoes.sql no mesmo projeto do login e atualize o cache da API.", 503);
      throw falha("O armazenamento de integrações não está disponível. Confira a migração 004 e a configuração do Supabase.", 503);
    }
    return data;
  }
  async local(fn) {
    const run = async () => { const d = await lerJSON(this.localFile, { registros: [], contextos: [], legadoOwner: null }); const r = await fn(d); await gravarJSON(this.localFile, d); return r; };
    const r = this.fila.then(run, run); this.fila = r.catch(() => {}); return r;
  }
  async registros(owner) {
    if (this.cloud) {
      if (!this.db) throw falha("Supabase administrativo não configurado.", 503);
      return await this.banco(this.db.from("estudio_integracoes").select("*").eq("usuario_id", owner).order("criado_em")) || [];
    }
    return this.local((d) => d.registros.filter((r) => r.usuario_id === owner));
  }
  publico(r) {
    const official = r.contas.length > 0 && r.contas.every(a => a.provider === 'instagram');
    return { id: r.id, nome: r.nome, criadoEm: r.criado_em || null, chave: official ? 'API oficial' : r.mascara, ...(official ? { provider: 'instagram' } : {}), contas: r.contas.map(a => ({ id: a._id, rede: a.platform, usuario: a.usernameManual || a.username, ...(a.usernameManual ? { usuarioEditado: true } : {}), ...(a.fotoMaturador ? {foto:a.fotoMaturador,fotoAtualizadaEm:a.fotoMaturadorEm} : a.profilePicture ? { foto: String(a.profilePicture).slice(0, 600) } : {}), ativa: a.isActive !== false && (!a.officialConnectionId || !!this.official), ...(a.officialConnectionId ? { provider: 'instagram', connectionId: a.officialConnectionId, precisaReconectar: !this.official } : {}) })) };
  }
  async officialConnections(owner) { return this.official ? this.official.store.list(owner) : []; }
  async officialFor(owner, account) {
    if (account.platform !== 'instagram') return null;
    const username = String(account.username || '').replace(/^@/, '').toLowerCase();
    return (await this.officialConnections(owner)).find(c => account.officialConnectionId ? c.id === account.officialConnectionId : String(c.instagram_user_id) === String(account._id) || username && String(c.username).toLowerCase() === username) || null;
  }
  async syncOfficial(owner, rows) {
    const connections = await this.officialConnections(owner);
    for (const c of connections) {
      const exists = rows.some(r => r.contas.some(a => a.platform === 'instagram' && (a.officialConnectionId === c.id || String(a.username).replace(/^@/, '').toLowerCase() === String(c.username).toLowerCase())));
      if (!exists) {
        await this.salvarRegistro(owner, 'Instagram · API oficial', 'instagram-official-reference', [{ _id: String(c.instagram_user_id), platform: 'instagram', username: c.username, provider: 'instagram', officialConnectionId: c.id, isActive: c.status === 'connected' }], c.id, false, c.id);
        rows = await this.registros(owner);
      }
    }
    return rows.map(r => {
      const result = this.publico(r);
      result.contas = result.contas.map((a, index) => {
        const raw = r.contas[index];
        const c = connections.find(c => a.rede === 'instagram' && (raw.officialConnectionId === c.id || String(c.instagram_user_id) === String(a.id) || String(a.usuario).replace(/^@/, '').toLowerCase() === String(c.username).toLowerCase()));
        if (!c && !raw.officialConnectionId) return a;
        if (c && !raw.officialConnectionId && rows.some(other => other.contas.some(x => x.officialConnectionId === c.id))) return null;
        const datas=[r.criado_em,c?.token_issued_at].map(v=>Date.parse(v)).filter(Number.isFinite);
        return { ...a, conectadaEm: datas.length ? new Date(Math.min(...datas)).toISOString() : null, provider: 'instagram', connectionId: c?.id || raw.officialConnectionId, usuario: raw.usernameManual || c?.username || a.usuario, foto: raw.fotoMaturador || c?.profile_picture_url || null,   // o @ vem da conexão (relido ao vivo), não do valor guardado na integração
           ativa: c?.status === 'connected' && Date.parse(c.expires_at) > Date.now(), precisaReconectar: !c || c.status !== 'connected' || Date.parse(c.expires_at) <= Date.now() };
      }).filter(Boolean);
      result.provider = r.contas.length > 0 && r.contas.every(a => a.provider === 'instagram') ? 'instagram' : 'zernio';
      if (result.provider === 'instagram') result.chave = 'API oficial';
      return result;
    }).sort((a, b) => Number(b.provider === 'instagram') - Number(a.provider === 'instagram'));
  }
  async listar(owner, legado) {
    let rows = await this.registros(owner);
    if (!this.cloud && !rows.length && legado) {
      const cfg = await legado.config();
      if (cfg.chave) {
        const pode = await this.local((d) => { if (d.legadoOwner && d.legadoOwner !== owner) return false; d.legadoOwner = owner; return true; });
        if (pode) { await this.salvarRegistro(owner, "Principal", cfg.chave, cfg.contas || [], cfg.profileId, true); rows = await this.registros(owner); }
      }
    }
    return this.official ? this.syncOfficial(owner, rows) : rows.map((r) => this.publico(r));
  }
  async salvarRegistro(owner, nome, token, contas, profileId, legado = false, id = randomUUID()) {
    const row = { id, usuario_id: owner, nome: String(nome || "Integração Zernio").trim().slice(0, 80), mascara: token.slice(0, 6) + "…" + token.slice(-4), contas, profile_id: profileId || null, legado, criado_em: new Date().toISOString(), token_ciphertext: cifrarSessaoMeta({ owner, id, token }, await this.segredo()) };
    if (this.cloud) {
      const query = await this.db.from('estudio_integracoes').insert(row);
      if (query.error?.code !== '23505') await this.banco(Promise.resolve(query));
    }
    else await this.local((d) => { if (!d.registros.some(r => r.id === id)) d.registros.push(row); });
    return this.publico(row);
  }
  async criar(owner, { nome, token }) {
    if (typeof token !== "string" || token.length < 16 || token.length > 2048 || /\s/.test(token)) throw falha("Informe um token válido do Zernio.");
    const cli = this.makeClient(token);
    const [contas, perfis] = await Promise.all([cli.contas(), cli.perfis()]);
    return this.salvarRegistro(owner, nome, token, contas.filter((a) => ["instagram", "tiktok", "youtube"].includes(a.platform)), perfis[0]?._id);
  }
  async conectar(owner,id,rede,voltar) {
    if(!["instagram","tiktok","youtube"].includes(rede))throw falha("Rede não suportada.");
    const row=(await this.registros(owner)).find(r=>r.id===id);if(!row)throw falha("Integração não encontrada nesta conta.",404);
    if (row.contas.some(a => a.officialConnectionId)) { if (!this.official) throw falha('Instagram oficial indisponível no servidor. Tente novamente em instantes.', 503); if (rede !== 'instagram') throw falha('Esta integração conecta somente Instagram.'); return { url: await this.official.start({ id: owner }) }; }
    const token=decifrarSessaoMeta(row.token_ciphertext,await this.segredo());if(token?.owner!==owner||token.id!==id)throw falha("Token indisponível.",503);
    const cli=this.makeClient(token.token),perfil=row.profile_id||(await cli.perfis())[0]?._id;
    if(!perfil)throw falha("Crie um perfil no painel Zernio antes de conectar uma rede.",409);
    return {url:await cli.urlConectar(rede,perfil,voltar)};
  }
  async atualizarFotoConta(owner,{id,conta,usuario,foto}) {
    const imagem=validarFotoConta(foto),limpar=v=>String(v||'').replace(/^@/,'').toLowerCase();
    if(!limpar(usuario))throw falha('Informe a conta que teve a foto atualizada.');
    const aplicar=row=>{if(!row)throw falha('Integração não encontrada na sua conta.',404);const a=row.contas.find(a=>String(a._id)===String(conta)&&a.platform==='instagram');if(!a)throw falha('Conta Instagram não encontrada nesta integração.',404);if(limpar(a.username)!==limpar(usuario)&&limpar(a.usernameManual)!==limpar(usuario))throw falha('A identidade da conta mudou. Atualize as conexões antes de sincronizar a foto.',409);a.fotoMaturador=imagem;a.fotoMaturadorEm=Date.now();return row;};
    let row;
    if(this.cloud){row=aplicar((await this.registros(owner)).find(r=>r.id===id));await this.banco(this.db.from('estudio_integracoes').update({contas:row.contas}).eq('id',id).eq('usuario_id',owner));}
    else row=await this.local(d=>aplicar(d.registros.find(r=>r.id===id&&r.usuario_id===owner)));
    return this.official?(await this.syncOfficial(owner,await this.registros(owner))).find(r=>r.id===id):this.publico(row);
  }
  // @ digitado pelo dono quando o perfil trocou de nome e o provedor ainda devolve o antigo. Vazio volta ao @ do provedor.
  // Só muda o que aparece no painel e nos links: a publicação usa o id da conta, nunca o @.
  async renomearConta(owner,{id,conta,usuario}) {
    const novo=String(usuario||'').trim().replace(/^@/,'').toLowerCase();
    if(novo&&(!/^[a-z0-9._]{1,30}$/.test(novo)||/^\.|\.$|\.\./.test(novo)))throw falha('Use só letras, números, ponto ou _ (até 30), sem ponto no começo, no fim ou repetido.');
    const aplicar=row=>{if(!row)throw falha('Integração não encontrada na sua conta.',404);const a=row.contas.find(a=>String(a._id)===String(conta));if(!a)throw falha('Conta não encontrada nesta integração.',404);if(novo&&novo!==String(a.username||'').replace(/^@/,'').toLowerCase())a.usernameManual=novo;else delete a.usernameManual;return row;};
    let row;
    if(this.cloud){row=aplicar((await this.registros(owner)).find(r=>r.id===id));await this.banco(this.db.from('estudio_integracoes').update({contas:row.contas}).eq('id',id).eq('usuario_id',owner));}
    else row=await this.local(d=>aplicar(d.registros.find(r=>r.id===id&&r.usuario_id===owner)));
    return {usuario:novo||String(row.contas.find(a=>String(a._id)===String(conta)).username||'').replace(/^@/,'')};
  }
  // Relê @ e foto no Instagram. O que veio ao vivo substitui o guardado, inclusive a foto enviada pelo Maturador.
  async relerOficiais(owner, row) {
    if (!this.official) return;
    const lidas = new Set();
    for (const a of row.contas.filter(a => a.officialConnectionId)) {
      try { await this.official.sync(owner, a.officialConnectionId); lidas.add(a.officialConnectionId); }
      catch (e) { if (e.code === 'sync_failed') throw falha('O Instagram não respondeu à atualização. Tente de novo ou reconecte a conta.', 503); if (e.code !== 'not_found') throw e; }
    }
    if (!lidas.size) return;
    const conexoes = await this.officialConnections(owner);
    const contas = row.contas.map(a => {
      const c = lidas.has(a.officialConnectionId) && conexoes.find(c => c.id === a.officialConnectionId);
      if (!c) return a;
      const nova = { ...a, username: c.username || a.username };
      if (c.profile_picture_url) { delete nova.fotoMaturador; delete nova.fotoMaturadorEm; }
      return nova;
    });
    if (this.cloud) await this.banco(this.db.from('estudio_integracoes').update({ contas }).eq('id', row.id).eq('usuario_id', owner));
    else await this.local(d => { d.registros.find(r => r.id === row.id && r.usuario_id === owner).contas = contas; });
    row.contas = contas;
  }
  async atualizar(owner, id) {
    const row=(await this.registros(owner)).find(r=>r.id===id);
    if(!row)throw falha("Integração não encontrada na sua conta.",404);
    if (row.contas.some(a => a.officialConnectionId)) {
      await this.relerOficiais(owner, row);
      return (await this.syncOfficial(owner, await this.registros(owner))).find(r => r.id === id);
    }
    const token=decifrarSessaoMeta(row.token_ciphertext,await this.segredo());
    if(token?.owner!==owner||token?.id!==id)throw falha("Token indisponível.",503);
    const contas=(await this.makeClient(token.token).contas()).filter(a=>["instagram","tiktok","youtube"].includes(a.platform)).map(a=>{const anterior=row.contas.find(c=>String(c._id)===String(a._id)&&c.platform===a.platform);return {...a,...(anterior?.fotoMaturador?{fotoMaturador:anterior.fotoMaturador,fotoMaturadorEm:anterior.fotoMaturadorEm}:{}),...(anterior?.usernameManual?{usernameManual:anterior.usernameManual}:{})};});
    if(this.cloud)await this.banco(this.db.from("estudio_integracoes").update({contas}).eq("id",id).eq("usuario_id",owner));
    else await this.local(d=>{d.registros.find(r=>r.id===id&&r.usuario_id===owner).contas=contas;});
    for(const [key] of this.instancias)if(key.startsWith(owner+"/"+id+"/"))this.instancias.delete(key);
    return this.publico({...row,contas});
  }
  async desconectarConta(owner, { id, conta }) {
    if (typeof id !== 'string' || typeof conta !== 'string' || !conta) throw falha('Informe a integração e a conta.');
    const row = (await this.registros(owner)).find(r => r.id === id);
    const account = row?.contas.find(a => a._id === conta);
    if (!account) throw falha('Conta não encontrada nesta integração.', 404);
    const official = await this.officialFor(owner, account);
    if (account.officialConnectionId || official) {
      if (!this.official) throw falha('Instagram oficial indisponível. Tente novamente.', 503);
      await this.official.disconnect(owner, account.officialConnectionId || official.id);
    } else {
      const token = decifrarSessaoMeta(row.token_ciphertext, await this.segredo());
      if (token?.owner !== owner || token.id !== id) throw falha('Token indisponível.', 503);
      try { await this.makeClient(token.token).desconectarConta(conta); }
      catch (e) { if (e.status !== 404) throw e; }
    }
    if (this.cloud) {
      const contas = row.contas.filter(a => a._id !== conta);
      await this.banco(this.db.from('estudio_integracoes').update({ contas }).eq('id', id).eq('usuario_id', owner));
    } else await this.local(d => {
      const atual = d.registros.find(r => r.id === id && r.usuario_id === owner);
      if (atual) atual.contas = atual.contas.filter(a => a._id !== conta);
    });
    this.instancias.delete(owner + '/' + id + '/' + conta);
    return { ok: true, id, conta };
  }
  async remover(owner, id, legado) {
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw falha("Integração inválida.");
    const row = (await this.registros(owner)).find(r => r.id === id);
    if (!row) throw falha("Integração não encontrada na sua conta.", 404);
    const oficiais = (row.contas || []).filter(a => a.officialConnectionId);
    if (oficiais.length && !this.official) throw falha('Instagram oficial indisponível no servidor; a conexão não foi removida. Tente novamente em instantes.', 503);
    for (const a of oficiais) await this.official.disconnect(owner, a.officialConnectionId);
    if (this.cloud) {
      const removidos = await this.banco(this.db.from("estudio_integracoes").delete().eq("id", id).eq("usuario_id", owner).select("id"));
      if (!removidos?.length) throw falha("Integração não encontrada na sua conta.", 404);
    } else {
      await this.local(async d => {
        if (!d.registros.some(r => r.id === id && r.usuario_id === owner)) throw falha("Integração não encontrada na sua conta.", 404);
        const raiz = path.resolve(this.base.dados, "perfis", digest(owner));
        const pasta = path.resolve(raiz, id);
        if (!pasta.startsWith(raiz + path.sep)) throw falha("Caminho da integração inválido.");
        await fs.rm(pasta, { recursive: true, force: true });
        if (row.legado && legado) {
          const cfg = await legado.config();
          await legado.gravarConfig({ ...cfg, chave: "", contas: [], profileId: null });
        }
        d.registros = d.registros.filter(r => r.id !== id || r.usuario_id !== owner);
        d.contextos = (d.contextos || []).filter(r => r.integracao_id !== id || r.usuario_id !== owner);
      });
    }
    const prefixo = owner + "/" + id + "/";
    for (const key of this.instancias.keys()) if (key.startsWith(prefixo)) this.instancias.delete(key);
    return { ok: true, id };
  }
  async carregarContexto(owner, id, accountId) {
    if (this.cloud) return (await this.banco(this.db.from("estudio_contextos").select("*").eq("usuario_id", owner).eq("integracao_id", id).eq("conta_id", accountId).maybeSingle())) || null;
    return this.local((d) => d.contextos.find((r) => r.usuario_id === owner && r.integracao_id === id && r.conta_id === accountId) || null);
  }
  async contexto(owner, integracao, accountId, legado) {
    if (this.cloud) return this.abrirContexto(owner,integracao,accountId,legado);
    const key=owner+"/"+integracao+"/"+accountId;
    if(this.carregando.has(key))return this.carregando.get(key);
    const promise=this.abrirContexto(owner,integracao,accountId,legado).finally(()=>this.carregando.delete(key));
    this.carregando.set(key,promise);return promise;
  }
  async abrirContexto(owner, integracao, accountId, legado) {
    const lista = await this.registros(owner);
    const r = lista.find((x) => x.id === integracao);
    if (!r) throw falha("Essa integração não pertence à sua conta.", 404);
    const a = r.contas.find((x) => x._id === accountId);
    if (!a) throw falha("Essa conta não pertence à integração selecionada.", 404);
    const official = await this.officialFor(owner, a);
    if (official && !a.officialConnectionId) {
      const canonical = lista.find(row => row.contas.some(x => x.officialConnectionId === official.id));
      if (canonical && canonical.id !== integracao) return this.abrirContexto(owner, canonical.id, canonical.contas.find(x => x.officialConnectionId === official.id)._id, legado);
    }
    if (a.officialConnectionId && !official) throw falha('Reconecte esta conta do Instagram em Ajustes.', 401);
    const segredo = await this.segredo(), token = decifrarSessaoMeta(r.token_ciphertext, segredo);
    if (token?.owner !== owner || token?.id !== r.id || !token.token) throw falha("Não foi possível abrir o token desta integração.", 503);
    const key = `${owner}/${integracao}/${accountId}`;
    if (!this.cloud && this.instancias.has(key) && this.instancias.get(key).officialConnectionId === official?.id) return this.instancias.get(key);
    const salvo = await this.carregarContexto(owner, integracao, accountId);
    let estado = salvo ? decifrarSessaoMeta(salvo.state_ciphertext, segredo) : null;
    if (salvo && (!estado || estado.owner !== owner || estado.integracao !== integracao || estado.conta !== accountId)) throw falha("O contexto desta conta não pôde ser carregado.", 503);
    const raiz = this.cloud ? await fs.mkdtemp(path.join(os.tmpdir(), "estudio-contexto-")) : path.join(this.base.dados, "perfis", digest(owner), integracao, digest(accountId));
    const p = pastas(raiz); p.publico = this.base.publico;
    const estudio = new Estudio(p);
    await fs.mkdir(p.conteudo, { recursive: true }); await fs.mkdir(p.dados, { recursive: true });
    const jaExiste = await fs.access(estudio.arqConfig).then(() => true, () => false);
    if (!salvo && !jaExiste && !this.cloud && r.legado && r.contas[0]?._id === accountId && legado) {
      const cfg = await legado.config(), marca = await legado.marca();
      await gravarJSON(estudio.arqConfig, { ...cfg, chave: token.token, contas: [a] }); await gravarJSON(estudio.arqMarca, marca);
      for (const it of await legado.itens.listar()) if (it.origem !== "exemplo") await fs.cp(legado.itens.dir(it.id), estudio.itens.dir(it.id), { recursive: true });
      const lixoLegado = path.join(legado.p.base, ".lixeira");
      if (await fs.access(lixoLegado).then(() => true, () => false)) await fs.cp(lixoLegado, path.join(raiz, ".lixeira"), { recursive: true });
    }
    if (estado) {
      await gravarJSON(estudio.arqConfig, estado.config || {}); await gravarJSON(estudio.arqMarca, estado.marca || {});
      for (const it of estado.itens || []) if (idValido(it.id)) await estudio.itens.salvar(it);
      for (const [file, data] of Object.entries(estado.extras || {})) if (["notificacoes.json","bio-priv.json","canvas.json"].includes(file)) await gravarJSON(path.join(p.dados, file), data);
      for (const trash of estado.lixeira || []) if (/^[a-z0-9-]{3,120}$/.test(trash.meta?.lixoId || "") && idValido(trash.item?.id)) {
        const pasta = path.join(raiz, ".lixeira", trash.meta.lixoId); await fs.mkdir(pasta, { recursive: true }); await gravarJSON(path.join(pasta, "item.json"), trash.item); await gravarJSON(path.join(pasta, "lixeira.json"), trash.meta);
      }
    }
    const cfg = await estudio.config();
    await estudio.gravarConfig({ ...cfg, chave: official ? 'api-oficial' : token.token, linha: official ? 'instagram' : 'zernio', officialConnectionId: official?.id || null, profileId: typeof a.profileId === "string" ? a.profileId : a.profileId?._id || r.profile_id, contas: [{ ...a, ...(official ? { permissions: official.permissions, provider: 'instagram' } : {}) }] });
    const ctx = { estudio, owner, integracao, accountId, raiz, revision: salvo?.revision || 0, salvo: !!salvo, segredo, cloud: this.cloud, criadoEm: r.criado_em || null };
    ctx.officialConnectionId = official?.id;
    if (official) estudio.officialClient = new InstagramProvider({ account: { ...a, permissions: official.permissions }, connectionId: official.id, owner, service: this.official, estudio, storage: this.officialStorage, checkpoint: () => this.commit(ctx), request: this.officialRequest, criadoEm: r.criado_em || null });
    estudio.scopeContext = { integracao, accountId, painelPorPerfilSeguro: r.contas.filter(x => x.platform === a.platform && x.isActive !== false).length === 1 };
    // Ponto de partida para o commit saber se algo mudou (e o índice dos crons, se precisa regravar).
    if (this.cloud) { const inicial = await this.montarEstado(ctx); ctx.impressao = impressaoEstado(inicial); ctx.agenda = salvo ? chaveAgenda(linhaAgenda(ctx, inicial)) : undefined; }
    if (!this.cloud) this.instancias.set(key, ctx);
    return ctx;
  }
  async montarEstado(ctx) {
    const config = await ctx.estudio.config(); delete config.chave;
    const lixeira = [];
    for (const meta of await ctx.estudio.itens.listarLixeira()) {
      const item = await lerJSON(path.join(ctx.raiz, ".lixeira", meta.lixoId, "item.json"), null); if (item) lixeira.push({ meta, item });
    }
    return { owner: ctx.owner, integracao: ctx.integracao, conta: ctx.accountId, config, marca: await ctx.estudio.marca(), itens: await ctx.estudio.itens.listar(), lixeira, extras: { "notificacoes.json": await lerJSON(path.join(ctx.estudio.p.dados, "notificacoes.json"), null),"bio-priv.json":await lerJSON(path.join(ctx.estudio.p.dados,"bio-priv.json"),null),"canvas.json":await lerJSON(path.join(ctx.estudio.p.dados,"canvas.json"),null) } };
  }
  // Índice sem conteúdo para os crons (migração 024). Falha aqui nunca derruba a gravação do workspace.
  async atualizarAgenda(ctx, estado, forcar = false) {
    if (!this.db) return;
    const linha = linhaAgenda(ctx, estado), chave = chaveAgenda(linha);
    if (!forcar && ctx.agenda === chave) return;
    try {
      await this.banco(this.db.from("estudio_contexto_agenda").upsert({ usuario_id: ctx.owner, integracao_id: ctx.integracao, conta_id: ctx.accountId, ...linha, atualizado_em: new Date().toISOString() }, { onConflict: "usuario_id,integracao_id,conta_id" }));
      ctx.agenda = chave;
    } catch (e) { if (!this.avisoAgenda) { this.avisoAgenda = true; console.error("[agenda] Aplique supabase/migracao-024-crons-economicos.sql:", e.message); } }
  }
  // Grava só quando o estado mudou desde a abertura ou a última gravação. Retorna true se gravou.
  async commit(ctx, { agenda = false } = {}) {
    if (!ctx || !this.cloud) return false;
    const estado = await this.montarEstado(ctx), impressao = impressaoEstado(estado);
    if (ctx.salvo && ctx.impressao === impressao) { await this.atualizarAgenda(ctx, estado, agenda); return false; }
    const state_ciphertext = cifrarSessaoMeta(estado, ctx.segredo);
    const row = { usuario_id: ctx.owner, integracao_id: ctx.integracao, conta_id: ctx.accountId, state_ciphertext, revision: ctx.revision + 1, atualizado_em: new Date().toISOString() };
    if (!ctx.salvo) { await this.banco(this.db.from("estudio_contextos").insert(row)); ctx.salvo = true; }
    else {
      const data = await this.banco(this.db.from("estudio_contextos").update(row).eq("usuario_id", ctx.owner).eq("integracao_id", ctx.integracao).eq("conta_id", ctx.accountId).eq("revision", ctx.revision).select("revision"));
      if (!data?.length) throw falha("Esta conta foi atualizada em outra janela. Recarregue antes de tentar novamente.", 409);
    }
    ctx.revision++; ctx.impressao = impressao;
    await this.atualizarAgenda(ctx, estado, agenda);
    return true;
  }
  // Contas cujo índice diz "nada pendente". Sem a migração 024 (ou em erro): conjunto vazio, ou seja, confere todas.
  async semPendencia() {
    if (!this.cloud || !this.db) return new Set();
    try { return new Set((await this.banco(this.db.from("estudio_contexto_agenda").select("usuario_id,integracao_id,conta_id").eq("pendente", false)) || []).map(r => r.usuario_id + "/" + r.integracao_id + "/" + r.conta_id)); }
    catch { return new Set(); }
  }
  // Só os donos (uma coluna): para relógios que decidem por dono antes de abrir qualquer conta.
  async donos() {
    const registros = this.cloud ? await this.banco(this.db.from("estudio_integracoes").select("usuario_id")) : await this.local(d => d.registros || []);
    const oficiais = this.official?.store.owners ? await this.official.store.owners() : [];
    return [...new Set([...registros.map(r => r.usuario_id), ...oficiais])];
  }
  async *todosContextos({ soPendentes = false } = {}) {
    const registros = this.cloud ? await this.banco(this.db.from("estudio_integracoes").select("*")) : await this.local(d => d.registros || []);
    const officialOwners = this.official?.store.owners ? await this.official.store.owners() : [];
    const pular = soPendentes ? await this.semPendencia() : new Set();
    for (const owner of new Set([...registros.map(r => r.usuario_id), ...officialOwners])) {
      for (const r of await this.listar(owner)) for (const a of r.contas.filter(a => a.ativa)) {
        if (pular.has(owner + "/" + r.id + "/" + a.id)) continue;
        // Uma conta com token ilegível ou desconectada não pode parar o relógio das outras.
        let ctx; try { ctx = await this.contexto(owner, r.id, a.id); } catch (e) { console.error("[contextos] pulando conta", r.id + "/" + a.id + ":", e.message); continue; }
        yield ctx;
      }
    }
  }
  async contextoWebhook(id, accountId) {
    if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[a-zA-Z0-9_-]{1,120}$/.test(accountId)) throw falha("Destino de evento inválido.", 404);
    const r = this.cloud
      ? await this.banco(this.db.from("estudio_integracoes").select("*").eq("id", id).maybeSingle())
      : await this.local(d => d.registros.find(r => r.id === id));
    if (!r || !r.contas.some(a => a._id === accountId)) throw falha("Destino de evento não encontrado.", 404);
    return this.contexto(r.usuario_id, id, accountId);
  }
}
