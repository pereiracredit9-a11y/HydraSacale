import {ContentLibrary} from './lib/content-library.mjs';
import {resumoLimiteDiario,ajustarLimiteDiario} from './lib/campaign-daily.mjs';
import {reagendarProximos} from './lib/campaign-schedule.mjs';
import os from 'node:os';
import {variarLegendasIA} from './lib/legendas-ia.mjs';
import {SiriusMailPedidos,rotaSirius} from './lib/sirius-mail.mjs';
import {paginaDaCobranca} from './public/js/bio-plan-payment.mjs';
import {sessaoCheckout} from './lib/bio-checkout.mjs';
import {UserWorkspace} from './lib/user-workspace.mjs';
import {comExemplo} from './lib/ranking-exemplo.mjs';
import {MaturadorZernio} from './lib/maturador-zernio.mjs';
import {EmailPool} from './lib/email-pool.mjs';
import {Proxies} from './lib/proxies.mjs';
import {Criador} from './lib/criador.mjs';
import {Navegadores, resumoNavegador} from './lib/navegadores.mjs';
import {MetaTestador} from './lib/meta-testador.mjs';
import {linkCloakado} from './lib/cloaker-link.mjs';
import {atualizarMetricaConta,prepararMetricas} from './lib/platform-metrics.mjs';
import {contasDashboard, painelContas, mensagemSemContaAtiva,dashboardConta,arquivoDashboard} from './lib/dashboard.mjs';
import { VideoLibrary, emitirVinculo, lerVinculo } from "./lib/video-library.mjs";
import {Maturador} from './lib/maturador.mjs';
import {gerarConteudoMaturador} from './lib/maturador-ia.mjs';
import { gerarKit } from "./lib/video-kit.mjs";
// Estúdio de conteúdo: servidor local (só no seu computador) com a tela e a API.
// Sem dependências: precisa só do Node 20 ou mais novo. Rode com: node server.mjs
import http from "node:http";
import { AsyncLocalStorage } from "node:async_hooks";
import { IntegrationManager } from "./lib/integration-manager.mjs";
import { clonarPost, normalizarClonador, contasDoDono, maesValidas } from "./lib/clonador.mjs";
import { TelegramBots } from "./lib/telegram-bots.mjs";
import { ClonadorTelegram } from "./lib/telegram-clonador.mjs";
import { LicencaExtensao } from "./lib/extensao-licenca.mjs";
import { Admin } from "./lib/admin.mjs";
import { FalStudio } from "./lib/fal-studio.mjs";
import { rodarWan, prepararUpload as prepararUploadFal } from "./lib/fal-wan.mjs";
import { rotaTransferencia } from "./lib/transferir-contas.mjs";
import { uploadMidiaFluxo } from "./lib/telegram-midia-upload.mjs";
import { verificarTurnstile, turnstileSiteKey } from "./lib/turnstile.mjs";
import { modeloConfig } from "./lib/telegram-motor.mjs";
import { lerCanvas, salvarFluxo, removerFluxo, rodarNo } from "./lib/canvas-fluxo.mjs";
import { agoraNoFuso } from "./public/js/agenda.mjs";
import { Notificacoes, assinaturaWebhookValida } from "./lib/notificacoes.mjs";
import { resumoCampanhas } from "./lib/campaign-push.mjs";
import { gerarExtensaoStory, versaoExtensaoStory } from "./lib/story-extension.mjs";
import {resolverAgendamento} from "./public/js/publication-schedule.mjs";
import {SalePush} from "./lib/sale-push.mjs";
import {SmsBear} from "./lib/smsbear.mjs";
import {HydraStore} from './lib/hydra-store.mjs';
import {HydraCarteira} from './lib/hydra-carteira.mjs';
import {HydraSirius} from './lib/hydra-sirius.mjs';
import {rotaHydra} from './lib/hydra-rotas.mjs';
import {BioPriv} from "./lib/bio-priv.mjs";
import {criarCacheBio} from "./lib/bio-publico-cache.mjs";
import {criarRedirecionador,salvarMidia,renderIndisponivel} from "./lib/bio-redirect.mjs";
import {classificar as classificarCloaker,sinaisDeEntrada,criarToken,tokenValido,lerCookies,paginaSegura,paginaVerificacao,paginaPreviaSocial,previaSocial,cookieTokenBio,CSP_VERIFICACAO,COOKIE_BIO,TTL_MS,redeDoIp,UA_ROBO,estaSuspeito,marcarSuspeito} from "./lib/cloaker.mjs";
// Guarda do site: IP COLETADO + cloaker do Exu para varredura, robô de IA e assinatura de ataque.
import {ipConfiavel,estaCondenado,marcarCondenado,golpe,rajadaOk,responderGuarda,ehSondagem,assinaturaDeAtaque,ehRoboIA,paginaGuarda,cabecalhosGuarda,limparMemoriaGuarda} from "./lib/guarda.mjs";
import {BioEntrega} from "./lib/bio-entrega.mjs";
import {BioMimos} from "./lib/bio-mimo.mjs";
import {uploadPrevia,salvarPreviaLocal} from "./lib/bio-media.mjs";
import {gerarKitPerfil} from "./lib/profile-kit.mjs";
import {criarRascunhoImportado,midiaImportadaLocal,finalizarImportacao,agendarLoteImportado,cancelarFonteImportada,forcarFonteImportada} from "./lib/profile-import.mjs";
import {modoUsuario,usuarioLocal,exigirHot} from "./lib/user-mode.mjs";
import {ehRestrito,rotaPermitida,MENSAGEM_RESTRITO} from "./lib/acesso-restrito.mjs";
import {BioRegions,regiaoRequisicao} from "./lib/bio-regions.mjs";
import {BioGrowth,janelaPainel,paginaPublica,limparPaginasPublicas} from "./lib/bio-growth.mjs";
import {StripePayments as Payments} from "./lib/stripe-payments.mjs";
import {OrionService} from "./lib/orion.mjs";
import {renderBio} from "./public/js/bio-template.mjs";
import { timingSafeEqual, createHmac } from "node:crypto";
import { transmitirMidia } from "./lib/stream-midia.mjs";
import { camuflarRequisicao } from "./lib/camuflagem-video.mjs";
import { Cloacker } from "./lib/cloacker.mjs";
import { LIMITE_AUDIO } from "./lib/dm-actions.mjs";
import { createReadStream, readFileSync, unlinkSync, promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exec } from "node:child_process";
import { pastas, mimeDe, nomeSeguro, disposicaoDownload } from "./lib/util.mjs";
import { carregarEnv } from "./lib/env.mjs";
import { criarSupabase } from "./lib/supabase.mjs";
import { urlLoginMeta, planoSessaoMeta } from "./lib/meta-login.mjs";
import {
  cadastrarUsuario, entrarUsuario, finalizarConvite, sairUsuario, usuarioDaRequisicao, usuarioDoToken, tokenDaRequisicao,
  cookiesAoEntrar, cookiesAoSair, supabaseDisponivel,
  registrarEvento, listarEventos, salvarConexaoZernio, lerConexaoZernio,
} from "./lib/auth.mjs";
import { Estudio, ID_SEGURO, ErroZernio, ErroGHL } from "./lib/estudio.mjs";
import { conferir } from "./public/js/conferencia.mjs";
import { importarPostar } from "./lib/postar.mjs";
import { createInstagramAccountRoutes } from "./lib/instagram-account-routes.mjs";
import { instagramChallenge, receiveInstagramWebhook } from './lib/instagram-webhook.mjs';
import { PushDono } from './lib/push-dono.mjs';
import { reporConta } from './lib/campaign-repor.mjs';
import { RankingGeral } from './lib/ranking-geral.mjs';
import { limparDeploysAntigos, limpezaLigada } from "./lib/vercel-limpeza.mjs";

carregarEnv();
const supabase = criarSupabase(); // null quando não há variáveis configuradas (modo local)
const P = pastas();
const estudio = new Estudio(P);const integracoes = new IntegrationManager(P);
const videoLibrary = new VideoLibrary();
const userWorkspace=new UserWorkspace(integracoes);
const pushDono=new PushDono({manager:integracoes,workspace:userWorkspace,notificacoes});
const rankingGeral=new RankingGeral({manager:integracoes,workspace:userWorkspace});
const contentLibrary=new ContentLibrary(userWorkspace,videoLibrary.db);
const cloacker=new Cloacker(P.dados);
const siriusMail=new SiriusMailPedidos(userWorkspace);
const emailPool=new EmailPool(integracoes);
const proxies=new Proxies(userWorkspace);
const criador=new Criador(userWorkspace,proxies);
const navegadores=new Navegadores(userWorkspace, proxies);
const metaTestador=new MetaTestador();
const notificacoesCache = new WeakMap();
// Rodada de campanha e total de views do dono: falha de aviso nunca derruba publicação ou sincronização.
async function avisarConta(owner, estudio, ctx, servico = pushDono) {
  try { await servico.conta(owner, estudio, ctx); } catch (e) { console.error("[push-rodada]", e.message); }
}
// Chave "repor horário perdido": falha aqui nunca derruba a sincronização nem a publicação.
async function reporSemDerrubar(estudio, salvarParcial) {
  try { await reporConta(estudio, { salvarParcial }); } catch (e) { console.error("[repor]", e.message); }
}
function notificacoes(e) { if (!notificacoesCache.has(e)) notificacoesCache.set(e, new Notificacoes(e, contextoHTTP.getStore()?.manager || integracoes)); return notificacoesCache.get(e); }
const contextoHTTP = new AsyncLocalStorage();
const PORTA_INICIAL = Number(process.env.PORTA || 4747);
const LIMITE_ENVIO = 400 * 1024 * 1024;
const filaStoriesMemoria = [];
const bioGrowth=new BioGrowth(integracoes),limitesBio=new Map(),bioCache=criarCacheBio({buscar:(slug)=>BioPriv.publicada(integracoes,slug)});
const bioRegions=new BioRegions(integracoes);
const redirecionador=criarRedirecionador(integracoes);
const pagamentos=new Payments(integracoes);
const orion=new OrionService(integracoes);
const vendasPush=new SalePush(integracoes);
const mimos=new BioMimos(integracoes,pagamentos),limitesMimo=new Map();
const telegram=new TelegramBots(integracoes,pagamentos);
const clonadoresTelegram=new Map();
async function clonadorDo(owner){
  const id=String(owner||"local");
  let c=clonadoresTelegram.get(id);
  if(!c){
    c=new ClonadorTelegram(path.join(pastas.dados,"telegram-clonador",id));
    clonadoresTelegram.set(id,c);
    await c.carregar().catch(()=>{});
  }
  return c;
}
// Venda por Pix pago (NxGate): o push é guardado por conta do Estúdio, então percorre as contas do dono e avisa cada aparelho uma vez.
// Só vendas reais (produção). Nunca derruba a confirmação do pagamento: qualquer falha aqui é engolida.
async function avisarVendaPaga(v) {
 if(v?.ambiente!=="producao")return;
 try{await vendasPush.registrar(v);await vendasPush.entregar(v.usuario_id);}
 catch(e){console.error('[vendas-push] Falha ao enfileirar/enviar; a reconciliação recupera a venda:',e.message);}
}

pagamentos.aoPagar = avisarVendaPaga; telegram.aoPagar = avisarVendaPaga;
const bioEntrega=new BioEntrega({pagamentos,telegram});
const licencas=new LicencaExtensao(integracoes);
const admin=new Admin(integracoes,licencas);
const falStudio=new FalStudio({env:process.env,integrations:integracoes});
const smsbear=new SmsBear({env:process.env});
const hydraCarteira=new HydraCarteira({store:new HydraStore(integracoes),smsbear,sirius:new HydraSirius({client:siriusMail.client}),pagamentos});
const ipDe=(req)=>String(req.headers["x-forwarded-for"]||req.socket?.remoteAddress||"?").split(",")[0].trim();
// Teto por minuto para a página pública: navegador normal abre uma vez, raspador
// pede em rajada. Antes de qualquer verificação, para não gastar trabalho com rajada.
const bioRajada=new Map();
function bioLiberado(ip){
  const chave=String(ip||"?").slice(0,64),minuto=Math.floor(Date.now()/60000),r=bioRajada.get(chave);
  if(!r||r.minuto!==minuto){bioRajada.set(chave,{minuto,n:1});if(bioRajada.size>20000)bioRajada.clear();return true;}
  return ++r.n<=120;
}
// Cartão de prévia: só o que o WhatsApp/Instagram mostram no link. Nada do conteúdo da página.
function origemDaBio(req){
  const configurado=String(process.env.SITE_URL||"").replace(/\/+$/,"");
  if(configurado)return configurado;
  return (/https/i.test(String(req.headers["x-forwarded-proto"]||""))?"https":"http")+"://"+(req.headers.host||"localhost");
}
function cartaoDaBio(html,slug,origem){
  const des=s=>String(s||"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'");
  const um=re=>{const m=re.exec(html);return m?m[1]:"";};
  const titulo=des(um(/<title>([\s\S]*?)<\/title>/i)),descricao=des(um(/<meta name="description" content="([^"]*)"/i));
  const imagem=um(new RegExp('src="(/bio-img/'+slug+'/[^"]+)"'));
  return {titulo:titulo||"Hydra Priv",descricao,imagem:imagem?origem+imagem:"",url:origem+"/bio/"+slug};
}
// Só na prévia local: o navegador compara esta marca e recarrega sozinho quando um arquivo do painel muda.
let versaoDevCache={t:0,v:""};
async function versaoDev(){
  if(Date.now()-versaoDevCache.t<1000)return versaoDevCache.v;
  let mais=0,total=0;
  for(const sub of ["","js","css"]){
    let nomes=[];try{nomes=await fs.readdir(path.join(P.publico,sub));}catch{continue;}
    for(const nome of nomes){
      if(!/\.(mjs|js|css|html)$/i.test(nome))continue;
      try{const s=await fs.stat(path.join(P.publico,sub,nome));mais=Math.max(mais,s.mtimeMs);total+=s.size;}catch{}
    }
  }
  versaoDevCache={t:Date.now(),v:mais.toString(36)+"-"+total.toString(36)};
  return versaoDevCache.v;
}
function origemPagamentos(req){const valor=process.env.SITE_URL||(process.env.VERCEL==='1'?'https://'+(process.env.VERCEL_PROJECT_PRODUCTION_URL||'hydrascale.vercel.app'):'http://'+req.headers.host);const u=new URL(valor);if(process.env.VERCEL==='1'&&u.protocol!=='https:')throw Object.assign(Error('Configure SITE_URL com HTTPS para receber os pagamentos.'),{status:503});return u.origin;}
// Cada domínio fica na sua casa: quem entra pelo hydrapriv volta para o hydrapriv, quem
// entra pelo domínio público volta para o público. Só o pagamento usa o endereço canônico.
const HOSTS_PROPIOS=/^(hydrapriv\.hydrascale\.com\.br|(www\.)?hydrascale\.com\.br|hydrascale\.vercel\.app|localhost|127\.0\.0\.1)$/i;
function origemTela(req){
  const host=String(req.headers.host||'').split(':')[0].trim().toLowerCase();
  if(HOSTS_PROPIOS.test(host))return (/^(localhost|127\.0\.0\.1)$/i.test(host)?'http':'https')+'://'+host;
  return origemPagamentos(req);
}

async function responder(res, status, dados) {
  const contexto = contextoHTTP.getStore();
  if (contexto?.ctx && !contexto.committed && status < 400 && contexto.mutating) {
    try { await (contexto.manager || integracoes).commit(contexto.ctx); contexto.committed = true; }
    catch (e) { status = e.status || 503; dados = { erro: e.message }; }
  }
  if (status < 400 && contexto?.entregarAlertas) {
    try {
      await notificacoes(contexto.entregarAlertas).entregar();
      if (contexto.ctx) await (contexto.manager || integracoes).commit(contexto.ctx);
    } catch (e) { dados = { ...dados, avisoEntrega: "Os alertas ficaram na fila para nova tentativa: " + e.message }; }
  }
  const corpo = JSON.stringify(dados);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(corpo);
}

async function lerCorpo(req, limite = 2 * 1024 * 1024) {
  const partes = [];
  let total = 0;
  for await (const p of req) {
    total += p.length;
    if (total > limite) throw Object.assign(new Error("Arquivo grande demais (máximo 400 MB)."), { status: 413 });
    partes.push(p);
  }
  return Buffer.concat(partes);
}

async function lerJSONCorpo(req, limite) {
  const b = await lerCorpo(req, limite);
  if (!b.length) return {};
  try { return JSON.parse(b.toString("utf8")); }
  catch { throw Object.assign(new Error("Pedido com JSON inválido."), { status: 400 }); }
}

// Arquivo com suporte a Range (o player de vídeo precisa pra pular pro meio).
// Só para arquivos públicos com nome versionado (hash do conteúdo em /bio-img, UUID em /bio-midia):
// a CDN da Vercel guarda por 1 ano e a função não roda de novo. Nada privado ou pago passa por aqui.
const CACHE_VERSIONADO = "public, max-age=31536000, s-maxage=31536000, immutable";
async function servirArquivo(req, res, arquivo, cache = "no-cache") {
  let st;
  try { st = await fs.stat(arquivo); } catch { return responder(res, 404, { erro: "Arquivo não encontrado." }); }
  if (!st.isFile()) return responder(res, 404, { erro: "Arquivo não encontrado." });
  const tipo = mimeDe(arquivo);
  const range = req.headers.range;
  if (range && /^bytes=\d*-\d*$/.test(range)) {
    let [ini, fim] = range.slice(6).split("-");
    let a = ini === "" ? Math.max(0, st.size - Number(fim)) : Number(ini);
    let b = ini === "" || fim === "" ? st.size - 1 : Math.min(Number(fim), st.size - 1);
    if (a > b || a >= st.size) { res.writeHead(416, { "Content-Range": `bytes */${st.size}` }); return res.end(); }
    res.writeHead(206, { "Content-Type": tipo, "Content-Length": b - a + 1, "Content-Range": `bytes ${a}-${b}/${st.size}`, "Accept-Ranges": "bytes", "Cache-Control": cache });
    return createReadStream(arquivo, { start: a, end: b }).pipe(res);
  }
  res.writeHead(200, { "Content-Type": tipo, "Content-Length": st.size, "Accept-Ranges": "bytes", "Cache-Control": cache });
  if (req.method === "HEAD") return res.end();
  createReadStream(arquivo).pipe(res);
}

const semPorta = h => String(h || "").toLowerCase().replace(/:\d+$/, "");
// Nomes que a área privada pode usar: hydrapriv.<domínio> (o oficial), privado.<domínio> (atalho
// antigo) e o que ESTUDIO_HOST_PRIVADO listar (separado por vírgula).
function hostsPrivados() {
  const base = new Set(["hydrascale.com.br", "www.hydrascale.com.br"]);
  let siteHost = ""; try { siteHost = semPorta(new URL(process.env.SITE_URL).host); } catch {}
  if (siteHost) base.add(siteHost);
  const nomes = new Set();
  for (const d of base) {
    const raiz = d.replace(/^www\./, "");
    for (const prefixo of ["hydrapriv", "privado"]) {
      nomes.add(prefixo + "." + raiz);
      if (raiz !== d) nomes.add(prefixo + "." + d);
    }
    // Se o SITE_URL já for o subdomínio privado, a raiz dele também conta.
    for (const prefixo of ["hydrapriv.", "privado."]) if (d.startsWith(prefixo)) nomes.add(d.slice(prefixo.length));
  }
  for (const v of String(process.env.ESTUDIO_HOST_PRIVADO || "").split(",")) {
    const h = semPorta(v.trim());
    if (/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/.test(h)) nomes.add(h);
  }
  return nomes;
}
function ehHostPrivado(host) { return hostsPrivados().has(semPorta(host)); }

// Só aceita pedidos vindos da própria tela: outro site aberto no navegador não consegue mexer no estúdio.
function origemOk(req, ref) {
  const host = String(req.headers.host || "").toLowerCase();
  const conheceCasa = (() => {
    const base = new Set(["hydrascale.com.br", "www.hydrascale.com.br"]);
    try { base.add(semPorta(new URL(process.env.SITE_URL).host)); } catch {}
    return base.has(semPorta(host));
  })();
  const conhecido = /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)
    || /\.vercel\.app(:\d+)?$/.test(host)
    || conheceCasa
    || ehHostPrivado(host);
  if (!conhecido) return false;
  if (req.method === "GET" || req.method === "HEAD") return true;
  const origem = req.headers.origin;
  if (origem) {
    let urlOrigem;
    try { urlOrigem = new URL(origem); } catch { return false; }
    const hostOrigem = urlOrigem.host.toLowerCase();
    const hostRequisicao = host.toLowerCase();
    const localValida = /^(http:\/\/(127\.0\.0\.1|localhost))(\:\d+)?$/i.test(origem);
    const mesmaOrigem = hostOrigem === hostRequisicao && (urlOrigem.protocol === "https:" || (urlOrigem.protocol === "http:" && /^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host)));
    if (!localValida && !mesmaOrigem) return false;
  }
  return req.headers["x-estudio"] === "1";
}

const defaultIntegrationManager = integracoes;
function rotas(ref, dependencies = {}) {
  const integracoes = dependencies.integracoes || defaultIntegrationManager;
  const instagramRoutes = createInstagramAccountRoutes();
  const push = dependencies.integracoes ? new PushDono({ manager: integracoes, workspace: new UserWorkspace(integracoes), notificacoes }) : pushDono;
  const maturadorZernio = new MaturadorZernio(integracoes);
  const principal = dependencies.estudio || estudio;
  return (req, res) => contextoHTTP.run({ manager: integracoes }, async () => {
    let estudio = principal;
    const porta = ref.porta;
    // "%" malformado ou Host inválido lançavam fora do try e derrubavam o servidor inteiro.
    let url, caminho;
    try { url = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`); caminho = decodeURIComponent(url.pathname); }
    catch { return responder(res, 400, { erro: "Endereço inválido." }); }
    if (caminho.startsWith("/api/")) { const t0 = Date.now(); res.on?.("finish", () => admin.contar(res.statusCode, Date.now() - t0)); }
    // Cabeçalhos para toda resposta. HSTS só quando a conexão é https de verdade.
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), usb=()");
    if (/https/i.test(String(req.headers["x-forwarded-proto"] || ""))) res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
    // Armadilha para varredura, robô de IA e assinatura de ataque. Aqui mora a guarda:
    // nada de versão, framework, JSON ou rota real — só o aviso com IP, hora e caminho.
    const ipGuarda = ipConfiavel(req), agenteGuarda = String(req.headers["user-agent"] || ""), semCorpo = req.method === "HEAD";
    {
      const rotaCron = /^\/api\/(cron|instagram\/cron)(\/|$|\?)/.test(caminho) && cronAutorizado(req);
      const loopback = /^(127\.|::1|localhost)/i.test(ipGuarda);
      // 0) Método que navegador não usa (TRACE/TRACK/CONNECT...) não passa daqui.
      if (!/^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/.test(String(req.method || ""))) {
        try { admin.registrar("guarda.metodo", ipGuarda, null, { metodo: String(req.method || "").slice(0, 20), caminho: caminho.slice(0, 120) }); } catch {}
        return responderGuarda(res, { status: 405, ip: ipGuarda, caminho, agente: agenteGuarda, motivo: "método não permitido", semCorpo });
      }
      // 1) IP condenado: recebe a guarda em qualquer rota até expirar.
      if (!rotaCron && estaCondenado(ipGuarda)) {
        try { admin.registrar("guarda.condenado", ipGuarda, null, { caminho: caminho.slice(0, 120) }); } catch {}
        return responderGuarda(res, { status: 403, ip: ipGuarda, caminho, agente: agenteGuarda, motivo: "ip condenado", semCorpo });
      }
      // 2) Fila de pedidos: quem abre centenas de páginas por minuto é robô, não gente.
      // Arquivos estáticos (js/css/img/mídia) não contam; o cron assinado e o localhost ficam de fora.
      if (!rotaCron && !loopback && !/^\/(js|css|img|bio-img|bio-midia|fonts|favicon|sw\.js|manifest)/i.test(caminho) && !rajadaOk(ipGuarda)) {
        try { admin.registrar("guarda.rajada", ipGuarda, null, { caminho: caminho.slice(0, 120) }); } catch {}
        return responderGuarda(res, { status: 429, ip: ipGuarda, caminho, agente: agenteGuarda, motivo: "excesso de pedidos", semCorpo });
      }
      // 3) Link-armadilha invisível nas páginas da guarda: quem segue está varrendo.
      if (caminho === "/guarda/_t") {
        const toques = golpe(ipGuarda, "armadilha"); if (toques >= 3 && !loopback) marcarCondenado(ipGuarda, 12 * 3600 * 1000);
        try { admin.registrar("guarda.armadilha", ipGuarda, null, { caminho, toques }); } catch {}
        return responderGuarda(res, { status: 404, ip: ipGuarda, caminho, agente: agenteGuarda, motivo: "armadilha", semCorpo });
      }
      // 4) Robô de IA não entra em rota nenhuma: nem bio, nem painel, nem API. Cron assinado passa.
      if (!rotaCron && ehRoboIA(agenteGuarda)) {
        const toques = golpe(ipGuarda, "ia"); if (toques >= 3 && !loopback) marcarCondenado(ipGuarda, 12 * 3600 * 1000);
        try { admin.registrar("guarda.ia", ipGuarda, null, { caminho: caminho.slice(0, 120), agente: agenteGuarda.slice(0, 90) }); } catch {}
        return responderGuarda(res, { status: 403, ip: ipGuarda, caminho, agente: agenteGuarda, motivo: "ia", semCorpo });
      }
      // 5) Caminho de varredura ou assinatura de ataque (SQLi, XSS, traversal, template).
      // Scanner de verdade dispara dezenas; 12 em 10 minutos condena.
      if (ehSondagem(caminho) || assinaturaDeAtaque(caminho + (url.search || ""))) {
        const toques = golpe(ipGuarda, "varredura"); if (toques >= 12 && !loopback) marcarCondenado(ipGuarda);
        try { admin.registrar("scan.honeypot", ipGuarda, null, { caminho: caminho.slice(0, 120) }); } catch {}
        return responderGuarda(res, { status: 404, ip: ipGuarda, caminho, agente: agenteGuarda, motivo: "varredura", semCorpo });
      }
    }
    try {
      if (caminho === '/api/instagram/cron') {
        if (req.method !== 'POST' || !cronAutorizado(req)) return responder(res, 401, { erro: 'Não autorizado.' });
        const body = await lerJSONCorpo(req);
        if (![body.owner, body.integration].every(x => /^[0-9a-f-]{36}$/i.test(x || '')) || !/^[a-zA-Z0-9_-]{1,120}$/.test(body.account || '')) return responder(res, 400, { erro: 'Contexto inválido.' });
        // Tempo de cada etapa no log (o cron da Meta tem 55 s): mostra onde uma publicação travou.
        const t0 = Date.now(), marcas = []; const marca = (n) => marcas.push(n + '=' + (Date.now() - t0) + 'ms');
        const ctx = await integracoes.contexto(body.owner, body.integration, body.account); marca('abrir');
        try {
          if (!ctx.estudio.officialClient) return responder(res, 409, { erro: 'A conta não usa Instagram oficial.' });
          // Orçamento total < 60s da Vercel: um job pendente (reserva CAS evita duplicar) e sincronização limitada pelo prazo.
          const prazo = Date.now() + 35_000;
          // Se abrir a conta já levou muito tempo, não começa a publicar agora (seria cortado no meio): fica para o próximo minuto.
          if (Date.now() - t0 < 20_000) { await ctx.estudio.officialClient.processarPendentes(); marca('publicar'); } else marca('publicar-adiado'); await ctx.estudio.sincronizar({ prazo }); marca('sincronizar');
          if (Date.now() < prazo) await reporSemDerrubar(ctx.estudio, () => integracoes.commit(ctx));
          if (Date.now() < prazo) await ctx.estudio.officialClient.observar().catch(() => {}); // observação real, no máx. 1x/hora
          // O commit estava dentro do comentário acima: o que o tick sincronizava se perdia e era refeito no minuto seguinte.
          // Grava só se mudou e sempre atualiza o índice que o pg_cron consulta (migração 024).
          await integracoes.commit(ctx, { agenda: true }); marca('gravar');
          if (Date.now() - t0 < 45_000) { await avisarConta(ctx.owner, ctx.estudio, ctx, push); marca('avisar'); }
          console.log('[instagram-cron]', body.account, marcas.join(' '));
          return responder(res, 200, { ok: true });
        } catch (e) { console.error('[instagram-cron]', body.account, marcas.join(' '), 'erro:', e.message); throw e;
        } finally { if (ctx.cloud) await fs.rm(ctx.raiz, { recursive: true, force: true }); }
      }
      if (caminho === '/api/instagram/webhook') {
        if (req.method === 'GET') {
          const challenge = instagramChallenge(url.searchParams, process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN);
          res.writeHead(challenge === null ? 403 : 200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); return res.end(challenge ?? 'Verificação recusada.');
        }
        if (req.method !== 'POST') return responder(res, 405, { erro: 'Use POST.' });
        try { return responder(res, 200, await receiveInstagramWebhook(integracoes, await lerCorpo(req, 256 * 1024), req.headers['x-hub-signature-256'])); }
        catch (e) { return responder(res, e.status === 409 ? 503 : e.status || 503, { erro: e.message }); }
      }
      if(/^\/bio-midia\/[0-9a-f-]{36}\.(jpg|png|webm|mp4)$/.test(caminho)&&['GET','HEAD'].includes(req.method))return servirArquivo(req,res,path.join(P.dados,'bio-previas',path.basename(caminho)),CACHE_VERSIONADO);
      if(/^\/area\/[a-z0-9-]{3,60}\/?$/.test(caminho)&&["GET","HEAD"].includes(req.method)){
        const html=await fs.readFile(path.join(P.publico,"area.html"));
        res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; media-src 'self' https: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});
        return res.end(req.method==="HEAD"?undefined:html);
      }
      if(caminho.startsWith("/bio-img/")&&["GET","HEAD"].includes(req.method)){
        const [,,slugImg,nomeImg]=caminho.split("/");
        let v=null;try{v=/^[a-z0-9-]{3,60}$/.test(slugImg||"")?await bioCache.obter(slugImg):null;}catch(e){console.error("[bio-img]",e.message);return responder(res,503,{erro:"Imagem temporariamente indisponível."});}
        const img=v?.imagens.get(nomeImg||"");
        if(!img)return responder(res,404,{erro:"Imagem não encontrada."});
        res.writeHead(200,{"Content-Type":img.tipo,"Content-Length":img.bytes.length,"Cache-Control":CACHE_VERSIONADO,"X-Content-Type-Options":"nosniff"});
        return res.end(req.method==="HEAD"?undefined:img.bytes);
      }
      if(caminho.startsWith("/r/")){
        // O caminho roteado perde a query; a verificação do cloaker assina o cookie
        // com os sinais medidos em ?s= — sem isso o link fica preso em "Verificando…".
        const r=await redirecionador.atender({metodo:req.method,caminho:url.pathname+(url.search||""),cabecalhos:req.headers,ip:ipDe(req)});
        res.writeHead(r.status,r.cabecalhos);return res.end(req.method==="HEAD"?undefined:r.corpo);
      }
      if(caminho.startsWith("/bio/")){
        if(!["GET","HEAD"].includes(req.method))return responder(res,405,{erro:"Use GET."});
        const ipBio=ipDe(req),agenteBio=String(req.headers["user-agent"]||"");
        // Armadilha invisível das páginas neutras: só raspador segue o link /bio/_t.
        if(/^\/bio\/_t\/?$/.test(caminho)){marcarSuspeito(ipBio);res.writeHead(204,{"Cache-Control":"no-store"});return res.end();}
        // Verificação da página pública: assina o cookie só depois de medir o navegador.
        const verifBio=/^\/bio\/_v\/([a-z0-9-]{3,60})\/?$/.exec(caminho);
        if(verifBio){
          if(estaSuspeito(ipBio)||redeDoIp(ipBio)||UA_ROBO.test(agenteBio)){res.writeHead(204,{"Cache-Control":"no-store"});return res.end();}
          const medido=sinaisDeEntrada(new URLSearchParams(url.search||"").get("s")||"",{ua:agenteBio});
          if(!medido.valido){res.writeHead(204,{"Cache-Control":"no-store"});return res.end();}
          const seguroBio=/https/i.test(String(req.headers["x-forwarded-proto"]||""))||process.env.ESTUDIO_FORCAR_SECURE==="1";
          res.writeHead(204,{"Cache-Control":"no-store","Set-Cookie":cookieTokenBio(verifBio[1],{token:criarToken(verifBio[1],"bio",{ua:agenteBio,ip:ipBio,sinais:medido.texto}),seguro:seguroBio,ttlMs:TTL_MS})});
          return res.end();
        }
        const slugBio=/^\/bio\/([a-z0-9-]{3,60})\/?$/.exec(caminho);
        if(!slugBio)return responder(res,404,{erro:"Esta bio não está publicada."});
        if(!bioLiberado(ipBio)){res.writeHead(429,{"Cache-Control":"no-store","Retry-After":"60"});return res.end();}
        // Uma falha momentânea da nuvem devolve a página de indisponível, não um JSON de erro na cara de quem só clicou no link.
        let v;try{v=await bioCache.obter(slugBio[1]);}
        catch(e){console.error("[bio]",e.message);res.writeHead(503,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Robots-Tag":"noindex"});return res.end(req.method==="HEAD"?undefined:renderIndisponivel());}
        if(!v)return responder(res,404,{erro:"Esta bio não está publicada."});
        // Rede social confirmada recebe só o cartão de prévia (título, descrição e avatar).
        // É o que restaura a prévia do link sem entregar a página para raspador.
        if(previaSocial(agenteBio,ipBio).social){
          const cartao=cartaoDaBio(v.html,slugBio[1],origemDaBio(req));
          res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","Vary":"User-Agent","X-Robots-Tag":"noindex,nofollow"});
          return res.end(req.method==="HEAD"?undefined:paginaPreviaSocial(cartao));
        }
        const cabBloqueado={"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","Vary":"Cookie, User-Agent","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex,nofollow"};
        // Robô, faixa de rastreio ou endereço que caiu na armadilha: página neutra, sem oferta.
        const clsBio=classificarCloaker({ua:agenteBio,cabecalhos:req.headers,ip:ipBio,metodo:req.method});
        if(clsBio.bot){res.writeHead(200,cabBloqueado);return res.end(req.method==="HEAD"?undefined:paginaSegura({}));}
        // Navegador de verdade só recebe o HTML com o cookie assinado pela verificação.
        if(!tokenValido(slugBio[1],"bio",lerCookies(req.headers)[COOKIE_BIO],{ua:agenteBio,ip:ipBio})){
          res.writeHead(200,{...cabBloqueado,"Content-Security-Policy":CSP_VERIFICACAO});
          return res.end(req.method==="HEAD"?undefined:paginaVerificacao({pagina:slugBio[1],link:"bio",alvo:`/bio/_v/${slugBio[1]}`}));
        }
        const cab={"Cache-Control":"private, no-store","Vary":"Cookie, User-Agent","ETag":v.etag,"X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex,nofollow","Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; media-src 'self' https: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'none'"};
        if(req.headers["if-none-match"]===v.etag){res.writeHead(304,cab);return res.end();}
        res.writeHead(200,{"Content-Type":"text/html; charset=utf-8",...cab});
        return res.end(req.method==="HEAD"?undefined:v.html);
      }
      // O webhook usa HMAC sobre os bytes originais, independente dos cookies do navegador.
      if (caminho.startsWith("/api/zernio-webhook/")) {
        if (req.method !== "POST") return responder(res, 405, { erro: "Use POST." });
        const partes = caminho.split("/").filter(Boolean);
        const [, , id, accountId] = partes;
        if (partes.length !== 4 || !/^[0-9a-f-]{36}$/i.test(id || "") || !/^[a-zA-Z0-9_-]{1,120}$/.test(accountId || "")) return responder(res, 404, { erro: "Destino inválido." });
        const raw = await lerCorpo(req, 256 * 1024);
        const secret = createHmac("sha256", await integracoes.segredo()).update(`alertas-v1/${id}/${accountId}`).digest("hex");
        const assinatura = req.headers["x-zernio-signature"] || req.headers["x-late-signature"];
        if (!assinaturaWebhookValida(raw, assinatura, secret)) return responder(res, 401, { erro: "Assinatura inválida." });
        const ctx = await integracoes.contextoWebhook(id, accountId);
        try {
          const r = await notificacoes(ctx.estudio).receber(raw, assinatura);
          if(r.sincronizar)await ctx.estudio.sincronizar();
          if(r.conferir)await notificacoes(ctx.estudio).conferir();
          // O evento fica persistido antes da tentativa; falhas de push continuam na fila.
          await integracoes.commit(ctx);
          await notificacoes(ctx.estudio).entregar();
          await integracoes.commit(ctx);
          if (r.sincronizar || r.conferir) await avisarConta(ctx.owner, ctx.estudio, ctx, push);
          return responder(res, 200, r);
        } catch (e) { return responder(res, e.status === 409 ? 503 : e.status || 503, { erro: e.message }); }
        finally { if (ctx.cloud) await fs.rm(ctx.raiz, { recursive: true, force: true }); }
      }
      if(caminho.startsWith('/api/webhooks/revolut/')){
        if(req.method!=='POST')return responder(res,405,{erro:'Use POST.'});
        const partes=caminho.split('/').filter(Boolean);if(partes.length!==4)return responder(res,404,{erro:'Destino inválido.'});
        try{const bruto=await lerCorpo(req,32768),r=await pagamentos.webhookRevolut(partes[3],bruto,req.headers);await telegram.webhookRevolut(partes[3],JSON.parse(bruto.toString('utf8')),process.env.SITE_URL||('https://'+req.headers.host));return responder(res,200,r);}
        catch(e){return responder(res,e.status>=400&&e.status<600?e.status:503,{erro:e.message||'Evento não processado.'});}
      }
      if(caminho.startsWith('/api/webhooks/stripe/')){
        if(req.method!=='POST')return responder(res,405,{erro:'Use POST.'});
        const partes=caminho.split('/').filter(Boolean);if(partes.length!==4)return responder(res,404,{erro:'Destino inválido.'});
        // Corpo bruto: a assinatura Stripe-Signature é calculada sobre os bytes exatos recebidos.
        try{return responder(res,200,await pagamentos.webhookStripe(partes[3],await lerCorpo(req,512*1024),req.headers));}
        catch(e){return responder(res,e.status>=400&&e.status<600?e.status:503,{erro:e.status?e.message:'Evento não processado.'});}
      }
      if(caminho.startsWith('/api/webhooks/savagepay/')){
        if(req.method!=='POST')return responder(res,405,{erro:'Use POST.'});
        const partes=caminho.split('/').filter(Boolean);if(partes.length!==5)return responder(res,404,{erro:'Destino inválido.'});
        let body;try{body=JSON.parse((await lerCorpo(req,65536)).toString('utf8'));}catch{return responder(res,400,{erro:'Evento inválido.'});}
        try{return responder(res,200,await pagamentos.webhookSavage(partes[3],partes[4],body));}
        catch(e){return responder(res,e.status>=400&&e.status<600?e.status:503,{erro:e.message||'Evento não processado.'});}
      }
      if(caminho.startsWith('/api/webhooks/hydrasms/')){
      if(req.method!=='POST')return responder(res,405,{erro:'Use POST.'});
      const partes=caminho.split('/').filter(Boolean),[,,,tipo,id,assinatura]=partes; // api/webhooks/hydrasms/<tipo>/<id>/<assinatura>
      if(partes.length!==6||!['pix','pedido'].includes(tipo))return responder(res,404,{erro:'Destino inválido.'});
      try{await lerCorpo(req,32768);return responder(res,200,await hydraCarteira[tipo==='pix'?'webhookRecarga':'webhookPedido'](id,assinatura));}
      catch(e){return responder(res,e.status>=400&&e.status<600?e.status:503,{erro:e.status?e.message:'Evento não processado.'});}
      }
      if(caminho.startsWith('/api/webhooks/nxgate/')){
        if(req.method!=='POST')return responder(res,405,{erro:'Use POST.'});
        const partes=caminho.split('/').filter(Boolean);if(partes.length!==5)return responder(res,404,{erro:'Destino inválido.'});
        let body;try{body=JSON.parse((await lerCorpo(req,32768)).toString('utf8'));}catch{return responder(res,400,{erro:'Evento inválido.'});}
        try{return responder(res,200,await pagamentos.webhook(partes[3],partes[4],body));}
        catch(e){return responder(res,e.status>=400&&e.status<600?e.status:503,{erro:e.message||'Evento não processado.'});}
      }
      if(caminho.startsWith('/api/webhooks/telegram/')){
        if(req.method!=='POST')return responder(res,405,{erro:'Use POST.'});
        const partes=caminho.split('/').filter(Boolean),pix=partes[3]==='pix',ids=pix?partes.slice(4):partes.slice(3);if(ids.length!==2||partes.length!==ids.length+3+(pix?1:0))return responder(res,404,{erro:'Destino inválido.'});
        let body;try{body=JSON.parse((await lerCorpo(req,65536)).toString('utf8'));}catch{return responder(res,400,{erro:'Evento inválido.'});}
        try{return responder(res,200,pix?await telegram.webhookPix(ids[0],ids[1],body,origemPagamentos(req)):await telegram.webhook(ids[0],ids[1],req.headers['x-telegram-bot-api-secret-token'],body,origemPagamentos(req)));}
        catch(e){return responder(res,e.status>=400&&e.status<600?e.status:503,{erro:e.message||'Evento não processado.'});}
      }
      if(caminho==='/api/telegram/cron'){
        if(!cronAutorizado(req))return responder(res,401,{erro:'Não autorizado.'});
        try{return responder(res,200,await telegram.processarPendentes(origemPagamentos(req)));}catch(e){return responder(res,e.status||503,{erro:e.message});}
      }
      if (caminho.startsWith("/api/") && await admin.ipBloqueado(ipDe(req))) return responder(res, 403, { erro: "Acesso bloqueado pelo administrador." });
      if (caminho === "/api/status") { if (!["GET", "HEAD"].includes(req.method)) return responder(res, 405, { erro: "Use GET." }); const sp = await admin.saudePublica(); return responder(res, sp.ok ? 200 : 503, sp); }
      if (caminho === "/api/dev/versao") {
        const host = String(req.headers.host || "").replace(/:\d+$/, "").toLowerCase();
        if (!["localhost", "127.0.0.1", "[::1]", "::1"].includes(host)) return responder(res, 404, { erro: "Não encontrado." });
        res.setHeader("Cache-Control", "no-store, private");
        return responder(res, 200, { v: await versaoDev() });
      }
      // Ativação e revalidação da extensão: vêm da própria extensão (sem cookie), autenticadas pela chave pessoal.
      if (caminho === "/api/extensao-licenca/ativar" || caminho === "/api/extensao-licenca/validar") {
        if (req.method !== "POST") return responder(res, 405, { erro: "Use POST." });
        const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
        try { return responder(res, 200, await licencas.verificar(await lerJSONCorpo(req), ip, { registrar: caminho.endsWith("/ativar") }).catch((e) => { if ([401, 403, 429].includes(e.status)) admin.registrar(e.status === 429 ? "licenca.bloqueada" : "licenca.invalida", ip, null, {}); throw e; })); }
        catch (e) { return responder(res, e.status || 503, { erro: e.message }); }
      }
      // Narrow signed handoff from the Companion. No cookie or caller-supplied owner.
      if(caminho==='/api/maturador-zernio/operar'){
        res.setHeader('Cache-Control','no-store, private');
        if(req.method!=='POST')return responder(res,405,{erro:'Use POST.'});
        try {const raw=await lerCorpo(req,12*1024);return responder(res,200,await maturadorZernio.operar(JSON.parse(raw.toString('utf8'))));}
        catch(e){return responder(res,e.status||503,{erro:e.status?e.message:'Não foi possível confirmar a etapa Zernio. Tente novamente pelo Hydra Scale.'});}
      }
      if (!origemOk(req, ref)) { admin.registrar("csrf.bloqueado", ipDe(req), null, { caminho: caminho.slice(0, 80) }); return responder(res, 403, { erro: "Pedido bloqueado: só a tela do estúdio pode fazer isso." }); }
      if (caminho === "/api/ranking-publico") {
        if (!["GET", "HEAD"].includes(req.method)) return responder(res, 405, { erro: "Use GET." });
        const per = ["dia", "semana", "mes"].includes(url.searchParams.get("periodo")) ? url.searchParams.get("periodo") : "semana", agora = Date.now(), em = (globalThis.__rankingPublico ||= new Map()), c = em.get(per);
        if (!c || agora - c.t > 60000) {
          const r = await userWorkspace.rankingFaturamento(per, agoraNoFuso("America/Sao_Paulo").slice(0, 10), null);
          em.set(per, { t: agora, dados: { periodo: per, dia: r.dia, rows: r.rows.slice(0, 50).map(({ posicao, nick, arroba, foto, centavos, origem }) => ({ posicao, nick, arroba, foto, centavos, origem })) } });
        }
        res.setHeader("Cache-Control", "public, max-age=30, s-maxage=60"); return responder(res, 200, em.get(per).dados);
      }
      if(caminho.startsWith("/api/bio-publica/")){
        if(req.method!=="POST")return responder(res,405,{erro:"Use POST."});
        const partes=caminho.split("/").filter(Boolean);if(partes.length!==4)return responder(res,404,{erro:"Destino inválido."});
        const hash=createHmac("sha256","limite-local-bio").update(String(req.headers["x-forwarded-for"]||req.socket.remoteAddress||"")).digest("hex"),minuto=Math.floor(Date.now()/60000),chaveLim=partes[3]==="eventos"?hash+"|ev":hash,lim=limitesBio.get(chaveLim)||{minuto,n:0};if(lim.minuto!==minuto){lim.minuto=minuto;lim.n=0;}if(++lim.n>(partes[3]==="eventos"?600:120))return responder(res,429,{erro:"Aguarde um momento antes de tentar novamente."});limitesBio.set(chaveLim,lim);if(limitesBio.size>5000)limitesBio.delete(limitesBio.keys().next().value);
        if(partes[3]==="mimo"){const min=Math.floor(Date.now()/60000),lm=limitesMimo.get(hash)||{min,n:0};if(lm.min!==min){lm.min=min;lm.n=0;}limitesMimo.set(hash,lm);if(++lm.n>8)return responder(res,429,{erro:"Aguarde um minuto para enviar outro mimo."});if(limitesMimo.size>5000)limitesMimo.clear();}
        const row=await paginaPublica(integracoes,partes[2]),raw=await lerCorpo(req,partes[3]==="mimo"?1200*1024:16*1024);let b;try{b=JSON.parse(raw.toString("utf8"));}catch{return responder(res,400,{erro:"Pedido inválido."});}
        if(partes[3]==="mimo")return responder(res,200,await mimos.criar(row,b,origemPagamentos(req)));
        if(partes[3]==="entrega")return responder(res,200,await bioEntrega.entregar(row,b));
        if(partes[3]==="area-login")return responder(res,200,await bioEntrega.login(row,b,ipDe(req)));
        if(partes[3]==="area")return responder(res,200,await bioEntrega.area(row,b));
        if(partes[3]==="compras")return responder(res,200,await pagamentos.comprasRecentes(row));
        if(partes[3]==="eventos"){const resultado=await bioGrowth.eventos(row,b);if(row.config.rastreamento?.ativo!==false)await bioRegions.registrar(row,b.visitante,regiaoRequisicao(req.headers)).catch(()=>{});return responder(res,200,resultado);}
        if(partes[3]==="lead")return responder(res,200,await bioGrowth.lead(row,b));
        if(partes[3]==="upsell"||partes[3]==="downsell"){const corpo={...b,oferta:partes[3]},pagina=paginaDaCobranca(row,corpo);if(pagina.config.pagamento?.provedor==='nxgate')return responder(res,200,await pagamentos.criarNaPagina(pagina,corpo,origemPagamentos(req)));}
        if(partes[3]==="oferta"){const corpo={...b,oferta:true},pagina=paginaDaCobranca(row,corpo);if(pagina.config.pagamento?.provedor==='nxgate')return responder(res,200,await pagamentos.criarNaPagina(pagina,corpo,origemPagamentos(req)));}
        if(partes[3]==="pagamento")return responder(res,200,await pagamentos.criarNaPagina(paginaDaCobranca(row,b),b,origemPagamentos(req)));
        if(partes[3]==="pagamento-status")return responder(res,200,await pagamentos.statusNaPagina(row,b));
        // Checkout: o servidor decide pelo plano publicado (Pix real no gateway do plano ou redirecionamento HTTPS); nunca recebe cartão.
        if(partes[3]==="checkout")return responder(res,200,await sessaoCheckout({pagina:row,corpo:b,pagamentos,origem:origemPagamentos(req)}));
        if(partes[3]==="oferta")return responder(res,200,bioGrowth.cupom(row));
        return responder(res,404,{erro:"Ação não encontrada."});
      }
      if(caminho==="/api/importacao-perfil/kit" && ["GET","HEAD"].includes(req.method)){const bytes=await gerarKitPerfil();res.writeHead(200,{"Content-Type":"application/zip","Content-Disposition":"attachment; filename=HydraScale-Importador-Perfil.zip","Cache-Control":"no-store"});return res.end(req.method==="HEAD"?undefined:bytes);}
      if (caminho === "/api/extensao-story/versao") {
        if (!["GET", "HEAD"].includes(req.method)) return responder(res, 405, { erro: "Use GET." });
        const v = await versaoExtensaoStory();
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" });
        return res.end(req.method === "HEAD" ? undefined : JSON.stringify(v));
      }
      // Manifesto de update do Chrome (update_url do manifest). Sem CRX assinado
      // publicado, ele responde "nenhuma atualização": a atualização real é feita
      // pela página atualizar.html (pasta da extensão) ou pelo ZIP manual.
      if (caminho === "/api/extensao-story/update.xml") {
        if (!["GET", "HEAD"].includes(req.method)) return responder(res, 405, { erro: "Use GET." });
        const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<gupdate xmlns="http://www.google.com/update2/response" protocol="2.0"></gupdate>\n';
        res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        return res.end(req.method === "HEAD" ? undefined : xml);
      }
      if (caminho === "/api/extensao-story/download" || /^\/(?:extensao-story(?:-teste-\d+\.\d+\.\d+)?|(?:HydraScale|Foxpriv|Seu-Estudio)-Story-Companion-\d+\.\d+\.\d+)\.zip$/.test(caminho)) {
        if (!["GET", "HEAD"].includes(req.method)) return responder(res, 405, { erro: "Use GET para baixar a extensão." });
        const pacote = await gerarExtensaoStory();
        res.writeHead(200, { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${pacote.nome}"`, "Content-Length": pacote.bytes.length, "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" });
        return res.end(req.method === "HEAD" ? undefined : pacote.bytes);
      }
      if(caminho==="/api/notificacoes/vendas/cron"){
        if(req.method!=="GET"&&req.method!=="POST")return responder(res,405,{erro:"Método inválido."});
        if(!cronAutorizado(req))return responder(res,401,{erro:"Não autorizado."});
        return responder(res,200,await vendasPush.cron());
      }
      if (caminho === "/api/cron/views") {
        if (!cronAutorizado(req)) return responder(res, 401, { erro: "Não autorizado." });
        return responder(res, 200, await push.cron());
      }
      if (caminho === "/api/manutencao/limpar-deploys") {
        if (!cronAutorizado(req)) return responder(res, 401, { erro: "Não autorizado." });
        return responder(res, 200, await limparDeploysAntigos({ seco: url.searchParams.get("seco") === "1", limite: Number(url.searchParams.get("limite")) || 40 }));
      }
      if (caminho === "/api/cron") {
        if (!cronAutorizado(req)) return responder(res, 401, { erro: "Não autorizado." });
        // ?indice=1: só grava a agenda de cada conta no índice que o pg_cron lê (rápido; sem sincronizar nada).
        if (url.searchParams.get("indice") === "1") {
          let indexadas = 0, falhas = 0; const prazo = Date.now() + 50_000;
          for await (const ctx of integracoes.todosContextos()) {
            try { if (Date.now() < prazo) { await integracoes.commit(ctx, { agenda: true }); indexadas++; } }
            catch { falhas++; }
            finally { if (ctx.cloud) await fs.rm(ctx.raiz, { recursive: true, force: true }); }
            if (Date.now() >= prazo) break;
          }
          return responder(res, 200, { indexadas, falhas, completo: Date.now() < prazo });
        }
        // ?pendentes=1 (GitHub Actions, de hora em hora): só contas com pendência no índice; o cron diário da Vercel confere todas.
        const resultado = await atualizarContextos({ soPendentes: url.searchParams.get("pendentes") === "1" }); resultado.admin = await admin.verificarAlertas().catch((e) => ({ erro: e.message })); try { resultado.telegram = await telegram.processarPendentes(origemPagamentos(req)); } catch (e) { resultado.telegram = { erro: e.message }; } try { resultado.deploys = await limparDeploysAntigos(); } catch (e) { resultado.deploys = { erro: e.message }; } return responder(res, 200, resultado);
      }
      if (await instagramRoutes(req, res, url)) return;

      if (caminho.startsWith("/api/")) {
        const m = req.method;
        const seg = caminho.split("/").filter(Boolean).slice(1); // sem "api"

        if (seg[0] === "meta") return responder(res, 410, { error: "instagram_login_replaced_facebook_login" });
        // Na nuvem não existe a pasta "postar": responde já, sem login nem abrir o workspace (não expõe nada).
        if (seg[0] === "postar" && seg.length === 1 && integracoes.cloud && (m === "GET" || m === "POST")) return responder(res, 200, m === "GET" ? { agora: Date.now(), novos: [], nuvem: true } : { novos: [], nuvem: true });
        if (m === "GET" && seg[0] === "supabase") {
          if (!supabase) return responder(res, 200, { conectado: false, motivo: "Faltam SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY no .env.local." });
          const { error } = await supabase.from("_estudio_ping").select("*").limit(1);
          return responder(res, 200, { conectado: !error, tabelaPing: "_estudio_ping", detalhe: error ? error.message : "ok" });
        }

        if (seg[0] === "videos-locais") {
          const bearer = String(req.headers.authorization || "").replace(/^Bearer /, "");
          const user = bearer ? lerVinculo(bearer, videoLibrary.secret || "") : await usuarioDaRequisicao(req, res);
          if (!user) return responder(res, 401, {erro:"Entre na sua conta ou baixe um novo kit para renovar o vínculo."});
          if (!bearer && ehRestrito(user)) return responder(res, 403, {erro:MENSAGEM_RESTRITO, codigo:"restrito"});
          if (m === "GET" && seg[1] === "kit" && !bearer) {
            await videoLibrary.pronta();
            const origin = process.env.SITE_URL || ((process.env.VERCEL === "1" ? "https://" : "http://") + req.headers.host);
            const zip = await gerarKit({url:origin,token:emitirVinculo(user.id,videoLibrary.secret)});
            res.writeHead(200,{"Content-Type":"application/zip","Content-Disposition":"attachment; filename=HydraScale-Edicao.zip","Cache-Control":"no-store"});return res.end(zip);
          }
          if (m === "GET" && !seg[1]) { const offset=Number(url.searchParams.get("offset"))||0; if(!Number.isSafeInteger(offset)||offset<0)return responder(res,400,{erro:"Página inválida."}); return responder(res,200,await videoLibrary.listar(user.id,offset)); }
          if (m === "POST" && seg[1] === "upload") return responder(res,200,await videoLibrary.upload(user.id,await lerJSONCorpo(req)));
          return responder(res,404,{erro:"Ação de vídeo desconhecida."});
        }

        // Camuflagem dos vídeos da Biblioteca: recebe o arquivo cru no corpo e devolve o MP4 recodificado.
        if (seg[0] === "midia" && seg[1] === "camuflar") {
          if (m !== "POST") return responder(res, 405, { erro: "Use POST." });
          const user = await usuarioDaRequisicao(req, res);
          if (!user) return responder(res, 401, { erro: "Entre na sua conta para camuflar os vídeos." });
          if (ehRestrito(user)) return responder(res, 403, { erro: MENSAGEM_RESTRITO, codigo: "restrito" });
          return camuflarRequisicao(req, res, { nivel: url.searchParams.get("nivel") || "leve", nome: url.searchParams.get("nome") || "video" });
        }
        // Cloacker: imagem, áudio, vídeo e vídeo visual. Toda rota confere o dono do job.
        if (seg[0] === "cloacker") {
          res.setHeader("Cache-Control", "no-store, private");
          // O Cloacker depende de FFmpeg e disco gravável: na Vercel a aba conecta no
          // programa Cloacker que a pessoa abre na própria máquina (mesmo motor).
          if (process.env.VERCEL === "1") {
            if (m === "GET" && seg[1] === "painel" && !seg[2]) {
              return responder(res, 200, {
                modo: "portatil",
                download: "/Cloacker-Portable.zip",
                tamanhoMb: 85.7,
                tamanho: "Windows 10/11, 64 bits",
                passos: [
                  "Baixe o pacote uma vez e extraia o ZIP (não execute de dentro dele).",
                  "Dê dois cliques em Cloacker.cmd e deixe a janela preta aberta.",
                  "Volte para esta aba: ela conecta sozinha e passa a processar aí.",
                ],
              });
            }
            return responder(res, 503, { erro: "Este recurso roda no programa Cloacker na sua máquina.", codigo: "CLOACKER_PONTE" });
          }
          const protegido = process.env.VERCEL === "1" || supabaseDisponivel();
          const conta = protegido ? await usuarioDaRequisicao(req, res) : usuarioLocal();
          if (!conta) return responder(res, 401, { erro: "Entre na sua conta para usar o Cloacker." });
          if (ehRestrito(conta)) return responder(res, 403, { erro: MENSAGEM_RESTRITO, codigo: "restrito" });
          try {
            if (m === "GET" && seg[1] === "painel" && !seg[2]) return responder(res, 200, await cloacker.painel(conta.id));
            if (m === "POST" && seg[1] === "arquivo" && !seg[2]) return responder(res, 200, await cloacker.criarArquivo(conta.id, req, { nome: url.searchParams.get("nome") || "arquivo" }));
            if (m === "POST" && seg[1] === "jobs" && !seg[2]) return responder(res, 200, await cloacker.criarJob(conta.id, await lerJSONCorpo(req, 128 * 1024)));
            if (m === "GET" && seg[1] === "jobs" && !seg[2]) return responder(res, 200, { jobs: await cloacker.listar(conta.id) });
            if (m === "GET" && seg[1] === "jobs" && seg[2]) return responder(res, 200, await cloacker.status(conta.id, seg[2]));
            if (m === "GET" && seg[1] === "download" && seg[2]) {
              const arquivo = await cloacker.arquivoSaida(conta.id, seg[2]);
              const st = await fs.stat(arquivo.arquivo);
              const embutido = url.searchParams.get("inline") === "1";
              res.writeHead(200, {
                "Content-Type": arquivo.mime, "Content-Length": st.size,
                ...(embutido ? { "Content-Disposition": "inline" } : { "Content-Disposition": disposicaoDownload(arquivo.nome) }),
                "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff",
              });
              return createReadStream(arquivo.arquivo).pipe(res);
            }
            if (m === "DELETE" && seg[1] === "jobs" && seg[2]) return responder(res, 200, await cloacker.excluir(conta.id, seg[2]));
            if (m === "POST" && seg[1] === "creditos" && !seg[2]) {
              if (!admin.ehAdmin(conta.email)) return responder(res, 403, { erro: "Só o administrador adiciona créditos." });
              return responder(res, 200, await cloacker.adicionarCreditos(conta.id, (await lerJSONCorpo(req)).valor));
            }
            return responder(res, 404, { erro: "Rota do Cloacker não encontrada." });
          } catch (e) {
            return responder(res, e.status || 500, { erro: e.status ? e.message : "Não foi possível concluir esta ação.", codigo: e.codigo || "CLOACKER" });
          }
        }
        // ---------- Login de usuários (Supabase Auth) ----------
        if (seg[0] === "auth") {
          if (m === "GET" && seg[1] === "estado") {
            const usuario = await usuarioDaRequisicao(req, res);
            const faltando = [];
            if (!(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL)) faltando.push("NEXT_PUBLIC_SUPABASE_URL");
            if (!(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY)) faltando.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
            if (!(process.env.ESTUDIO_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)) faltando.push("ESTUDIO_SUPABASE_SERVICE_ROLE_KEY (ou SUPABASE_SECRET_KEY)");
            const chaveCriptografia = process.env.ZERNIO_TOKEN_ENCRYPTION_KEY || process.env.INSTAGRAM_TOKEN_ENCRYPTION_KEY;
            if (!chaveCriptografia || chaveCriptografia.length < 32) faltando.push("ZERNIO_TOKEN_ENCRYPTION_KEY (32+ caracteres)");
            return responder(res, 200, {
              supabase: !!supabaseDisponivel(),
              precisaConfigurar: process.env.VERCEL === "1" && (!supabaseDisponivel() || faltando.length > 0),
              faltando: process.env.VERCEL === "1" ? faltando : [],
              logado: !!usuario, metaLogin: supabaseDisponivel() && process.env.ESTUDIO_META_LOGIN === "1", turnstile: turnstileSiteKey(), manutencao: await admin.manutencaoPara(usuario).catch(() => null), admin: !!usuario && admin.ehAdmin(usuario.email), bloqueio: usuario ? await admin.situacao(usuario).then((s) => (s.status === "aprovado" ? null : { status: s.status, motivo: s.motivo })).catch(() => null) : null,
              modo:modoUsuario(usuario || (!supabaseDisponivel() ? usuarioLocal() : null)),
              cloackerLocal: process.env.VERCEL === "1",
              usuario: usuario ? { id: usuario.id, email: usuario.email, nome: usuario.user_metadata?.nome || "",modo:modoUsuario(usuario),restrito:ehRestrito(usuario), provedores: [usuario.app_metadata?.provider, ...(usuario.app_metadata?.providers || [])].filter((v, i, a) => v && a.indexOf(v) === i) } : null,
            });
          }
          if (m === "POST" && seg[1] === "cadastrar" && supabaseDisponivel() && process.env.ESTUDIO_CADASTRO_ABERTO !== "1") {
            // Organização fechada: contas só nascem por convite ou pelo administrador.
            return responder(res, 403, { erro: "O Hydra Scale é uma organização fechada. Não aceitamos criação de contas: o acesso é apenas por convite." });
          }
          if (m === "POST" && seg[1] === "cadastrar") {
            const b = await lerJSONCorpo(req);
            if (supabaseDisponivel()) {
              if (b.termos !== true) return responder(res, 400, { erro: "Aceite os Termos de Uso e a Política de Privacidade para criar a conta." });
              const cap = await verificarTurnstile(b.turnstile, ipDe(req));
              if (!cap.ok) { admin.registrar("captcha.falha", ipDe(req), null, {}); return responder(res, 400, { erro: cap.indisponivel ? "Não consegui validar o captcha agora. Tente de novo." : "Não conseguimos confirmar que você é uma pessoa. Tente de novo." }); }
            }
            const r = await cadastrarUsuario(b.email, b.senha, b.nome);
            r.aprovacao = await admin.aoCadastrar(r.id, r.email, ipDe(req), b.termos === true, b.instagram).catch(() => "aprovado");
            return responder(res, 201, r);
          }
          if (m === "POST" && seg[1] === "entrar") {
            const b = await lerJSONCorpo(req);
            if (await admin.loginBloqueado(ipDe(req))) return responder(res, 429, { erro: "Muitas tentativas de entrada. Aguarde alguns minutos e tente de novo." });
            let r; try { r = await entrarUsuario(b.email, b.senha); } catch (e) { admin.loginFalhou(ipDe(req), b.email); throw e; }
            if (r.token) {
              await registrarEvento(r.id, "sessao.criada", {});
              res.setHeader("Set-Cookie", cookiesAoEntrar(req, r.token, r.refresh, b.manterConectado === true));
            }
            return responder(res, 200, { ok: true, id: r.id, email: r.email, precisaConfirmar: false });
          }
          if (m === "POST" && seg[1] === "convite") {
            const b = await lerJSONCorpo(req);
            const r = await finalizarConvite({ tokenHash: b.token_hash, tipo: b.tipo, senha: b.senha, nome: b.nome });
            res.setHeader("Set-Cookie", cookiesAoEntrar(req, r.token, r.refresh, true));
            return responder(res, 200, { ok: true, id: r.id, email: r.email });
          }
          if (m === "GET" && seg[1] === "meta" && seg.length === 2) {
            if (!supabaseDisponivel() || process.env.ESTUDIO_META_LOGIN !== "1") return responder(res, 503, { erro: "O login com Meta ainda não está ativado neste estúdio." });
            const base = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
            return responder(res, 200, { url: urlLoginMeta({ supabaseUrl: base, redirectTo: origemTela(req) + "/entrar-meta.html" }) });
          }
          if (m === "POST" && seg[1] === "meta" && seg[2] === "sessao") {
            if (!supabaseDisponivel() || process.env.ESTUDIO_META_LOGIN !== "1") return responder(res, 503, { erro: "O login com Meta ainda não está ativado neste estúdio." });
            const b = await lerJSONCorpo(req);
            if (await admin.loginBloqueado(ipDe(req))) return responder(res, 429, { erro: "Muitas tentativas de entrada. Aguarde alguns minutos e tente de novo." });
            const acesso = String(b.access_token || ""), usuario = acesso ? await usuarioDoToken(acesso) : null;
            const controle = usuario ? await admin.d.controle(usuario.id).catch(() => null) : null;
            const plano = planoSessaoMeta({ usuario, controle, termos: b.termos });
            if (plano.acao === "recusar") { admin.loginFalhou(ipDe(req), "meta"); if (plano.sair) await sairUsuario(acesso); return responder(res, 401, { erro: plano.erro }); }
            if (plano.acao === "pedir-termos") return responder(res, 200, { precisaTermos: true });
            const aprovacao = plano.nova ? await admin.aoCadastrar(usuario.id, usuario.email, ipDe(req), true).catch(() => "aprovado") : undefined;
            await registrarEvento(usuario.id, "sessao.criada", { via: "meta" });
            res.setHeader("Set-Cookie", cookiesAoEntrar(req, acesso, String(b.refresh_token || ""), true));
            return responder(res, 200, { ok: true, email: usuario.email, ...(aprovacao ? { aprovacao } : {}) });
          }          if (m === "POST" && seg[1] === "sair") {
            const t = tokenDaRequisicao(req);
            await sairUsuario(t);
            res.setHeader("Set-Cookie", cookiesAoSair(req));
            return responder(res, 200, { ok: true });
          }
          if (m === "GET" && seg[1] === "eventos") {
            const usuario = await usuarioDaRequisicao(req, res);
            if (!usuario) return responder(res, 401, { erro: "Entre com a sua conta pra ver os eventos." });
            if (ehRestrito(usuario)) return responder(res, 403, { erro: MENSAGEM_RESTRITO, codigo: "restrito" });
            const eventos = await listarEventos(usuario.id, {
              limite: Number(url.searchParams.get("limite")) || 100,
              tipo: url.searchParams.get("tipo") || null,
            });
            return responder(res, 200, { eventos });
          }
          if (m === "GET" && seg[1] === "conexao") {
            const usuario = await usuarioDaRequisicao(req, res);
            if (!usuario) return responder(res, 401, { erro: "Entre com a sua conta." });
            if (ehRestrito(usuario)) return responder(res, 403, { erro: MENSAGEM_RESTRITO, codigo: "restrito" });
            return responder(res, 200, { conexao: await lerConexaoZernio(usuario.id) });
          }
          // grava o espelho da conexão Zernio do usuário logado
          if (m === "POST" && seg[1] === "registrar-zernio") {
            const usuario = await usuarioDaRequisicao(req, res);
            if (!usuario) return responder(res, 401, { erro: "Entre com a sua conta pra registrar a conexão." });
            // As integrações agora pertencem ao usuário e são persistidas pelo gerenciador.
            return responder(res, 200, { ok: true });
          }
        }
        if (seg[0] !== "auth" && seg[0] !== "meta") {
          const protegido = process.env.VERCEL === "1" || supabaseDisponivel();
          const user = protegido ? await usuarioDaRequisicao(req, res) : usuarioLocal();
          if (!user) return responder(res, 401, { erro: "Entre na sua conta do Estúdio." });
          contextoHTTP.getStore().owner=user.id;
          if (protegido && seg[0] !== "minha-conta") { try { await admin.checar(user, ipDe(req)); } catch (e) { return responder(res, e.status || 403, { erro: e.message, codigo: e.codigo }); } }
          if (protegido && ehRestrito(user)) {
            try { await admin.rastrearAcesso(user, ipDe(req), req.headers["user-agent"]); } catch (e) { return responder(res, e.status || 403, { erro: e.message, codigo: e.codigo }); }
            if (!rotaPermitida(seg, m)) { admin.registrar("acesso.negado", ipDe(req), user.id, { caminho: caminho.slice(0, 80) }); return responder(res, 403, { erro: MENSAGEM_RESTRITO, codigo: "restrito" }); }
          }
          if(seg[0]==="notificacoes"&&seg[1]==="vendas"){
            if(m==="GET"&&!seg[2])return responder(res,200,await vendasPush.status(user.id));
            if(m==="PATCH"&&!seg[2])return responder(res,200,await vendasPush.salvar(user.id,await lerJSONCorpo(req)));
            if(["POST","DELETE"].includes(m)&&seg[2]==="dispositivo")return responder(res,200,await vendasPush.assinar(user.id,(await lerJSONCorpo(req)).subscription,m==="DELETE"));
            if(m==="POST"&&seg[2]==="processar")return responder(res,200,{...await vendasPush.entregar(user.id),fila:await vendasPush.store.contagem(user.id)});
            if(m==="POST"&&seg[2]==="reenviar")return responder(res,200,await vendasPush.reenviar(user.id));if(m==="POST"&&seg[2]==="teste"){const t=await lerJSONCorpo(req).catch(()=>({})),atraso=Math.max(0,Math.min(20,Number(t?.atraso)||0));if(atraso)await new Promise(r=>setTimeout(r,atraso*1000));return responder(res,200,await vendasPush.testar(user.id));}
            return responder(res,404,{erro:"Ação de aviso de venda inválida."});
          }
          if(seg[0]==="tg"){
            // Clonador de Telegram: sessao por dono, roda no servidor (painel web/celular).
            // Na Vercel a função é encerrada e o disco não persiste: a sessão e a fila se perderiam. Lá, só o programa local.
            if(process.env.VERCEL) return responder(res,503,{erro:"No site, o Clonador usa o programa local. Abra o programa no seu computador."});
            const tg=await clonadorDo(user.id);
            const corpo = ["POST","PUT","PATCH","DELETE"].includes(m) ? await lerJSONCorpo(req, 2*1024*1024).catch(()=> ({})) : {};
            if(m==="GET"&&seg[1]==="status") return responder(res,200,await tg.status());
            if(m==="GET"&&seg[1]==="ponte") return responder(res,200,{ok:true,conectado:!!(await tg.status()).conectado});
            if(m==="GET"&&seg[1]==="dialogs") return responder(res,200,{dialogs:await tg.listarDialogs(url.searchParams.get("forcar")==="1")});
            if(m==="POST"&&seg[1]==="login") return responder(res,200,await tg.iniciarLogin(corpo));
            if(m==="POST"&&seg[1]==="login"&&seg[2]&&seg[3]==="codigo") return responder(res,200,await tg.confirmarLogin({loginId:seg[2],...corpo}));
            if(m==="POST"&&seg[1]==="qr") return responder(res,200,await tg.iniciarQr(corpo));
            if(m==="GET"&&seg[1]==="qr") return responder(res,200,await tg.estadoQr());
            if(m==="POST"&&seg[1]==="sair") return responder(res,200,await tg.sair());
            if(m==="POST"&&seg[1]==="analisar") return responder(res,200,await tg.analisar(corpo));
            if(m==="POST"&&seg[1]==="jobs") return responder(res,200,await tg.criarJob(corpo));
            if(m==="GET"&&seg[1]==="jobs"&&seg[2]) return responder(res,200,tg.verJob(seg[2]));
            if(m==="DELETE"&&seg[1]==="jobs"&&seg[2]) return responder(res,200,tg.pararJob(seg[2]));
            if(m==="GET"&&seg[1]==="jobs") return responder(res,200,{jobs:tg.listaJobs()});
            if(m==="POST"&&seg[1]==="exportar") return responder(res,200,await tg.exportarMidias(corpo));
            if(m==="GET"&&seg[1]==="exportacoes"&&seg[2]){
              const arquivo=tg.caminhoExportacao(seg[2]); return transmitirMidia(req,res,arquivo,{nomeDownload:seg[2],inline:false});
            }
            if(m==="POST"&&seg[1]==="membros") return responder(res,200,await tg.extrairMembros(corpo));
            if(m==="GET"&&seg[1]==="regras") return responder(res,200,{regras:tg.estado.regras||[]});
            if(m==="POST"&&seg[1]==="regras") return responder(res,200,await tg.salvarRegra(corpo));
            if(m==="DELETE"&&seg[1]==="regras"&&seg[2]) return responder(res,200,await tg.removerRegra(seg[2]));
            if(m==="POST"&&seg[1]==="regras"&&seg[2]&&seg[3]==="teste") return responder(res,200,await tg.testarRegra(seg[2]));
            if(m==="POST"&&seg[1]==="regras"&&seg[2]&&seg[3]==="reset") return responder(res,200,await tg.resetarFalhas(seg[2]));
            if(m==="POST"&&seg[1]==="regras"&&seg[2]&&seg[3]==="historico") return responder(res,200,await tg.historicoRegra(seg[2],corpo));
            if(m==="PUT"&&seg[1]==="delays") return responder(res,200,await tg.definirDelays(corpo));
            if(m==="DELETE"&&seg[1]==="eventos") return responder(res,200,await tg.limparEventos());
            if(m==="GET"&&seg[1]==="bots") return responder(res,200,{bots:await tg.listarBots()});
            if(m==="GET"&&seg[1]==="bots-criados") return responder(res,200,{bots:tg.listaBotsCriados()});
            if(m==="POST"&&seg[1]==="botfather") return responder(res,200,await tg.criarBotBotFather(corpo));
            if(m==="GET"&&seg[1]==="botfather") return responder(res,200,{mensagens:await tg.conversaBotFather(Number(url.searchParams.get("limite")||20))});
            if(m==="POST"&&seg[1]==="bot-foto") return responder(res,200,await tg.trocarFotoBot(corpo));
            if(m==="POST"&&seg[1]==="bot-grupo") return responder(res,200,await tg.criarGrupoDoBot(corpo));
            if(m==="POST"&&seg[1]==="perfil") return responder(res,200,await tg.perfilDoZip(corpo));
            if(m==="POST"&&seg[1]==="perfil-bot") return responder(res,200,await tg.perfilDoBot(corpo));
            if(m==="GET"&&seg[1]==="perfis"&&seg[2]) return transmitirMidia(req,res,tg.caminhoPerfil(seg[2]),{inline:true});
            if(m==="POST"&&seg[1]==="miniatura"){
              const r=await tg.miniatura(corpo); res.writeHead(200,{"Content-Type":r.mime||"image/jpeg","Cache-Control":"private, max-age=120"}); return res.end(r.bytes);
            }
            if(m==="POST"&&seg[1]==="canais") return responder(res,200,await tg.criarCanal(corpo));
            if(m==="POST"&&seg[1]==="funis") return responder(res,200,await tg.capturarFunil(corpo));
            if(m==="GET"&&seg[1]==="funis"&&seg[2]) return responder(res,200,{funil:await tg.funilDoDisco(seg[2])});
            if(m==="DELETE"&&seg[1]==="funis"&&seg[2]) return responder(res,200,await tg.apagarFunil(seg[2]));
            if(m==="GET"&&seg[1]==="funis") return responder(res,200,{funis:tg.estado.funis||[]});
            if(m==="GET"&&seg[1]==="funil-midia"&&seg[2]) return transmitirMidia(req,res,tg.caminhoFunilMidia(seg[2]),{inline:true});
            if(m==="POST"&&seg[1]==="funil-percorrer") return responder(res,200,await tg.iniciarPercorrerFunil(corpo));
            return responder(res,404,{erro:"Rota do clonador Telegram nao encontrada."});
          }          if(seg[0]==='machine-studio'){
            res.setHeader('Cache-Control','no-store, private');
            if(m==='GET'&&seg[1]==='config')return responder(res,200,await falStudio.configPublica());
            if(m==='PUT'&&seg[1]==='config'){if(!admin.ehAdmin(user.email)){admin.registrar('admin.tentativa',ipDe(req),user.id,{caminho:'machine-studio/config'});return responder(res,403,{erro:'Só o administrador configura o Machine Studio.'});}return responder(res,200,await falStudio.salvarConfig(user.email,await lerJSONCorpo(req)));}
            if(m==='POST'&&seg[1]==='run'){const b=await lerJSONCorpo(req,48*1024*1024);return responder(res,200,await falStudio.rodar(b.workflow,b));}
            if(m==='POST'&&(seg[1]==='wan'||seg[1]==='upload')){   // Wan 3.0 cobra por segundo na conta do fal: só o administrador envia e gera.
              if(!admin.ehAdmin(user.email))return responder(res,403,{erro:'Só o administrador gera com a Wan 3.0.'});
              const b=await lerJSONCorpo(req);return responder(res,200,await (seg[1]==='wan'?rodarWan:prepararUploadFal)(falStudio,b));
            }
            if(m==='POST'&&seg[1]==='status')return responder(res,200,await falStudio.status((await lerJSONCorpo(req)).statusUrl));
            if(m==='POST'&&seg[1]==='resultado')return responder(res,200,await falStudio.resultado((await lerJSONCorpo(req)).responseUrl));
            return responder(res,404,{erro:'Rota do Machine Studio não encontrada.'});
          }
          if(m==='POST'&&seg[0]==='maturador-zernio'&&seg[1]==='preparar'){
            res.setHeader('Cache-Control','no-store, private');
            const b=await lerJSONCorpo(req);await emailPool.verificar(user.id,b.contas?.map(c=>c.email));
            return responder(res,200,await maturadorZernio.emitir(user.id,b.contas));
          }
          if(seg[0]==='email-pool'){
            res.setHeader('Cache-Control','no-store, private');
            if(m==='GET'&&seg.length===1)return responder(res,200,await emailPool.listar(user.id));
            if(m==='POST'&&seg[1]==='reservar')return responder(res,200,await emailPool.reservar(user.id,(await lerJSONCorpo(req)).quantidade));
            if(m==='POST'&&seg[1]==='devolver')return responder(res,200,await emailPool.devolver(user.id,(await lerJSONCorpo(req)).ids));
            if(m==='POST'&&seg[1]==='descartar')return responder(res,200,await emailPool.descartar(user.id,(await lerJSONCorpo(req)).ids));
            if(m==='POST'&&seg[1]==='credenciais')return responder(res,200,await emailPool.credenciais(user.id,(await lerJSONCorpo(req)).ids));
            if(m==='POST'&&seg[1]==='verificar')return responder(res,200,await emailPool.verificar(user.id,(await lerJSONCorpo(req)).emails));
            if(m==='POST'&&seg[1]==='confirmar')return responder(res,200,await emailPool.confirmar(user.id,await lerJSONCorpo(req)));
            if(m==='POST'&&seg[1]==='importar'){if(!admin.ehAdmin(user.email))return responder(res,403,{erro:'Só o administrador pode abastecer o pool.'});return responder(res,200,await emailPool.importar((await lerJSONCorpo(req)).contas));}
            return responder(res,404,{erro:'Rota não encontrada.'});
          }
          if(seg[0]==='dashboard'){
            if(m==='GET'&&seg[1]==='contas')return responder(res,200,await painelContas(integracoes,user.id,principal));
            if(m==='POST'&&seg[1]==='arquivo')return responder(res,200,await arquivoDashboard(integracoes,user.id,principal,await lerJSONCorpo(req,8*1024),new Date(),userWorkspace));
            if(m==='POST'&&seg[1]==='marcos')return responder(res,200,await push.marcos(user.id,principal));
            if(m==='POST'&&seg[1]==='conta')return responder(res,200,await dashboardConta(integracoes,user.id,principal,await lerJSONCorpo(req),new Date(),userWorkspace));
            return responder(res,404,{erro:'Rota não encontrada.'});
          }
          if(seg[0]==='biblioteca'){
            if(m==='GET'&&seg[1]==='armazenamento'){
              const ctx=await integracoes.contexto(user.id,url.searchParams.get('integracao'),url.searchParams.get('conta'),estudio);
              try{const cfg=await ctx.estudio.config(),cli=ctx.estudio.cliente(cfg);if(cfg.linha!=='instagram')return responder(res,200,{ok:true,provedor:cfg.linha});await cli.credentials('instagram_business_content_publish');await cli.bucket();return responder(res,200,{ok:true,provedor:'instagram',armazenamento:'pronto'});}
              finally{if(ctx.cloud&&ctx.raiz)await fs.rm(ctx.raiz,{recursive:true,force:true});}
            }
            res.setHeader('Cache-Control','no-store, private');
            if(seg[1]==='campanhas'&&seg[3]==='limite-diario'&&seg.length===4&&['GET','POST'].includes(m)){
              const b=m==='POST'?await lerJSONCorpo(req,4096):null;
              const r=await contentLibrary.diario(user.id,seg[2],b,async(c,destino,salvar)=>{
                const [integracao,conta]=destino.split('/'),ctx=await integracoes.contexto(user.id,integracao,conta,estudio);
                try{
                  const emitida=Date.parse(ctx.criadoEm||''),idadeMs=Number.isFinite(emitida)?Date.now()-emitida:undefined;
                  if(!b){const cfg=await ctx.estudio.config();return resumoLimiteDiario(c,destino,await ctx.estudio.itens.listar(),{fuso:cfg.fuso,idadeMs});}
                  return await ajustarLimiteDiario(ctx.estudio,c,destino,b,{salvar,checkpoint:()=>integracoes.commit(ctx,{agenda:true}),idadeMs});
                }finally{
                  // O contexto cloud é uma pasta temporária criada pelo IntegrationManager.
                  if(ctx.cloud&&ctx.raiz){const alvo=path.resolve(ctx.raiz),temp=path.resolve(os.tmpdir());if(path.dirname(alvo)===temp&&path.basename(alvo).startsWith('estudio-contexto-'))await fs.rm(alvo,{recursive:true,force:true});}
                }
              });return responder(res,200,r);
            }
            if(seg[1]==='campanhas'&&seg.length===5&&seg[3]==='horario'&&seg[4]==='iniciar'&&m==='POST')return responder(res,200,await contentLibrary.iniciarReagendamento(user.id,seg[2],await lerJSONCorpo(req,4096)));
            if(seg[1]==='campanhas'&&seg.length===4&&seg[3]==='horario'&&m==='POST'){
              const b=await lerJSONCorpo(req,4096),r=await contentLibrary.reagendar(user.id,seg[2],b,async(c,destino,plano,salvar)=>{
                const [integracao,conta]=destino.split('/'),ctx=await integracoes.contexto(user.id,integracao,conta,estudio);
                try{return await reagendarProximos(ctx.estudio,c,destino,plano,{salvar,checkpoint:()=>integracoes.commit(ctx,{agenda:true})});}
                finally{if(ctx.cloud&&ctx.raiz){const alvo=path.resolve(ctx.raiz),temp=path.resolve(os.tmpdir());if(path.dirname(alvo)===temp&&path.basename(alvo).startsWith('estudio-contexto-'))await fs.rm(alvo,{recursive:true,force:true});}}
              });return responder(res,200,r);
            }
            if(seg[1]==='campanhas'&&seg.length===4&&seg[3]==='nome'&&m==='PUT')return responder(res,200,await contentLibrary.renomearCampanha(user.id,seg[2],await lerJSONCorpo(req,4096)));
            if(m==='GET'&&seg.length===1)return responder(res,200,await contentLibrary.listar(user.id));
            if(m==='PUT'&&seg[1]==='contas')return responder(res,200,await contentLibrary.salvarPreferencia(user.id,await lerJSONCorpo(req)));
            if(m==='POST'&&seg[1]==='legendas')return responder(res,200,{variacoes:await variarLegendasIA((await lerJSONCorpo(req,200*1024)).textos)});
            if(m==='POST'&&seg[1]==='upload')return responder(res,200,await contentLibrary.upload(user.id,await lerJSONCorpo(req)));
            if(m==='POST'&&seg[1]==='limpar')return responder(res,200,await contentLibrary.limpar(user.id,await lerJSONCorpo(req,4096)));
            if(m==='POST'&&seg[1]==='colecoes'&&seg.length===2)return responder(res,200,await contentLibrary.salvar(user.id,await lerJSONCorpo(req,2*1024*1024)));
            if(m==='GET'&&seg[1]==='colecoes'&&seg.length===3)return responder(res,200,await contentLibrary.detalhe(user.id,seg[2]));
            if(m==='PUT'&&seg[1]==='colecoes'&&seg.length===3)return responder(res,200,await contentLibrary.renomear(user.id,seg[2],await lerJSONCorpo(req)));
            if(m==='DELETE'&&seg[1]==='colecoes'&&seg.length===3)return responder(res,200,await contentLibrary.excluir(user.id,seg[2]));
            if(m==='POST'&&seg[1]==='campanhas'&&seg.length===2)return responder(res,200,await contentLibrary.campanha(user.id,await lerJSONCorpo(req,2*1024*1024)));
            if(m==='DELETE'&&seg[1]==='campanhas'&&seg.length===3)return responder(res,200,await contentLibrary.excluirCampanha(user.id,seg[2]));
            if(m==='POST'&&seg[1]==='campanhas'&&seg[3]==='progresso')return responder(res,200,await contentLibrary.progresso(user.id,seg[2],await lerJSONCorpo(req,256*1024)));
            if(m==='POST'&&seg[1]==='campanhas'&&seg[3]==='continuar')return responder(res,200,await contentLibrary.continuar(user.id,seg[2],await lerJSONCorpo(req,2*1024*1024)));
            if(m==='POST'&&seg[1]==='campanhas'&&seg[3]==='adicionar-contas')return responder(res,200,await contentLibrary.adicionarContas(user.id,seg[2],await lerJSONCorpo(req,2*1024*1024)));
            if(m==='POST'&&seg[1]==='campanhas'&&seg[3]==='remover-conta')return responder(res,200,await contentLibrary.removerConta(user.id,seg[2],await lerJSONCorpo(req,8*1024)));
            if(m==='POST'&&seg[1]==='campanhas'&&seg[3]==='forcar-falhas')return responder(res,200,await contentLibrary.forcarFalhas(user.id,seg[2],await lerJSONCorpo(req,8*1024)));
            if(m==='POST'&&seg[1]==='campanhas'&&seg[3]==='parar')return responder(res,200,await contentLibrary.parar(user.id,seg[2],await lerJSONCorpo(req,64*1024)));
            if(m==='POST'&&seg[1]==='campanhas'&&seg[3]==='reabrir')return responder(res,200,await contentLibrary.reabrir(user.id,seg[2],await lerJSONCorpo(req,64*1024)));
            if(m==='POST'&&seg[1]==='campanhas'&&seg[3]==='resultado')return responder(res,200,await contentLibrary.resultado(user.id,seg[2],await lerJSONCorpo(req,2*1024*1024)));
            return responder(res,404,{erro:'Rota da biblioteca não encontrada.'});
          }
          if(seg[0]==='workspace'){
            if(m==='GET'&&seg.length===1)return responder(res,200,{perfil:await userWorkspace.perfil(user.id),campanhas:await userWorkspace.campanhas(user.id),metricas:await userWorkspace.minhasMetricas(user.id)});
            if(seg[1]==='ranking-geral'){if(m==='GET')return responder(res,200,await rankingGeral.listar(url.searchParams.get('periodo'),user.id,principal));if(m==='PUT'){await rankingGeral.salvar(user.id,await lerJSONCorpo(req,96*1024));return responder(res,200,await rankingGeral.listar(url.searchParams.get('periodo'),user.id,principal));}}
            if(m==='PUT'&&seg[1]==='perfil')return responder(res,200,{perfil:await userWorkspace.salvarPerfil(user.id,await lerJSONCorpo(req),agoraNoFuso('America/Sao_Paulo').slice(0,10))});
            if(m==='POST'&&seg[1]==='campanhas')return responder(res,200,{campanha:await userWorkspace.campanha(user.id,await lerJSONCorpo(req))});
            if(m==='POST'&&seg[1]==='metricas'&&seg[2]==='preparar')return responder(res,200,{contas:await prepararMetricas(integracoes,userWorkspace,user.id,principal)});
            if(m==='POST'&&seg[1]==='metricas')return responder(res,200,{conta:await atualizarMetricaConta(integracoes,userWorkspace,user.id,principal,await lerJSONCorpo(req))});
            if(m==='GET'&&seg[1]==='ranking'&&url.searchParams.get('criterio')==='faturamento'){const dia=agoraNoFuso('America/Sao_Paulo').slice(0,10),adm=admin.ehAdmin(user.email),r0=await userWorkspace.rankingFaturamento(url.searchParams.get('periodo')||'dia',dia,user.id),r=adm&&url.searchParams.get('exemplo')==='1'?comExemplo(r0):r0;return responder(res,200,adm?{...r,admin:true,manual:(await userWorkspace.rankingManual()).participantes}:r);}
            if(seg[1]==='ranking-manual'){if(!admin.ehAdmin(user.email)){admin.registrar('admin.tentativa',ipDe(req),user.id,{caminho:'ranking-manual'});return responder(res,403,{erro:'Somente o administrador lança faturamento manual.'});}if(m==='GET')return responder(res,200,await userWorkspace.rankingManual());if(m==='PUT'){const r=await userWorkspace.salvarRankingManual(user.email,await lerJSONCorpo(req));admin.registrar('ranking.manual',ipDe(req),user.id,{participantes:r.participantes.length});return responder(res,200,r);}}
            if(m==='GET'&&seg[1]==='ranking')return responder(res,200,{dia:agoraNoFuso('America/Sao_Paulo').slice(0,10),ranking:await userWorkspace.ranking(agoraNoFuso('America/Sao_Paulo').slice(0,10),user.id,url.searchParams.get('criterio')||'views')});
            return responder(res,404,{erro:'Rota não encontrada.'});
          }
          if (seg[0] === "extensao-licenca") {
            if (m === "GET" && seg.length === 1) return responder(res, 200, { ...(await licencas.minha(user.id, user.email)), admin: licencas.ehAdmin(user.email) });
            if (m === "POST" && seg[1] === "regenerar") return responder(res, 200, { ...(await licencas.regenerar(user.id, user.email)), admin: licencas.ehAdmin(user.email) });
            if (m === "GET" && seg[1] === "admin") return responder(res, 200, { chaves: await licencas.painel(user.email) });
            if (m === "POST" && seg[1] === "admin") { const b = await lerJSONCorpo(req); return responder(res, 200, await licencas.admin(user.email, b.id, b.acao, b.valor)); }
            return responder(res, 404, { erro: "Rota não encontrada." });
          }
          if (seg[0] === "minha-conta") {
            if (m === "GET" && seg[1] === "instagram") return responder(res, 200, await admin.meuTester(user));
            if (m === "POST" && seg[1] === "instagram") return responder(res, 200, await admin.definirInstagram(user, (await lerJSONCorpo(req)).instagram));
            if (m === "GET" && seg[1] === "exportar") return responder(res, 200, await admin.exportarConta(user));
            if (m === "POST" && seg[1] === "excluir") { const r = await admin.excluirConta(user, (await lerJSONCorpo(req)).confirmacao); res.setHeader("Set-Cookie", cookiesAoSair(req)); return responder(res, 200, r); }
            return responder(res, 404, { erro: "Rota não encontrada." });
          }
          if (seg[0] === "foto-conta" && m === "GET") {
            // Foto de perfil buscada pelo servidor: o Instagram bloqueia o carregamento direto no navegador e os links expiram.
            let alvo; try { alvo = new URL(String(url.searchParams.get("u") || "")); } catch { return responder(res, 400, { erro: "Endereço da foto inválido." }); }
            const permitido = (h) => /(^|\.)(cdninstagram\.com|fbcdn\.net|instagram\.com|zernio\.com)$/i.test(h);
            if (alvo.protocol !== "https:" || alvo.username || alvo.password || alvo.port || !permitido(alvo.hostname)) return responder(res, 400, { erro: "Origem da foto não permitida." });
            try {
              const r = await fetch(alvo, { redirect: "manual", signal: AbortSignal.timeout(6000), headers: { "User-Agent": "Mozilla/5.0 (compatible; HydraScale/1.0)", Accept: "image/*" } });
              const tipo = String(r.headers.get("content-type") || "").split(";")[0];
              if (!r.ok || !/^image\/(jpeg|png|webp|gif)$/.test(tipo)) return responder(res, 404, { erro: "Foto indisponível." });
              const bytes = Buffer.from(await r.arrayBuffer()); if (bytes.length > 3 * 1024 * 1024) return responder(res, 404, { erro: "Foto indisponível." });
              res.writeHead(200, { "Content-Type": tipo, "Content-Length": bytes.length, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" }); return res.end(bytes);
            } catch { return responder(res, 404, { erro: "Foto indisponível." }); }
          }
          if (seg[0] === "avisos" && m === "GET") return responder(res, 200, { avisos: await admin.avisosAtivos() });
          // Hydra SMS: quem não é administrador paga com o saldo pré-pago (lib/hydra-carteira.mjs). O token do fornecedor fica só no servidor.
          if(seg[0]==='sirius-mail'){try{const [status,body]=await rotaSirius({m,seg,userId:user.id,admin:admin.ehAdmin(user.email),body:m==='POST'?await lerJSONCorpo(req):{},service:siriusMail});return responder(res,status,body);}catch(e){if(e.retryAfter)res.setHeader('Retry-After',String(e.retryAfter));return responder(res,e.status||503,{erro:e.message,code:e.code||'SERVICE_UNAVAILABLE',retryAfter:e.retryAfter||0});}}
          if (seg[0] === "hydrasms") {
            const [status, corpo] = await rotaHydra({ m, seg, userId: user.id, admin: admin.ehAdmin(user.email), body: m === "POST" ? await lerJSONCorpo(req) : {}, q: (k) => url.searchParams.get(k) || "", origin: process.env.SITE_URL || ((process.env.VERCEL === "1" ? "https://" : "http://") + req.headers.host), carteira: hydraCarteira, smsbear, registrar: (evento, dados) => admin.registrar(evento, ipDe(req), user.id, dados) });
            return responder(res, status, corpo);
          }
          // Pool de proxies: cadastro, lote, teste de alcance, rotação de sessão e queima.
          // O segredo do proxy não sai daqui; a tela recebe só o endereço mascarado.
          if (seg[0] === "proxies") {
            try {
              res.setHeader("Cache-Control", "no-store, private");
              const corpo = m === "POST" || m === "PUT" ? await lerJSONCorpo(req, 128 * 1024) : {};
              if (m === "GET" && seg.length === 1) return responder(res, 200, await proxies.listar(user.id));
              if (m === "GET" && seg[1] === "roteamento") return responder(res, 200, await proxies.roteamento(user.id));
              if (m === "PUT" && seg[1] === "roteamento") return responder(res, 200, await proxies.salvarRoteamento(user.id, corpo));
              if (m === "POST" && seg[1] === "importar") {
                const r = await proxies.importar(user.id, corpo.texto);
                admin.registrar("proxies.importar", ipDe(req), user.id, { adicionadas: r.adicionadas, repetidas: r.repetidas });
                return responder(res, 200, r);
              }
              if (m === "POST" && seg[1] === "limpar-queimadas") {
                const r = await proxies.limparQueimadas(user.id);
                admin.registrar("proxies.limpar_queimadas", ipDe(req), user.id, { removidas: r.removidas });
                return responder(res, 200, r);
              }
              if (m === "POST" && seg.length === 1) {
                const proxy = await proxies.criar(user.id, corpo);
                admin.registrar("proxies.criar", ipDe(req), user.id, { id: proxy.id });
                return responder(res, 200, { proxy });
              }
              if (m === "POST" && seg.length === 3 && seg[2] === "testar") return responder(res, 200, await proxies.testar(user.id, seg[1]));
              if (m === "POST" && seg.length === 3 && seg[2] === "rotacionar") {
                const proxy = await proxies.rotacionar(user.id, seg[1]);
                admin.registrar("proxies.rotacionar", ipDe(req), user.id, { id: proxy.id });
                return responder(res, 200, { proxy });
              }
              if (m === "POST" && seg.length === 3 && seg[2] === "queimar") return responder(res, 200, { proxy: await proxies.queimar(user.id, seg[1], corpo.motivo) });
              if (m === "PUT" && seg.length === 2) return responder(res, 200, { proxy: await proxies.atualizar(user.id, seg[1], corpo) });
              if (m === "DELETE" && seg.length === 2) return responder(res, 200, await proxies.remover(user.id, seg[1]));
              return responder(res, 404, { erro: "Rota de proxies não encontrada." });
            } catch (e) {
              return responder(res, e.status >= 400 && e.status < 600 ? e.status : 503, { erro: e.message || "Não foi possível concluir a ação no pool." });
            }
          }
          // Convite de testador do app: o cookie do Facebook do administrador fica
          // cifrado no servidor, então as contas criadas por qualquer usuário são
          // convidadas sem ninguém precisar do Facebook dele. "meta" já é usado pelo
          // Facebook Login antigo, por isso a rota é /api/testador.
          if (seg[0] === "testador") {
            try {
              res.setHeader("Cache-Control", "no-store, private");
              const corpo = m === "POST" || m === "PUT" ? await lerJSONCorpo(req, 128 * 1024) : {};
              const ehAdmin = admin.ehAdmin(user.email);
              const raiz = seg.length === 1;
              if (m === "GET" && raiz) return responder(res, 200, {...(await metaTestador.status()), admin: ehAdmin});
              if (m === "PUT" && raiz) {
                if (!ehAdmin) return responder(res, 403, {erro: "Só o administrador do app pode salvar o cookie do Facebook."});
                const r = await metaTestador.salvar(corpo);
                admin.registrar("testador.salvar", ipDe(req), user.id, {appId: r.appId});
                return responder(res, 200, {...r, admin: true});
              }
              if (m === "DELETE" && raiz) {
                if (!ehAdmin) return responder(res, 403, {erro: "Só o administrador do app pode remover o cookie do Facebook."});
                admin.registrar("testador.limpar", ipDe(req), user.id, {});
                return responder(res, 200, {...(await metaTestador.limpar()), admin: true});
              }
              if (m === "POST" && seg[1] === "testar") {
                if (!ehAdmin) return responder(res, 403, {erro: "Só o administrador do app pode testar a sessão do Facebook."});
                const r = await metaTestador.testar();
                admin.registrar("testador.testar", ipDe(req), user.id, {appId: r.appId});
                return responder(res, 200, r);
              }
              if (m === "POST" && seg[1] === "convidar") {
                const r = await metaTestador.convidar(corpo.username);
                admin.registrar("testador.convidar", ipDe(req), user.id, {handle: r.handle});
                return responder(res, 200, r);
              }
              return responder(res, 404, {erro: "Rota do convite de testador não encontrada."});
            } catch (e) {
              return responder(res, e.status >= 400 && e.status < 600 ? e.status : 503, {erro: e.message || "Não foi possível convidar o testador."});
            }
          }
          // Navegadores anti-detect (Dolphin/AdsPower): configuração local, teste,
          // criação de perfil com proxy + aparelho, abrir e fechar.
          if (seg[0] === "navegadores") {
            try {
              res.setHeader("Cache-Control", "no-store, private");
              const corpo = m === "POST" || m === "PUT" ? await lerJSONCorpo(req, 32 * 1024) : {};
              if (m === "GET" && seg.length === 1) return responder(res, 200, { config: await navegadores.publico(user.id) });
              if (m === "PUT" && seg.length === 1) return responder(res, 200, { config: await navegadores.salvar(user.id, corpo) });
              if (m === "POST" && seg[1] === "testar") {
                const r = await navegadores.testar(user.id, corpo.motor);
                admin.registrar("navegadores.testar", ipDe(req), user.id, { motor: r.motor, conectado: r.conectado });
                return responder(res, 200, r);
              }
              if (m === "GET" && seg[1] === "perfis") return responder(res, 200, await navegadores.listarPerfis(user.id, url.searchParams.get("motor")));
              if (m === "POST" && seg[1] === "perfil") {
                const r = await navegadores.criarPerfil(user.id, corpo);
                admin.registrar("navegadores.perfil", ipDe(req), user.id, { motor: r.motor });
                return responder(res, 200, r);
              }
              if (m === "POST" && seg[1] === "abrir") return responder(res, 200, await navegadores.abrirPerfil(user.id, corpo));
              if (m === "POST" && seg[1] === "fechar") return responder(res, 200, await navegadores.fecharPerfil(user.id, corpo));
              return responder(res, 404, { erro: "Rota de navegadores não encontrada." });
            } catch (e) {
              return responder(res, e.status >= 400 && e.status < 600 ? e.status : 503, { erro: e.message || "Não foi possível falar com o navegador." });
            }
          }
          // Criador guiado: a receita (proxy, perfil, story) e o plano do lote.
          if (seg[0] === "criador") {
            try {
              res.setHeader("Cache-Control", "no-store, private");
              const corpo = m === "POST" || m === "PUT" ? await lerJSONCorpo(req, 256 * 1024) : {};
              // App ID do Instagram: o convite de testador sai pelo Gerenciador de Apps
              // usando a sessão do administrador guardada no servidor.
              if (m === "GET" && seg.length === 1) return responder(res, 200, {
                receita: await criador.receita(user.id),
                navegador: await resumoNavegador(navegadores, user.id),
                convite: {...(await metaTestador.status()), admin: admin.ehAdmin(user.email)},
              });
              if (m === "GET" && seg[1] === "imagem") return imagemDeLink(res, url.searchParams.get("url"));
              if (m === "PUT" && seg.length === 1) return responder(res, 200, { receita: await criador.salvar(user.id, corpo) });
              if (m === "POST" && seg[1] === "planejar") {
                const plano = await criador.planejar(user.id, corpo);
                admin.registrar("criador.planejar", ipDe(req), user.id, { lote: plano.lote, quantidade: plano.quantidade });
                return responder(res, 200, plano);
              }
              if (m === "POST" && seg[1] === "liberar") {
                const r = await criador.liberar(user.id, corpo);
                admin.registrar("criador.liberar", ipDe(req), user.id, { liberadas: r.liberadas });
                return responder(res, 200, r);
              }
              // Cloaker do link do Story (desligado por padrão na receita): devolve o
              // endereço do redirecionador para o destino escolhido.
              if (m === "POST" && seg[1] === "cloaker") {
                const bio = new BioPriv(estudio, integracoes, user.id, null);
                const r = await linkCloakado({ bio, origem: origemPagamentos(req), destino: corpo.destino });
                admin.registrar("criador.cloaker", ipDe(req), user.id, { slug: r.link.slug });
                return responder(res, 200, r);
              }
              // Material do auxiliar local: a URL da proxy reservada (com credencial)
              // para o Chrome de cada conta sair pelo endereço certo.
              if (m === "POST" && seg[1] === "proxies") {
                const r = await criador.materialProxies(user.id, corpo);
                admin.registrar("criador.proxies", ipDe(req), user.id, { quantidade: r.quantidade });
                return responder(res, 200, r);
              }
              return responder(res, 404, { erro: "Rota do criador não encontrada." });
            } catch (e) {
              return responder(res, e.status >= 400 && e.status < 600 ? e.status : 503, { erro: e.message || "Não foi possível concluir o criador." });
            }
          }
          if (seg[0] === "admin") {
            const e = user.email; if (!admin.ehAdmin(e)) { admin.registrar("admin.tentativa", ipDe(req), user.id, { caminho: caminho.slice(0, 80) }); return responder(res, 403, { erro: "Só o administrador da plataforma pode fazer isso." }); }
            const b = m === "POST" ? await lerJSONCorpo(req) : {};
            if (m === "GET" && seg[1] === "resumo") { const base = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "", site = (() => { try { return origemPagamentos(req); } catch { return ""; } })(); return responder(res, 200, { ...(await admin.resumo(e)), metaLogin: { ativo: process.env.ESTUDIO_META_LOGIN === "1", supabase: supabaseDisponivel(), appId: String(process.env.ESTUDIO_META_APP_ID || "").replace(/\D/g, "").slice(0, 20), redirectSupabase: base ? base.replace(/\/$/, "") + "/auth/v1/callback" : "", redirectSite: site ? site + "/entrar-meta.html" : "" } }); }
            if (m === "GET" && seg[1] === "saude") return responder(res, 200, await admin.saude(e));
            if (m === "GET" && seg[1] === "acessos") return responder(res, 200, await admin.acessos(e));
            if (m === "GET" && seg[1] === "backup") return responder(res, 200, await admin.backup(e));
            if (m === "GET" && seg[1] === "push") return responder(res, 200, await admin.pushInfo(e));
            if (m === "POST" && seg[1] === "push") return responder(res, 200, await admin.pushAssinar(e, b.subscription, b.desativar === true));
            if (m === "POST" && seg[1] === "alerta-teste") return responder(res, 200, await admin.alertaTeste(e));
            if (m === "GET" && seg[1] === "usuarios") return responder(res, 200, { usuarios: await admin.usuarios(e) });
            if (m === "POST" && seg[1] === "usuario") return responder(res, 200, await admin.acaoUsuario(e, b.id, b.acao, b));
            if (m === "POST" && seg[1] === "conta") return responder(res, 200, await admin.criarConta(e, b.email, b.senha, new URL("/", (process.env.VERCEL === "1" || req.headers["x-forwarded-proto"] === "https" ? "https://" : "http://") + req.headers.host).href, b.modo === "convite" ? "convite" : "senha"));
            if (m === "POST" && seg[1] === "transferir") { const r = await rotaTransferencia(admin, integracoes, b); if (b.acao === "mover") admin.registrar("admin.transferir_contas", ipDe(req), user.id, { de: r.de, para: r.para, quantidade: r.movidas }); return responder(res, 200, r); }
            if (m === "POST" && seg[1] === "chave") return responder(res, 200, await admin.acaoChave(e, b.usuarioId, b.acao, b.valor));
            if (m === "POST" && seg[1] === "link") return responder(res, 200, await admin.link(e, b.tipo, b.email, new URL("/", (process.env.VERCEL === "1" || req.headers["x-forwarded-proto"] === "https" ? "https://" : "http://") + req.headers.host).href));
            if (m === "GET" && seg[1] === "avisos") return responder(res, 200, { avisos: await admin.listarAvisos(e) });
            if (m === "POST" && seg[1] === "avisos") return responder(res, 200, await admin.acaoAviso(e, b));
            if (m === "GET" && seg[1] === "seguranca") return responder(res, 200, await admin.seguranca(e));
            if (m === "POST" && seg[1] === "ip") return responder(res, 200, await admin.ip(e, b.ip, b.acao));
            if (m === "POST" && seg[1] === "config") return responder(res, 200, await admin.salvarConfig(e, b));
            return responder(res, 404, { erro: "Rota não encontrada." });
          }
          if(seg[0]==='telegram'){
            const id=seg[2],origin=origemPagamentos(req);
            if(m==='GET'&&seg.length===1)return responder(res,200,{...await telegram.listar(user.id),integracaoPix:!!await telegram.integracaoPix(user.id),cron:'/api/telegram/cron',admin:telegram.ehAdmin(user.email),biblioteca:await telegram.biblioteca().catch(()=>[])});
            if(m==='GET'&&seg[1]==='dados'&&seg.length===2)return responder(res,200,await telegram.dados(user.id,url.searchParams.get('periodo')));
            if(m==='POST'&&seg[1]==='verificar'&&seg.length===2)return responder(res,200,await telegram.verificar(user.id,await lerJSONCorpo(req)));
            if(seg[1]==='biblioteca'){
              if(m==='POST'&&seg.length===2)return responder(res,201,await telegram.publicar(user.id,user.email,await lerJSONCorpo(req)));
              if(m==='POST'&&seg[3]==='usar')return responder(res,201,await telegram.usarBiblioteca(user.id,id,(await lerJSONCorpo(req)).nome));
              if(m==='DELETE'&&seg.length===3)return responder(res,200,await telegram.despublicar(user.email,id));
            }
            if(m==='GET'&&seg[1]==='modelo'&&seg.length===2)return responder(res,200,{config:modeloConfig()});
            if(m==='POST'&&seg[1]==='fluxos'&&seg[2]==='midia-upload')return responder(res,200,await uploadMidiaFluxo(integracoes,user.id,await lerJSONCorpo(req)));
            if(m==='POST'&&seg[1]==='fluxos'&&seg[2]==='importar-codigo'){const b=await lerJSONCorpo(req);return responder(res,201,await telegram.importarCodigo(user.id,b.codigo,b.nome));}
            if(m==='GET'&&seg[1]==='fluxos'&&seg[3]==='precos')return responder(res,200,await telegram.precosParaTraduzir(user.id,id,url.searchParams.get('moeda')));
            if(m==='POST'&&seg[1]==='fluxos'&&seg[3]==='traduzir')return responder(res,201,await telegram.traduzirFluxo(user.id,id,await lerJSONCorpo(req)));
            if(m==='POST'&&seg[1]==='fluxos'&&seg[3]==='exportar')return responder(res,200,await telegram.exportarFluxo(user.id,id));
            if(seg[1]==='fluxos'){
              if(m==='POST'&&seg.length===2)return responder(res,201,await telegram.criarFluxo(user.id,await lerJSONCorpo(req)));
              if(m==='PUT'&&seg.length===3)return responder(res,200,await telegram.salvarFluxo(user.id,id,await lerJSONCorpo(req)));
              if(m==='DELETE'&&seg.length===3)return responder(res,200,await telegram.removerFluxo(user.id,id));
              if(m==='GET'&&seg[3]==='analise')return responder(res,200,await telegram.analise(user.id,id));
              if(m==='POST'&&seg[3]==='followup')return responder(res,200,await telegram.enviarFollowup(user.id,id,await lerJSONCorpo(req),origemPagamentos(req)));
            }
            if(seg[1]==='bots'){
              if(m==='GET'&&seg.length===3&&seg[2]==='conversas'){res.setHeader('Cache-Control','no-store, private');return responder(res,200,await telegram.conversas(user.id,url.searchParams.get('botId')||''));}
              if(m==='GET'&&seg[3]==='conversas'&&seg.length===5){res.setHeader('Cache-Control','no-store, private');return responder(res,200,await telegram.conversa(user.id,id,seg[4]));}
              if(m==='POST'&&seg[3]==='conversas'&&seg[5]==='mensagens'&&seg.length===6){res.setHeader('Cache-Control','no-store, private');return responder(res,200,await telegram.enviarConversa(user.id,id,seg[4],(await lerJSONCorpo(req)).texto));}
              if(m==='GET'&&seg[3]==='foto'&&seg.length===4)return responder(res,200,await telegram.foto(user.id,id));
              if(m==='POST'&&seg[3]==='identidade'&&seg.length===4)return responder(res,200,await telegram.identidade(user.id,id,await lerJSONCorpo(req)));
              if(m==='POST'&&seg.length===2)return responder(res,201,await telegram.criar(user.id,await lerJSONCorpo(req),origin));
              if(m==='PUT'&&seg.length===3)return responder(res,200,await telegram.salvar(user.id,id,await lerJSONCorpo(req),origin));
              if(m==='DELETE'&&seg.length===3)return responder(res,200,await telegram.remover(user.id,id));
              if(seg[3]==='grupos'){
                if(m==='GET'&&seg.length===4)return responder(res,200,await telegram.listarGrupos(user.id,id));
                if(m==='POST'&&seg[4]==='copiar')return responder(res,200,await telegram.copiarGrupo(user.id,id,await lerJSONCorpo(req)));
                if(m==='DELETE'&&seg.length===5)return responder(res,200,await telegram.removerGrupo(user.id,id,decodeURIComponent(seg[4])));
              }
              if(m==='GET'&&seg[3]==='leads')return responder(res,200,await telegram.leads(user.id,id));
              if(m==='POST'&&seg[3]==='codigo')return responder(res,200,await telegram.novoCodigo(user.id,id));
              if(m==='POST'&&seg[3]==='testar')return responder(res,200,await telegram.testar(user.id,id,origin));
              if(m==='POST'&&seg[3]==='midia-url')return responder(res,200,await telegram.copiarMidia(user.id,id,await lerJSONCorpo(req)));
              if(m==='POST'&&seg[3]==='midia')return responder(res,200,await telegram.subirMidia(user.id,id,{tipo:url.searchParams.get('tipo'),nome:nomeSeguro(url.searchParams.get('nome')||'arquivo'),mime:req.headers['content-type'],bytes:await lerCorpo(req,48*1024*1024)}));
            }
            return responder(res,404,{erro:'Rota do Telegram não encontrada.'});
          }
          if(seg[0]==='orion'){
            if(m==='GET'&&!seg[1])return responder(res,200,await orion.status(user.id));
            if(m==='PUT'&&!seg[1])return responder(res,200,await orion.conectar(user.id,await lerJSONCorpo(req)));
            if(m==='DELETE'&&!seg[1])return responder(res,200,await orion.desconectar(user.id));
            // Leitura: /api/orion/dados/<rota da Orion, ex.: metrics/summary>?period=7d
            if(m==='GET'&&seg[1]==='dados'&&seg.length>2)return responder(res,200,await orion.consultar(user.id,'/'+seg.slice(2).join('/'),Object.fromEntries(url.searchParams)));
            return responder(res,405,{erro:'Ação da Orion inválida.'});
          }
          if(seg[0]==='pagamentos'){
            if(m==='GET'&&!seg[1])return responder(res,200,await pagamentos.listar(user.id,origemPagamentos(req)));
            if(m==='PUT'&&seg[1]==='nxgate'&&!seg[2])return responder(res,200,await pagamentos.salvar(user.id,await lerJSONCorpo(req),origemPagamentos(req)));
            if(m==='PUT'&&seg[1]==='savagepay'&&!seg[2])return responder(res,200,await pagamentos.salvarSavage(user.id,await lerJSONCorpo(req),origemPagamentos(req)));
            if(m==='POST'&&seg[1]==='savagepay'&&seg[2]==='testar')return responder(res,200,await pagamentos.testar(user.id,(await lerJSONCorpo(req)).id));
            if(m==='POST'&&seg[1]==='nxgate'&&seg[2]==='testar')return responder(res,200,await pagamentos.testar(user.id,(await lerJSONCorpo(req)).id));
            if(seg[1]==='stripe'){
              if(m==='PUT'&&!seg[2])return responder(res,200,await pagamentos.salvarStripe(user.id,await lerJSONCorpo(req),origemPagamentos(req)));
              if(m==='POST'&&seg[2]==='testar')return responder(res,200,await pagamentos.testar(user.id,(await lerJSONCorpo(req)).id));
              if(m==='POST'&&seg[2]==='checkout')return responder(res,200,await pagamentos.criarCheckout(user.id,await lerJSONCorpo(req),origemPagamentos(req)));
              if(m==='GET'&&seg[2]==='pedidos')return responder(res,200,await pagamentos.pedidosDoPainel(user.id,url.searchParams.get('id')));
              if(m==='POST'&&seg[2]==='consultar'){const b=await lerJSONCorpo(req);return responder(res,200,await pagamentos.consultarDoPainel(user.id,b.id,b.pedido));}
            }
            if(seg[1]==='revolut'){
              if(m==='PUT'&&!seg[2])return responder(res,200,await pagamentos.salvarRevolut(user.id,await lerJSONCorpo(req),origemPagamentos(req)));
              if(m==='POST'&&seg[2]==='testar')return responder(res,200,await pagamentos.testar(user.id,(await lerJSONCorpo(req)).id));
              if(m==='POST'&&seg[2]==='webhook')return responder(res,200,await pagamentos.registrarWebhook(user.id,(await lerJSONCorpo(req)).id,origemPagamentos(req)));
              if(m==='POST'&&seg[2]==='checkout')return responder(res,200,await pagamentos.criarCheckout(user.id,await lerJSONCorpo(req)));
              if(m==='GET'&&seg[2]==='pedidos')return responder(res,200,await pagamentos.pedidosDoPainel(user.id,url.searchParams.get('id')));
              if(m==='POST'&&seg[2]==='consultar'){const b=await lerJSONCorpo(req);return responder(res,200,await pagamentos.consultarDoPainel(user.id,b.id,b.pedido));}
            }
            if(m==='GET'&&seg[1]==='entregas')return responder(res,200,await pagamentos.painel(user.id,Object.fromEntries(url.searchParams)));
            if(m==='POST'&&seg[1]==='reconciliar'){const b=await lerJSONCorpo(req);return responder(res,200,await pagamentos.reconciliar(user.id,b.ambiente,b.id));}
            return responder(res,405,{erro:'Ação de pagamentos inválida.'});
          }
          if(seg[0]==="bio-priv")exigirHot(user);
          if (seg[0] === "integracoes") {
            if (m === "GET") return responder(res, 200, { integracoes: await integracoes.listar(user.id, principal) });
            if (m === "DELETE" && seg[1] === "conta" && seg.length === 2) return responder(res, 200, await integracoes.desconectarConta(user.id, await lerJSONCorpo(req)));
            if (m === "DELETE" && !seg[1]) return responder(res, 200, await integracoes.remover(user.id, (await lerJSONCorpo(req)).id, principal));
            if (m === "POST" && seg[1] === "conectar") {
              const b=await lerJSONCorpo(req);const origin=origemTela(req);const voltar=new URL(origin);voltar.searchParams.set("integracaoRetorno",b.id);voltar.searchParams.set("redeRetorno",b.rede);voltar.searchParams.set("voltou","1");
              return responder(res,200,await integracoes.conectar(user.id,b.id,b.rede,voltar.toString()));
            }
            if (m === 'POST' && seg[1] === 'usuario') return responder(res,200,await integracoes.renomearConta(user.id,await lerJSONCorpo(req,4096)));
            if (m === 'POST' && seg[1] === 'foto') return responder(res,200,{integracao:await integracoes.atualizarFotoConta(user.id,await lerJSONCorpo(req,600*1024))});
            if (m === "POST" && seg[1] === "atualizar") return responder(res, 200, { integracao: await integracoes.atualizar(user.id, (await lerJSONCorpo(req)).id) });
            if (m === "POST") return responder(res, 201, { integracao: await integracoes.criar(user.id, await lerJSONCorpo(req)) });
          }
          const selecionada = String(req.headers["x-estudio-integracao"] || url.searchParams.get("integracao") || "");
          if (selecionada || protegido) {
            const lista = await integracoes.listar(user.id, principal);
            const atual = selecionada ? lista.find((c) => c.id === selecionada) : lista[0];
            if (selecionada && !atual) return responder(res, 404, { erro: "Integração não encontrada na sua conta." });
            if (atual?.contas.some((c) => c.ativa)) {
              const conta = String(req.headers["x-estudio-conta"] || url.searchParams.get("conta") || atual.contas.find((c) => c.ativa).id);
              let ctx = null;
              try { ctx = await integracoes.contexto(user.id, atual.id, conta, principal); }
              catch (e) {
                // Token/contexto ilegível (ex.: chave de criptografia diferente da que gravou): o painel abre normal, só sem dados.
                if (e?.status !== 503) throw e;
                console.error("[integracao] contexto indisponível:", e.message);
                res.setHeader("x-estudio-integracao-erro", "reconectar");
              }
              if (ctx) {
                estudio = ctx.estudio; Object.assign(contextoHTTP.getStore(), { ctx, mutating: m !== "GET" && m !== "HEAD" });
                if (ctx.cloud) res.once("finish", () => fs.rm(ctx.raiz, { recursive: true, force: true }).catch(() => {}));
              } else if (protegido) {
                const base = path.join(P.dados, "sem-integracao", user.id.replace(/[^a-zA-Z0-9-]/g, ""));
                estudio = new Estudio(pastas(base));
                if (m !== "GET" && m !== "HEAD" && seg[0] !== "bio-priv") return responder(res, 409, { erro: "Não consegui abrir a conexão desta conta. Reconecte a integração em Ajustes." });
              }
            } else if (protegido) {
              const base = path.join(P.dados, "sem-integracao", user.id.replace(/[^a-zA-Z0-9-]/g, ""));
              estudio = new Estudio(pastas(base));
              if (m !== "GET" && m !== "HEAD" && seg[0] !== "bio-priv") return responder(res, 409, { erro: mensagemSemContaAtiva(atual, String(req.headers["x-estudio-conta"] || url.searchParams.get("conta") || "")) });
            }
          }
        }
        // Contas mãe do clonador (Mãe 01, Mãe 02…): lista por usuário; a configuração de filhas continua em cada conta mãe.
        if (seg[0] === "clonador" && seg[1] === "maes" && seg.length === 2) {
          const sc = estudio.scopeContext, dono = contextoHTTP.getStore().owner;
          if (!sc || !dono) return responder(res, 409, { erro: "O clonador precisa de uma conta conectada em Ajustes." });
          const contas = await contasDoDono(integracoes, dono, principal, sc, { inativas: true });
          if (m === "GET") { const salvo = await userWorkspace.ler("clonador-maes", dono, { maes: [] }); return responder(res, 200, { maes: maesValidas(salvo?.maes, contas) }); }
          if (m === "PUT") {
            const maes = maesValidas((await lerJSONCorpo(req)).maes, contas);
            await userWorkspace.salvar("clonador-maes", dono, { maes: maes.map(({ integracao, conta }) => ({ integracao, conta })) });
            return responder(res, 200, { maes });
          }
          return responder(res, 405, { erro: "Método não permitido." });
        }
        // Clonador: liga/desliga e escolhe as contas que recebem cópia de tudo que esta conta agenda ou publica.
        if (seg[0] === "clonador" && seg.length === 1) {
          const sc = estudio.scopeContext, dono = contextoHTTP.getStore().owner;
          if (!sc || !dono) return responder(res, 409, { erro: "O clonador precisa de uma conta conectada em Ajustes." });
          const contas = await contasDoDono(integracoes, dono, principal, sc, { inativas: true });
          if (m === "GET") return responder(res, 200, { clonador: normalizarClonador((await estudio.config()).clonador), contas });
          if (m === "PUT") {
            const novo = normalizarClonador(await lerJSONCorpo(req));
            const validos = new Set(contas.filter((c) => !c.atual && c.ativa).map((c) => c.integracao + "/" + c.conta));
            novo.destinos = novo.destinos.filter((d) => validos.has(d.integracao + "/" + d.conta));
            await estudio.gravarConfig({ ...(await estudio.config()), clonador: novo });
            return responder(res, 200, { clonador: novo });
          }
          return responder(res, 405, { erro: "Método não permitido." });
        }
        // Canvas de funil: desenhar blocos, ligar e rodar (um bloco por requisição).
        if (seg[0] === "canvas") {
          const sc = estudio.scopeContext, dono = contextoHTTP.getStore().owner;
          const idValido = (v) => /^[A-Za-z0-9_-]{1,64}$/.test(String(v || ""));
          if (m === "GET" && seg.length === 1) {
            const contas = sc && dono ? await contasDoDono(integracoes, dono, principal, sc) : [];
            return responder(res, 200, { ...(await lerCanvas(estudio)), contas, podeClonar: !!sc });
          }
          if (m === "PUT" && seg.length === 2 && idValido(seg[1])) {
            const b = await lerJSONCorpo(req);
            return responder(res, 200, { fluxo: await salvarFluxo(estudio, { ...b, id: seg[1] }) });
          }
          if (m === "DELETE" && seg.length === 2 && idValido(seg[1])) return responder(res, 200, await removerFluxo(estudio, seg[1]));
          if (m === "POST" && seg.length === 4 && seg[2] === "rodar" && idValido(seg[1]) && idValido(seg[3])) {
            const b = await lerJSONCorpo(req);
            const cfg = await estudio.config();
            const r = await rodarNo({ estudio, integracoes, owner: dono, principal, origem: sc ? { estudio, integracao: sc.integracao, conta: sc.accountId } : null, fluxoId: seg[1], noId: seg[3], agoraLocal: agoraNoFuso(cfg.fuso), reagendar: b?.reagendar === true });
            return responder(res, 200, { resultado: r });
          }
          return responder(res, 404, { erro: "Rota do canvas não encontrada." });
        }
        if(seg[0]==='maturador'){
          const ctx=contextoHTTP.getStore().ctx;
          const mat=new Maturador(estudio,{checkpoint:async()=>{if(ctx)await integracoes.commit(ctx);}});
          if(m==='GET'&&seg.length===1)return responder(res,200,await mat.painel());
          if(m==='POST'&&seg.length===2&&seg[1]==='pacote')return responder(res,201,await mat.criarPacote(await lerJSONCorpo(req),origemPagamentos(req)));
          if(m==='POST'&&seg.length===2&&seg[1]==='sincronizar'){await estudio.sincronizar();return responder(res,200,await mat.painel());}
          if(m==='POST'&&seg.length===1)return responder(res,201,await mat.criar(await lerJSONCorpo(req)));
          if(m==='PATCH'&&seg.length===2)return responder(res,200,await mat.editar(seg[1],await lerJSONCorpo(req)));
          if(m==='POST'&&seg.length===3){
            if(seg[2]==='iniciar-dia'){const b=await lerJSONCorpo(req);await mat.ativarPorDia(seg[1],b);return responder(res,200,await mat.processarDia(seg[1]));}
            if(seg[2]==='proximo-dia')return responder(res,200,await mat.processarDia(seg[1],{forcar:true}));
            if(seg[2]==='cancelar')return responder(res,200,await mat.cancelarFluxo(seg[1]));
            if(seg[2]==='iniciar')return responder(res,200,await mat.iniciar(seg[1]));
            if(seg[2]==='finalizar')return responder(res,200,await mat.finalizar(seg[1]));
            if(seg[2]==='pausar')return responder(res,200,await mat.pausar(seg[1]));
            if(seg[2]==='tarefa')return responder(res,200,await mat.tarefa(seg[1],await lerJSONCorpo(req)));
          }
          if(m==='POST'&&seg.length===5&&seg[2]==='slots'){
            if(seg[4]==='vincular')return responder(res,200,await mat.vincular(seg[1],seg[3],await lerJSONCorpo(req)));
            if(seg[4]==='agendar')return responder(res,200,await mat.agendar(seg[1],seg[3]));
            if(seg[4]==='revisar')return responder(res,200,await mat.revisar(seg[1],seg[3],await lerJSONCorpo(req)));
            if(seg[4]==='ia')return responder(res,200,await gerarConteudoMaturador(mat,seg[1],seg[3]));
          }
          return responder(res,405,{erro:'Ação do Maturador inválida.'});
        }
        if (m === "GET" && seg[0] === "tiktok-criador") return responder(res,200,await estudio.infoCriadorTikTok(url.searchParams.get("tipo")));
        if(seg[0]==="importacao-perfil"){
          if(m==="POST" && seg[1]==="rascunho")return responder(res,200,await estudio.emFila(async()=>criarRascunhoImportado(estudio,await lerJSONCorpo(req))));
          // Lote: abre e grava a conta uma vez para várias publicações (a API oficial só grava no fim; Zernio/GHL gravam a cada post, porque o post já existe lá fora).
          if(m==="POST" && seg[1]==="lote"){
            const corpo=await lerJSONCorpo(req,1024*1024),cfg=await estudio.config(),oficial=cfg.linha==="instagram"&&estudio.officialClient;
            const confirmar=async midia=>{if(midia?.mediaPath){if(!oficial)throw Object.assign(Error("Mídia enviada para outra linha de publicação."),{status:400});return (await estudio.officialClient.confirmarUpload(midia.mediaPath)).publicUrl;}return midia?.url;};
            const original=oficial?estudio.officialClient.checkpoint:null;if(oficial)estudio.officialClient.checkpoint=async()=>{};
            try{return responder(res,200,await agendarLoteImportado(estudio,corpo,{confirmar,salvarParcial:async()=>{const loja=contextoHTTP.getStore(),atual=loja?.ctx;if(!oficial&&atual)await (loja.manager||integracoes).commit(atual);}}));}
            finally{if(oficial)estudio.officialClient.checkpoint=original;}
          }
          // Forçar campanha nesta conta: chave de nova tentativa automática e/ou publicar de novo o que deu erro.
          if(m==="POST" && seg[1]==="forcar-fonte"){
            const corpo=await lerJSONCorpo(req,64*1024),cfg=await estudio.config(),oficial=cfg.linha==="instagram"&&estudio.officialClient;
            const original=oficial?estudio.officialClient.checkpoint:null;if(oficial)estudio.officialClient.checkpoint=async()=>{};
            try{return responder(res,200,await forcarFonteImportada(estudio,corpo,{salvarParcial:async()=>{const loja=contextoHTTP.getStore(),atual=loja?.ctx;if(!oficial&&atual)await (loja.manager||integracoes).commit(atual);}}));}
            finally{if(oficial)estudio.officialClient.checkpoint=original;}
          }
          // Parar campanha nesta conta: cancela e manda pra lixeira os posts ainda não publicados da fonte (lotes curtos, o painel repete até zerar).
          if(m==="POST" && seg[1]==="cancelar-fonte"){
            const corpo=await lerJSONCorpo(req,64*1024),cfg=await estudio.config(),oficial=cfg.linha==="instagram"&&estudio.officialClient;
            const original=oficial?estudio.officialClient.checkpoint:null;if(oficial)estudio.officialClient.checkpoint=async()=>{};
            try{return responder(res,200,await cancelarFonteImportada(estudio,corpo,{salvarParcial:async()=>{const loja=contextoHTTP.getStore(),atual=loja?.ctx;if(!oficial&&atual)await (loja.manager||integracoes).commit(atual);}}));}
            finally{if(oficial)estudio.officialClient.checkpoint=original;}
          }
          const id=seg[1];if(!ID_SEGURO.test(id||""))return responder(res,400,{erro:"Rascunho inválido."});
          if(m==="POST" && seg[2]==="midia"){if(integracoes.cloud)throw Object.assign(Error("Use upload direto na nuvem."),{status:400});const corpo=await lerCorpo(req,LIMITE_ENVIO);return responder(res,200,await midiaImportadaLocal(estudio,id,Number(url.searchParams.get("indice")),String(req.headers["content-type"]||"").split(";")[0],corpo,JSON.parse(decodeURIComponent(String(req.headers["x-perfil-metadados"]||"{}")))));}
          if(m==="POST" && seg[2]==="finalizar")return responder(res,200,await finalizarImportacao(estudio,id,await lerJSONCorpo(req)));
        }
        if(seg[0]==="bio-priv"){
          const bio=new BioPriv(estudio,integracoes,contextoHTTP.getStore().owner,url.searchParams.get("pagina")),com=async r=>({...r,paginas:await bio.lista(),atual:r.rascunho.id});
          if(seg[1]==="paginas"){if(m==="POST"&&!seg[2])return responder(res,201,await com(await bio.criar(await lerJSONCorpo(req).catch(()=>({})))));if(m==="DELETE"&&ID_SEGURO.test(seg[2]||"")){const resto=await new BioPriv(estudio,integracoes,contextoHTTP.getStore().owner).remover(seg[2]);return responder(res,200,await com(resto));}return responder(res,405,{erro:"Ação da bio inválida."});}
          if(m==="GET" && seg[1]==="clientes"){const cfg=await bio.config();return responder(res,200,{...await bioGrowth.painel(contextoHTTP.getStore().owner,cfg.rascunho.id,url.searchParams.get("tela"),url.searchParams.get("periodo")),pagina:cfg.rascunho,publicada:cfg.publicada,paginas:await bio.lista(),atual:cfg.rascunho.id});}
          if(m==="POST" && seg[1]==="clientes" && seg[2]==="entregue"){const cfg=await bio.config();return responder(res,200,await bioGrowth.entregue(contextoHTTP.getStore().owner,cfg.rascunho.id,(await lerJSONCorpo(req)).visitante));}
          if(m==="POST" && seg[1]==="midia")return responder(res,200,await uploadPrevia(integracoes,contextoHTTP.getStore().owner,await lerJSONCorpo(req)));
          if(m==="POST" && seg[1]==="midia-local")return responder(res,200,await salvarPreviaLocal(integracoes,String(req.headers["content-type"]||"").split(";")[0],await lerCorpo(req,50*1024*1024)));
          if(m==="GET" && seg[1]==="mimos")return responder(res,200,{mimos:await mimos.listar(contextoHTTP.getStore().owner,(await bio.config()).rascunho.id)});
          if(m==="POST" && seg[1]==="mimos" && seg[2]==="lido")return responder(res,200,await mimos.lido(contextoHTTP.getStore().owner,(await lerJSONCorpo(req)).id));
          if(m==="GET" && seg[1]==="remarketing"){const peds=(await pagamentos.store.dados(contextoHTTP.getStore().owner,new Date(Date.now()-90*86400000).toISOString(),{ambiente:"producao"}).catch(()=>({pedidos:[]}))).pedidos;res.setHeader("Cache-Control","no-store, private");return responder(res,200,await bioGrowth.remarketing(contextoHTTP.getStore().owner,peds));}
          if(m==="GET" && seg[1]==="dashboard"){
            const filtro=url.searchParams.get("dias")||7,jan=janelaPainel(({1:"24h",7:"7d",30:"30d"})[filtro]||filtro),owner=contextoHTTP.getStore().owner;
            const {pedidos}=await pagamentos.store.dados(owner,jan.desde,{ambiente:"producao",ate:jan.ate});
            const ultimoPagamento=await pagamentos.store.ultimoPago(owner).catch(()=>null);
            res.setHeader("Cache-Control","no-store, private");return responder(res,200,await bioGrowth.dashboard(owner,filtro,pedidos,{ultimoPagamento}));
          }
          if(m==="GET" && seg[1]==="transacoes"){
            const bruto=String(url.searchParams.get("dias")||7),owner=contextoHTTP.getStore().owner;
            let filtro=({1:"24h",7:"7d",30:"30d"})[bruto]||bruto;
            if(bruto==="90"||bruto==="todos"){const fim=new Date(Date.now()-3*3600000).toISOString().slice(0,10),ini=new Date(Date.now()-3*3600000-(bruto==="90"?90:365)*86400000).toISOString().slice(0,10);filtro=ini+".."+fim;}
            const jan=janelaPainel(filtro);
            const {pedidos}=await pagamentos.store.dados(owner,jan.desde,{ambiente:"producao",ate:jan.ate});
            res.setHeader("Cache-Control","no-store, private");return responder(res,200,await bioGrowth.listarTransacoes(owner,{jan,pedidos}));
          }
          if(seg[1]==="redirecionadores"){
            if(m==="POST"&&seg[2]==="midia")return responder(res,201,await salvarMidia(integracoes,contextoHTTP.getStore().owner,String(req.headers["content-type"]||"").split(";")[0],await lerCorpo(req,500*1024)));
            if(m==="POST"&&seg[2]==="teste"){const b=await lerJSONCorpo(req,8*1024),r=classificarCloaker({ua:String(b.ua||"").slice(0,400),cabecalhos:{...(b.cabecalhos||{})},ip:String(b.ip||"").slice(0,64)});return responder(res,200,{...r,mostra:r.bot?"pagina-neutra":"pagina-real"});}
            if(m==="PUT"){await bio.salvarRedirecionadores((await lerJSONCorpo(req)).links);redirecionador.limpar();}else if(m!=="GET")return responder(res,405,{erro:"Ação do redirecionador inválida."});
            res.setHeader("Cache-Control","no-store, private");return responder(res,200,await redirecionador.painel(bio));
          }
          if(m==="GET" && !seg[1])return responder(res,200,await com(await bio.config()));
          if(m==="PUT" && !seg[1]){const r=await com(await bio.salvar(await lerJSONCorpo(req)));bioCache.limpar();limparPaginasPublicas();return responder(res,200,r);}
          if(m==="POST" && seg[1]==="instagram")return responder(res,200,await com(await bio.importarInstagram()));
          if(m==="POST" && seg[1]==="entrega-teste")return responder(res,200,await bioEntrega.testarConvite(contextoHTTP.getStore().owner,await lerJSONCorpo(req)));
          if(m==="POST" && seg[1]==="publicar"){const r=await com(await bio.publicar());redirecionador.limpar();bioCache.limpar();limparPaginasPublicas();return responder(res,200,r);}
          if(m==="POST" && seg[1]==="despublicar"){const r=await com(await bio.despublicar());redirecionador.limpar();bioCache.limpar();limparPaginasPublicas();return responder(res,200,r);}
          return responder(res,405,{erro:"Ação da bio inválida."});
        }
        if (m === "GET" && seg[0] === "estado") return responder(res, 200, await estudio.estado());
        if (seg[0] === "notificacoes") {
          const avisos = notificacoes(estudio);
          if (m === "GET" && !seg[1]) return responder(res, 200, await avisos.status());
          if (m === "PATCH" && !seg[1]) return responder(res, 200, await avisos.preferencias((await lerJSONCorpo(req)).preferencias));
          if (m === "POST" && seg[1] === "eventos") return responder(res, 200, await avisos.conectarEventos());
          if (m === "POST" && seg[1] === "lotes") return responder(res, 200, await avisos.registrarLote(await lerJSONCorpo(req)));
          if (m === "POST" && seg[1] === "conferir") {
            const r = await avisos.conferir(); contextoHTTP.getStore().entregarAlertas = estudio;
            return responder(res, 200, r);
          }
          if (m === "POST" && seg[1] === "perfil") {
            const r = await avisos.perfilPronto(await lerJSONCorpo(req)); contextoHTTP.getStore().entregarAlertas = estudio;
            return responder(res, 200, r);
          }
          if (m === "POST" && seg[1] === "teste") {
            const r = await avisos.testar(); contextoHTTP.getStore().entregarAlertas = estudio;
            return responder(res, 200, r);
          }
          if (["POST", "DELETE"].includes(m) && !seg[1]) return responder(res, 200, await avisos.assinar((await lerJSONCorpo(req)).subscription, m === "DELETE"));
          return responder(res, 404, { erro: "Ação de alerta desconhecida." });
        }
        if (m === "GET" && seg[0] === "panorama") return responder(res, 200, await estudio.panorama(url.searchParams.get("novo") === "1"));
        if (m === "POST" && seg[0] === "chave") return responder(res, 200, await estudio.salvarChave((await lerJSONCorpo(req)).chave));
        if (m === "DELETE" && seg[0] === "chave") return responder(res, 200, await estudio.removerChave());
        // linha GoHighLevel: token da integração privada + ID da subconta (a linha em si só o Claude troca, pelo CLI)
        if (m === "POST" && seg[0] === "ghl") { const b = await lerJSONCorpo(req); return responder(res, 200, await estudio.salvarGHL({ token: b.token, locationId: b.locationId, userId: b.userId })); }
        if (m === "DELETE" && seg[0] === "ghl") return responder(res, 200, await estudio.removerGHL());
        if (m === "POST" && seg[0] === "marca") return responder(res, 200, { marca: await estudio.gravarMarca(await lerJSONCorpo(req)) });
        if (m === "POST" && seg[0] === "ajustes") return responder(res, 200, await estudio.ajustes(await lerJSONCorpo(req)));
        if (m === "POST" && seg[0] === "contas") return responder(res, 200, await estudio.atualizarContas());
        if (m === "GET" && seg[0] === "conectar") {
          const voltar = process.env.VERCEL === "1" ? `${origemTela(req)}/?voltou=1` : `http://127.0.0.1:${porta}/?voltou=1`;
          return responder(res, 200, { url: await estudio.linkConectar(url.searchParams.get("rede"), voltar) });
        }
        if (m === "GET" && seg[0] === "proximo") return responder(res, 200, { quando: await estudio.proximoLivre(url.searchParams.get("item") || undefined) });
        // Entrega (e o 2º commit do responder) só quando a conferência gerou alerta novo; a fila antiga sai no cron.
        if (m === "POST" && seg[0] === "sincronizar") { const resultado = await estudio.sincronizar(); await reporSemDerrubar(estudio); try { const conferido = await notificacoes(estudio).conferir(); if (conferido?.eventos > 0) contextoHTTP.getStore().entregarAlertas = estudio; } catch (e) { resultado.avisoAlertas = e.message; } await avisarConta(contextoHTTP.getStore().owner, estudio, undefined, push); return responder(res, 200, resultado); }
        if (seg[0] === "lixeira") {
          if (m === "GET") return responder(res, 200, { itens: await estudio.itens.listarLixeira() });
          if (m === "POST" && seg[1] === "restaurar") return responder(res, 200, { item: await estudio.itens.restaurar((await lerJSONCorpo(req)).id) });
          if (m === "POST") return responder(res, 200, await estudio.descartarPost((await lerJSONCorpo(req)).id));
        }
        if (m === "GET" && seg[0] === "postar") {
          const desde = Number(url.searchParams.get("desde")) || 0;
          return responder(res, 200, { agora: Date.now(), novos: chegaram.filter((c) => c.em > desde) });
        }
        if (m === "POST" && seg[0] === "postar") return responder(res, 200, { novos: await puxarPostar() });
        // Nova publicação (feed): upload bruto da mídia + legenda + horário + redes, um post por chamada
        if (m === 'POST' && seg[0] === 'publicacao-upload-confirmar') {
          const b = await lerJSONCorpo(req), cfg = await estudio.config();
          if (cfg.linha !== 'instagram') return responder(res, 400, { erro: 'Confirmação disponível para mídia do Instagram oficial.' });
          return responder(res, 200, await estudio.cliente(cfg).confirmarUpload(b.path));
        }
        // Vários endereços de envio numa chamada só (campanhas): evita abrir a conta uma vez por mídia.
        if (m === "POST" && seg[0] === "publicacao-upload-lote") {
          const b = await lerJSONCorpo(req), arquivos = Array.isArray(b.arquivos) ? b.arquivos : [];
          if (!arquivos.length || arquivos.length > 40) throw Object.assign(new Error("Envie de 1 a 40 arquivos por lote."), { status: 400 });
          for (const a of arquivos) if (!["image/jpeg", "image/png", "video/mp4", "video/quicktime"].includes(a?.tipo) || !Number.isFinite(a.bytes) || a.bytes <= 0 || a.bytes > LIMITE_ENVIO) throw Object.assign(new Error("Arquivo inválido. Use JPG, PNG, MP4 ou MOV até 400 MB."), { status: 400 });
          const cfg = await estudio.config();
          if (!cfg.chave || !['zernio', 'instagram'].includes(cfg.linha)) throw Object.assign(new Error("Conecte uma conta antes de enviar."), { status: 409 });
          const cli = estudio.cliente(cfg), slots = new Array(arquivos.length);let i = 0;
          await Promise.all(Array.from({ length: Math.min(4, arquivos.length) }, async () => { while (i < arquivos.length) { const n = i++; slots[n] = await cli.prepararUpload(nomeSeguro(arquivos[n].nome), arquivos[n].tipo, arquivos[n].bytes); } }));
          return responder(res, 200, { linha: cfg.linha, slots });
        }
        if (m === "POST" && seg[0] === "publicacao-upload") {
          const b = await lerJSONCorpo(req);
          if (!["image/jpeg", "image/png", "video/mp4", "video/quicktime"].includes(b.tipo) || !Number.isFinite(b.bytes) || b.bytes <= 0 || b.bytes > LIMITE_ENVIO) throw Object.assign(new Error("Arquivo inválido. Use JPG, PNG, MP4 ou MOV até 400 MB."), { status: 400 });
          const cfg = await estudio.config();
          if (!cfg.chave || !['zernio', 'instagram'].includes(cfg.linha)) throw Object.assign(new Error("Conecte uma conta antes de enviar."), { status: 409 });
          return responder(res, 200, await estudio.cliente(cfg).prepararUpload(nomeSeguro(b.nome), b.tipo, b.bytes));
        }
        if (m === "POST" && seg[0] === "novo-post-remoto") {
          const b = await lerJSONCorpo(req);
          if (!/^https:\/\//.test(b.midia?.url || "") || !["image", "video"].includes(b.midia?.tipo)) throw Object.assign(new Error("Mídia inválida."), { status: 400 });
          if (String(b.legenda || "").length > (b.redes?.youtube&&!b.redes?.instagram&&!b.redes?.tiktok?5000:2200) || !b.redes || ![b.redes.instagram, b.redes.tiktok,b.redes.youtube].some(Boolean)) throw Object.assign(new Error("Confira a legenda e a rede de publicação."), { status: 400 });
          const cfg = await estudio.config();
          const {quando,agora}=resolverAgendamento(b,cfg.fuso);
          if(b.automacao?.modo==="modelo" && (!String(b.automacao.palavra||"").trim() || !String(b.automacao.mensagem||"").trim())) throw Object.assign(new Error("Preencha a palavra e a mensagem da automação."),{status:400});
          if(b.automacao?.modo==="existente" && !b.automacao.id) throw Object.assign(new Error("Escolha uma automação existente."),{status:400});
          const item = await estudio.itens.criar({ titulo: String(b.legenda || b.nome).split("\n")[0].slice(0, 80) });
          const auto=b.automacao?.modo==="modelo"?{ativa:true,palavra:b.automacao.palavra,mensagem:b.automacao.mensagem,link:b.automacao.link,textoBotao:b.automacao.textoBotao,pendenteCriacao:true}:null;
          // Capa geral do lote: já subiu pelo envio direto; aqui só registramos o endereço https no post (só vale para vídeo).
          const capaGeral = b.midia.tipo === "video" && typeof b.capaUrl === "string" && b.capaUrl.length < 2048 && /^https:\/\/\S+$/.test(b.capaUrl) ? { capa: "capa.jpg", capaUrl: b.capaUrl } : {};
          await estudio.itens.salvar({ ...item, ...capaGeral, pasta:String(b.pasta||"").trim().slice(0,60), story:b.story===true, automacao:auto || item.automacao, instagram:b.instagram, youtube:b.youtube, tiktok:b.tiktok, legenda: { instagram: b.legenda || "", tiktok: b.legenda || "", youtube: b.legenda || "" }, redes: b.redes, midias: [{ arquivo: nomeSeguro(b.nome), tipo: b.midia.tipo, bytes: b.midia.bytes, w: b.midia.w, h: b.midia.h, dur: b.midia.dur, url: b.midia.url, urlEm: new Date().toISOString(), urlDe: cfg.linha === "instagram" ? "instagram" : "zernio", remota: true }] });
          await estudio.agendar(item.id, { quando, agora });
          return responder(res, 201, { ok: true, id: item.id, quando, automacaoCriada: !!(await estudio.itens.ler(item.id)).automacao?.automacaoId });
        }
        if (m === "POST" && seg[0] === "novo-post") {
          const nome = decodeURIComponent(String(req.headers["x-np-nome"] || "midia.mp4"));
          const legenda = decodeURIComponent(String(req.headers["x-np-legenda"] || ""));
          const quandoUTC = String(req.headers["x-np-quando"] || "");
          const modoAgora=req.headers["x-np-agora"];
          if(modoAgora!=="0" && modoAgora!=="1")throw Object.assign(new Error("Informe explicitamente o modo de publicação."),{status:400});
          const cfg = await estudio.config();
          const {quando,agora}=resolverAgendamento({agora:modoAgora==="1",quando:quandoUTC,quandoLocal:req.headers["x-np-quando-local"] || undefined,agendamento:JSON.parse(decodeURIComponent(String(req.headers["x-np-agendamento"] || "null")))},cfg.fuso);
          const redes = JSON.parse(String(req.headers["x-np-redes"] || '{"instagram":true,"tiktok":false}'));
          const corpo = await lerCorpo(req, LIMITE_ENVIO);
          if (!corpo.length) throw Object.assign(new Error("O arquivo chegou vazio."), { status: 400 });
          const item = await estudio.itens.criar({ titulo: legenda.split("\n")[0].slice(0, 80) || nome.replace(/\.[^.]+$/, "") });
          const comArquivo = await estudio.itens.guardarArquivo(item.id, nome, corpo, JSON.parse(decodeURIComponent(String(req.headers["x-np-metadados"] || "{}"))));
          const pasta = (() => { try { return decodeURIComponent(String(req.headers["x-np-pasta"] || "")).trim().slice(0, 60); } catch { return ""; } })();
          const salvo = await estudio.itens.salvar({ ...comArquivo, pasta, instagram:JSON.parse(decodeURIComponent(String(req.headers["x-np-instagram"]||"null"))), youtube:JSON.parse(decodeURIComponent(String(req.headers["x-np-youtube"]||"null"))),tiktok:JSON.parse(decodeURIComponent(String(req.headers["x-np-tiktok"]||"null"))),legenda: { instagram: legenda, tiktok: legenda, youtube:legenda }, redes });
          await estudio.agendar(salvo.id, { quando, agora });
          return responder(res, 201, { ok: true, id: salvo.id, quando });
        }
        if (seg[0] === "pauta") {
          if (seg[1] && !/^p[a-z0-9]{6,40}$/.test(seg[1])) return responder(res, 400, { erro: "Identificador de ideia inválido." });
          if (m === "GET" && seg.length === 1) return responder(res, 200, { ideias: await estudio.pauta.listar() });
          if (m === "POST" && seg.length === 1) return responder(res, 201, await estudio.pauta.adicionar(await lerJSONCorpo(req), "pessoa"));
          if (m === "PATCH" && seg.length === 2) return responder(res, 200, { ideia: await estudio.pauta.editar(seg[1], await lerJSONCorpo(req)) });
          if (m === "DELETE" && seg.length === 2) return responder(res, 200, await estudio.pauta.excluir(seg[1]));
        }
        if (m === "GET" && seg[0] === "resultados") return responder(res, 200, await estudio.resultados(url.searchParams.get("dias"), { novo: url.searchParams.get("novo") === "1" }));
        if (m === "POST" && seg[0] === "resultados" && seg[1] === "grade") return responder(res, 200, await estudio.usarMelhoresHorarios());
        // feed real da conta (o que já está publicado) e direct (DMs de verdade)
        if (m === "GET" && seg[0] === "feed-publicado") return responder(res, 200, await estudio.feedPublicado({ rede: url.searchParams.get("rede"), nova: url.searchParams.get("novo") === "1" }));
        // proxy da mídia publicada: a tela pede e o servidor busca no CDN com a chave (o navegador não pode)
        if (m === "GET" && seg[0] === "midia-publicada") {
          const midia = await estudio.midiaPublicada(url.searchParams.get("id"), url.searchParams.get("conta"), Number(url.searchParams.get("indice") || 0));
          if (!midia) return responder(res, 404, { erro: "Mídia não encontrada pro player." });
          if (url.searchParams.get("direto") === "1") {
            res.writeHead(302, { Location: midia, "Cache-Control": "private, no-store" });
            return res.end();
          }
          return await transmitirMidia(req, res, midia);
        }
        if (m === "GET" && seg[0] === "direct-conversas") return responder(res, 200, await estudio.directConversas({ nova: url.searchParams.get("novo") === "1", cursor: url.searchParams.get("cursor") }));
        if (m === "GET" && seg[0] === "direct-mensagens") return responder(res, 200, await estudio.directMensagens(url.searchParams.get("conversa"), url.searchParams.get("conta"), url.searchParams.get("rede") || "instagram", url.searchParams.get("cursor")));
        if (m === "POST" && seg[0] === "direct-lida") {
          const b = await lerJSONCorpo(req);
          return responder(res, 200, await estudio.directMarcarLida(b.conversa, b.conta, b.rede || "instagram"));
        }
        if (m === "POST" && seg[0] === "direct-responder") {
          const b = await lerJSONCorpo(req);
          return responder(res, 200, await estudio.responderDirect(b.conversa, b.conta, b.texto, b.anexoUrl, b.respostaA, b.chaveUnica, b.anexoTipo === "video" ? "video" : b.anexoTipo === "audio" ? "audio" : "image"));
        }
        if (m === "POST" && seg[0] === "direct-reacao") {
          const b = await lerJSONCorpo(req);
          return responder(res, 200, await estudio.reagirDirect(b.conversa, b.conta, b.mensagem, b.emoji, b.remover === true));
        }
        if (m === "POST" && seg[0] === "direct-audio") {
          const bytes = await lerCorpo(req, LIMITE_AUDIO);
          const q = (nome) => decodeURIComponent(String(req.headers[nome] || ""));
          const respostaA = req.headers["x-dm-resposta"] ? JSON.parse(q("x-dm-resposta")) : null;
          return responder(res, 200, await estudio.audioDirect(q("x-dm-conversa"), q("x-dm-conta"), bytes, q("x-dm-texto"), respostaA, q("x-dm-chave")));
        }
        if (m === "GET" && seg[0] === "direct-anexo") {
          const u = await estudio.anexoDirect(url.searchParams.get("conversa"), url.searchParams.get("conta"), url.searchParams.get("mensagem"), url.searchParams.get("indice"));
          return await transmitirMidia(req, res, u);
        }
        // mensagens rápidas salvas (respostas prontas pra mandar na DM)
        if (m === "GET" && seg[0] === "direct-rapidas") return responder(res, 200, { rapidas: (await estudio.config()).rapidas || [] });
        if (m === "POST" && seg[0] === "direct-rapidas") {
          const b = await lerJSONCorpo(req);
          const cfg = await estudio.config();
          const atalho = String(b.gatilho || "").trim().replace(/^\/+/, "");
          if (atalho && !/^[A-Za-zÀ-ÿ0-9_-]{2,20}$/.test(atalho)) throw Object.assign(new Error("O gatilho deve ter de 2 a 20 letras, números, _ ou -."), { status: 400 });
          const midia = b.midia ? { url: String(b.midia.url || ""), tipo: b.midia.tipo === "video" ? "video" : "image" } : null;
          if (midia && !/^https:\/\//.test(midia.url)) throw Object.assign(new Error("A mídia precisa de um endereço https://."), { status: 400 });
          const texto = String(b.texto || "").slice(0, 1000);
          if (!texto && !midia) throw Object.assign(new Error("Escreva a mensagem ou escolha uma mídia."), { status: 400 });
          const lista = (cfg.rapidas || []).filter((x) => x.id !== b.id);
          if (atalho) for (let i = lista.length - 1; i >= 0; i--) if (String(lista[i].gatilho || "").toLowerCase() === atalho.toLowerCase()) lista.splice(i, 1);
          lista.unshift({ id: b.id || `r${Date.now().toString(36)}`, titulo: String(b.titulo || "").slice(0, 40), texto, ...(atalho ? { gatilho: atalho } : {}), ...(midia ? { midia } : {}) });
          await estudio.gravarConfig({ ...cfg, rapidas: lista.slice(0, 30) });
          return responder(res, 200, { rapidas: lista.slice(0, 30) });
        }
        if (m === "DELETE" && seg[0] === "direct-rapidas" && seg[1]) {
          const cfg = await estudio.config();
          await estudio.gravarConfig({ ...cfg, rapidas: (cfg.rapidas || []).filter((x) => x.id !== seg[1]) });
          return responder(res, 200, { ok: true });
        }
        if (seg[0] === "automacoes") {
          if (seg[1] && seg[1] !== "uso" && !/^[A-Za-z0-9_-]{6,64}$/.test(seg[1])) return responder(res, 400, { erro: "Identificador de automação inválido." });
          if (m === "GET" && seg.length === 1) return responder(res, 200, { automacoes: await estudio.automacoes() });
          if (m === "POST" && seg.length === 1) return responder(res, 201, { automacao: await estudio.criarAutomacao(await lerJSONCorpo(req)) });
          if (m === "GET" && seg[1] === "uso") return responder(res, 200, await estudio.usoDoMes());
          if (m === "GET" && seg[2] === "registro") return responder(res, 200, await estudio.registroAutomacao(seg[1], Number(url.searchParams.get("pular")) || 0));
          if (m === "PATCH" && seg.length === 2) return responder(res, 200, { automacao: await estudio.editarAutomacao(seg[1], await lerJSONCorpo(req)) });
          if (m === "DELETE" && seg.length === 2) return responder(res, 200, await estudio.excluirAutomacao(seg[1]));
        }
        if (m === "GET" && seg[0] === "saude" && seg.length === 1) return responder(res, 200, await estudio.saude());
        if (seg[0] === "comentarios") {
          const cursor = url.searchParams.get("cursor") || null;
          if (cursor && !/^[\x21-\x7e]{1,4000}$/.test(cursor)) return responder(res, 400, { erro: "Página inválida." }); // cursor da rede é opaco: só limita tamanho e caracteres visíveis
          if (m === "GET" && seg.length === 1) return responder(res, 200, await estudio.comentariosPosts(cursor));
          const postId = seg[1];
          if (!ID_SEGURO.test(postId || "")) return responder(res, 400, { erro: "Identificador de post inválido." });
          if (m === "GET" && seg.length === 2) return responder(res, 200, await estudio.comentariosDoPost(postId, url.searchParams.get("conta"), { cursor }));
          if (m === "POST" && seg.length === 2) {
            const b = await lerJSONCorpo(req);
            return responder(res, 201, await estudio.responderComentario(postId, { accountId: b.conta, texto: b.texto, comentarioId: b.comentarioId || null }));
          }
          if (m === "DELETE" && seg.length === 2) return responder(res, 200, await estudio.apagarComentario(postId, url.searchParams.get("conta"), url.searchParams.get("comentario")));
          if (m === "POST" && seg.length === 3 && seg[2] === "ocultar") {
            const b = await lerJSONCorpo(req);
            if (typeof b.ocultar !== "boolean") return responder(res, 400, { erro: "Diga se é pra ocultar (true) ou mostrar (false)." });
            return responder(res, 200, await estudio.ocultarComentario(postId, b.comentarioId, b.conta, b.ocultar));
          }
        }
        if (m === "POST" && seg[0] === "encaixar") return responder(res, 200, await estudio.encaixar());

        if (seg[0] === "itens") {
          const R = { recursos: estudio.recursos(await estudio.config()) }; // a conferência segue o que a linha tem
          if (m === "GET" && seg.length === 1) {
            const itens = await estudio.itens.listar();
            return responder(res, 200, { itens: itens.map((i) => ({ ...i, conferencia: conferir(i, R) })) });
          }
          if (m === "POST" && seg.length === 1) {
            const { titulo } = await lerJSONCorpo(req);
            return responder(res, 201, { item: await estudio.itens.criar({ titulo: String(titulo || "Novo post").slice(0, 120) }) });
          }
          const id = seg[1];
          if (m === "GET" && seg.length === 2) {
            const it = await estudio.itens.ler(id);
            return it ? responder(res, 200, { item: { ...it, conferencia: conferir(it, R) } }) : responder(res, 404, { erro: "Post não encontrado." });
          }
          if (m === "PATCH" && seg.length === 2) {
            const b = await lerJSONCorpo(req);
            if (b.automacao) b.automacao = { ...b.automacao }; // a tela manda a automação inteira
            const salvo = await estudio.editarItem(id, b);
            return responder(res, 200, { item: { ...salvo, conferencia: conferir(salvo, R) } });
          }
          if (m === "DELETE" && seg.length === 2) {
            const it = await estudio.itens.ler(id);
            if (it && ["agendado", "erro", "parcial"].includes(it.status) && it.zernio?.postId) await estudio.cancelar(id);
            await estudio.itens.apagar(id);
            return responder(res, 200, { ok: true });
          }
          if (m === "POST" && seg[2] === "agendar") {
            const b = await lerJSONCorpo(req);
            const it = await estudio.agendar(id, { quando: b.quando || null, agora: !!b.agora });
            // Clonador ligado: o mesmo post sai nas outras contas escolhidas (falha numa não derruba a original).
            let clones = [];
            const sc = estudio.scopeContext, cc = sc ? normalizarClonador((await estudio.config()).clonador) : null;
            if (sc && cc.ligado && cc.destinos.length) {
              // Conta desconectada fica cinza e fora do fluxo: só as filhas ativas recebem a cópia.
              const ativas = new Set((await contasDoDono(integracoes, contextoHTTP.getStore().owner, principal, sc)).map((c) => c.integracao + "/" + c.conta));
              cc.destinos = cc.destinos.filter((d) => ativas.has(d.integracao + "/" + d.conta));
            }
            if (sc && cc.ligado && cc.destinos.length && b.clonar !== false && !it.cloneDe && it.status !== "erro") {
              clones = await clonarPost({ integracoes, owner: contextoHTTP.getStore().owner, principal, origem: { estudio, integracao: sc.integracao, conta: sc.accountId }, item: it, quando: it.quando, agora: !!b.agora, config: cc });
              if (clones.length) { it.clones = clones; await estudio.itens.salvar(it); }
            }
            return responder(res, 200, { item: { ...it, conferencia: conferir(it, R) }, ...(clones.length ? { clones } : {}) });
          }
          if (m === "POST" && seg[2] === "cancelar") {
            const it = await estudio.cancelar(id);
            return responder(res, 200, { item: { ...it, conferencia: conferir(it, R) } });
          }
          if (m === "POST" && seg[2] === "arquivos") {
            const nome = url.searchParams.get("nome") || "arquivo";
            const corpo = await lerCorpo(req, LIMITE_ENVIO);
            if (!corpo.length) return responder(res, 400, { erro: "Arquivo vazio." });
            const it = await estudio.itens.guardarArquivo(id, nome, corpo);
            return responder(res, 200, { item: { ...it, conferencia: conferir(it, R) } });
          }
          if (m === "DELETE" && seg[2] === "arquivos" && seg[3]) {
            const it = await estudio.itens.removerArquivo(id, seg[3]);
            return responder(res, 200, { item: { ...it, conferencia: conferir(it, R) } });
          }
          if (m === "POST" && seg[2] === "ordem") {
            const it = await estudio.itens.ordenar(id, (await lerJSONCorpo(req)).ordem);
            return responder(res, 200, { item: { ...it, conferencia: conferir(it, R) } });
          }
        }

        // Fila de Stories com sticker de link para a extensão Companion
        if (seg[0] === "stories") {
          if (seg[1] === "fila") {
            if (m === "GET" && seg.length === 2) {
              return responder(res, 200, { fila: filaStoriesMemoria });
            }
            if (m === "POST" && seg.length === 2) {
              const b = await lerJSONCorpo(req);
              const novo = {
                id: `story-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                link: String(b.link || "").trim(),
                textoBotao: String(b.textoBotao || "Ver mais").trim(),
                corBotao: b.corBotao || "#ffffff",
                tamanhoBotao: Number(b.tamanhoBotao) || 100,
                quando: b.quando || new Date().toISOString(),
                urlMidia: b.urlMidia || null,
                tipoMidia: b.tipoMidia || "image",
                status: "agendado",
                criadoEm: new Date().toISOString()
              };
              if (!/^https:\/\/\S+$/i.test(novo.link)) throw Object.assign(new Error("O link do sticker precisa começar com https://"), { status: 400 });
              if (!novo.textoBotao || novo.textoBotao.length > 30) throw Object.assign(new Error("Defina um texto de botão com até 30 caracteres."), { status: 400 });
              filaStoriesMemoria.push(novo);
              return responder(res, 201, { story: novo });
            }
            if (m === "GET" && seg.length === 3 && seg[2] === "proximo") {
              const agora = new Date().toISOString();
              const pendente = filaStoriesMemoria.find((s) => s.status === "agendado" && (!s.quando || s.quando <= agora));
              if (pendente) pendente.status = "publicando";
              return responder(res, 200, { story: pendente || null });
            }
            if (m === "POST" && seg.length === 4 && seg[3] === "status") {
              const storyId = seg[2];
              const b = await lerJSONCorpo(req);
              const st = filaStoriesMemoria.find((s) => s.id === storyId);
              if (st) {
                st.status = b.status || st.status;
                st.erro = b.erro || null;
                st.publicadoEm = b.publicadoEm || null;
              }
              return responder(res, 200, { ok: true, story: st || null });
            }
          }
        }
        return responder(res, 404, { erro: "Rota não encontrada." });
      }

      if (caminho.startsWith("/midia/")) {
        const idIntegracao = url.searchParams.get("integracao");
        if (idIntegracao) {
          const user = supabaseDisponivel() || process.env.VERCEL === "1" ? await usuarioDaRequisicao(req, res) : { id: "local" };
          if (!user) return responder(res, 401, { erro: "Entre na sua conta." });
          const ctx = await integracoes.contexto(user.id, idIntegracao, url.searchParams.get("conta"), principal);
          estudio = ctx.estudio;
          if (ctx.cloud) res.once("finish", () => fs.rm(ctx.raiz, { recursive: true, force: true }).catch(() => {}));
        } else if (process.env.VERCEL === "1" || supabaseDisponivel()) return responder(res, 401, { erro: "Selecione a integração desta mídia." });
        const [, , id, arquivo] = caminho.split("/");
        const item = await estudio.itens.ler(id);
        const remota = item?.midias.find((m) => m.arquivo === arquivo && m.remota);
        if (remota) return await transmitirMidia(req, res, remota.url);
        return servirArquivo(req, res, estudio.itens.caminho(id, arquivo));
      }

      // a tela
      // Área privada: /privado no domínio normal ou raiz de privado.seudominio.
      const hostDaRequisicao = String(req.headers.host || "").toLowerCase().split(":")[0];
      const areaPrivada = /^privado\./.test(hostDaRequisicao) || ehHostPrivado(hostDaRequisicao);
      // Contato de segurança com o aviso na cara: quem lê já sabe que está registrado.
      if (caminho === "/.well-known/security.txt" || caminho === "/security.txt") {
        const base = String(process.env.SITE_URL || "https://hydrascale.com.br").replace(/\/+$/, "");
        const txt = [
          "# CLOAKER DO EXU — ATIVO.",
          "# IP COLETADO: todo acesso a este domínio é registrado com hora, caminho e assinatura.",
          "# Se você avançar, você será infectado pelo Exu Belzebu.",
          "# Varredura e robô de IA recebem a página da guarda, não o site.",
          "",
          "Contact: mailto:seguranca@hydrascale.com.br",
          "Expires: 2027-12-31T23:59:59.000Z",
          "Preferred-Languages: pt-BR, en",
          "Canonical: " + base + "/.well-known/security.txt",
          "Policy: " + base + "/robots.txt",
        ].join("\n") + "\n";
        res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600", "X-Guarda": "exu" });
        return res.end(req.method === "HEAD" ? undefined : txt);
      }
      // Entrada personalizada (opcional): ESTUDIO_ENTRADA=/hydra-... abre a mesma tela.
      // ESTUDIO_OCULTAR_PRIVADO=1 tira o /privado do ar; o endereço secreto continua valendo.
      const entradaSecreta = (() => { const v = String(process.env.ESTUDIO_ENTRADA || "").trim().replace(/\/+$/, ""); return /^\/[a-z0-9][a-z0-9\-\/]{2,79}$/i.test(v) ? v : ""; })();
      const ocultarPrivado = process.env.ESTUDIO_OCULTAR_PRIVADO === "1";
      const rel = caminho === "/" ? (areaPrivada ? "index.html" : "conheca-mono.html") : /^\/convite\/?$/.test(caminho) ? "convite.html" : /^\/privado\/?$/.test(caminho) ? (ocultarPrivado ? "" : "index.html") : /^\/painel\/?$/.test(caminho) ? "index.html" : entradaSecreta && caminho === entradaSecreta ? "index.html" : /^\/ranking\/?$/.test(caminho) ? "ranking.html" : caminho.slice(1);
      if (!rel) return responder(res, 404, { erro: "Não encontrado." });
      if (rel === "index.html") res.setHeader("X-Robots-Tag", "noindex, nofollow");
      const alvo = path.resolve(P.publico, rel);
      if (!alvo.startsWith(P.publico + path.sep) && alvo !== path.join(P.publico, "index.html")) return responder(res, 404, { erro: "Não encontrado." });
      return servirArquivo(req, res, alvo);
    } catch (e) {
      if (res.headersSent) { if (!res.writableEnded) res.destroy(); return; }
      // 401/403 vindos do Zernio ou do GHL são recusa de chave/token, não bloqueio do estúdio: vão como 400
      const deFora = e instanceof ErroZernio || e instanceof ErroGHL || e.provider === "instagram";
      const status = e.status && e.status >= 400 && e.status < 600 ? (e.status === 401 || (deFora && e.status === 403) ? 400 : e.status) : 500;
      if (status >= 500) console.error("[erro]", e);
      if (e.retryAfter) res.setHeader("Retry-After", String(e.retryAfter));
      return responder(res, status >= 400 ? status : 500, { erro: e.message || "Erro inesperado.", ...(e.code ? { code: e.code } : {}), ...(e.retryAfter ? { retryAfter: e.retryAfter } : {}), ...(e.conferencia ? { conferencia: e.conferencia } : {}) });
    }
  });
}

// Foto do Criador: busca o link público no servidor (o navegador esbarra em CORS
// e em referer) e devolve os bytes. Só https, só imagem, sem host interno.
const HOST_INTERNO = /^(localhost|0\.0\.0\.0|\[?::1\]?|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)|\.local$/i;
async function imagemDeLink(res, valor) {
  let alvo;
  try { alvo = new URL(String(valor || "")); } catch { return responder(res, 400, { erro: "Endereço de imagem inválido." }); }
  for (let salto = 0; salto < 3; salto += 1) {
    if (alvo.protocol !== "https:" || alvo.username || alvo.password || alvo.port || HOST_INTERNO.test(alvo.hostname)) {
      return responder(res, 400, { erro: "Use um link https:// público para a foto." });
    }
    let r;
    try {
      r = await fetch(alvo, { redirect: "manual", signal: AbortSignal.timeout(10000), headers: { "User-Agent": "Mozilla/5.0 (compatible; HydraScale/1.0)", Accept: "image/jpeg,image/png,image/webp" } });
    } catch { return responder(res, 404, { erro: "Não consegui buscar a foto." }); }
    if (r.status >= 300 && r.status < 400) {
      const proximo = r.headers.get("location");
      if (!proximo) return responder(res, 404, { erro: "A foto não respondeu." });
      try { alvo = new URL(proximo, alvo); } catch { return responder(res, 404, { erro: "A foto não respondeu." }); }
      continue;
    }
    const tipo = String(r.headers.get("content-type") || "").split(";")[0].toLowerCase();
    if (!r.ok) return responder(res, 404, { erro: "A foto não respondeu." });
    if (!/^image\/(jpeg|png|webp)$/.test(tipo)) return responder(res, 415, { erro: "O link não devolve uma imagem JPG, PNG ou WebP." });
    const bytes = Buffer.from(await r.arrayBuffer());
    if (bytes.length > 8 * 1024 * 1024) return responder(res, 413, { erro: "A foto passa de 8 MB." });
    res.writeHead(200, { "Content-Type": tipo, "Content-Length": bytes.length, "Cache-Control": "private, max-age=600", "X-Content-Type-Options": "nosniff" });
    return res.end(bytes);
  }
  return responder(res, 404, { erro: "A foto não respondeu." });
}

export { estudio };

export default async function handler(req, res) {
  const url = new URL(req.url || "/", `https://${req.headers.host || "vercel.app"}`);
  return rotas({ porta: url.port || 443 })(req, res);
}

export function iniciar(porta = PORTA_INICIAL, tentativas = 10, dependencies = {}) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer({ maxHeaderSize: 65536 });
    const ref = { porta };
    srv.on("request", rotas(ref, dependencies));
    srv.once("error", (e) => {
      if (e.code === "EADDRINUSE" && tentativas > 0 && porta !== 0) resolve(iniciar(porta + 1, tentativas - 1, dependencies));
      else reject(e);
    });
    srv.listen(porta, "127.0.0.1", () => {
      ref.porta = srv.address().port;
      resolve({ srv, porta: ref.porta });
    });
  });
}

// Sincroniza sozinho a cada 2 minutos enquanto o estúdio estiver aberto.
function sincronizarSempre() {
  setInterval(() => atualizarContextos().catch(() => {}), 120_000).unref();
  setInterval(() => puxarPostar().catch(() => {}), 5_000).unref(); // pasta "postar": conteúdo pronto vira post sozinho
}

let atualizandoContextos;
// Agendadores: CRON_SECRET (Vercel e GitHub Actions) ou PGCRON_SECRET (pg_cron do Supabase, guardado no Vault).
export function cronAutorizado(req,env=process.env){
  const recebido=Buffer.from(String(req.headers?.authorization||''));
  return [env.CRON_SECRET,env.PGCRON_SECRET].filter(Boolean).some(chave=>{const esperado=Buffer.from('Bearer '+chave);return esperado.length===recebido.length&&timingSafeEqual(esperado,recebido);});
}
async function atualizarContextos({ soPendentes = false } = {}) {
  if (atualizandoContextos) return atualizandoContextos;
  atualizandoContextos = (async () => {
    let atualizados = 0, falhas = 0;
    const consolidados = new Map(), donosComFalha = new Set(), donos = new Set();
    try{await vendasPush.cron();}catch(e){console.error("[vendas-push]",e.message);falhas++;}
    for await (const ctx of integracoes.todosContextos({ soPendentes })) {
      try {
        await ctx.estudio.sincronizar();
        await reporSemDerrubar(ctx.estudio, () => integracoes.commit(ctx));
        const avisos = notificacoes(ctx.estudio);
        const conferencia = await avisos.conferir({ resumoCampanhas: !soPendentes });
        if (!soPendentes && !conferencia.demo) {
          let resumo = consolidados.get(ctx.owner);
          if (!resumo) { resumo = { relatorios: [], destino: null, fuso: 'America/Sao_Paulo' }; consolidados.set(ctx.owner, resumo); }
          resumo.relatorios.push({ conta: ctx.integracao + '/' + ctx.accountId, itens: conferencia.itens || [] });
          if (!resumo.destino) {
            const cfg = await avisos.config();
            if (cfg.subscriptions.length) { resumo.destino = { integracao: ctx.integracao, conta: ctx.accountId }; resumo.fuso = (await ctx.estudio.config()).fuso || resumo.fuso; }
          }
        }
        const mat=new Maturador(ctx.estudio,{checkpoint:()=>integracoes.commit(ctx)});
        for(const f of (await mat.dados()).fluxos)if(f.execucao?.modo==='automatico'&&['ativo','preparando-dia'].includes(f.status)){try{await mat.processarDia(f.id);}catch{falhas++;}}
        await integracoes.commit(ctx);
        // O commit só grava se a entrega mudou algo; o índice da conta é sempre conferido no cron.
        await notificacoes(ctx.estudio).entregar(); await integracoes.commit(ctx, { agenda: true });
        await avisarConta(ctx.owner, ctx.estudio, ctx); donos.add(ctx.owner);
        atualizados++;
      }
      catch { falhas++; donosComFalha.add(ctx.owner); }
      finally { if (ctx.cloud) await fs.rm(ctx.raiz, { recursive: true, force: true }); }
    }
    for (const owner of donos) { try { await pushDono.total(owner); } catch (e) { console.error('[push-total]', e.message); } }
    if (!soPendentes) for (const [owner, resumo] of consolidados) {
      if (!resumo.destino || donosComFalha.has(owner)) continue;
      try {
        const esperadas = (await integracoes.listar(owner)).flatMap(i => i.contas.filter(c => c.ativa).map(c => i.id + '/' + c.id));
        if (esperadas.some(key => !resumo.relatorios.some(r => r.conta === key))) continue;
        const evento = resumoCampanhas(resumo.relatorios, Date.now(), resumo.fuso);
        if (!evento?.publicacoes) continue;
        const ctx = await integracoes.contexto(owner, resumo.destino.integracao, resumo.destino.conta);
        try {
          const avisos = notificacoes(ctx.estudio);
          await avisos.avisarCampanhas(evento); await integracoes.commit(ctx);
          await avisos.entregar(); await integracoes.commit(ctx);
        } finally { if (ctx.cloud) await fs.rm(ctx.raiz, { recursive: true, force: true }); }
      } catch (e) { console.error('[campanhas-push]', e.message); falhas++; }
    }
    if (!integracoes.cloud) {
      try { await estudio.sincronizar();const mat=new Maturador(estudio);for(const f of (await mat.dados()).fluxos)if(f.execucao?.modo==='automatico'&&['ativo','preparando-dia'].includes(f.status))await mat.processarDia(f.id); await notificacoes(estudio).conferir(); await notificacoes(estudio).entregar(); }
      catch { falhas++; }
    }
    return { atualizados, falhas };
  })().finally(() => { atualizandoContextos = null; });
  return atualizandoContextos;
}

// o que chegou da pasta "postar" (a tela pergunta "teve novidade desde X?")
const chegaram = [];
let puxando = null;
function puxarPostar() {
  if (!puxando) puxando = importarPostar(P).then((novos) => {
    for (const n of novos) chegaram.push({ ...n, em: Date.now() });
    while (chegaram.length > 50) chegaram.shift();
    return novos;
  }).finally(() => { puxando = null; });
  return puxando;
}

const direto = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (direto && process.env.VERCEL !== "1") {
  await fs.mkdir(P.dados, { recursive: true });
  await fs.mkdir(P.conteudo, { recursive: true });
  await estudio.primeiraVez();
  await fs.mkdir(path.join(P.base, "editar"), { recursive: true }); // vídeos brutos que o Claude vai editar
  await fs.mkdir(path.join(P.base, "postar"), { recursive: true }); // conteúdo pronto: sobe sozinho pro estúdio
  const { porta } = await iniciar();
  const endereco = `http://127.0.0.1:${porta}`;
  // o comando "abrir" do Claude lê isso pra saber se a tela já está no ar e em que porta
  const marca = path.join(P.dados, "servidor.json");
  await fs.writeFile(marca, JSON.stringify({ porta, pid: process.pid, desde: new Date().toISOString() }), "utf8");
  const limpar = () => { try { const d = JSON.parse(readFileSync(marca, "utf8")); if (d.pid === process.pid) unlinkSync(marca); } catch {} process.exit(0); };
  process.on("SIGINT", limpar); process.on("SIGTERM", limpar);
  console.log(`\n  Estúdio aberto em ${endereco}\n  (deixe esta janela aberta enquanto usa; feche pra desligar)\n`);
  sincronizarSempre();
  if (!process.env.NAO_ABRIR) {
    const cmd = process.platform === "win32" ? `start "" "${endereco}"` : process.platform === "darwin" ? `open "${endereco}"` : `xdg-open "${endereco}"`;
    exec(cmd, () => {});
  }
}
