import {escolherContextoConta} from './account-switcher.mjs';
import {vBibliotecaConteudo,instalarBibliotecaConteudo} from './library-studio.mjs?v=20261212-story5';
import {instalarSincronizacaoFotos} from './account-photo-sync.mjs';
import {painelLocal,vencido,criarAtividade,criarRecuo,INTERVALO_SINCRONIA,INTERVALO_FEED} from './ritmo.mjs';
import {vRanking,vPerfilRanking,instalarGrowthTools} from './growth-tools.mjs';
import {instalarRankingGeral} from './ranking-flutuante.mjs?v=7';
import {vPainelPagamentos,instalarPainelPagamentos,carregarPagamentos} from './payments-view.mjs?v=3';
import {vMachine,instalarMachine,carregarMachine} from './machine-studio-view.mjs?v=4.192.0-r9';
import { urlEmbedInstagram, ativarEmbedReel } from './instagram-embed.mjs';
import {vClientesBio,desenharCalorBio,csvClientes} from "./bio-clients-v2.mjs";
import {vPainelPriv} from "./bio-dashboard-view.mjs";
import {vTransacoesPriv} from "./bio-transacoes-view.mjs";
import {iniciarGlobo} from "./bio-globe.mjs?v=2";
import {iniciarPeriodoPriv} from "./bio-period-picker.mjs";
const atividade=criarAtividade(),recuoDm=criarRecuo();atividade.observar(window,document);
let limparPrivVisual=()=>{};
import {BUMPS_PRONTOS,OFERTAS_PADRAO} from "./bio-growth-config.mjs";
import {vRemarketing,csvRemarketing,contatosDoSegmento,MODELOS as MODELOS_RM} from "./bio-remarketing-view.mjs";
import {aplicarIdentidadePerfil,contaAtivaNoChrome} from './profile-identity.mjs';
import {nomeDiferente} from './nome-perfil.mjs';
const nomesUsadosPorPerfil=new WeakMap();   // por perfil de origem: cada conta de destino recebe um nome diferente
import {vImportarPerfil,instalarImportadorPerfil} from "./profile-import-view.mjs?v=20261208-separacao1";
import { vCofre, montarCofre } from "./cofre.mjs?v=api1";
import { vHydraSms, montarHydraSms } from "./hydrasms.mjs?v=sirius9";
import { vProxies, montarProxies } from "./proxies.mjs?v=1";
import { vNavegadores, montarNavegadores } from "./navegadores.mjs?v=3";
import { vCriador, montarCriador } from "./criador.mjs?v=48";
import { instalarIdioma, definirIdioma, idioma, traduzir } from "./idioma.mjs?v=1";
import { vProspeccao, montarProspeccao } from "./prospeccao.mjs?v=1";
import { vReelsMassa, montarReelsMassa } from "./reels-massa.mjs?v=biblioteca1";
import { vAdmin, montarAdmin, mostrarAvisos, vBloqueio, vManutencao } from "./admin.mjs?v=senha2-ms";
import { carregarChaveExt, acaoChaveExt } from "./chave-extensao.mjs";
import {capturarPublicacao,restaurarPublicacao} from './publication-position.mjs';
import {planoPublicacao,vResumoAgenda,resolverAgendamento} from './publication-schedule.mjs';
import {vBioPriv,instalarEditorBio} from './bio-editor.mjs';
import {vRedirecionador,instalarRedirecionador} from './bio-redirect-view.mjs?v=13';
import {EXTRAS_PADRAO} from './bio-model.mjs';
import {vPainelContas} from './hydra-contas.mjs';
import {vOpcoesPlataformas,lerOpcoesPlataformas} from "./platform-options-view.mjs";
import {errosPlataformas,youtubePadrao} from "./platform-settings.mjs";
import {secaoEdicaoLocal, vBibliotecaVideos} from "./local-editing.mjs";
import { uploadDireto, medirArquivoBrowser, tipoArquivo, adequarFotoFeed } from "./media-upload.mjs";
import { instalarLixeiraToque } from "./trash-touch.mjs";
import {iniciarPainelVendasPush,vAjustesLimitados} from "./sale-push-view.mjs";
import { iniciarPwa, instalarPwa, ativarNotificacoes, desativarNotificacoes, vPwa } from "./pwa.mjs?v=3";
import { vIntegracoes, vSeletorIntegracoes, vConfirmarRemocaoIntegracao } from "./integrations-view.mjs";
import { vAlertas } from "./alertas-view.mjs?v=2";
// Tela do estúdio. Sem framework: estado em S, telas montadas por funções v*(), cliques por data-acao.
import { conferir, temErro, LIMITES, fmtSeg } from "./conferencia.mjs";
import { quandoLegivel, somaDias, diaDaSemana, quandoValido, somaMinutos, agoraNoFuso } from "./agenda.mjs";
import { graficoLinha } from "./grafico.mjs";
import { montarVariacoes, textoPreview, passosPreviewDirect } from "./direct-preview.mjs";
import { vPanorama } from "./panorama-view.mjs";
import { vCaixaDm } from "./dm-view.mjs";
import { marcarConversaLida, aplicarLeiturasDm } from "./dm-read-state.mjs";
import { iniciarGravacao } from "./audio-recorder.mjs";
import { normalizarHashtags, legendaPublicacao } from "./publication-options.mjs";
import { vPublicacao } from "./publication-view.mjs";
import { filaPadrao, normalizarFila, ordenarArquivos, copiasDaFila, descompassoAudio, LIMITE_FILA } from "./fila-plano.mjs";
import { lerFilaDoDom } from "./fila-view.mjs";
import { vStoryLink, podePrepararStory, usuarioDoStory, contaNoCofre } from "./story-link.mjs?v=20261222-seq1";
import { definirPadraoStory } from "./story-padrao.mjs?v=1";
import { instalarPostarTodoDia } from "./story-todo-dia.mjs?v=3";
import { criarReplicas, proximaDevida, publicarReplica, publicarPreparado, resumoReplica, mencaoValida as mencaoReplicaValida, pendente as replicaPendente } from "./story-replicas.mjs?v=cofre1";
import { vCanvas, montarCanvas } from "./canvas.mjs?v=5";
import { vDashboard, montarDashboard } from "./dashboard.mjs?v=1.1.6-idioma";
import { vTelegram, montarTelegram } from "./telegram.mjs?v=20261230-clonador18";
import { instalarEditorStory, estiloSticker, estiloMencao, pedirCompanion, detectarCompanion, VERSAO_COMPANION } from "./story-editor.mjs";
import {procurarBotao} from './story-botao.mjs?v=1';
import { rotuloConexaoPublicacao } from "./conexao-meta.mjs";
import { instagramLoginViewModel, instagramLoginErrorMessage } from "./instagram-login-ui.mjs";
import { lerEstadoLogin, vLogin, montarLogin, registrarZernioNoBanco, mostrarBoasVindas } from "./login.mjs?v=6";
import { vFerramentas } from "./ferramentas-view.mjs?v=6";
import { vCloacker, montarCloacker } from "./cloacker.mjs?v=18";

// Área privada: Painel, Hydra Priv, Remarketing, Machine Studio e Bot Telegram
// ficam num endereço próprio (/privado ou privado.seudominio), fora do menu do Estúdio.
const HOST = String(location.hostname || "");
const AREA_PRIVADA = /^(hydrapriv|privado)\./i.test(HOST) || /^\/privado\/?$/i.test(location.pathname || "");
const ABAS_PRIVADAS = ["priv-painel", "transacoes", "bio-priv", "redirecionador", "clientes", "remarketing", "cloacker", "machine", "telegram", "ferramentas", "integracoes"];
// Abas que aparecem nas duas plataformas (Hydra Scale e Hydra Priv).
const ABAS_COMPARTILHADAS = ["telegram"];
const HOST_PRINCIPAL = HOST.replace(/^(hydrapriv|privado)\./i, "") || "127.0.0.1";
// Troca entre as duas áreas: só aparece para quem tem acesso ao Hydra Scale (contas restritas não veem).
function urlAreaPrivada() {
  const porta = location.port ? ":" + location.port : "";
  if (/^(localhost|127\.0\.0\.1)$/i.test(HOST)) return `${location.protocol}//${HOST}${porta}/privado#priv-painel`;
  if (/^www\./i.test(HOST)) return `https://hydrapriv.${HOST.replace(/^www\./i, "")}${porta}/painel#priv-painel`;
  if (/(^|\.)hydrascale\.com\.br$/i.test(HOST)) return "https://hydrapriv.hydrascale.com.br/painel#priv-painel";
  return `${location.origin}/privado#priv-painel`;
}
function urlAreaPrincipal() {
  const porta = location.port ? ":" + location.port : "";
  return `${location.protocol}//${HOST_PRINCIPAL}${porta}/painel#semana`;
}
function configurarTrocaArea(restrito) {
  const a = document.querySelector("#trocaArea");
  if (!a) return;
  if (restrito) { a.hidden = true; a.removeAttribute("href"); return; }
  const nome = a.querySelector("#trocaAreaNome");
  if (AREA_PRIVADA) {
    a.href = urlAreaPrincipal();
    a.title = "Voltar ao Hydra Scale";
    a.setAttribute("aria-label", "Trocar de área: voltar ao Hydra Scale");
    if (nome) nome.textContent = "Hydra Scale";
  } else {
    a.href = urlAreaPrivada();
    a.title = "Abrir o Hydra Priv";
    a.setAttribute("aria-label", "Trocar de área: abrir o Hydra Priv");
    if (nome) nome.textContent = "Hydra Priv";
  }
  a.hidden = false;
}
function prepararArea() {
  if (document.documentElement?.dataset) document.documentElement.dataset.area = AREA_PRIVADA ? "privada" : "estudio";
  const menu = document.querySelector("#menuLateral");
  if (!menu) return;
  menu.querySelectorAll(".aba").forEach((b) => {
    const daqui = ABAS_PRIVADAS.includes(b.dataset.aba);
    const compartilhada = ABAS_COMPARTILHADAS.includes(b.dataset.aba);
    // No Estúdio some o que é só da área privada, menos as abas compartilhadas.
    b.hidden = AREA_PRIVADA ? !daqui : (daqui && !compartilhada);
    if (AREA_PRIVADA) b.removeAttribute("data-modo-hot");
  });
  const marca = document.querySelector(".marca");
  if (marca) marca.setAttribute("href", AREA_PRIVADA ? "#priv-painel" : "#semana");
  if (!AREA_PRIVADA) return;
  // Sem grupos na área privada: o menu é curto e todas as abas ficam abertas.
  menu.querySelectorAll(".aba").forEach((b) => {
    if (b.dataset.aba && ABAS_PRIVADAS.includes(b.dataset.aba)) {
      delete b.dataset.grupo;
      b.classList.remove("grupo-fechado");
    }
  });
  menu.querySelectorAll(".nav-grupo").forEach((g) => (g.style.display = "none"));
  // Painel abre a área: as abas privadas sobem para o topo nesta ordem.
  const ordem = ["priv-painel", "transacoes", "bio-priv", "cloacker", "remarketing", "machine", "telegram", "ferramentas", "integracoes"];
  const abas = ordem.map((a) => menu.querySelector(`.aba[data-aba="${a}"]`)).filter(Boolean);
  abas.forEach((b) => menu.appendChild(b));
  const nome = document.querySelector("#marcaNome");
  if (nome) nome.textContent = "Hydra Priv";
  const sub = document.querySelector("#marcaSub");
  if (sub) sub.textContent = "Seu território de criação.";
  document.title = "Hydra Priv";
}
prepararArea();

const S = {
  estado: null, erroCarregamento: null, itens: [], aba: "semana", sel: null, ed: null, filtro: "todos",
  semanaIni: null, previa: "instagram", slide: 0, legRede: "instagram", tema: "sistema",
  salvarTimer: null, salvando: false, confirmaExcluir: false, arrastando: null,
  autos: null, uso: null, autoAberta: null, registro: {}, autoEditando: null, confirmaAuto: null,
  novaAuto: null, novaBaseMensagem: "", novaVariacoes: [], novaVariacao: 0, res: null, resDias: 30, resCarregando: false, resMetrica: "views",
  pauta: null, pautaEd: null, verDescartadas: false,
  // Conversas: parte aberta (comentarios | respostas), posts com comentário, post escolhido e a conversa dele
  convParte: "dms",
  autoFiltro: "todas", novaPreview: "direct",
  instagramStatus: null,
  loginUsuario: null,
  feedPub: null, feedAba: "publicado",
  dms: null, dmSel: null, dmConv: null, dmTexto: "", dmEnviando: false, rapidas: null,
  dmMidia: null, dmPendentes: [], dmRapidasAbertas: false, dmBusca: "", dmSalvandoMidia: false,
  storyLink: {
    arquivo: null,
    midiaPreview: "",
    tipoMidia: "image",
    link: "",
    textoBotao: "Ver mais",
    corBotao: "#ffffff",
    tamanhoBotao: 100,
    stickerX:50, stickerY:70, instagramTabId:null, diagnostico:null, confirmarConta:false,
    quando: "",
    repetir23h:true,campanhaId:'',campanhaNome:'',campanhasStory:[],
    extensaoInstalada: false,
  },
  storiesFila: [], storyAgendamentos: [], storyAgendamentosErro: "",
  cPosts: null, cCarregando: false, cSel: null, cConv: null, cSoSem: false, cResp: null, cRespTexto: "", cConfirma: null,
  saude: null, alertas: null, clonador: null, bioPriv:null, modoHot:false, clientes:null, privPainel:null, privDias:7, transacoes:null, transacoesDias:7, transacoesFiltro:"todos", ftCat:"todas", ftAba:"inicio", ftBib:null, ftWf:null, ftBusca:"", ftLimite:24, remarketing:null, rmSeg:"pix_abandonado", rmModelos:null, rmFeitos:null,
};
function lerLocal(k) { try { return localStorage.getItem(k); } catch { return null; } }
function chaveStory() { return "estudio-story-publication-state/"+[S.loginUsuario?.id || "local",S.integracaoId || "local",S.contaId || "local"].join("/"); }
const chaveMeuLink = () => "hydra-story-meu-link/"+(S.loginUsuario?.id || "local"); // último link do dono, usado quando a mídia já traz um botão
function lerStoryPublicationState() { try { return JSON.parse(lerLocal(chaveStory()) || "{}"); } catch { return {}; } }
function salvarStoryPublicationState() {
  const { aguardandoPublicacao=false, publicacaoIndefinida=false, publicado=false,draftId=null,instagramTabId=null,ajustesManuais=false,estiloConfirmado=false,linkVerificado=false,mediaId=null,agendado=false,agendadoQuando=null,jobId=null,modoEnvio="agora",quando="",mencao="",mencaoVerificada=false,repetir23h=true,campanhaId='',campanhaNome='' } = S.storyLink;
  gravarLocal(chaveStory(),JSON.stringify({aguardandoPublicacao,publicacaoIndefinida,publicado,draftId,instagramTabId,ajustesManuais,estiloConfirmado,linkVerificado,mediaId,agendado,agendadoQuando,jobId,modoEnvio,quando,mencao,mencaoVerificada,repetir23h,campanhaId,campanhaNome}));
}
async function carregarAgendamentosStory() {
  if(!S.storyLink.extensaoInstalada || S.storyLink.extensaoVersao!==VERSAO_COMPANION) return;
  const ownerKey=chaveStory();
  try {
    const r=await pedirCompanion("ESTUDIO_STORY_LISTAR_AGENDADOS","ESTUDIO_STORY_AGENDADOS_RESULT",{ownerKey},8000);
    if(ownerKey!==chaveStory()) return;
    if(!r?.ok) throw Error(r?.note || "Não foi possível ler os agendamentos deste Chrome.");
    const mudou=JSON.stringify(S.storyAgendamentos)!==JSON.stringify(r.jobs || []) || S.storyAgendamentosErro;
    S.storyAgendamentos=r.jobs || []; S.storyAgendamentosErro="";
    const atual=S.storyAgendamentos.find(job=>job.id===S.storyLink.jobId);
    if(atual && S.storyLink.agendado && ["published","cancelled","failed","late","uncertain"].includes(atual.status)) {
      Object.assign(S.storyLink,{agendado:false,publicado:atual.status==="published",publicacaoIndefinida:atual.status==="uncertain",mediaId:atual.mediaId || null,mencaoVerificada:!!atual.mentionVerified,linkVerificado:!!atual.linkVerified});salvarStoryPublicationState();if(atual.status==="published")iniciarReplicasStory();
    }
    if(mudou && S.aba==="storylink")render();
  }catch(e){if(ownerKey===chaveStory() && S.storyAgendamentosErro!==e.message){S.storyAgendamentosErro=e.message;if(S.aba==="storylink")render();}}
}
setInterval(()=>{if(S.aba==="storylink" && document.visibilityState==="visible")carregarAgendamentosStory();},15000);
// ---------- Story da conta mãe replicado nas contas filhas (Clonador), com menção personalizada por conta ----------
async function iniciarReplicasStory() {
  try {
    const d = S.storyLink, mae = lerLocal(chaveMae()), atual = S.integracaoId + "/" + S.contaId;
    const ehMae = mae === atual || (S.maes || []).some((m) => m.integracao + "/" + m.conta === atual);
    if (!d.arquivo || !ehMae) return; // só quando o Story saiu de uma conta mãe
    const r = await api("clonador", { cabecalhos: cabecalhosDe(atual) }), c = r.clonador;
    if (!c?.ligado) return;
    const filhas = r.contas.filter((x) => !x.atual && x.ativa !== false && c.destinos.some((dd) => dd.integracao === x.integracao && dd.conta === x.conta));
    if (!filhas.length) return;
    S.storyReplicas = criarReplicas({ maeUsuario: r.contas.find((x) => x.atual)?.usuario || "", filhas, atrasoMin: c.atrasoMin, arquivo: d.arquivo, link: d.link.trim(), textoBotao: d.textoBotao.trim() || "Ver mais", estilo: estiloSticker(d), estiloMencao: estiloMencao(d) });
    if (S.aba === "storylink" || S.aba === "clonador") render();
    aviso(`Clonador: este Story vai ser replicado em ${filhas.length} conta(s) filha(s). Confira as menções no cartão abaixo.`);
  } catch { /* sem clonador ou sem conexão: o Story da mãe já saiu */ }
}
async function processarReplicasStory() {
  const R = S.storyReplicas; if (!R || R.rodando || !S.storyLink.extensaoInstalada) return;
  const j = proximaDevida(R, Date.now()); if (!j) return;
  R.rodando = true; if (S.aba === "storylink" || S.aba === "clonador") render();
  try { await publicarReplica(R, j, { pedir: pedirCompanion }); } catch (e) { j.estado = "erro"; j.nota = e.message || "Falha ao publicar."; }
  finally { R.rodando = false; }
  if (S.aba === "storylink" || S.aba === "clonador") render();
}
setInterval(() => { processarReplicasStory(); }, 20000);
// Contas no cofre da extensão: publicam sem aba do Instagram. Só nomes e estado, sem sessão.
async function carregarCofreStory() {
  const d = S.storyLink;
  if (!d?.extensaoInstalada) { if (d) d.cofre = []; return []; }
  try {
    const r = await pedirCompanion("ESTUDIO_STORY_COFRE_LISTAR", "ESTUDIO_STORY_COFRE_RESULT", {}, 8000);
    d.cofre = Array.isArray(r?.contas) ? r.contas : [];
    d.cofreSelecionada = r?.selecionada || "";
  } catch { d.cofre = d.cofre || []; }
  return d.cofre || [];
}
async function testarConexaoStory() {
  await checarExtensaoCompanion();
  if(!S.storyLink.extensaoInstalada) throw Error("O Companion não respondeu nesta página. Clique em Verificar instalação ou recarregue o Estúdio após instalar a extensão.");
  if(S.storyLink.extensaoVersao!==VERSAO_COMPANION) throw Error('Atualize a extensão para 1.1.7 OFICIAL e recarregue o Estúdio.');
  await carregarCofreStory();
  const contexto=S.integracaoId+"/"+S.contaId, d=S.storyLink;
  d.conexaoTestando=true; render();
  try {
    const r=await pedirCompanion("ESTUDIO_STORY_DIAGNOSTICAR","ESTUDIO_STORY_DIAGNOSTICO_RESULT",{expectedUsername:d.contaAlvo||undefined,tabId:d.instagramTabId},60_000);
    if(contexto!==S.integracaoId+"/"+S.contaId) throw Error("A conta mudou durante o teste. Faça o teste novamente.");
    if(!r?.ok) throw Error(r?.note || "A conexão não pôde ser verificada.");
    const cofre=contaNoCofre(d,usuarioDoStory(d,contaDe("instagram")?.usuario));
    d.diagnostico={...r,note:cofre?`@${cofre.usuario} está no cofre do Companion: publica sem aba do Instagram.`:(r.note||""),conferidoEm:new Date().toISOString()}; d.instagramTabId=r.selecionada || d.instagramTabId;
    return r;
  } catch(e) { d.diagnostico={ok:false,note:e.message,conferidoEm:new Date().toISOString(),abas:[]}; throw e; }
  finally { d.conexaoTestando=false; render(); }
}
instalarImportadorPerfil(()=>{const c=S.estado?.contas?.find(c=>c.id===S.contaId)||S.estado?.contas?.find(c=>c.ativa);return{usuario:S.loginUsuario?.id,integracao:S.integracaoId,conta:S.contaId,rede:c?.rede,nomeConta:c?.usuario,uploadDireto:!!S.estado?.uploadDireto,hot:S.modoHot};},render,api,async()=>{S.bioPriv=null;await carregar();},async (d,destino,aplicar=false,progresso=()=>{})=>{
  const contexto=chaveStory(),c=destino||contaDe('instagram');if(!c)throw Error('Selecione sua conta Instagram de destino na barra lateral.');
  let foto='';
  if(d.perfil.foto){const f=await d.abrir(d.perfil.foto),b=await createImageBitmap(f),canvas=document.createElement('canvas'),r=Math.min(1,400/Math.max(b.width,b.height));canvas.width=Math.max(1,Math.round(b.width*r));canvas.height=Math.max(1,Math.round(b.height*r));canvas.getContext('2d').drawImage(b,0,0,canvas.width,canvas.height);b.close();foto=canvas.toDataURL('image/jpeg',.85);}
  if(contexto!==chaveStory())throw Error('A conta mudou. Escolha o destino novamente.');
  const alvo=destino||{...c,integracao:S.integracaoId,conta:S.contaId};
  return await aplicarIdentidadePerfil({username:alvo.usuario,novoUsuario:alvo.novoUsuario||'',bio:d.perfil.bio,foto,nome:nomeDiferente(d.perfil.nome||'',[alvo.integracao,alvo.conta,alvo.usuario].join('/'),nomesUsadosPorPerfil.get(d)||nomesUsadosPorPerfil.set(d,new Set()).get(d)),ownerKey:[S.loginUsuario?.id||'local',alvo.integracao,alvo.conta].join('/')},{progresso});
},cfg=>{S.bioPriv=cfg;S.bioPaginaId=cfg.atual||cfg.rascunho.id;irPara('#bio-priv');},()=>contaAtivaNoChrome());
instalarEditorStory(()=>S.storyLink,()=>{S.storyLink.rascunhoAlterado=true;},{rascunhos:{getOwner:chaveStory,render,aviso,aplicar:dados=>{
  const {extensaoInstalada,extensaoVersao}=S.storyLink;
  S.storyLink={...dados,extensaoInstalada,extensaoVersao,aguardandoPublicacao:false,publicacaoIndefinida:false,publicado:false,agendado:false,draftId:null,jobId:null,instagramTabId:null,diagnostico:null,confirmarConta:false,quando:'',rascunhoAlterado:false};
  gravarLocal(chaveStory(),'{}');
}}});
let bioAutoSalvarTimer=null,bioAutoSalvando=null;
function bioAutoSalvar(){
  clearTimeout(bioAutoSalvarTimer);
  bioAutoSalvarTimer=setTimeout(async()=>{
    const c=S.bioPriv?.rascunho;if(!c)return;
    const pedido=bioAutoSalvando={id:c.id};
    try{
      const r=await api(bioUrl(),{metodo:"PUT",corpo:c});if(bioAutoSalvando!==pedido||S.bioPriv?.rascunho?.id!==c.id)return;
      S.bioPriv={...S.bioPriv,...r,rascunho:S.bioPriv.rascunho};
      // Já está no ar: manda a mudança para a página pública também, sem precisar clicar em Publicar.
      if(r.publicada){const r2=await api(bioUrl("publicar"),{metodo:"POST"});if(bioAutoSalvando===pedido&&S.bioPriv?.rascunho?.id===c.id)S.bioPriv={...S.bioPriv,...r2,rascunho:S.bioPriv.rascunho};}
    }
    catch(e){if(bioAutoSalvando===pedido)aviso("Não consegui salvar automaticamente: "+e.message,true);}
  },1500);
}
const redirecionadorPainel=instalarRedirecionador({S,api,render,aviso});
instalarIdioma(); // antes de tudo: o idioma salvo vale para a tela inteira
instalarEditorBio(()=>S.bioPriv,m=>{if(m)aviso(m,true);bioAutoSalvar();},api,render);
instalarPainelPagamentos(S,api,render,aviso);
if(typeof instalarGrowthTools==='function')instalarGrowthTools(()=>({owner:S.loginUsuario?.id||'local',integracao:S.integracaoId,conta:S.contaId}),api,render);
instalarBibliotecaConteudo(()=>({owner:S.loginUsuario?.id||'local',integracaoId:S.integracaoId||'local',contaId:S.contaId||'local'}),api,render);
instalarPostarTodoDia({getS:()=>S,render,aviso:m=>typeof aviso==='function'?aviso(m):0});
import('./companion-atualizar-aviso.mjs?v=1').then(m=>m.instalarAvisoAtualizacao()).catch(()=>{});
instalarSincronizacaoFotos(S,api,{atualizar:()=>{if(S.aba!=='criador')render();},aviso});
instalarMachine(S,api,render,aviso);
const bioUrl=(rota="")=>"bio-priv"+(rota?"/"+rota:"")+(S.bioPaginaId?(rota.includes("?")?"&":"?")+"pagina="+encodeURIComponent(S.bioPaginaId):"");
async function carregarPrivPainel(){const pedido={carregando:true};S.privPainel=pedido;render();try{const r=await api("bio-priv/dashboard?dias="+encodeURIComponent(S.privDias||7));if(S.privPainel===pedido){S.privPainel=r;}}catch(e){if(S.privPainel===pedido)S.privPainel={erro:e.message};}if(S.aba==="priv-painel")render();}
async function carregarTransacoes(){const pedido={carregando:true};S.transacoes=pedido;render();try{const r=await api("bio-priv/transacoes?dias="+encodeURIComponent(S.transacoesDias||7));if(S.transacoes===pedido)S.transacoes=r;}catch(e){if(S.transacoes===pedido)S.transacoes={erro:e.message};}if(S.aba==="transacoes")render();}
async function carregarFerramentas(){
  const pedido={carregando:true}; S.ftBib=pedido; render();
  try {
    const r=await fetch("/biblioteca-prompts.json");
    if(!r.ok) throw new Error("A biblioteca respondeu "+r.status+".");
    const j=await r.json();
    if(!Array.isArray(j.itens)||!j.itens.length) throw new Error("A biblioteca veio vazia.");
    if(S.ftBib===pedido) S.ftBib={itens:j.itens, cats:Array.isArray(j.cats)?j.cats:[]};
  } catch(e){ if(S.ftBib===pedido) S.ftBib={erro:e.message||"Falha ao carregar a biblioteca de prompts."}; }
  if(S.aba==="ferramentas") render();
}
async function carregarWorkflows(){
  const pedido={carregando:true}; S.ftWf=pedido; render();
  try {
    const r=await fetch("/workflows.json");
    if(!r.ok) throw new Error("Os workflows responderam "+r.status+".");
    const j=await r.json();
    if(!Array.isArray(j.itens)||!j.itens.length) throw new Error("Nenhum workflow disponível.");
    if(S.ftWf===pedido) S.ftWf={itens:j.itens};
  } catch(e){ if(S.ftWf===pedido) S.ftWf={erro:e.message||"Falha ao carregar os workflows."}; }
  if(S.aba==="ferramentas") render();
}
function rmLer(){const dono="foxpriv-rm-"+(S.loginUsuario?.id||"local");if(!S.rmModelos){try{S.rmModelos=JSON.parse(lerLocal(dono+"-msg")||"{}");}catch{S.rmModelos={};}}if(!S.rmFeitos){try{S.rmFeitos=JSON.parse(lerLocal(dono+"-feitos")||"{}");}catch{S.rmFeitos={};}}return dono;}
async function carregarBotsEntrega(){S.bioBots=null;try{const r=await api("telegram");S.bioBots=(r.bots||[]).map(b=>({id:b.id,nome:b.nome,username:b.username}));}catch{S.bioBots=[];}if(S.aba==="bio-priv")render();}
async function carregarRemarketing(){rmLer();const pedido={carregando:true};S.remarketing=pedido;render();try{const r=await api("bio-priv/remarketing");if(S.remarketing===pedido)S.remarketing=r;}catch(e){if(S.remarketing===pedido)S.remarketing={erro:e.message};}if(S.aba==="remarketing")render();}
async function carregarClientes(){const pedido={carregando:true},contexto=S.integracaoId+"/"+S.contaId;S.clientes=pedido;try{const [d,mm]=await Promise.all([api(bioUrl("clientes?tela="+(S.clientesTela||"mobile")+"&periodo="+(S.clientesPeriodo||"30d"))),api(bioUrl("mimos")).catch(()=>({mimos:[]}))]);d.mimos=mm.mimos;if(S.clientes===pedido&&contexto===S.integracaoId+"/"+S.contaId){S.clientes=d;if(!S.bioPaginaId&&d.atual)S.bioPaginaId=d.atual;}}catch(e){if(S.clientes===pedido)S.clientes={erro:e.message};}if(S.aba==="clientes")render();}
async function carregarBio(){
  const pedido={carregando:true},contexto=S.integracaoId+"/"+S.contaId;S.bioPriv=pedido;
  try{const r=await api(bioUrl());if(S.bioPriv===pedido && contexto===S.integracaoId+"/"+S.contaId){const rc=r.rascunho;if(rc?.pagamento?.provedor==="nxgate")for(const b of rc.botoes||[])if(b.tipo==="link"&&!b.url)b.tipo="pix";S.bioPriv=r;S.bioPaginaId=r.atual||S.bioPaginaId;}}
  catch(e){if(S.bioPriv===pedido)S.bioPriv={erro:e.message};}
  if(S.aba==="bio-priv")render();
}
function gravarLocal(k, v) { try { localStorage.setItem(k, v); } catch {} }
const $ = (s, el = document) => el.querySelector(s);
const tela = $("#tela");
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const DIAS_C = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const NOME_ST = { rascunho: "Rascunho", pronto: "Pronto", agendado: "Agendado", publicando: "Publicando", publicado: "Publicado", parcial: "Saiu em parte", erro: "Com erro" };
const NOME_REDE = { instagram: "Instagram", tiktok: "TikTok", youtube:"YouTube" };

const IC = {
  yt: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 8 6 4-6 4z" fill="#fff"/></svg>',
  ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
  tt: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 3c.3 2.3 1.7 3.9 4 4.1v3.2a7.7 7.7 0 0 1-4-1.2v6.1a5.9 5.9 0 1 1-5.9-5.9c.3 0 .6 0 .9.1v3.3a2.7 2.7 0 1 0 1.9 2.6V3h3.1z"/></svg>',
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  aviso: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>',
  erro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/></svg>',
  esq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M15 18l-6-6 6-6"/></svg>',
  dir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M9 18l6-6-6-6"/></svg>',
  relogio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  raio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>',
  carrossel: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4h11a2 2 0 0 1 2 2v11h-2V6H7z"/><rect x="3" y="8" width="13" height="13" rx="2"/></svg>',
  reels: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  coracao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  balao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z"/></svg>',
  aviao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg>',
  lixo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
  mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>',
  seguir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
};

// ---------- conversa com o servidor ----------
async function api(caminho, { metodo = "GET", corpo, bruto, tipo, cabecalhos } = {}) {
  const contexto = S.integracaoId + "/" + S.contaId;
  const r = await fetch(`/api/${caminho}`, {
    method: metodo,
    headers: { "x-estudio": "1", ...(S.integracaoId ? {"x-estudio-integracao":S.integracaoId,"x-estudio-conta":S.contaId} : {}), ...(corpo !== undefined ? { "Content-Type": "application/json" } : {}), ...(tipo ? { "Content-Type": tipo } : {}), ...(cabecalhos || {}) },
    body: bruto ?? (corpo !== undefined ? JSON.stringify(corpo) : undefined),
  });
  const d = await r.json().catch(() => ({}));
  if (contexto !== S.integracaoId + "/" + S.contaId) throw Object.assign(new Error("A conta selecionada mudou. Atualize esta seção."), { obsoleto: true });
  if ((r.status === 403 && /^conta_/.test(d.codigo || "")) || (r.status === 503 && d.codigo === "manutencao")) location.reload();
  if (!r.ok) throw Object.assign(new Error(d.erro || (caminho.startsWith("instagram/") && d.error ? instagramLoginErrorMessage(d.error) : `Erro ${r.status}`)), { conferencia: d.conferencia, status: r.status, code: d.code || d.error, retryAfter: Number(d.retryAfter || r.headers?.get?.("Retry-After")) || 0 });
  return d;
}

function aviso(texto, ruim = false) {
  if (window.foxToast) { window.foxToast({ texto: String(texto ?? ""), tipo: ruim ? "ruim" : "ok" }); return; }
  const t = document.createElement("div");
  t.className = `toast${ruim ? " ruim" : ""}`;
  t.textContent = texto;
  $("#toasts").append(t);
  setTimeout(() => t.remove(), ruim ? 7000 : 3500);
}

async function comBotao(btn, fn) {
  if (btn) { btn.classList.add("carregando"); btn.disabled = true; }
  try { return await fn(); }
  catch (e) { aviso(e.message, true); if (e.conferencia && S.ed) { S.ed.conferencia = e.conferencia; pintarConferencia(); } }
  finally { if (btn) { btn.classList.remove("carregando"); btn.disabled = false; } }
}

// "Exigir que siga antes de mandar": bloco único, usado no post, na nova resposta e no card de cada resposta
function blocoSeguir({ ligado, id, extra = "", travado = false }) {
  return `<div class="seguir-box ${ligado ? "on" : ""}">
    <span class="seguir-ic">${IC.seguir}</span>
    <div class="seguir-q"><b>Exigir que siga o perfil antes de mandar</b>
      <span>${ligado ? "Ligado: quem ainda não segue recebe o pedido abaixo. Tocou em “Já sigo” e segue, a mensagem chega na hora." : "Desligado: todo mundo que comentar recebe a mensagem. Ligue pra ganhar seguidor com o seu material."}</span></div>
    <label class="chave-liga seguir-chave"><input type="checkbox" ${id} ${ligado ? "checked" : ""} ${travado ? "disabled" : ""} ${extra}><span class="sr">Exigir que siga antes de mandar</span></label>
    ${ligado ? `<div class="seguir-previa" aria-label="O que a pessoa recebe antes">
      <div class="bolha">Pra eu te mandar, é só seguir o perfil e tocar no botão aqui embaixo.<span class="bolha-bt">Já sigo</span></div>
      <div class="bolha-nota">Se tocar sem seguir: “Ainda não achei seu follow. Segue o perfil e toca no botão de novo que eu te mando na hora.”</div>
    </div>` : ""}
  </div>`;
}

// ---------- dados ----------
const rascunhosPorConta = new Map();
function limparDadosDaConta(draft = {}) {
  S.alertas = null; S.clonador = null;
  S.bioPriv=null;S.bioPaginaId=null;S.clientes=null;S.clientesFoco=null;
  const {extensaoInstalada,extensaoVersao}=S.storyLink;
  S.storyLink={arquivo:null,midiaPreview:"",tipoMidia:"image",link:"",textoBotao:"Ver mais",corBotao:"#ffffff",tamanhoBotao:100,stickerX:50,stickerY:70,repetir23h:true,campanhaId:'',campanhaNome:'',campanhasStory:[],extensaoInstalada,extensaoVersao,...lerStoryPublicationState()};
  Object.assign(S,{estado:null,erroCarregamento:null,itens:[],ed:null,sel:null,feedPub:null,dms:null,dmSel:null,dmConv:null,dmResposta:null,dmReacaoPara:null,dmMidia:null,dmPendentes:[],dmRapidasAbertas:false,dmBusca:"",cPosts:null,cSel:null,cConv:null,res:null,pauta:null,autos:null,panorama:null,saude:null,instagramStatus:null,rapidas:null,novaPub:draft.novaPub || null,novaPubAberta:false,criadorTikTok:null,dmTexto:draft.dmTexto || "",postAberto:null});
}
async function carregarIntegracoes() {
  try {
    const r=await api("integracoes"); S.integracoesErro=null; S.integracoes=r.integracoes || [];
    const owner=S.loginUsuario?.id || "local", chave="estudio-contexto-"+owner;
    Object.assign(S,escolherContextoConta(S.integracoes,S,lerLocal(chave)?.split("/") || []));
    gravarLocal(chave,S.integracaoId && S.contaId ? S.integracaoId+"/"+S.contaId : "");
    // @ trocado no Instagram: relê sozinho em segundo plano (no máximo a cada 6 h) e redesenha se algo mudou.
    import("./account-username-sync.mjs?v=1").then(m=>m.relerContasSozinho({api,owner,integracoes:S.integracoes,aoMudar:async()=>{if(owner!==(S.loginUsuario?.id||"local"))return;const n=await api("integracoes");S.integracoes=n.integracoes||S.integracoes;render();}})).catch(()=>{});
  }
  catch(e) { S.integracoes=[]; S.integracoesErro=e.message; }
}
async function trocarContexto(integracao,conta) {
  if (S.officialStorySending) return aviso('Aguarde o envio do Story antes de trocar a conta.', true);
  if(S.dmPendentes?.length || S.dmAudio || S.novaPub?.publicando) return aviso("Espere as mensagens que estão saindo ou descarte o áudio antes de trocar de conta.",true);
  if(S.ed) await salvarAgora();
  rascunhosPorConta.set(S.integracaoId+"/"+S.contaId,{novaPub:S.novaPub,dmTexto:S.dmTexto});
  S.integracaoId=integracao; S.contaId=conta;
  gravarLocal("estudio-contexto-"+(S.loginUsuario?.id || "local"),integracao+"/"+conta);
  const draft=rascunhosPorConta.get(integracao+"/"+conta) || {};
  limparDadosDaConta(draft);
  await carregar(); irPara(location.hash || "#semana"); aviso("Conta alterada. Você está gerenciando @"+(S.estado.contas[0]?.usuario || "sua conta")+".");
}
async function carregarPanorama(novo=false) { S.panorama={carregando:true}; try { S.panorama=await api("panorama"+(novo?"?novo=1":"")); } catch(e) { S.panorama={erro:e.message}; } if(S.aba==="semana")render(); }
// ---------- clonador: o que esta conta posta também sai nas contas escolhidas ----------
// A conta mãe é escolha do usuário (guardada neste navegador) e não muda quando ele troca a conta ativa.
const chaveMae = () => "estudio-mae-" + (S.loginUsuario?.id || "local");
const cabecalhosDe = (id) => { const [i, c] = String(id || "").split("/"); return i && c ? { "x-estudio-integracao": i, "x-estudio-conta": c } : {}; };
async function carregarClonador() {
  const contexto = S.integracaoId + "/" + S.contaId;
  S.clonador = { carregando: true };
  const ler = async (mae) => { const cabecalhos = cabecalhosDe(mae); const [r, it] = await Promise.all([api("clonador", { cabecalhos }), api("itens", { cabecalhos }).catch(() => ({ itens: [] }))]); return { ...r.clonador, contas: r.contas, itens: it.itens || [] }; };
  try {
    let mae = lerLocal(chaveMae()), dados;
    try { dados = await ler(mae); } catch (e) { if (!mae) throw e; mae = null; dados = await ler(null); } // mãe antiga ficou indisponível: volta para a conta ativa
    const atual = dados.contas.find((x) => x.atual);
    if (atual) gravarLocal(chaveMae(), atual.integracao + "/" + atual.conta);
    if (contexto === S.integracaoId + "/" + S.contaId) S.clonador = dados;
    await carregarMaes(atual ? { integracao: atual.integracao, conta: atual.conta, cfg: dados } : null);
  } catch (e) { if (contexto === S.integracaoId + "/" + S.contaId) S.clonador = { erro: e.message }; }
  if (S.aba === "clonador") render();
}
async function carregarMaes(atual) {
  S.maes = null;
  try {
    const r = await api("clonador/maes"), lista = r.maes || [];
    await Promise.all(lista.map(async (m) => { try { const x = await api("clonador", { cabecalhos: cabecalhosDe(m.integracao + "/" + m.conta) }); m.ligado = !!x.clonador.ligado; m.destinos = x.clonador.destinos || []; } catch { m.ligado = false; m.destinos = []; } }));
    S.maes = lista;
    // Mãe que já está ligada e ainda não estava na lista (contas de antes desta versão): entra sozinha.
    if (atual?.cfg?.ligado && !lista.some((m) => m.integracao === atual.integracao && m.conta === atual.conta)) {
      await salvarMaes([...lista, { integracao: atual.integracao, conta: atual.conta }]);
      const nova = S.maes.find((m) => m.integracao === atual.integracao && m.conta === atual.conta); if (nova) { nova.ligado = true; nova.destinos = atual.cfg.destinos || []; }
    }
  } catch { S.maes = []; }
  if (S.aba === "clonador" || S.novaPubAberta) render();
}
async function salvarMaes(lista) {
  const anteriores = new Map((S.maes || []).map((m) => [m.integracao + "/" + m.conta, m]));
  const r = await api("clonador/maes", { metodo: "PUT", corpo: { maes: lista.map(({ integracao, conta }) => ({ integracao, conta })) } });
  S.maes = (r.maes || []).map((m) => { const a = anteriores.get(m.integracao + "/" + m.conta); return { ...m, ligado: a?.ligado || false, destinos: a?.destinos || [] }; });
}
// Mantém o resumo da mãe aberta (ligado, filhas) e a registra na lista quando ela passa a ter filhas ou ser ligada.
async function sincronizarMaeAtual() {
  const c = S.clonador, id = lerLocal(chaveMae()); if (!c || c.carregando || c.erro || !id || !Array.isArray(S.maes)) return;
  let m = S.maes.find((x) => x.integracao + "/" + x.conta === id);
  if (!m && (c.ligado || (c.destinos || []).length)) { const [integracao, conta] = id.split("/"); try { await salvarMaes([...S.maes, { integracao, conta }]); } catch { return; } m = S.maes.find((x) => x.integracao + "/" + x.conta === id); }
  if (m) { m.ligado = !!c.ligado; m.destinos = c.destinos || []; }
}
function escolherMae(integracao, conta) {
  const nova = integracao + "/" + conta; if (lerLocal(chaveMae()) === nova) return;
  gravarLocal(chaveMae(), nova); S.clonador = null; render();
}
async function novaMae(integracao, conta) {
  const id = integracao + "/" + conta, c = S.clonador; if (!c || c.carregando || !Array.isArray(S.maes)) return;
  if (S.maes.some((m) => m.integracao + "/" + m.conta === id)) return escolherMae(integracao, conta);
  const dona = S.maes.find((m) => m.integracao + "/" + m.conta !== id && (m.destinos || []).some((d) => d.integracao === integracao && d.conta === conta));
  if (dona) return aviso("Essa conta já é filha da " + dona.rotulo + ". Tire-a de lá antes de torná-la mãe.", true);
  try {
    // Se ela era filha da mãe que está aberta, sai da lista de filhas antes de virar mãe.
    if ((c.destinos || []).some((d) => d.integracao === integracao && d.conta === conta)) await salvarClonador({ destinos: c.destinos.filter((d) => !(d.integracao === integracao && d.conta === conta)) });
    await salvarMaes([...S.maes, { integracao, conta }]);
  } catch (e) { return aviso(e.message, true); }
  gravarLocal(chaveMae(), id); S.clonador = null; render();
  aviso("Conta mãe adicionada. Marque as filhas dela e ligue o clonador.");
}
async function removerMae(integracao, conta) {
  if (!Array.isArray(S.maes)) return; const id = integracao + "/" + conta;
  if (!confirm("Remover esta conta mãe? O clonador dela será desligado (as filhas marcadas ficam guardadas).")) return;
  try {
    const x = await api("clonador", { cabecalhos: cabecalhosDe(id) });
    if (x.clonador.ligado) await api("clonador", { metodo: "PUT", corpo: { ...x.clonador, ligado: false }, cabecalhos: cabecalhosDe(id) });
    await salvarMaes(S.maes.filter((m) => m.integracao + "/" + m.conta !== id));
  } catch (e) { return aviso(e.message, true); }
  if (lerLocal(chaveMae()) === id) { const prox = S.maes[0]; gravarLocal(chaveMae(), prox ? prox.integracao + "/" + prox.conta : ""); S.clonador = null; }
  render(); aviso("Conta mãe removida do clonador.");
}
// Mães para o seletor "Postar na conta mãe" da Nova publicação.
const maesParaPublicar = () => (S.maes || []).map((m) => ({ rotulo: m.rotulo, usuario: m.usuario, integracao: m.integracao, conta: m.conta, filhas: (m.destinos || []).length, ligado: !!m.ligado, ativa: m.integracao === S.integracaoId && m.conta === S.contaId }));
async function salvarClonador(patch) {
  const c = S.clonador; if (!c || c.carregando || c.erro) return;
  const antes = { ligado: c.ligado, modo: c.modo, atrasoMin: c.atrasoMin, atrasoMaxMin: c.atrasoMaxMin, comentarioAtivo: c.comentarioAtivo, comentario: c.comentario, destinos: c.destinos };
  const novo = { ...antes, ...patch };
  Object.assign(c, novo); render();
  try {
    const r = await api("clonador", { metodo: "PUT", corpo: novo, cabecalhos: cabecalhosDe(lerLocal(chaveMae())) });
    Object.assign(c, r.clonador); await sincronizarMaeAtual();
    aviso("ligado" in patch ? (c.ligado ? `Clonador ligado para ${c.destinos.length} conta(s).` : "Clonador desligado.") : "Clonador salvo.");
  } catch (e) { Object.assign(c, antes); aviso(e.message, true); }
  render();
}
async function tornarMae(integracao, conta) { return novaMae(integracao, conta); }function avisoClones(clones) {
  if (!clones?.length) return;
  const ok = clones.filter((c) => c.ok).length, falhas = clones.filter((c) => !c.ok);
  if (!falhas.length) return aviso(`Cópia agendada em ${ok} conta${ok > 1 ? "s" : ""}.`);
  aviso(`Clonador: ${ok} de ${clones.length} contas. ${falhas[0].erro || "Uma conta falhou."}`, true);
}
function vClonador() {
  const c = S.clonador;
  const atual = c?.contas?.find((x) => x.atual);
  const pronto = c && !c.carregando && !c.erro;
  const ini = (x) => esc(String(x?.usuario || x?.conta || "?")[0].toUpperCase());
  const nomeX = (x) => "@" + (x.usuario || x.conta);
  const IC = {
    coroa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>',
    erro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 7v6M12 17h.01"/></svg>',
    relogio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M9 4.5h6M4.5 9v6M19.5 9v6"/></svg>',
  };
  if (!c || c.carregando || c.erro) {
    const msg = !c || c.carregando ? "Carregando…" : esc(c.erro);
    return `<div class="ajustes clonador-pagina cln2"><header class="ajustes-cab"><span class="rotulo">MULTIPLICAR</span><h1>Clonador</h1></header><section class="cartao secao"><p class="desc">${msg}</p></section></div>`;
  }
  const filhas = c.contas.filter((x) => !x.atual);
  const ativas = filhas.filter((x) => x.ativa !== false), inativas = filhas.filter((x) => x.ativa === false);
  const marcada = (x) => c.destinos.some((d) => d.integracao === x.integracao && d.conta === x.conta);
  const recebem = ativas.filter(marcada);
  const maes = S.maes || [], idDe = (x) => x.integracao + "/" + x.conta, maeAtualId = lerLocal(chaveMae());
  // Uma conta não pode ser filha de duas mães, nem filha e mãe ao mesmo tempo.
  const bloqueioFilha = (x) => {
    const outra = maes.find((m) => idDe(m) !== maeAtualId && (m.destinos || []).some((d) => d.integracao === x.integracao && d.conta === x.conta));
    if (outra) return "Já é filha da " + outra.rotulo;
    const mae = maes.find((m) => idDe(m) === idDe(x) && idDe(m) !== maeAtualId);
    return mae ? "É a " + mae.rotulo : "";
  };
  const hist = (c.itens || []).filter((i) => i.clones?.length).sort((a, b) => (b.atualizadoEm || "").localeCompare(a.atualizadoEm || "")).slice(0, 15);
  const nomeConta = (d) => { const x = c.contas.find((y) => y.integracao === d.integracao && y.conta === d.conta); return x ? nomeX(x) : "conta removida"; };
  // Status por conta filha: último resultado e totais dos posts recentes.
  const statusDe = (x) => {
    let ultimo = null, certos = 0, erros = 0;
    for (const i of hist) for (const k of i.clones) if (k.integracao === x.integracao && k.conta === x.conta) { if (!ultimo) ultimo = { k, titulo: i.titulo }; k.ok ? certos++ : erros++; }
    return { ultimo, certos, erros };
  };
  const linha = (x) => {
    if (x.ativa === false) return `<li class="cln-st off"><span class="cln-av">${ini(x)}</span><div><b>${esc(nomeX(x))}</b><small>Desconectada · fora do fluxo</small></div><span class="cln-chip off">${IC.off}Fora</span></li>`;
    const { ultimo, certos, erros } = statusDe(x), k = ultimo?.k, sr = S.storyReplicas?.itens.find((j) => j.id === x.integracao + "/" + x.conta), srEst = sr && resumoReplica(sr);
    const estado = srEst ? [srEst[0], { ok: IC.ok, erro: IC.erro }[srEst[0]] || IC.relogio, srEst[1], esc(srEst[2])] : !k ? ["espera", IC.relogio, "Aguardando", c.ligado ? "Vai receber o próximo post" : "Clonador desligado"] : k.ok ? [k.quando ? "agenda" : "ok", k.quando ? IC.relogio : IC.ok, k.quando ? "Agendado" : "Publicado", `${esc(ultimo.titulo || "Post")}${k.quando ? " · " + esc(quandoLegivel(k.quando)) : ""}`] : ["erro", IC.erro, "Erro", esc(k.erro || "Falhou")];
    return `<li class="cln-st ${estado[0]}"><span class="cln-av">${ini(x)}</span><div><b>${esc(nomeX(x))}</b><small>${estado[3]}</small></div><span class="cln-chip ${estado[0]}">${estado[1]}${estado[2]}</span>${certos + erros ? `<span class="cln-cont" title="Cópias certas / com erro nos últimos posts"><i class="ok">${certos}</i><i class="ruim">${erros}</i></span>` : ""}</li>`;
  };
  const painel = `<section class="cln-painel"><div class="cln-painel-topo"><div><span class="rotulo">AO VIVO</span><h2>Status das contas filhas</h2></div><span class="cln-pulso ${c.ligado ? "on" : ""}">${c.ligado ? "Clonador ligado" : "Clonador desligado"}</span></div>${filhas.length ? `<ul class="cln-sts">${[...recebem, ...inativas].map(linha).join("") || '<li class="cln-vazio">Marque ao lado as contas filhas que vão receber as cópias.</li>'}</ul>` : '<p class="desc">Conecte outras contas em Integrações para ter contas filhas.</p>'}</section>`;
  const mae = `<section class="cln-mae"><span class="cln-coroa">${IC.coroa}</span><span class="cln-av dourado">${ini(atual)}</span><div><span class="cln-tag">CONTA MÃE</span><b>${atual ? esc(nomeX(atual)) : "Conta atual"}</b><small>${atual ? esc((NOME_REDE[atual.rede] || atual.rede) + " · " + (atual.integracaoNome || "Integração")) : ""}</small></div><p>Tudo o que você agendar ou publicar por aqui é replicado nas contas filhas. Cada conta mãe tem as suas filhas. Para criar outra mãe, use <b>Tornar mãe</b> em uma conta ou <b>Nova conta mãe</b> logo acima.</p></section>`;
  const resumo = `<div class="clonador-resumo"><div><span>Estado</span><b class="${c.ligado ? "ok" : ""}">${c.ligado ? "Ligado" : "Desligado"}</b></div><div><span>Contas filhas no fluxo</span><b>${recebem.length}${inativas.length ? `<small> · ${inativas.length} fora</small>` : ""}</b></div><div><span>Intervalo</span><b>${c.modo === "aleatorio" ? `${Number(c.atrasoMin) || 0}–${Number(c.atrasoMaxMin) || 0} min` : `${Number(c.atrasoMin) || 0} min`}</b></div></div>`;
  const cartaoFilha = (x) => bloqueioFilha(x)
    ? `<div class="cln-conta off" aria-disabled="true"><span class="cln-av">${ini(x)}</span><span><b>${esc(nomeX(x))}</b><small>${esc(bloqueioFilha(x))}</small></span><span class="cln-chip off">${IC.off}Bloqueada</span></div>`
    : x.ativa === false
    ? `<div class="cln-conta off" aria-disabled="true"><span class="cln-av">${ini(x)}</span><span><b>${esc(nomeX(x))}</b><small>Desconectada · reconecte em Integrações</small></span><span class="cln-chip off">${IC.off}Cinza</span></div>`
    : `<div class="cln-linha"><label class="cln-conta ${marcada(x) ? "sel" : ""}"><input type="checkbox" class="cln-dest" data-i="${esc(x.integracao)}" data-c="${esc(x.conta)}" ${marcada(x) ? "checked" : ""}><span class="cln-av">${ini(x)}</span><span><b>${esc(nomeX(x))}</b><small>${esc(NOME_REDE[x.rede] || x.rede)} · ${esc(x.integracaoNome || "Integração")}</small></span><span class="cln-marca">${IC.ok}</span></label><button type="button" class="cln-tornar" data-acao="tornarMae" data-integracao="${esc(x.integracao)}" data-conta="${esc(x.conta)}" title="Trocar a conta mãe para ${esc(nomeX(x))}">${IC.coroa}Tornar mãe</button></div>`;
  const config = !filhas.length
    ? '<p class="desc">Você ainda não tem outra conta conectada. Conecte mais contas em Integrações para usar o clonador.</p>'
    : `<label class="cln-chave ${c.ligado ? "on" : ""}"><input type="checkbox" id="clnLigado" ${c.ligado ? "checked" : ""}><span class="cln-trilho"><i></i></span><span><b>${c.ligado ? "Clonador ligado" : "Clonador desligado"}</b><small>${c.ligado ? "Cada post da conta mãe também sai nas contas filhas marcadas." : "Ligue para copiar automaticamente o que a conta mãe postar."}</small></span></label>
      <h3 class="cln-sub">Contas filhas</h3><div class="cln-contas" role="group" aria-label="Contas filhas">${[...ativas, ...inativas].map(cartaoFilha).join("")}</div>
      <h3 class="cln-sub">Intervalo entre as contas</h3>
      <div class="cln-modos" role="group" aria-label="Tipo de intervalo">${[["fixo", "Fixo", "Mesmo intervalo entre uma conta e outra."], ["aleatorio", "Tempo aleatório", "Cada conta sai num horário sorteado dentro da faixa."]].map(([v, t, d]) => `<button type="button" class="cln-modo" data-acao="clnModo" data-modo="${v}" aria-pressed="${(c.modo || "fixo") === v}"><b>${t}</b><small>${d}</small></button>`).join("")}</div>
      <div class="cln-faixa">
        <div class="campo"><label for="clnAtraso">${c.modo === "aleatorio" ? "Mínimo (minutos)" : "Intervalo (minutos)"}</label><input type="number" id="clnAtraso" min="0" max="120" step="1" inputmode="numeric" value="${Number(c.atrasoMin) || 0}"></div>
        ${c.modo === "aleatorio" ? `<div class="campo"><label for="clnAtrasoMax">Máximo (minutos)</label><input type="number" id="clnAtrasoMax" min="${Number(c.atrasoMin) || 0}" max="240" step="1" inputmode="numeric" value="${Number(c.atrasoMaxMin) || 0}"></div>` : ""}
      </div>
      <div class="cln-comentario"><label class="story-confirmar"><input type="checkbox" id="clnComentarioAtivo" ${c.comentarioAtivo ? "checked" : ""}> Comentar automaticamente em cada post clonado</label>${c.comentarioAtivo ? `<div class="campo"><label for="clnComentario">Mensagem do comentário</label><input type="text" id="clnComentario" maxlength="2200" value="${esc(c.comentario ?? "PRESENTINHO NOS STORYS")}" placeholder="PRESENTINHO NOS STORYS"><span class="ajuda">Sai como primeiro comentário quando o post for publicado. A legenda já é copiada junto. O Instagram não permite fixar o comentário por aqui.</span></div>` : ""}</div>
      <p class="ajuda">${c.modo === "aleatorio" ? `Cada filha sai de ${Number(c.atrasoMin) || 0} a ${Number(c.atrasoMaxMin) || 0} min depois da anterior, num horário sorteado a cada post. Isso evita o padrão de contas postando em fila certinha.` : `Cada filha sai com esse intervalo de diferença (a 1ª depois de ${Number(c.atrasoMin) || 0} min, a 2ª depois do dobro, e assim por diante).`} Postar o mesmo conteúdo em várias contas no mesmo minuto aumenta o risco de o Instagram limitar as contas. Contas desconectadas ficam em cinza e não entram no fluxo.</p>`;
  const storyHist = S.storyReplicas?.itens?.length ? `<article class="clonador-hist"><div><b>Story com link</b><small>replicado das contas filhas</small></div><ul>${S.storyReplicas.itens.map((j) => { const r = resumoReplica(j); return r ? `<li class="${r[0] === "ok" ? "ok" : r[0] === "erro" ? "ruim" : ""}"><span>${esc("@" + j.filha.usuario)}</span><small>${esc(r[1] + " · " + r[2])}</small></li>` : ""; }).join("")}</ul></article>` : "";
  const historico = `<section class="cartao secao cln-hist"><h2>Últimas cópias</h2>${storyHist}${hist.length
    ? hist.map((i) => `<article class="clonador-hist"><div><b>${esc(i.titulo)}</b>${i.quando ? `<small>${esc(quandoLegivel(i.quando))}</small>` : ""}</div><ul>${i.clones.map((k) => `<li class="${k.ok ? "ok" : "ruim"}"><span>${esc(nomeConta(k))}</span><small>${k.ok ? (k.quando ? `agendado ${esc(quandoLegivel(k.quando))}` : "enviado") : esc(k.erro || "falhou")}</small></li>`).join("")}</ul></article>`).join("")
    : (storyHist ? "" : '<p class="desc">Quando você agendar ou publicar com o clonador ligado, as cópias aparecem aqui.</p>')}</section>`;
  const naoMaes = c.contas.filter((x) => x.ativa !== false && !maes.some((m) => idDe(m) === idDe(x)));
  const maesBarra = `<section class="cln-maes"><div class="cln-maes-topo"><span class="rotulo">SUAS CONTAS MÃE</span><small>Cada mãe tem as suas filhas. Ao publicar, você escolhe de qual mãe sai o post.</small></div><div class="cln-maes-lista">${maes.length ? maes.map((m) => `<span class="cln-mae-item ${idDe(m) === maeAtualId ? "sel" : ""}"><button type="button" class="cln-mae-chip" data-acao="escolherMae" data-integracao="${esc(m.integracao)}" data-conta="${esc(m.conta)}"><b>${esc(m.rotulo)}</b><span>@${esc(m.usuario)}</span><small>${(m.destinos || []).length} filha(s) · ${m.ligado ? "ligado" : "desligado"}</small></button><button type="button" class="cln-mae-x" data-acao="removerMae" data-integracao="${esc(m.integracao)}" data-conta="${esc(m.conta)}" title="Remover ${esc(m.rotulo)} (desliga o clonador dela)" aria-label="Remover ${esc(m.rotulo)}">×</button></span>`).join("") : `<small class="ajuda">${S.maes === null ? "Carregando…" : "Nenhuma conta mãe ainda. Escolha uma abaixo."}</small>`}</div>${naoMaes.length ? `<div class="cln-maes-add"><select id="clnNovaMae" aria-label="Escolher a conta que vai virar mãe">${naoMaes.map((x) => `<option value="${esc(idDe(x))}">${esc(nomeX(x))}</option>`).join("")}</select><button type="button" class="cln-mae-novo" data-acao="novaMaeSel">+ Nova conta mãe</button></div>` : ""}</section>`;
  return `<div class="ajustes clonador-pagina cln2"><header class="ajustes-cab"><span class="rotulo">MULTIPLICAR</span><h1>Clonador</h1><p>Poste na conta mãe${atual ? ` <b>${esc(nomeX(atual))}</b>` : ""} e o mesmo conteúdo sai nas contas filhas, uma de cada vez.</p></header>${maesBarra}<div class="cln-grade"><div class="cln-col">${mae}${resumo}${painel}</div><section class="cartao secao cln-config" id="config-clonador"><h2>Configuração</h2>${config}</section></div>${historico}</div>`;
}async function carregarAlertas() {
  const contexto = S.integracaoId + "/" + S.contaId;
  S.alertas = { carregando: true };
  try { const r = await api("notificacoes"); if (contexto === S.integracaoId + "/" + S.contaId) S.alertas = r; }
  catch(e) { if (contexto === S.integracaoId + "/" + S.contaId) S.alertas = { erro: e.message }; }
  if (S.aba === "ajustes") render();
}

async function carregar() {
  try {
    const [estado, { itens }] = await Promise.all([api("estado"), api("itens")]);
    S.estado = estado;
    S.itens = itens;
    S.erroCarregamento = null;
    if (!S.semanaIni) S.semanaIni = inicioSemana(estado.agora.slice(0, 10));
    aplicarMarca();
  } catch (e) {
    S.erroCarregamento = e.message;
    throw e;
  }
}
const item = (id) => S.itens.find((i) => i.id === id);
function trocarItem(novo) {
  const i = S.itens.findIndex((x) => x.id === novo.id);
  if (i >= 0) S.itens[i] = novo; else S.itens.unshift(novo);
}
const inicioSemana = (dia) => somaDias(dia, -((diaDaSemana(dia) + 6) % 7)); // segunda-feira

function aplicarMarca() {
  const m = S.estado.marca;
  document.documentElement.style.setProperty("--marca", m.cor || "#2952E3");
  const nome = AREA_PRIVADA ? "Hydra Priv" : !m.nome || /^seu est(?:\u00fa|\u00c3\u00ba|\u00c3\u0192\u00c2\u00ba)dio$/iu.test(m.nome.trim()) ? "Hydra Scale" : m.nome;
  $("#marcaNome").textContent = nome;
  $("#marcaSub").textContent = AREA_PRIVADA ? "Seu território de criação." : m.usuario ? `@${m.usuario}` : "Seu espaço de criação";
  const logo = $("#marcaLogo");
  logo.innerHTML = `<img src="${esc(m.logo || "/img/hydra-simbolo.svg?v=hydra-1")}" alt="Hydra Priv">`;
  document.title = AREA_PRIVADA ? "Hydra Priv" : nome === "Hydra Scale" ? nome : `${nome} · Hydra Scale`;
  $("#chipDemo").hidden = !S.estado.demo;
  $("#chipDemo").title = ehGHL() ? "Nada é publicado de verdade até você colar o token do GoHighLevel em Ajustes" : "Nada é publicado de verdade até você colar a chave do Zernio em Ajustes";
  const prontos = S.itens.filter((i) => i.status === "pronto" && i.origem !== "exemplo" && nivelConf(i) !== "erro").length;
  const c = $("#contProntos");
  c.hidden = !prontos;
  c.textContent = prontos;
}
const iniciais = (n) => String(n || "E").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "E";

// ---------- pedaços reutilizados ----------
const urlMidia = (it, m) => `/midia/${it.id}/${encodeURIComponent(m.arquivo)}`;
function miniatura(it, m = it.midias[0]) {
  if (!m) return "";
  if (m.tipo === "video" && it.capa && m === it.midias[0]) return `<img src="/midia/${it.id}/${encodeURIComponent(it.capa)}" alt="" loading="lazy">`;
  return m.tipo === "video"
    ? `<video src="${urlMidia(it, m)}#t=0.5" muted preload="metadata" playsinline></video>`
    : `<img src="${urlMidia(it, m)}" alt="" loading="lazy">`;
}
const pill = (st) => `<span class="pill st-${st}">${NOME_ST[st] || st}</span>`;
const selos = (it) => `${it.status === "pronto" && nivelConf(it) === "erro" ? '<span class="pill st-erro" title="A conferência achou um problema: abra o post pra ver">Precisa de ajuste</span>' : pill(it.status)}${it.story ? '<span class="pill st-story" title="Sai como Story do Instagram e some em 24 h">Story</span>' : ""}${it.origem === "exemplo" ? '<span class="pill st-rascunho" title="Post de exemplo do kit: nunca vai pra rede de verdade">Exemplo</span>' : ""}`;
const redesIc = (it) => `<span class="redes-ic">${it.redes.instagram ? `<span title="Instagram">${IC.ig}</span>` : ""}${it.redes.tiktok ? `<span title="TikTok">${IC.tt}</span>` : ""}${it.redes.youtube ? `<span title="YouTube">${IC.yt}</span>` : ""}</span>`;
function nivelConf(it) {
  const c = it.conferencia || conferir(it, { recursos: REC() });
  return c.some((x) => x.nivel === "erro") ? "erro" : c.some((x) => x.nivel === "aviso") ? "aviso" : "ok";
}
const contaDe = (rede) => S.estado.contas.find((c) => c.rede === rede && c.ativa);
// o que a linha de publicação tem (Zernio = tudo; GoHighLevel = publicar e números básicos)
const TUDO = { story: true, primeiroComentario: true, capa: true, direct: true, comentarios: true, conectarPelaTela: true, resultados: "completo", melhoresHorarios: true, periodos: [7, 30, 90] };
const REC = () => S.estado?.recursos || TUDO;
const ehGHL = () => S.estado?.linha === "ghl";
const nomeLinha = () => S.estado?.linha === 'instagram' ? 'Instagram · API oficial' : (ehGHL() ? "GoHighLevel" : "Zernio");
const tipoNome = (it) => ({ carrossel: `Carrossel · ${it.midias.length}`, reels: "Reels", foto: "Foto", story: "Story", vazio: "Sem arquivo" }[it.tipo]);

function cartaoPost(it, { arrastavel = true } = {}) {
  const pode = arrastavel && ["agendado", "pronto", "erro", "parcial"].includes(it.status);
  const hora = it.quando && ["agendado", "publicando", "publicado", "parcial", "erro"].includes(it.status) ? it.quando.slice(11) : "";
  return `<button class="post" data-acao="abrir" data-id="${it.id}" ${pode ? `draggable="true" data-arrasta="${it.id}"` : ""}>
    <span class="th">${miniatura(it)}${it.midias.length > 1 ? `<span class="qt">${it.midias.length}</span>` : ""}</span>
    <span class="inf">
      <span class="lin">${hora ? `<span class="hora">${hora}</span>` : ""}${selos(it)}</span>
      <span class="tit">${esc(it.titulo)}</span>
      <span class="lin">${redesIc(it)}</span>
    </span>
  </button>`;
}

// cartão com a capa grande, usado na agenda da semana
function faltaPra(quando, agora) {
  const min = Math.round((Date.parse(`${quando}:00Z`) - Date.parse(`${agora}:00Z`)) / 60000);
  if (min <= 0) return "agora";
  if (min < 60) return `${min}min`;
  if (min < 24 * 60) return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}min`;
  const d = Math.round(min / 1440);
  return `${d} dia${d > 1 ? "s" : ""}`;
}
function blocoProximo(marcados) {
  const e = S.estado;
  const p = marcados.filter((i) => i.status === "agendado" && i.quando > e.agora).sort((a, b) => a.quando.localeCompare(b.quando))[0];
  if (!p) return `<article class="cartao prox vazio-p"><div class="info"><div class="rotulo">Próximo post</div><h2>Nada agendado ainda</h2><p style="margin:0;color:var(--texto-2)">Peça pro Claude: “monta minha semana”. Os posts que ele fizer aparecem aqui, prontos pra sair sozinhos.</p></div></article>`;
  const tags = [`<span class="tag-p">${esc(tipoNome(p))}</span>`];
  if (REC().direct && p.automacao?.ativa && p.automacao.palavra) tags.push(`<span class="tag-p ac">Comentou ${esc(p.automacao.palavra)} → direct</span>`);
  if (REC().direct && p.automacao?.exigirSeguir) tags.push(`<span class="tag-p">Só seguidores</span>`);
  if (p.redes.tiktok) tags.push(`<span class="tag-p">${IC.tt.replace("<svg", '<svg width="12" height="12"')} TikTok também</span>`);
  return `<article class="cartao prox">
    <span class="capa">${miniatura(p)}</span>
    <div class="info">
      <div class="rotulo quando">● Próximo post · ${esc(quandoLegivel(p.quando))}</div>
      <h2>${esc(p.titulo)}</h2>
      <div class="tags">${tags.join("")}</div>
      <div><div class="rotulo">Sai em</div><div class="falta num">${faltaPra(p.quando, e.agora)}</div></div>
      <div class="acoes"><button class="btn" data-acao="abrir" data-id="${p.id}">Abrir o post</button></div>
    </div>
  </article>`;
}

function blocoComeco() {
  const e = S.estado;
  const temIg = !!contaDe("instagram");
  if (!e.demo && e.contas.some(c => c.ativa)) return "";
  const feito1 = !e.demo, feito2 = temIg;
  if (ehGHL()) return `<section class="cartao comeco">
    <div>
      <h2>${e.demo ? "Você está no modo demonstração" : "Falta conectar o Instagram no GoHighLevel"}</h2>
      <p>${e.demo ? "Pode mexer à vontade: nada é publicado de verdade. Pra publicar pelo seu GoHighLevel, são 3 passos." : "Conecte o Instagram (e o TikTok, se quiser) no Social Planner da sua subconta e toque em “Atualizar contas” em Ajustes."}</p>
      <div class="passos">
        <span class="passo ${feito1 ? "feito" : ""}"><b>${feito1 ? "✓" : "1"}</b>Integração privada no GHL</span>
        <span class="passo ${feito1 ? "feito" : ""}"><b>${feito1 ? "✓" : "2"}</b>Colar token e ID da subconta</span>
        <span class="passo ${feito1 && feito2 ? "feito" : ""}"><b>${feito1 && feito2 ? "✓" : "3"}</b>Instagram no Social Planner</span>
      </div>
    </div>
    <a class="btn prim" href="#ajustes">Fazer agora</a>
  </section>`;
  // Sem conta conectada o Estúdio abre no dashboard normal: o chip do topo já
  // leva a Ajustes e a tela não empurra passo a passo de terceiros.
  return "";
}

// ---------- SEMANA ----------
function vSemana() {
  const prontos = S.itens.filter((i) => i.origem !== "exemplo" && (i.status === "pronto" || (i.status === "erro" && !i.zernio?.postId)));
  const encaixaveis = prontos.filter((i) => !i.story && nivelConf(i) !== "erro").length;
  return `${blocoComeco()}${vDashboard()}
  <section class="cartao fila-pronta">
    <div class="fila-pronta-cab"><div class="rotulo">Prontos pra agendar · ${prontos.length}</div><div class="sem-acoes">
      <button class="btn sm" data-acao="abrirLixeira">Lixeira</button>${prontos.length ? `<button class="btn sm perigo" data-acao="limparFila" ${S.limpandoFila ? "disabled" : ""}>${S.limpandoFila ? "Limpando…" : "Limpar fila"}</button>` : ""}
      <button class="btn prim" data-acao="encaixar" ${encaixaveis ? "" : "disabled"}>${IC.raio}${encaixaveis ? `Encaixar ${encaixaveis} pronto${encaixaveis > 1 ? "s" : ""}` : "Encaixar prontos na grade"}</button></div></div>
    ${prontos.length ? `<div class="lista-h">${prontos.map((p) => cartaoPost(p)).join("")}</div>` : ""}
  </section>`;
}

// ---------- POSTS ----------
const FILTROS = [
  ["todos", "Todos"], ["pronto", "Prontos"], ["agendado", "Agendados"], ["publicado", "Publicados"], ["atencao", "Com problema"],
];
function filtrar(lista) {
  if (S.filtro === "todos") return lista;
  if (S.filtro === "atencao") return lista.filter((i) => ["erro", "parcial"].includes(i.status) || nivelConf(i) === "erro");
  if (S.filtro === "pronto") return lista.filter((i) => ["pronto", "rascunho"].includes(i.status));
  return lista.filter((i) => i.status === S.filtro);
}

function vPosts() {
  if (!S.estado.demo && !S.ed) return vFeed();
  const pastas = [...new Set(S.itens.map((i) => i.pasta).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (S.filtroPasta && !pastas.includes(S.filtroPasta)) S.filtroPasta = "";
  const lista = filtrar(S.itens).filter((it) => !S.filtroPasta || it.pasta === S.filtroPasta);
  const itensHtml = lista.map((it) => `<button class="li" data-acao="abrir" data-id="${it.id}" aria-current="${S.sel === it.id}">
      <span class="th">${miniatura(it)}</span>
      <span style="min-width:0">
        <span class="t">${esc(it.titulo)}${it.pasta ? `<span class="pasta-chip">${esc(it.pasta)}</span>` : ""}</span>
        <span class="m">${selos(it)}<span class="dot-conf ${nivelConf(it)}" title="Conferência"></span>${esc(tipoNome(it))}${it.quando && it.status !== "pronto" ? ` · ${esc(quandoLegivel(it.quando))}` : ""}</span>
      </span>
    </button>`).join("");
  return `<div class="posts ${S.ed ? "com-ed" : ""}">
    <aside class="cartao lista">
      <div class="lista-cab">
        <div class="filtros">${FILTROS.map(([k, t]) => `<button class="filtro" data-acao="filtro" data-f="${k}" aria-pressed="${S.filtro === k}">${t}</button>`).join("")}</div>
        ${pastas.length ? `<div class="pasta-filtro"><label class="sr" for="filtroPasta">Filtrar por modelo ou pasta</label><select id="filtroPasta"><option value="">Todas as pastas</option>${pastas.map((p) => `<option value="${esc(p)}" ${S.filtroPasta === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select></div>` : ""}
      </div>
      <div class="lista-itens">${itensHtml || `<div class="vazio"><h3>Nada aqui</h3>Peça pro Claude: “monta minha semana”. Os posts que ele fizer aparecem aqui.</div>`}</div>
    </aside>
    <section id="editor">${S.ed ? `<button class="btn sm voltar-lista" data-acao="voltarLista">${IC.esq}Todos os posts</button>${vEditor()}` : `<div class="cartao vazio"><h3>Escolha um post</h3>Clique num post da lista pra revisar a legenda, ver a prévia e agendar.</div>`}</section>
  </div>`;
}

function vEditor() {
  const it = S.ed;
  const bloqueado = it.status === "publicado" || it.status === "publicando";
  const agendado = !!it.zernio?.postId && ["agendado", "parcial", "erro"].includes(it.status);
  const igC = contaDe("instagram"), ttC = contaDe("tiktok");
  const mesma = it.legenda.tiktok === it.legenda.instagram;
  const links = Object.entries(it.zernio?.plataformas || {}).filter(([, v]) => v.url);
  const story = !!it.story;
  const podeStory = story || (REC().story && it.midias.length === 1 && it.redes.instagram); // Story = 1 mídia, só Instagram
  return `<div class="cartao editor">
    <div class="ed-cab">
      <input class="tit" id="edTitulo" value="${esc(it.titulo)}" maxlength="120" aria-label="Nome do post" ${bloqueado ? "disabled" : ""}>
      ${selos(it)}
      ${it.quando && it.status !== "pronto" && it.status !== "rascunho" ? `<span class="salvo">${IC.relogio.replace("<svg", '<svg style="width:13px;height:13px;vertical-align:-2px"')} ${esc(quandoLegivel(it.quando))}</span>` : ""}
      <span class="salvo" id="edSalvo"></span>
    </div>
    ${it.erro ? `<div class="erro-post">${esc(it.erro)}</div>` : ""}
    ${links.length ? `<div style="padding:12px 18px 0" class="links-pub">${links.map(([k, v]) => `<a href="${esc(v.url)}" target="_blank" rel="noopener">${IC.link.replace("<svg", '<svg style="width:14px;height:14px;vertical-align:-2px"')} Ver no ${NOME_REDE[k]}</a>`).join("")}</div>` : ""}
    <div class="ed-corpo">
      <div class="ed-previa">
        ${story ? "" : `<div class="seg" role="group" aria-label="Prévia">
          <button data-acao="previa" data-r="instagram" aria-pressed="${S.previa === "instagram"}">${IC.ig}Instagram</button>
          <button data-acao="previa" data-r="youtube" aria-pressed="${S.previa === "youtube"}">${IC.yt}YouTube</button>
          <button data-acao="previa" data-r="tiktok" aria-pressed="${S.previa === "tiktok"}">${IC.tt}TikTok</button>
        </div>`}
        <div id="previa">${vPrevia()}</div>
        <div class="previa-nota">${story ? "É assim que o Story aparece no celular. Ele some do perfil depois de 24 horas." : "É assim que o post aparece no celular. O Instagram mostra só os primeiros 125 caracteres antes do “mais”."}</div>
      </div>
      <div class="ed-campos">
        <div class="bloco">
          <h3>Onde publicar</h3>
          <div class="redes-sel">
            <label class="rede-op ${it.redes.instagram ? "on" : ""}">${IC.ig}<span><b>Instagram</b><div class="c">${igC ? "@" + esc(igC.usuario) : "não conectado"}</div></span><input type="checkbox" id="edIg" ${it.redes.instagram ? "checked" : ""} ${bloqueado ? "disabled" : ""}></label>
            <label class="rede-op ${it.redes.tiktok ? "on" : ""}">${IC.tt}<span><b>TikTok</b><div class="c">${story ? "Story não sai no TikTok" : ttC ? "@" + esc(ttC.usuario) : "não conectado"}</div></span><input type="checkbox" id="edTt" ${it.redes.tiktok ? "checked" : ""} ${bloqueado || story ? "disabled" : ""}></label>
          </div>
          <label class="rede-op ${it.redes.youtube ? "on" : ""}">${IC.yt}<span><b>YouTube</b><div class="c">${contaDe("youtube") ? "@"+esc(contaDe("youtube").usuario) : "não conectado"}</div></span><input type="checkbox" id="edYt" ${it.redes.youtube ? "checked" : ""} ${bloqueado || story || !REC().redes.includes("youtube") ? "disabled" : ""}></label>
          ${vOpcoesPlataformas({...it,publicando:bloqueado},S.criadorTikTok,esc,"ed")}
          ${podeStory ? `<label class="chave-liga sm" style="margin-top:12px"><input type="checkbox" id="edStory" ${story ? "checked" : ""} ${bloqueado || agendado ? "disabled" : ""}> Publicar como Story (some em 24 h)</label>
          <p class="ajuda" style="margin:4px 0 0">${story ? "Sai só no Instagram, sem legenda e sem comentário. Não ocupa horário da grade." : "Vira Story do Instagram em vez de post no feed."}${agendado ? " Pra mudar, cancele o agendamento antes." : ""}</p>` : ""}
        </div>
        <div class="bloco">
          <h3>Arquivos <span class="rotulo">${esc(tipoNome(it))}</span></h3>
          <div class="arqs" id="edArqs">${it.midias.map((m, i) => `<div class="arq" draggable="${!bloqueado}" data-arq="${esc(m.arquivo)}" title="${esc(m.arquivo)}">
              <div class="im">${m.tipo === "video" ? `<video src="${urlMidia(it, m)}#t=0.5" muted preload="metadata"></video>` : `<img src="${urlMidia(it, m)}" alt="">`}</div>
              <span class="n">${i + 1}</span>
              ${bloqueado ? "" : `<button class="x" data-acao="tirarArq" data-arq="${esc(m.arquivo)}" aria-label="Tirar ${esc(m.arquivo)}">×</button>`}
              <div class="med">${m.w ? `${m.w}×${m.h}` : "?"}${m.dur ? ` · ${fmtSeg(m.dur)}` : ""}</div>
            </div>`).join("")}
          </div>
          ${it.capa && !story ? `<div class="capa-l"><img src="${it.midias.length && it.midias.every((m) => m.remota) && /^https:\/\//.test(it.capaUrl || "") ? esc(it.capaUrl) : `/midia/${it.id}/${encodeURIComponent(it.capa)}`}" alt="Capa do Reels"><div><b>Capa do Reels</b><p class="ajuda" style="margin:0">${REC().capa ? "Feita com a sua marca. É ela que aparece no seu perfil. Pra trocar, peça pro Claude: “troca a capa desse Reels”." : "Na linha GoHighLevel a capa não vai junto: o Instagram usa o primeiro quadro do vídeo. Dá pra trocar a capa depois, no app do Instagram."}</p></div></div>` : ""}
        </div>
        ${story ? "" : `<div class="bloco">
          <h3>Legenda</h3>
          <div class="seg" role="group" aria-label="Legenda de qual rede" style="margin-bottom:8px">
            <button data-acao="legRede" data-r="instagram" aria-pressed="${S.legRede === "instagram"}">${IC.ig}Instagram</button>
            <button data-acao="legRede" data-r="tiktok" aria-pressed="${S.legRede === "tiktok"}">${IC.tt}TikTok</button>
          </div>
          ${it.redes.youtube ? `<label for="edYtDescricao">Descrição do YouTube</label><textarea id="edYtDescricao" maxlength="5000" ${bloqueado?"disabled":""}>${esc(it.legenda.youtube||"")}</textarea>` : ""}
          <textarea id="edLeg" ${bloqueado || (S.legRede === "tiktok" && mesma) ? "disabled" : ""} aria-label="Legenda">${esc(S.legRede === "tiktok" ? it.legenda.tiktok : it.legenda.instagram)}</textarea>
          ${S.legRede === "tiktok" ? `<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin-top:6px"><input type="checkbox" id="edMesma" ${mesma ? "checked" : ""} ${bloqueado ? "disabled" : ""}> Usar a mesma legenda do Instagram</label>` : ""}
          <div class="contadores" id="edCont"></div>
        </div>`}
        ${it.redes.instagram && !story && !REC().direct ? `<div class="bloco">
          <h3>Direct e comentários</h3>
          <p class="ajuda" style="margin:0">Na linha GoHighLevel, o direct automático (“comentou a palavra, recebe no direct”) e as respostas aos comentários são feitos nos Workflows do GHL, com o gatilho de comentário no Instagram (Instagram Comment). Aqui você agenda e acompanha.</p>
        </div>` : ""}
        ${it.redes.instagram && !story && REC().primeiroComentario ? `<div class="bloco">
          <h3>Primeiro comentário <span class="rotulo">opcional</span></h3>
          <p class="ajuda">Sai logo depois do post. Bom pra link e hashtags extras.</p>
          <input type="text" id="edCom" value="${esc(it.primeiroComentario)}" maxlength="2200" ${bloqueado ? "disabled" : ""}>
        </div>` : ""}
        ${it.redes.instagram && !story && REC().direct ? `<div class="bloco">
          <div class="auto ${it.automacao.ativa ? "on" : ""}">
            <label class="chave-liga"><input type="checkbox" id="edAuto" ${it.automacao.ativa ? "checked" : ""} ${bloqueado || it.automacao.automacaoId ? "disabled" : ""}> Comentou a palavra, recebe no direct</label>
            <p class="ajuda" style="margin:0">Quem comentar a palavra no post recebe sua mensagem no direct na hora, sozinho. ${it.automacao.automacaoId ? "<b>Já está ligada nesse post.</b>" : ""}</p>
            ${it.automacao.ativa ? `<div class="campo"><label for="edPalavra">Palavra que a pessoa comenta</label><input type="text" id="edPalavra" value="${esc(it.automacao.palavra)}" maxlength="40" placeholder="Ex.: QUERO" ${bloqueado || it.automacao.automacaoId ? "disabled" : ""}></div>
            <div class="campo"><label for="edMsg">Mensagem no direct</label><textarea id="edMsg" maxlength="1000" style="min-height:90px" placeholder="Oi! Aqui está o material que eu prometi:" ${bloqueado || it.automacao.automacaoId ? "disabled" : ""}>${esc(it.automacao.mensagem)}</textarea></div>
            <div class="linha2">
              <div class="campo"><label for="edLink">Link (opcional)</label><input type="url" id="edLink" value="${esc(it.automacao.link || "")}" maxlength="500" placeholder="https://" ${bloqueado || it.automacao.automacaoId ? "disabled" : ""}></div>
              <div class="campo"><label for="edBotao">Texto do botão</label><input type="text" id="edBotao" value="${esc(it.automacao.textoBotao || "")}" maxlength="20" placeholder="Abrir link" ${bloqueado || it.automacao.automacaoId ? "disabled" : ""}></div>
            </div>
            ${blocoSeguir({ ligado: !!it.automacao.exigirSeguir, id: 'id="edSeguir"', travado: bloqueado && !it.automacao.automacaoId })}
            <div class="contadores" id="edMsgCont"></div>
            ${it.automacao.automacaoId ? '<p class="ajuda" style="margin:0">Pra mudar a palavra, a mensagem ou o link depois de agendado, use <a href="#direct">Conversas → Respostas automáticas</a>.</p>' : ""}` : ""}
          </div>
        </div>` : ""}
        <div class="bloco">
          <h3>Conferência antes de agendar</h3>
          <div class="conf" id="edConf"></div>
        </div>
        ${bloqueado ? "" : `<div class="bloco">
          <h3>Quando</h3>
          <div class="quando-bloco">
            <div class="campo"><label for="edQuando">Dia e hora (${esc(S.estado.fuso.replace("America/", "").replace("_", " "))})</label><input type="datetime-local" id="edQuando" value="${esc(it.quando || "")}" min="${esc(S.estado.agora)}"></div>
            <button class="btn" data-acao="proximo">${IC.relogio}Próximo horário livre</button>
          </div>
        </div>`}
      </div>
    </div>
    <div class="ed-rodape">
      ${bloqueado ? `<span class="salvo">${it.status === "publicado" ? "Publicado. Pra mudar, edite direto no Instagram ou TikTok." : "Publicando agora…"}</span>` : agendado ? `
        ${it.status === "erro" ? `<button class="btn prim" data-acao="agora">${IC.aviao}Publicar agora</button>` : ""}
        <button class="btn ${it.status === "erro" ? "" : "prim"}" data-acao="agendar">${IC.relogio}Salvar no agendamento</button>
        <button class="btn" data-acao="cancelar">Cancelar agendamento</button>` : `
        <button class="btn prim" data-acao="agendar">${IC.relogio}Agendar</button>
        <button class="btn" data-acao="agora">${IC.aviao}Publicar agora</button>`}
      <span class="esp"></span>
      ${it.status === "publicado" ? "" : `<button class="btn fant perigo" data-acao="excluir">${IC.lixo}${S.confirmaExcluir ? "Clique de novo pra excluir" : "Excluir"}</button>`}
    </div>
  </div>`;
}

function vPrevia() {
  const it = S.ed;
  const m = S.estado.marca;
  const usuario = (S.previa === "tiktok" ? contaDe("tiktok")?.usuario : contaDe("instagram")?.usuario) || m.usuario || "suamarca";
  const av = m.foto || m.logo;
  const avatar = `<span class="ig-av">${av ? `<img src="${esc(av)}" alt="">` : esc(iniciais(m.nome || usuario))}</span>`;
  if (!it.midias.length) return `<div class="cel"><div class="cel-tela" style="padding:40px 16px;text-align:center;color:#666">Adicione uma imagem ou vídeo pra ver a prévia.</div></div>`;
  S.slide = Math.min(S.slide, it.midias.length - 1);
  const atual = it.midias[S.slide];
  const midia = atual.tipo === "video"
    ? `<video src="${urlMidia(it, atual)}" muted loop autoplay playsinline></video>`
    : `<img src="${urlMidia(it, atual)}" alt="Prévia ${S.slide + 1}">`;
  if (it.story) {
    // tela de Story: em pé, barrinha de progresso no topo, avatar + @ + "agora", sem legenda
    return `<div class="cel"><div class="cel-tela"><div class="story">${midia}
      <div class="story-barra"><i></i></div>
      <div class="story-cab">${avatar}<b>${esc(usuario)}</b><span>agora</span></div>
    </div></div></div>`;
  }
  if(S.previa==="youtube")return `<div class="cartao" style="padding:16px">${midia}<h3>${esc(it.youtube?.title||it.titulo)}</h3><p>${esc(it.legenda.youtube||"")}</p><small>${esc(it.youtube?.visibility||"private")}</small></div>`;
  if (S.previa === "tiktok") {
    const leg = it.legenda.tiktok || it.legenda.instagram;
    return `<div class="cel"><div class="cel-tela"><div class="tt">${midia}
      ${it.midias.length > 1 ? `<button class="ig-seta e" data-acao="slide" data-d="-1" aria-label="Anterior">${IC.esq}</button><button class="ig-seta d" data-acao="slide" data-d="1" aria-label="Próxima">${IC.dir}</button>` : ""}
      <div class="tt-lado"><span></span><span></span><span></span></div>
      <div class="tt-leg"><b>@${esc(usuario)}</b>${esc(leg.slice(0, 150))}${leg.length > 150 ? "…" : ""}</div></div></div></div>`;
  }
  const leg = it.legenda.instagram || "";
  const curta = leg.length > 125 ? `${esc(leg.slice(0, 125))}<span class="mais" data-acao="legMais">… mais</span>` : esc(leg);
  const pontos = it.midias.length > 1 ? `<span class="ig-pontos">${it.midias.map((_, i) => `<i class="${i === S.slide ? "on" : ""}"></i>`).join("")}</span>` : "";
  return `<div class="cel"><div class="cel-tela">
    <div class="ig-cab">${avatar}<span class="ig-us">${esc(usuario)}</span></div>
    <div class="ig-midia ${it.tipo === "reels" ? "reels" : ""}">${midia}
      ${it.midias.length > 1 ? `<span class="ctr">${S.slide + 1}/${it.midias.length}</span>
      ${S.slide > 0 ? `<button class="ig-seta e" data-acao="slide" data-d="-1" aria-label="Anterior">${IC.esq}</button>` : ""}
      ${S.slide < it.midias.length - 1 ? `<button class="ig-seta d" data-acao="slide" data-d="1" aria-label="Próxima">${IC.dir}</button>` : ""}` : ""}
    </div>
    <div class="ig-acoes">${IC.coracao}${IC.balao}${IC.aviao}${pontos}</div>
    <div class="ig-leg" id="igLeg"><b>${esc(usuario)}</b> ${curta}</div>
  </div></div>`;
}

function pintarConferencia() {
  const box = $("#edConf");
  if (!box || !S.ed) return;
  const lista = S.ed.conferencia || conferir(S.ed, { recursos: REC() });
  box.innerHTML = lista.map((c) => `<div class="conf-i ${c.nivel}">${IC[c.nivel]}<span>${c.rede ? `<b>${NOME_REDE[c.rede]}:</b> ` : ""}${esc(c.texto)}</span></div>`).join("");
}
function pintarContadores() {
  const box = $("#edCont");
  if (!box || !S.ed) return;
  const t = S.legRede === "tiktok" ? S.ed.legenda.tiktok : S.ed.legenda.instagram;
  const max = S.legRede === "tiktok" ? (S.ed.tipo === "reels" ? LIMITES.tiktok.legendaVideo : LIMITES.tiktok.legendaFoto) : LIMITES.instagram.legenda;
  const h = (t.match(/(^|\s)#[\p{L}\p{N}_]+/gu) || []).length;
  const l1 = t.split("\n")[0].length;
  const cls = (v, a, b) => (v > b ? "ruim" : v > a ? "meio" : "");
  box.innerHTML = `<span class="${cls(t.length, max * 0.9, max)}">${t.length}/${max} caracteres</span>
    <span class="${S.legRede === "instagram" ? cls(h, 5, 30) : ""}">${h} hashtags</span>
    ${S.legRede === "instagram" ? `<span class="${l1 > 125 ? "meio" : ""}">1ª linha: ${l1}/125</span>` : ""}`;
}
function pintarMsgCont() {
  const box = $("#edMsgCont");
  if (!box || !S.ed) return;
  const a = S.ed.automacao, link = (a.link || "").trim();
  const tam = (a.mensagem || "").trim().length + (link ? link.length + 2 : 0), max = link ? 640 : 1000;
  box.innerHTML = `<span class="${tam > max ? "ruim" : tam > max * 0.9 ? "meio" : ""}">${tam}/${max} caracteres no direct</span>${link ? "<span>o link vai no texto e num botão</span>" : ""}`;
}
function pintarParcial() {
  S.ed.conferencia = conferir(S.ed, { recursos: REC() });
  pintarConferencia();
  pintarContadores();
  const p = $("#previa");
  if (p && document.activeElement?.id !== "previa") p.innerHTML = vPrevia();
}

// salva sozinho enquanto a pessoa digita
function agendarSalvar() {
  clearTimeout(S.salvarTimer);
  const s = $("#edSalvo");
  if (s) s.textContent = "Salvando…";
  S.salvarTimer = setTimeout(salvarAgora, 600);
}
async function salvarAgora() {
  clearTimeout(S.salvarTimer);
  if (!S.ed) return;
  const ed = S.ed;
  try {
    const { item: novo } = await api(`itens/${ed.id}`, {
      metodo: "PATCH",
      corpo: { titulo: ed.titulo, instagram:ed.instagram, legenda: ed.legenda, redes: ed.redes, primeiroComentario: ed.primeiroComentario, automacao: ed.automacao, quando: ed.quando, story: !!ed.story },
    });
    trocarItem(novo);
    if (S.ed?.id === novo.id) { S.ed.status = novo.status; S.ed.conferencia = novo.conferencia; pintarConferencia(); }
    const s = $("#edSalvo");
    if (s) s.textContent = "Salvo";
    atualizarLista();
    aplicarMarca();
  } catch (e) {
    const s = $("#edSalvo");
    if (s) s.textContent = "Não salvou";
    aviso(e.message, true);
  }
}
function atualizarLista() {
  if (S.aba !== "posts") return;
  const lista = $(".lista-itens");
  if (!lista) return;
  const novo = document.createElement("div");
  novo.innerHTML = vPosts();
  const nova = novo.querySelector(".lista-itens");
  if (nova) lista.replaceWith(nova);
}

// ---------- FEED ----------
// ---------- FEED: o que já está publicado na conta + o que está agendado ----------
async function carregarFeedPublicado(forcar = false, silencioso = false) {
  if (S.feedPub?.carregando || (S.feedPub && !forcar && Date.now() - (S.feedPub.atualizadoEm || 0) < 60_000)) return;
  const anterior = S.feedPub;
  const requisicao = { ...(anterior || {}), carregando: true, posts: anterior?.posts || [], conta: anterior?.conta || null, demo: false, erro: null };
  S.feedPub = requisicao;
  if (!silencioso && !anterior?.posts?.length) render();
  try {
    const feed = await api("feed-publicado?rede="+encodeURIComponent((S.estado?.contas||[]).find(c=>c.id===S.contaId)?.rede || (S.estado?.contas||[]).find(c=>c.ativa)?.rede || "instagram")+(forcar ? "&novo=1" : ""));
    if (S.feedPub !== requisicao) return;
    S.feedPub = { ...feed, carregando: false, atualizadoEm: Date.now() };
    if (S.postAberto && !feed.posts.some(p => p.id === S.postAberto.id)) S.postAberto = null;
  } catch (e) {
    if (S.feedPub !== requisicao) return;
    S.feedPub = silencioso && anterior ? { ...anterior, carregando: false, erroAtualizacao: e.message, tentadoEm: Date.now() } : { carregando: false, posts: [], conta: null, demo: false, erro: e.message };
  }
  if (S.aba === "feed" || S.aba === "posts") render();
}
function atualizarFeedVisivel() {
  if (document.hidden || !S.estado || !["feed", "posts"].includes(S.aba) || (S.feedAba || "publicado") !== "publicado") return;
  if (S.feedPub?.carregando || S.postAberto || S.novaPubAberta || document.activeElement?.closest?.("#editor")) return;
  if (!atividade.ativa() || !vencido(Math.max(S.feedPub?.atualizadoEm || 0, S.feedPub?.tentadoEm || 0), INTERVALO_FEED, Date.now())) return;
  return carregarFeedPublicado(false, true);
}
setInterval(atualizarFeedVisivel, 15_000);
document.addEventListener("input", (e) => { const t = e.target; if (t?.id === "rmModelo") { const dono = rmLer(); S.rmModelos[t.dataset.seg] = t.value; gravarLocal(dono + "-msg", JSON.stringify(S.rmModelos)); } });
document.addEventListener("visibilitychange", atualizarFeedVisivel);
window.addEventListener("focus", atualizarFeedVisivel);

// ---------- NOVA PUBLICAÇÃO: upload em massa + legendas + agendamento espaçado ----------
function novaPubPadrao() {
  return { fila: filaPadrao(), publico: "", pasta: "", pastasConhecidas: [], audio: "", audioCiente: false, avisoAudio: false, capaGeral: null, capaSuportada: false, modo: "agendar", hashtags:"", itens: [], legendaUnica: "", espacamento: { valor: 30, unidade: "minutos" }, comecarEm: "", redes: { instagram: true, tiktok: false, youtube:false }, youtube:youtubePadrao(),tiktok:{}, automacaoModo:"nenhuma", automacaoExistente:"", automacaoModelo:{ palavra:"", mensagem:"Oi! Valeu por comentar no meu vídeo. Aqui está o que prometi:", link:"", textoBotao:"Abrir conteúdo" } };
}
async function abrirNovaPub() {
  S.novaPub ||= novaPubPadrao();
  S.novaPub.fuso=S.estado?.fuso || "America/Sao_Paulo";
  S.novaPub.capaSuportada = !!S.estado?.uploadDireto; // a capa geral sobe pelo mesmo envio direto das mídias
  S.novaPub.pastasConhecidas = [...new Set((S.itens || []).map((i) => i.pasta).filter(Boolean))].slice(0, 50);
  if(S.autos===null) await carregarAutos();
  for (const rede of ["instagram", "tiktok", "youtube"]) if (!contaDe(rede)?.ativa) S.novaPub.redes[rede] = false;
  S.novaPubAberta = true;
  render();
  if(S.novaPub.redes.tiktok) carregarCriadorTikTok();
}
function vNovaPub() {
  if (S.novaPubAberta && S.maes === undefined) carregarMaes(null);
  return S.novaPubAberta && S.novaPub ? vPublicacao(S.novaPub, S.estado?.contas || [], esc, S.autos || [], maesParaPublicar()) : "";
}
function lerNpCampos() {
  const np = S.novaPub;
  if (!np) return;
  lerOpcoesPlataformas(np);
  document.querySelectorAll("[data-np-yt-title]").forEach(t=>{const it=np.itens[Number(t.dataset.npYtTitle)];if(it)it.tituloYoutube=t.value;});
  if($("#npVariarSpintax"))np.variacoes={spintax:$("#npVariarSpintax").checked,sinonimos:$("#npVariarSinonimos").checked,dicionarioTexto:$("#npSinonimos").value};
  const hashtags = $("#npHashtags"); if(hashtags) np.hashtags = hashtags.value;
  const audio = $("#npAudio"); if (audio && audio.value !== (np.audio || "")) { np.audio = audio.value; np.audioCiente = false; np.revisao = null; }
  if (lerFilaDoDom(np)) { np.audioCiente = false; np.revisao = null; }
  document.querySelectorAll("[data-np-tags]").forEach(t=>{const i=Number(t.dataset.npTags); if(np.itens[i])np.itens[i].hashtags=t.value;});
  const unica = $("#npLegendaUnica");
  if (unica) np.legendaUnica = unica.value;
  const comecar = $("#npComecar");
  if (comecar) np.comecarEm = comecar.value;
  const hora = $("#npHora"); if(hora?.value && np.comecarEm) np.comecarEm = np.comecarEm.slice(0,10)+"T"+hora.value;
  const v = $("#npEspValor"), u = $("#npEspUnidade");
  if (v) np.espacamento = { valor: v.value === "" ? "" : Number(v.value), unidade: u?.value || "" };
  const modoAuto=$("#npAutoModo"), autoExistente=$("#npAutoExistente"), palavra=$("#npAutoPalavra"), mensagem=$("#npAutoMensagem"), link=$("#npAutoLink"), botao=$("#npAutoBotao");
  if(modoAuto) np.automacaoModo=modoAuto.value;
  if(autoExistente) np.automacaoExistente=autoExistente.value;
  if(palavra) np.automacaoModelo.palavra=palavra.value;
  if(mensagem) np.automacaoModelo.mensagem=mensagem.value;
  if(link) np.automacaoModelo.link=link.value;
  if(botao) np.automacaoModelo.textoBotao=botao.value;
  document.querySelectorAll("[data-np-leg]").forEach((t) => { const i = Number(t.dataset.npLeg); if (np.itens[i]) np.itens[i].legenda = t.value; });
}
async function escolherArquivosNp() {
  const input = $("#npArquivos");
  if (!input || !input.files?.length) return;
  const np = S.novaPub;
  lerNpCampos();
  np.erro = null;
  if(np.tiktok){np.tiktok.content_preview_confirmed=false;np.tiktok.express_consent_given=false;}
  for (const f of input.files) {
    if (f.size > 400 * 1024 * 1024) { np.erro = `“${f.name}” passa de 400 MB. Compacte antes.`; continue; }
    const urlLocal = URL.createObjectURL(f);
    const tipoMidia = tipoArquivo(f).startsWith("video/") ? "video" : "imagem";
    criadorChave=null;
    np.itens.push({ nome: f.name, tipoMidia, urlLocal, arquivo: f, legenda: "" });
  }
  if (normalizarFila(np.fila).ordem !== "escolhida") reordenarNp(); // mantém a ordem escolhida ao acrescentar arquivos
  render();
  if(np.redes.tiktok)carregarCriadorTikTok(true);
}
// Aplica a ordem escolhida na fila (mais antigos, mais recentes ou aleatória). Arquivos já enviados ficam no começo.
function reordenarNp() {
  const np = S.novaPub, f = normalizarFila(np.fila);
  if (f.ordem === "escolhida") return;
  const enviados = np.itens.filter((i) => i.enviado), pendentes = np.itens.filter((i) => !i.enviado);
  np.itens = [...enviados, ...ordenarArquivos(pendentes, f.ordem, f.semente)];
}
// Capa geral: um recorte vertical 9:16 em JPEG que vale para todos os Reels do lote.
async function escolherCapaNp() {
  const input = $("#npCapaArquivo"), np = S.novaPub, f = input?.files?.[0];
  if (!f || !np) return;
  const tipo = tipoArquivo(f);
  if (!["image/jpeg", "image/png"].includes(tipo)) { aviso("A capa precisa ser JPG ou PNG.", true); input.value = ""; return; }
  if (f.size > 10 * 1024 * 1024) { aviso("A capa passa de 10 MB.", true); input.value = ""; return; }
  const url = URL.createObjectURL(f);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    const escala = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * escala, h = img.naturalHeight * escala;
    g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
    if (!blob) throw Error("Não foi possível preparar a capa.");
    lerNpCampos();
    if (np.capaGeral?.urlLocal) URL.revokeObjectURL(np.capaGeral.urlLocal);
    np.capaGeral = { nome: "capa-geral.jpg", arquivo: new File([blob], "capa-geral.jpg", { type: "image/jpeg" }), urlLocal: URL.createObjectURL(blob), midia: null };
    np.revisao = null; render();
  } catch (e) { aviso(e.message || "Não foi possível usar esta imagem.", true); }
  finally { URL.revokeObjectURL(url); input.value = ""; }
}
async function publicarEmMassa(confirmado=false) {
  const np = S.novaPub;
  if (np.publicando) return;
  lerNpCampos();
  if (!np.itens.length) { np.erro = "Escolha pelo menos um vídeo ou foto."; render(); return; }
  if (!Object.values(np.redes).some(Boolean)) { np.erro = "Escolha pelo menos uma rede."; render(); return; }
  if(np.itens.some(it=>!it.enviado && legendaPublicacao(it,np).length>(np.redes.youtube&&!np.redes.instagram&&!np.redes.tiktok?5000:2200))) { np.erro="A legenda com hashtags ultrapassa o limite da rede selecionada (5.000 no YouTube; 2.200 ao publicar também no Instagram ou TikTok)."; render(); return; }
  for(const it of np.itens.filter(i=>!i.enviado)){
    const erros=errosPlataformas({redes:np.redes,midias:[{tipo:it.tipoMidia==="video"?"video":"image"}],legenda:{youtube:legendaPublicacao(it,np)},youtube:{...np.youtube,title:it.tituloYoutube||it.nome.replace(/\.[^.]+$/,"")},tiktok:np.tiktok});
    if(np.redes.youtube&&it.tipoMidia!=="video")erros.push("YouTube aceita somente vídeos.");
    if(erros.length){np.erro=erros.join(" ");render();return;}
  }
  let plano;try{plano=planoPublicacao(np);}catch(e){np.erro=e.message;render();return;}
  const agora = np.modo === "agora";
  if (!agora && !np.comecarEm) { np.erro = "Escolha a data e a hora da primeira publicação."; render(); return; }
  if(!agora){try{resolverAgendamento({agora:false,quandoLocal:plano.horarios[0]?.quando},plano.fuso);}catch(e){np.erro=e.message;render();return;}}
  if (["instagram", "tiktok", "youtube"].some(r => np.redes[r] && !contaDe(r)?.ativa)) { np.erro = "Conecte a conta selecionada em Ajustes."; render(); return; }
  const contextoEnvio=S.integracaoId+"/"+S.contaId;
  // Reel só com música ou em outro idioma: avisa antes de publicar e deixa a pessoa continuar ou descartar.
  if(!confirmado && !np.audioCiente && np.redes.instagram && np.itens.some(i=>!i.enviado&&i.tipoMidia==="video"&&descompassoAudio({audio:i.audioPublico??np.audio,publico:np.publico}))){np.avisoAudio=true;render();window.foxSom?.("notification",{volume:.7});return;}
  if(!confirmado){np.revisao=plano.assinatura;np.erro=null;render();requestAnimationFrame(()=>{const resumo=document.getElementById("npAgendaPreview");if(resumo){resumo.focus({preventScroll:true});resumo.scrollIntoView({block:"center"});}});return;}
  if(np.revisao!==plano.assinatura){np.revisao=null;np.erro="O modo, os arquivos ou os horários mudaram. Revise a agenda novamente antes de enviar.";render();return;}
  np.publicando = true; np.erro = null; np.resultado = null; render();
  if (np.capaGeral && S.estado.uploadDireto && !np.capaGeral.midia && np.itens.some(i => !i.enviado && i.tipoMidia === "video")) {
    try { np.progresso = "Enviando a capa geral…"; render(); np.capaGeral.midia = await uploadDireto({ arquivo: np.capaGeral.arquivo, nome: np.capaGeral.nome, urlLocal: np.capaGeral.urlLocal, tipoMidia: "imagem" }, api); }
    catch (e) { np.publicando = false; np.erro = "Não foi possível enviar a capa geral: " + (e.message || "tente de novo."); render(); return; }
  }
  const ok = [], falhas = [], idsDoLote = [], cacheMidia = new Map();
  for (const [i, it] of np.itens.entries()) {
    if (it.enviado) continue;
    np.progresso = `Enviando arquivo ${i + 1} de ${np.itens.length}: ${it.nome}`; render();
    const quando = plano.horarios.find(h=>h.indice===i)?.quando;
    const agendamento=agora?undefined:plano.personalizado?{personalizado:true,inicio:plano.inicio,indice:i,fuso:plano.fuso}:{inicio:plano.inicio,intervalo:plano.intervalo,indice:i,fuso:plano.fuso};
    try {
      if(contextoEnvio!==S.integracaoId+"/"+S.contaId)throw Error("A conta mudou. O envio deste lote foi interrompido.");
      if (np.redes.instagram && it.tipoMidia !== "video") await adequarFotoFeed(it);
      if(S.estado.uploadDireto) {
        // Voltas da fila repetem o mesmo vídeo: sobe uma vez e reaproveita o endereço.
        let midia=it.tipoMidia==="video"?cacheMidia.get(it.arquivo):null;
        if(!midia){
          midia=await uploadDireto(it,api, pct => {
            np.progresso = pct === 100 ? `Arquivo ${i + 1}/${np.itens.length}: confirmando com a rede social...` : `Arquivo ${i + 1}/${np.itens.length}: ${pct}%`;
            document.querySelectorAll("[data-np-detalhe]").forEach(el => { el.textContent = np.progresso; });
          });
          if(it.tipoMidia==="video")cacheMidia.set(it.arquivo,midia);
        }
      const automacao=np.redes.instagram&&np.automacaoModo==="modelo"?{modo:"modelo",...np.automacaoModelo}:null;
      const r=await api("novo-post-remoto",{metodo:"POST",corpo:{nome:it.nome,pasta:np.pasta||"",legenda:legendaPublicacao(it,np),...(agora?{}:{quandoLocal:quando,agendamento}),agora,redes:np.redes,midia,automacao,...(it.tipoMidia==="video"&&np.capaGeral?.midia?.url?{capaUrl:np.capaGeral.midia.url}:{}),instagram:it.tipoMidia==="video"?np.instagram:{trial:false},youtube:{...np.youtube,title:it.tituloYoutube||it.nome.replace(/\.[^.]+$/,"")},tiktok:np.tiktok}});
      idsDoLote.push(r.id);
      } else {
      const bruto = await it.arquivo.arrayBuffer();
      const r = await api("novo-post", { metodo: "POST", bruto, tipo: tipoArquivo(it.arquivo) || (it.tipoMidia === "video" ? "video/mp4" : "image/jpeg"), cabecalhos: { "x-np-metadados": encodeURIComponent(JSON.stringify(it.metadados || {})), "x-np-agora": agora ? "1" : "0", "x-np-nome": encodeURIComponent(it.nome), "x-np-pasta": encodeURIComponent(np.pasta || ""), "x-np-legenda": encodeURIComponent(legendaPublicacao(it,np)), "x-np-quando-local": quando || "", "x-np-agendamento":encodeURIComponent(JSON.stringify(agendamento || null)), "x-np-instagram":encodeURIComponent(JSON.stringify(it.tipoMidia==="video"?np.instagram:{trial:false})), "x-np-youtube":encodeURIComponent(JSON.stringify({...np.youtube,title:it.tituloYoutube||it.nome.replace(/\.[^.]+$/,"")})),"x-np-tiktok":encodeURIComponent(JSON.stringify(np.tiktok)),"x-np-redes": JSON.stringify(np.redes) } });
      idsDoLote.push(r.id);
      }
      it.enviado = true; it.erro = null; render();
      ok.push(`${it.nome} → ${agora?"publicação imediata":quandoLegivel(quando)+" · "+plano.fuso}`);
    } catch (e) { it.erro = e.message; falhas.push(`${it.nome}: ${e.message}`); }
  }
  np.publicando = false; np.progresso = "Envio concluído. Confira o resultado abaixo.";
  np.resultado = { ok, falhas };
  if (idsDoLote.length || falhas.length) {
    try { await api("notificacoes/lotes", { metodo: "POST", corpo: { ids: idsDoLote, falhas: falhas.length } }); }
    catch(e) { aviso("Publicações enviadas; não foi possível registrar o alerta do lote: " + e.message, true); }
  }
  if (ok.length) { aviso(`${ok.length} post(s) enviado(s).`); S.feedPub = null; carregarFeedPublicado(true); }
  render();
}
function abrirPostPublicado(id) {
  const p = [...(S.feedPub?.posts||[]),...(S.res?.posts||[]),...(S.res?.melhores||[]),...(S.panorama?.videos||[])].find(x=>String(x.id)===String(id));
  if (!p) return;
  p.accountId ||= S.feedPub?.conta?.id || contaDe(p.rede || "instagram")?.id;
  S.postAberto = p; S.postSlide=0; S.postComentarios = false;
  render();
}
function vPostAberto() {
  const p = S.postAberto;
  if (!p) return "";
  const n = p.n || {};
  const midiaProxy = `/api/midia-publicada?id=${encodeURIComponent(p.platformPostId || p.id)}&integracao=${encodeURIComponent(S.integracaoId || "")}&conta=${encodeURIComponent(p.accountId || S.feedPub?.conta?.id || contaDe("instagram")?.id || "")}&indice=${S.postSlide || 0}`;
  const midia=p.midias?.[S.postSlide || 0]; const video=midia ? /video/i.test(midia.tipo) : p.tipoMidia === "video" || p.tipo === "reels";
  return `<div class="modal-fundo" data-acao="fecharPostAberto">
    <div class="modal-post" role="dialog" aria-label="Post publicado">
      <button class="modal-x" data-acao="fecharPostAberto" aria-label="Fechar">×</button>
      <div class="modal-post-midia">
        ${p.embedUrl ? `<iframe class="post-reel-embed" src="${esc(p.embedUrl)}" title="Reel compartilhado no Instagram" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>` : p.indisponivel ? `${p.capa ? `<img src="${esc(p.capa)}" alt="Prévia da publicação compartilhada">` : ""}<p class="midia-erro">O Instagram não disponibilizou o arquivo desta publicação compartilhada para reprodução.</p>` : video ? `<video controls playsinline webkit-playsinline preload="metadata" src="${esc(midia?.url || p.midiaUrl || midiaProxy)}" data-media-fallback="${esc(midiaProxy)}" poster="${esc(p.capa || "")}"></video>`
          : (midia?.url || p.midiaUrl || p.capa) ? `<img src="${esc(midia?.url || p.midiaUrl || p.capa)}" alt="" referrerpolicy="no-referrer">` : `<div class="vazio">Sem prévia desta mídia.</div>`}
      </div>
      <div class="modal-post-lado">
        ${(p.midias?.length || 0)>1 ? `<div class="post-slides"><button class="btn sm" data-acao="postSlide" data-d="-1" ${!S.postSlide ? "disabled" : ""}>←</button><span>${(S.postSlide || 0)+1} / ${p.midias.length}</span><button class="btn sm" data-acao="postSlide" data-d="1" ${S.postSlide>=p.midias.length-1 ? "disabled" : ""}>→</button></div>` : ""}
        <div class="modal-post-numeros">
          <div><b>${n.curtidas == null ? "—" : mil(n.curtidas)}</b><span>curtidas</span></div>
          <button data-acao="postComentarios" ${p.origemDm||p.tipo==="story" ? "disabled" : ""}><b>${n.comentarios == null ? "—" : mil(n.comentarios)}</b><span>comentários · ver</span></button>
          <div><b>${n.views == null ? "—" : mil(n.views)}</b><span>views</span></div>
        </div>
        ${p.origemDm||p.tipo==="story" ? "" : `<button class="btn sm" data-acao="postComentarios">Ver comentários e responder</button>`}
        ${S.postComentarios ? `<section class="modal-comentarios">${vConversa()}</section>` : ""}
        <p class="modal-post-legenda">${esc(p.legenda || p.titulo).replace(/\n/g, "<br>")}</p>
        <div class="modal-post-pe">
          ${p.publicadoEm ? `<span>Publicado em ${esc(new Date(p.publicadoEm).toLocaleDateString("pt-BR"))}</span>` : ""}
          <span>${esc(NOME_TIPO[p.tipo] || "Publicação")} · Visualização no Estúdio</span>
        </div>
      </div>
    </div>
  </div>`;
}

function vFeed() {
  const m = S.estado.marca;
  const usuario = contaDe("instagram")?.usuario || m.usuario || "suamarca";
  const av = m.foto || m.logo;
  const aba = S.feedAba || "publicado";
  if (aba === "publicado") {
    const f = S.feedPub;
    if (!f || f.carregando) return `<div class="feed-wrap"><section class="cartao feed"><div class="vazio"><h3>Puxando seu feed…</h3>Buscando os posts publicados na sua conta.</div></section></div>`;
    const conta = f.conta || {};
    return `<div class="feed-wrap">
      <section class="cartao feed">
        <div class="feed-perfil">
          <span class="ig-av">${conta.foto ? `<img src="${esc(conta.foto)}" alt="">` : av ? `<img src="${esc(av)}" alt="">` : esc(iniciais(m.nome || usuario))}</span>
          <div><div class="nm">${esc(m.nome || conta.usuario || usuario)}</div><div class="us">@${esc(conta.usuario || usuario)}</div>${conta.seguidores != null ? `<div class="bio">${mil(conta.seguidores)} seguidores</div>` : m.oferta ? `<div class="bio">${esc(m.oferta)}</div>` : ""}</div>
          <div class="seg feed-abas" role="group" aria-label="Ver">
            <button data-acao="feedAba" data-p="publicado" aria-pressed="true">Publicado</button>
            <button data-acao="feedAba" data-p="agendados" aria-pressed="false">Agendados</button>
          </div>
        </div>
        ${f.erro ? `<div class="vazio"><h3>Não deu pra puxar agora</h3>${esc(f.erro)}<br><br><button class="btn sm" data-acao="feedAtualizar">Tentar de novo</button></div>`
        : f.demo ? `<div class="vazio"><h3>Modo demonstração</h3>Conecte o Instagram em Ajustes pra ver seus posts publicados de verdade.</div>`
        : `<div class="feed-nova-pub"><button class="btn prim" data-acao="novaPublicacao">${IC.mais} Nova publicação</button><span class="ajuda">Upload de vídeo ou foto, legenda e horário — um por um ou em massa.</span></div>
        <div class="feed-grade">${f.posts.map((p) => {
            const thumb = p.capa ? `<img src="${esc(p.capa)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="feed-t-vazio">${esc((p.titulo || "?").slice(0, 1))}</span>`;
            return `<button class="feed-t" data-acao="feedAbrirPost" data-p="${esc(p.id)}" title="${esc(p.titulo)}">
              ${thumb}
              <span class="tipo">${p.tipo === "carrossel" ? IC.carrossel : p.tipo === "reels" ? IC.reels : ""}</span>
              ${p.n?.curtidas ? `<span class="tag">${mil(p.n.curtidas)} ♥</span>` : ""}
            </button>`;
          }).join("") || ""}</div>
        ${f.posts.length ? "" : `<div class="vazio"><h3>Nada publicado ainda</h3>Seus próximos posts aparecem aqui depois de sair.</div>`}`}
      </section>
      <section class="feed-lado">
        <h2>Seu feed de verdade</h2>
        <p>Publicações recentes da conta conectada, do mais novo para o mais antigo. Toque para assistir, consultar as métricas disponíveis e responder aos comentários.</p>
        ${f.erroAtualizacao ? `<p class="ajuda" role="status">${esc(f.erroAtualizacao)}</p>` : ""}
        ${f.conferidoEm ? `<p class="ajuda">${esc(new Date(f.conferidoEm).toLocaleTimeString("pt-BR"))}</p>` : ""}
        <button class="btn" data-acao="feedAtualizar">Atualizar publicações</button>
      </section>
    </div>`;
  }
  // aba agendados: a grade antiga (posts do estúdio com hora marcada)
  const lista = S.itens
    .filter((i) => i.redes.instagram && !i.story && i.quando && ["agendado", "publicando"].includes(i.status) && i.origem !== "exemplo") // Story não fica no feed
    .sort((a, b) => b.quando.localeCompare(a.quando));
  return `<div class="feed-wrap">
    <section class="cartao feed">
      <div class="feed-perfil">
        <span class="ig-av">${av ? `<img src="${esc(av)}" alt="">` : esc(iniciais(m.nome || usuario))}</span>
        <div><div class="nm">${esc(m.nome || usuario)}</div><div class="us">@${esc(usuario)}</div>${m.oferta ? `<div class="bio">${esc(m.oferta)}</div>` : ""}</div>
        <div class="seg feed-abas" role="group" aria-label="Ver">
          <button data-acao="feedAba" data-p="publicado" aria-pressed="false">Publicado</button>
          <button data-acao="feedAba" data-p="agendados" aria-pressed="true">Agendados</button>
        </div>
      </div>
      <div class="feed-grade">${lista.map((it) => {
        const futuro = it.status !== "publicado";
        return `<button class="feed-t ${futuro ? "futuro" : ""}" data-acao="abrir" data-id="${it.id}" title="${esc(it.titulo)}">
          ${miniatura(it)}
          <span class="tipo">${it.tipo === "carrossel" ? IC.carrossel : it.tipo === "reels" ? IC.reels : ""}</span>
          ${futuro ? `<span class="tag">${esc(quandoLegivel(it.quando).replace(" às ", " "))}</span>` : ""}
        </button>`;
      }).join("") || ""}</div>
      ${lista.length ? "" : `<div class="vazio"><h3>Nada agendado</h3>Os posts com horário marcado aparecem aqui na ordem em que vão sair.</div>`}
    </section>
    <section class="feed-lado">
      <h2>O que vai sair</h2>
      <p>Os quadros com borda ainda vão sair; os outros já estão no ar. Se duas capas parecidas ficarem lado a lado, troque o horário de uma delas na Semana.</p>
    </section>
  </div>`;
}

// ---------- DIRECT (respostas automáticas) ----------
async function carregarAutos(forcar = false) {
  if (forcar) S.autos = null;
  try {
    const [{ automacoes }, uso] = await Promise.all([api("automacoes"), api("automacoes/uso").catch(() => null)]);
    S.autos = automacoes; S.uso = uso;
  } catch (e) { S.autos = []; aviso(e.message, true); }
  if (S.aba === "direct") render();
}
const fmtData = (iso) => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const NOME_LOG = { sent: "Enviado", delivered: "Entregue", read: "Lido", failed: "Falhou", skipped: "Pulado", pending: "Na fila" };
const TIPOS_AUTO = [
  ["conta", "Todos os posts", "Quem comentar a palavra em qualquer post seu recebe a mensagem."],
  ["post", "Um post específico", "Escolha um post da sua conta para esta automação."],
  ["story", "Resposta no Story", "Quem responder seu Story recebe a mensagem."],
  ["mencao", "Menção no Story", "Quem te marcar no Story recebe a mensagem."],
];
function gatilho(a) {
  const p = a.palavras.join(", ");
  if (a.tipo === "story") return p ? `Respondeu o Story com <b>${esc(p)}</b>` : "Respondeu <b>qualquer Story</b>";
  if (a.tipo === "mencao") return "Te <b>marcou no Story</b>";
  if (a.tipo === "conta") return p ? `Comentou <b>${esc(p)}</b> em qualquer post` : "Qualquer comentário em qualquer post";
  if (a.tipo === "post") return p ? `Comentou <b>${esc(p)}</b> em um post específico` : "Qualquer comentário no post escolhido";
  if (a.tipo === "live") return `Comentou <b>${esc(p)}</b> na live`;
  return `Comentou <b>${esc(p || "qualquer coisa")}</b>`;
}
function vNovaAuto() {
  const f = S.novaAuto;
  const desc = f.qualquerComentario && ["conta","post"].includes(f.tipo) ? "Qualquer comentário no local escolhido recebe a mensagem no Direct." : TIPOS_AUTO.find(([v]) => v === f.tipo)[2];
  const variacoes = S.novaVariacoes.length ? S.novaVariacoes : montarVariacoes({ ...f, mensagem: S.novaBaseMensagem || f.mensagem });
  const selecionada = variacoes[S.novaVariacao] || variacoes[0];
  const passosDirect = passosPreviewDirect({ exigirSeguir: !!f.exigirSeguir, mensagemSeguir: f.mensagemSeguir, textoBotaoSeguir: f.textoBotaoSeguir, mensagem: selecionada.mensagem, link: f.link, textoBotao: f.textoBotao });
  const postAlvo = f.postId ? S.itens.find((i) => (i.zernio?.postId || i.id) === f.postId) : null;
  const thPost = postAlvo?.midias?.[0]?.arquivo ? `/midia/${postAlvo.id}/${encodeURIComponent(postAlvo.midias[0].arquivo)}` : "";
  const abaAtiva = S.novaPreview || (f.tipo === "story" ? "story" : "direct");
  return `<section class="auto-workbench">
    <div class="auto-nova cartao">
      <div class="auto-builder-head">
        <div>
          <span class="eyebrow">Construtor de automação</span>
          <h2>Nova resposta automática</h2>
          <p class="ajuda">Escolha onde a automação responde, ajuste a mensagem e acompanhe a conversa ao vivo.</p>
        </div>
        <span class="live-dot"><i></i>Prévia ao vivo</span>
      </div>
      <div class="campo">
        <label>Onde a resposta vale</label>
        <div class="seg" role="group" aria-label="Onde a resposta vale">${TIPOS_AUTO.map(([v, t]) => `<button data-acao="novaTipo" data-t="${v}" aria-pressed="${f.tipo === v}">${t}</button>`).join("")}</div>
      </div>
      <p class="ajuda" style="margin:-4px 0 0">${desc}</p>
      ${f.tipo === "post" ? `<div class="campo"><label for="nPost">Escolha o post da sua conta</label><select id="nPost"><option value="">Selecione um post da lista (${S.itens.length} disponíveis)</option>${S.itens.map((i) => `<option value="${esc(i.zernio?.postId || i.id)}" ${f.postId === (i.zernio?.postId || i.id) ? "selected" : ""}>${esc(i.titulo || i.id)} [${esc(i.status)}]</option>`).join("")}</select><span class="ajuda">Você pode puxar qualquer post cadastrado para aplicar a resposta só nele.</span></div>` : ""}
      ${["conta","post"].includes(f.tipo) ? `<div class="campo"><label>Quais comentários ativam a resposta?</label><div class="seg" role="group" aria-label="Filtro de comentários"><button type="button" data-acao="novaFiltroComentario" data-modo="palavra" aria-pressed="${!f.qualquerComentario}">Palavra-chave</button><button type="button" data-acao="novaFiltroComentario" data-modo="todos" aria-pressed="${!!f.qualquerComentario}">Qualquer comentário</button></div>${f.qualquerComentario ? `<span class="ajuda">Responde também a comentários sem palavra-chave, incluindo emojis.</span>` : ""}</div>` : ""}
      ${f.tipo === "mencao" || (f.qualquerComentario && ["conta","post"].includes(f.tipo)) ? "" : `<div class="campo"><label for="nPal">${f.tipo === "story" ? "Palavra no Story (vazio = qualquer resposta)" : "Palavra-chave que a pessoa comenta"}</label><input type="text" id="nPal" value="${esc(f.palavra || "")}" maxlength="40" placeholder="Ex.: QUERO"></div>`}
      ${f.exigirSeguir ? `<div class="auto-gate-fields"><div class="auto-gate-title"><b>Mensagem antes da entrega</b><span>A pessoa recebe isso primeiro para seguir o perfil.</span></div><div class="campo"><label for="nMsgSeguir">Texto para pedir que siga</label><textarea id="nMsgSeguir" maxlength="500" placeholder="Pra receber o material, siga o perfil e toque em Já sigo.">${esc(f.mensagemSeguir)}</textarea></div><div class="campo"><label for="nBotSeguir">Botão da primeira mensagem</label><input type="text" id="nBotSeguir" value="${esc(f.textoBotaoSeguir)}" maxlength="20" placeholder="Já sigo"></div></div>` : ""}
      <div class="campo"><div class="campo-top"><label for="nMsg">Mensagem de entrega no Direct</label><span class="contador">${f.mensagem.length}/1000</span></div><textarea id="nMsg" maxlength="1000" placeholder="Valeu por seguir! Aqui está o material:">${esc(f.mensagem)}</textarea></div>
      <div class="linha2">
        <div class="campo"><label for="nLink">Link (opcional)</label><input type="url" id="nLink" value="${esc(f.link)}" maxlength="500" placeholder="https://"></div>
        <div class="campo"><label for="nBot">Texto do botão de link</label><input type="text" id="nBot" value="${esc(f.textoBotao)}" maxlength="20" placeholder="Ex.: Abrir material"></div>
      </div>
      <div class="variacoes-head"><div><b>Variações prontas</b><span>Escolha um tom sem misturar o texto anterior.</span></div><button class="btn sm" data-acao="novaVariacoes">Gerar 3 opções</button></div>
      <div class="variacoes">${variacoes.map((v, i) => `<button class="variacao ${i === S.novaVariacao ? "selecionada" : ""}" data-acao="novaVariacao" data-i="${i}"><span>${esc(v.titulo)}</span><small>${esc(v.mensagem)}</small></button>`).join("")}</div>
      ${blocoSeguir({ ligado: !!f.exigirSeguir, id: 'id="nSeg"' })}
      <div class="auto-builder-actions"><button class="btn prim" data-acao="novaCriar">Salvar e ativar resposta</button><button class="btn" data-acao="novaFechar">Cancelar</button></div>
    </div>
    <aside class="ig-preview-panel">
      <div class="preview-label"><span>Prévia ilustrativa</span><span class="preview-network">${IC.ig} Fluxo do Instagram</span></div>
      <div class="preview-abas" role="tablist">
        <button class="btn sm ${abaAtiva === "post" ? "prim" : ""}" data-acao="novaPreview" data-p="post">Post</button>
        <button class="btn sm ${abaAtiva === "story" ? "prim" : ""}" data-acao="novaPreview" data-p="story">Story</button>
        <button class="btn sm ${abaAtiva === "direct" ? "prim" : ""}" data-acao="novaPreview" data-p="direct">Direct</button>
      </div>
      <div class="iphone-scene auto-iphone" aria-label="Prévia em iPhone 14 Pro">
        <div class="iphone-model"><div class="device device-iphone-14-pro device-black"><div class="device-frame"><div class="device-screen">
          <div class="iphone-statusbar" aria-hidden="true"><span>9:41</span><div><svg viewBox="0 0 24 18" width="17" height="13" fill="currentColor" aria-hidden="true"><rect x="1" y="12" width="3" height="5" rx="1"/><rect x="6" y="9" width="3" height="8" rx="1"/><rect x="11" y="5" width="3" height="12" rx="1"/><rect x="16" y="1" width="3" height="16" rx="1"/></svg><svg viewBox="0 0 24 18" width="17" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M2 5a16 16 0 0 1 20 0M6 9a10 10 0 0 1 12 0M10 13a3 3 0 0 1 4 0"/></svg><span class="iphone-battery"></span></div></div>
          <div class="phone-screen auto-phone-content">
            <div class="ig-header">
              <span class="ig-logo-text">Instagram</span>
              <span class="ig-icons">${IC.coracao} ${IC.balao} ${IC.aviao}</span>
            </div>
            ${abaAtiva === "post" ? `
              <div class="ig-view-post">
                <div class="ig-post-autor">
                  <div class="ig-avatar mini">${esc(iniciais(S.estado?.marca?.nome || "SE"))}</div>
                  <div><b>${esc(S.estado?.marca?.usuario || "seu_perfil")}</b><span>Post no feed</span></div>
                </div>
                <div class="ig-post-midia">${thPost ? `<img src="${esc(thPost)}" alt="">` : `<span>${esc(postAlvo?.titulo || "Foto ou Reels do seu post")}</span>`}</div>
                <div class="ig-post-barra">${IC.coracao} ${IC.balao} ${IC.aviao}</div>
                <div class="ig-post-comentario">
                  <span class="ig-avatar micro">C</span>
                  <div><b>cliente_interessado</b> comentou: <i>"${esc(f.palavra || "QUERO")}"</i></div>
                </div>
                <div class="ig-post-aviso">Automação responde imediatamente no Direct e avisa no comentário.</div>
              </div>
            ` : abaAtiva === "story" ? `
              <div class="ig-view-story">
                <div class="ig-story-progress"><i></i></div>
                <div class="ig-story-autor">
                  <div class="ig-avatar mini">${esc(iniciais(S.estado?.marca?.nome || "SE"))}</div>
                  <div><b>${esc(S.estado?.marca?.usuario || "seu_perfil")}</b><small>Story ativo</small></div>
                </div>
                <div class="ig-story-conteudo">
                  <div class="ig-story-badge">Manda ${esc(f.palavra || "QUERO")} no direct</div>
                </div>
                <div class="ig-story-resposta">
                  <span>Responder a ${esc(S.estado?.marca?.usuario || "seu_perfil")}...</span>
                  <b>${esc(f.palavra || "QUERO")}</b>
                </div>
              </div>
            ` : `
              <div class="ig-view-direct">
                <div class="ig-chat-top">
                  <div class="ig-avatar mini">${esc(iniciais(S.estado?.marca?.nome || "SE"))}</div>
                  <div><b>${esc(S.estado?.marca?.usuario || "seu_perfil")}</b><small>Online agora</small></div>
                </div>
                <div class="ig-chat-flow">
                  <div class="msg-balao msg-in">
                    <span class="msg-autor">cliente</span>
                    <p>${esc(f.palavra || "QUERO")}</p>
                  </div>
                  ${passosDirect.map((passo) => passo.tipo === "mensagem-seguir" ? `
                    <div class="msg-balao msg-out msg-gate-request">
                      <p>${esc(passo.mensagem)}</p>
                      <button class="msg-btn-gate" type="button">${esc(passo.botao.texto)}</button>
                    </div>
                  ` : passo.tipo === "confirmacao-seguir" ? `
                    <div class="msg-balao msg-in msg-gate-confirm"><p>Já sigo</p></div>
                  ` : `
                    <div class="msg-balao msg-out">
                      <p>${esc(passo.mensagem)}</p>
                      ${passo.botao ? `<a class="msg-btn-link" href="${esc(passo.botao.url)}" target="_blank" rel="noopener">${esc(passo.botao.texto)}</a>` : ""}
                    </div>
                  `).join("")}
                </div>
              </div>
            `}
          </div><span class="iphone-home-indicator" aria-hidden="true"></span>
        </div></div><div class="device-stripe" aria-hidden="true"></div><div class="device-header" aria-hidden="true"></div><div class="device-sensors" aria-hidden="true"></div><div class="device-btns" aria-hidden="true"></div><div class="device-power" aria-hidden="true"></div></div></div>
      </div>
      <p class="preview-note">Prévia ilustrativa do fluxo. A confirmação “Já sigo” é simulada; a API decide quando liberar a resposta.</p>
    </aside>
  </section>`;
}

function vDirect() {
  if (S.autos === null) return `<div class="cartao vazio"><h3>Carregando as respostas automáticas…</h3></div>`;
  const autos = S.autos;
  const filtro = S.autoFiltro || "todas";
  const autosFiltradas = autos.filter((a) => {
    if (filtro === "ativas") return a.ativa;
    if (filtro === "pausadas") return !a.ativa;
    if (filtro === "story") return a.tipo === "story" || a.tipo === "mencao";
    if (filtro === "posts") return a.tipo === "conta" || a.tipo === "post";
    return true;
  });
  const ativas = autos.filter((a) => a.ativa).length;
  const soma = (k) => autos.reduce((s, a) => s + (a.numeros[k] || 0), 0);
  const uso = S.uso;
  const pct = uso?.limiteGratis ? Math.min(100, (uso.enviados / uso.limiteGratis) * 100) : 0;
  const n = (rot, v, s, cls = "") => `<div class="cartao numero ${cls}"><div class="rotulo">${rot}</div><div class="v num">${v}</div><div class="s">${s}</div></div>`;
  const cartao = (a) => {
    const aberta = S.autoAberta === a.id, editando = S.autoEditando === a.id;
    const reg = S.registro[a.id];
    const link = a.botoes[0]?.link || "";
    const msgSemLink = link && a.mensagem.endsWith(`\n\n${link}`) ? a.mensagem.slice(0, -(link.length + 2)) : a.mensagem;
    const th = a.post?.arquivo ? (a.post.tipoMidia === "video" ? `<video src="/midia/${a.post.id}/${encodeURIComponent(a.post.arquivo)}#t=0.5" muted preload="metadata"></video>` : `<img src="/midia/${a.post.id}/${encodeURIComponent(a.post.arquivo)}" alt="">`) : "";
    return `<article class="cartao auto-c ${a.ativa ? "" : "pausada"}">
      <div class="auto-top">
        <span class="th ${th ? "" : "ic"}">${th || (a.tipo === "story" || a.tipo === "mencao" ? IC.ig : IC.balao)}</span>
        <div class="auto-q">
          <div class="auto-pal">${gatilho(a)}</div>
          <div class="auto-sub">${a.post ? `${esc(a.post.titulo)}${a.post.link ? ` · <a href="${esc(a.post.link)}" target="_blank" rel="noopener">ver post</a>` : ""}` : a.tipo === "post" ? "Post feito fora do estúdio" : "Vale pra conta toda"}${a.criadaEm ? ` · criada ${fmtData(a.criadaEm)}` : ""}</div>
        </div>
        <span class="auto-pills">${a.exigirSeguir ? '<span class="pill st-agendado" title="Quem não segue recebe antes um pedido pra seguir">Só seguidores</span>' : ""}<span class="pill ${a.ativa ? "st-publicado" : "st-rascunho"}">${a.ativa ? "Ativa" : "Pausada"}</span></span>
      </div>
      <div class="auto-nums">
        <span><b class="num">${a.numeros.comentarios ?? "—"}</b> ${a.tipo === "story" ? "responderam" : a.tipo === "mencao" ? "marcaram" : "comentaram"}</span>
        ${a.exigirSeguir ? `<span><b class="num">${a.numeros.pedidosSeguir ?? "—"}</b> pedidos pra seguir · <b class="num">${a.numeros.liberadosSeguir ?? "—"}</b> liberados</span>` : ""}
        <span><b class="num">${a.numeros.enviados ?? "—"}</b> directs enviados</span>
        <span><b class="num">${a.numeros.lidos ?? "—"}</b> lidos</span>
        ${link ? `<span><b class="num">${a.numeros.cliques ?? "—"}</b> cliques no link</span>` : ""}
        <span class="${a.numeros.falhas ? "ruim" : ""}"><b class="num">${a.numeros.falhas ?? "—"}</b> falhas</span>
      </div>
      ${blocoSeguir({ ligado: !!a.exigirSeguir, id: `data-seguir="${a.id}"` })}
      ${editando ? `<div class="auto-ed">
        ${["conta","post"].includes(a.tipo) ? `<label class="check"><input type="checkbox" id="aQualquer" ${!a.palavras.length ? "checked" : ""}> Qualquer comentário</label>` : ""}
        ${a.tipo === "mencao" ? "" : `<div class="campo"><label for="aPal">Palavra${a.tipo === "story" ? " (vazio = qualquer resposta)" : ""}</label><input type="text" id="aPal" value="${esc(a.palavras[0] || "")}" maxlength="40" ${["conta","post"].includes(a.tipo) && !a.palavras.length ? "disabled" : ""}></div>`}
        <div class="campo"><label for="aMsg">Mensagem no direct</label><textarea id="aMsg" style="min-height:110px" maxlength="1000">${esc(msgSemLink)}</textarea></div>
        <div class="linha2">
          <div class="campo"><label for="aLink">Link (opcional)</label><input type="url" id="aLink" value="${esc(link)}" maxlength="500" placeholder="https://"></div>
          <div class="campo"><label for="aBot">Texto do botão</label><input type="text" id="aBot" value="${esc(a.botoes[0]?.texto || "")}" maxlength="20" placeholder="Abrir link"></div>
        </div>
        <div style="display:flex;gap:8px"><button class="btn prim sm" data-acao="autoSalvar" data-id="${a.id}">Salvar</button><button class="btn sm" data-acao="autoEditar" data-id="">Cancelar</button></div>
      </div>` : `<div class="auto-msg">${esc(a.mensagem)}${link ? `<div class="auto-bt">${esc(a.botoes[0].texto || "Abrir link")}</div>` : ""}</div>`}
      <div class="auto-acoes">
        <button class="btn sm" data-acao="autoRegistro" data-id="${a.id}">${(() => { const q = a.tipo === "story" ? "respondeu" : a.tipo === "mencao" ? "marcou" : "comentou"; return aberta ? `Esconder quem ${q}` : `Ver quem ${q}`; })()}</button>
        ${editando ? "" : `<button class="btn sm" data-acao="autoEditar" data-id="${a.id}">Editar</button>`}
        <button class="btn sm" data-acao="autoAtiva" data-id="${a.id}" data-v="${a.ativa ? "0" : "1"}">${a.ativa ? "Pausar" : "Ativar"}</button>
        <span class="esp" style="flex:1"></span>
        <button class="btn sm fant perigo" data-acao="autoExcluir" data-id="${a.id}">${IC.lixo}${S.confirmaAuto === a.id ? "Clique de novo pra excluir" : "Excluir"}</button>
      </div>
      ${aberta ? `<div class="auto-reg">${!reg ? "Carregando…" : !reg.linhas.length ? (a.tipo === "story" ? "Ninguém respondeu o Story ainda." : a.tipo === "mencao" ? "Ninguém te marcou ainda." : "Ninguém comentou a palavra ainda.") : `<table><thead><tr><th>Quando</th><th>Quem</th><th>Comentário</th><th>Direct</th></tr></thead><tbody>${reg.linhas.map((l) => `<tr><td class="num">${fmtData(l.quando)}</td><td>@${esc(l.quem)}</td><td>${esc(l.comentario)}</td><td class="${l.status === "failed" ? "ruim" : ""}">${esc(NOME_LOG[l.status] || l.status)}${l.erro ? ` · ${esc(String(l.erro).slice(0, 80))}` : ""}</td></tr>`).join("")}</tbody></table>${reg.total > reg.linhas.length ? `<p class="ajuda">Mostrando ${reg.linhas.length} de ${reg.total}.</p>` : ""}`}</div>` : ""}
    </article>`;
  };
  return `${S.estado.demo ? `<div class="cartao comeco" style="grid-template-columns:1fr"><div><h2>Modo demonstração</h2><p>As respostas automáticas só disparam de verdade depois de conectar o Zernio e o Instagram. Aqui você vê como fica o controle.</p></div></div>` : ""}
  <div class="sem-topo"><h1>Respostas no direct</h1><div class="sem-acoes"><button class="btn" data-acao="autoRecarregar">Atualizar números</button>${S.novaAuto ? "" : `<button class="btn prim" data-acao="novaAbrir">${IC.mais}Nova resposta</button>`}</div></div>
  ${S.novaAuto ? vNovaAuto() : ""}
  <div class="numeros">
    ${n("Automações ativas", ativas, `${autos.length - ativas} pausada(s)`)}
    ${n("Pessoas atendidas", soma("pessoas"), "comentaram a palavra e receberam")}
    ${n("Directs no mês", uso ? uso.enviados.toLocaleString("pt-BR") : "—", uso ? uso.provider === 'instagram' ? 'API oficial · mensagens registradas no Estúdio' : `de ${uso.limiteGratis.toLocaleString("pt-BR")} grátis no Zernio` : "não deu pra conferir agora")}
    ${n("Falhas", soma("falhas"), soma("falhas") ? "abra o registro pra ver o motivo" : "nenhuma", soma("falhas") ? "alerta" : "")}
  </div>
  ${uso?.limiteGratis ? `<div class="uso-barra" title="${uso.enviados} de ${uso.limiteGratis}"><i style="width:${pct.toFixed(1)}%"></i></div>` : ""}
  <div class="filtros-auto">
    <div class="seg" role="group" aria-label="Filtrar automações">
      <button class="btn sm" data-acao="autoFiltro" data-f="todas" aria-pressed="${filtro === "todas"}">Todas (${autos.length})</button>
      <button class="btn sm" data-acao="autoFiltro" data-f="ativas" aria-pressed="${filtro === "ativas"}">Ativas (${ativas})</button>
      <button class="btn sm" data-acao="autoFiltro" data-f="pausadas" aria-pressed="${filtro === "pausadas"}">Pausadas (${autos.length - ativas})</button>
      <button class="btn sm" data-acao="autoFiltro" data-f="posts" aria-pressed="${filtro === "posts"}">Posts</button>
      <button class="btn sm" data-acao="autoFiltro" data-f="story" aria-pressed="${filtro === "story"}">Stories</button>
    </div>
  </div>
  <div class="direct-grade">
    <div class="direct-lista">${autosFiltradas.length ? autosFiltradas.map(cartao).join("") : `<div class="cartao vazio"><h3>Nenhuma automação encontrada nesse filtro</h3>Ligue uma resposta automática em “Nova resposta” ou troque o filtro para ver outras.</div>`}</div>
    <aside class="cartao secao direct-regras">
      <h2>Como funciona e limites</h2>
      <ul class="regras">
        <li><b>Quem recebe:</b> quem comenta a palavra no post recebe sua mensagem no direct, na hora, uma vez por pessoa. Embaixo do comentário sai “Te mandei no direct!”.</li>
        <li><b>Story e menção:</b> em “Nova resposta” dá pra responder quem responde seu Story (com uma palavra ou qualquer resposta), quem comenta a palavra em qualquer post seu e quem te marca no Story.</li>
        <li><b>Só seguidores:</b> o Instagram só conta quem segue depois que a pessoa fala com você. Por isso, quem ainda não segue recebe antes “segue e toca em Já sigo”. Tocou e já segue, a mensagem vai na hora.</li>
        <li><b>Link:</b> pode mandar link. Ele vai no texto e num botão. Quem não segue sua conta recebe só o texto, por isso o link vai nos dois lugares.</li>
        <li><b>Tamanho:</b> até 1.000 caracteres sem link e até 640 com botão de link.</li>
        <li><b>Prazo do Instagram:</b> responde comentários de até 7 dias atrás e uma vez por comentário.</li>
        ${S.estado?.linha === 'instagram' ? '<li><b>Quantidade:</b> pode criar quantas automações quiser. Os envios seguem os limites de mensagens do próprio Instagram. A resposta pública no comentário não conta.</li>' : '<li><b>Quantidade:</b> pode criar quantas automações quiser (o Zernio não publica limite). No plano grátis do Zernio cabem 10.000 directs por mês. Passando disso, os envios param até o mês virar, a não ser que você cadastre um cartão no Zernio (US$ 1 a cada 10 mil). A resposta pública no comentário não conta.</li>'}
        <li><b>Pausar ou excluir:</b> pausar para de responder e guarda tudo; excluir apaga a automação. O post continua no ar nos dois casos.</li>
        ${S.estado?.linha === 'instagram' ? '<li><b>Atraso:</b> normalmente responde em segundos, assim que o Instagram avisa o Estúdio.</li>' : '<li><b>Atraso:</b> normalmente responde em segundos. Se o Instagram atrasar o aviso, o Zernio confere de novo a cada 10 minutos.</li>'}
      </ul>
    </aside>
  </div>`;
}

// ---------- CONVERSAS: comentários + respostas automáticas ----------
// Linha GoHighLevel: comentários e direct automático ficam nos Workflows do GHL. Aqui só explica.
function vConversasGHL() {
  return `<div class="sem-topo"><h1>Conversas</h1></div>
  <section class="cartao secao conv-ghl">
    <span class="conv-ghl-ic">${IC.balao}</span>
    <div>
      <h2>Comentários e direct ficam no GoHighLevel</h2>
      <p class="desc">No GoHighLevel, comentários e direct automático são feitos nos Workflows (gatilho Instagram Comment). Aqui no estúdio você agenda e acompanha.</p>
      <ul class="regras">
        <li><b>Direct automático:</b> no GHL, crie um Workflow com o gatilho de comentário no Instagram (Instagram Comment), filtre pela palavra (ex.: QUERO) e ponha a ação de mandar a mensagem no Instagram.</li>
        <li><b>Responder comentários:</b> responda pelo próprio GHL ou pelo app do Instagram.</li>
        <li><b>Na legenda:</b> o Claude continua escrevendo o “comenta QUERO” na legenda. Só confira se a palavra é a mesma do Workflow.</li>
        <li><b>Quer isso dentro do estúdio?</b> A linha Zernio (grátis) tem caixa de comentários e direct automático. É só pedir pro Claude: “troca pra linha Zernio”.</li>
      </ul>
    </div>
  </section>`;
}

function vConversas() {
  if (!REC().comentarios && !REC().direct) return vConversasGHL();
  const p = S.convParte;
  const seletor = `<div class="seg conv-seg" role="group" aria-label="O que ver em Conversas">
    <button data-acao="convParte" data-p="dms" aria-pressed="${p === "dms"}">${IC.aviao}DMs</button>
    <button data-acao="convParte" data-p="respostas" aria-pressed="${p === "respostas"}">${IC.raio}Respostas automáticas</button>
    <button data-acao="convParte" data-p="comentarios" aria-pressed="${p === "comentarios"}">${IC.balao}Comentários</button>
  </div>`;
  return p === "dms" ? `<div class="dm-pagina">${seletor}${vDms()}</div>` : seletor + (p === "respostas" ? vDirect() : vComentarios());
}

// ---------- DIRECT de verdade: as conversas da conta (DMs) ----------
async function carregarDms(forcar = false) {
  if (S.dms && !forcar) return;
  S.dms = { carregando: true, conversas: [], avisos: [], erro: null };
  render();
  try { S.dms = { ...await api("direct-conversas"), carregando: false }; aplicarLeiturasDm(S, S.dms.conversas); }
  catch (e) { S.dms = { carregando: false, conversas: [], avisos: [], erro: e.message }; }
  if (S.aba === "direct" && S.convParte === "dms") render();
}
async function abrirDm(conversaId, accountId, rede, conversa = null) {
  if (S.dmAudio) return aviso("Envie ou descarte o áudio antes de trocar de conversa.", true);
  S.dmForcarFim = true;
  const mesmaConversa = S.dmSel?.conversaId === conversaId && S.dmSel?.accountId === accountId;
  S.dmSel = { conversaId, accountId, rede, conversa }; S.dmConv = null; S.dmTexto = ""; S.dmResposta = null; S.dmReacaoPara = null;
  if (!mesmaConversa) { soltarMidia(); S.dmMidia = null; }
  if (S.rapidas === null) carregarRapidas();
  render();
  let conv;
  try { conv = await api(`direct-mensagens?conversa=${encodeURIComponent(conversaId)}&conta=${encodeURIComponent(accountId)}&rede=${encodeURIComponent(rede)}`); }
  catch (e) { conv = { erroTela: e.message, mensagens: [] }; }
  if (S.dmSel?.conversaId !== conversaId || S.dmSel?.accountId !== accountId) return;
  S.dmConv = conv;
  S.dmForcarFim = true;
  const ultima=conv.mensagens?.at(-1); if(ultima && S.dmSel.conversa) { S.dmSel.conversa.ultima=ultima.texto || (ultima.anexos?.some(a=>a.tipo==="audio") ? "Mensagem de áudio" : "Anexo"); S.dmSel.conversa.ultimaMinha=ultima.meu; }
  if (conv.participante && S.dmSel.conversa) { const anterior = S.dmSel.conversa.participante || {}; S.dmSel.conversa.participante = { nome: conv.participante.nome !== "Pessoa" ? conv.participante.nome : anterior.nome, usuario: conv.participante.usuario || anterior.usuario, foto: conv.participante.foto || anterior.foto }; }
  if (S.aba === "direct" && S.convParte === "dms") render();
  if (!conv.erroTela) registrarLeituraDm(S.dmSel);
}
const leiturasDmPendentes = new Set();
async function registrarLeituraDm(sel) {
  if (!sel || document.hidden || S.aba !== "direct" || S.convParte !== "dms" || S.dmSel !== sel) return;
  const c = S.dms?.conversas?.find(c => c.id === sel.conversaId && c.accountId === sel.accountId) || sel.conversa;
  marcarConversaLida(S, c);
  if (S.aba === "direct") render();
  const chave = [S.loginUsuario?.id, S.integracaoId, sel.accountId, sel.conversaId].join('/');
  if (leiturasDmPendentes.has(chave)) return;
  leiturasDmPendentes.add(chave);
  try { await api("direct-lida", { metodo: "POST", corpo: { conversa: sel.conversaId, conta: sel.accountId, rede: sel.rede } }); }
  catch (e) { if (!e.obsoleto && S.dmSel === sel) aviso("A conversa foi aberta, mas não consegui sincronizar a leitura. Atualize para tentar novamente.", true); }
  finally { leiturasDmPendentes.delete(chave); }
}
async function carregarRapidas() {
  try { S.rapidas = (await api("direct-rapidas")).rapidas || []; }
  catch { S.rapidas = []; }
}
let gravadorDm = null, timerAudioDm = null;
async function gravarAudioDm() {
  if (!S.dmSel || S.dmAudio) return;
  S.dmAudio = { preparando:true }; render();
  try {
    gravadorDm = await iniciarGravacao();
    S.dmAudio = { gravando:true, inicio:Date.now(), tempo:"00:00" }; render();
    timerAudioDm = setInterval(()=> { const segundos=Math.floor((Date.now()-S.dmAudio.inicio)/1000); S.dmAudio.tempo=String(Math.floor(segundos/60)).padStart(2,"0")+":"+String(segundos%60).padStart(2,"0"); const el=document.querySelector("#dmAudioTempo"); if(el)el.textContent=S.dmAudio.tempo; if(segundos>=120) pararAudioDm(); },1000);
  } catch(e) { S.dmAudio=null; gravadorDm=null; aviso(e.name === "NotAllowedError" ? "Permita o microfone no navegador para gravar áudio." : e.message,true); render(); }
}
async function pararAudioDm() {
  if(!gravadorDm) return;
  clearInterval(timerAudioDm); const g=gravadorDm; gravadorDm=null;
  try { const blob=await g.parar(); if(blob) S.dmAudio={blob,url:URL.createObjectURL(blob)}; else S.dmAudio=null; }
  catch(e) { S.dmAudio=null; aviso(e.message,true); } render();
}
function descartarAudioDm() { if(S.dmAudio?.url) URL.revokeObjectURL(S.dmAudio.url); S.dmAudio=null; }

// ---------- envio em fila: o campo nunca trava enquanto as mensagens saem ----------
let dmFilaEnvio = Promise.resolve();
const renderDms = () => { if (S.aba === "direct" && S.convParte === "dms") render(); };
const LIMITE_MIDIA_DM = 200 * 1024 * 1024;
const TIPOS_MIDIA_DM = ["image/jpeg", "image/png", "video/mp4", "video/quicktime"];
const ROTULO_MIDIA_DM = { "image/jpeg": "JPG", "image/png": "PNG", "video/mp4": "MP4", "video/quicktime": "MOV" };
const normalizarAtalho = (t) => String(t || "").trim().replace(/^\/+/, "").toLowerCase();
function acharRapida(atalho) {
  const a = normalizarAtalho(atalho);
  if (!a) return null;
  return (S.rapidas || []).find((r) => normalizarAtalho(r.gatilho) === a) || null;
}
function soltarMidia(m = S.dmMidia) {
  if (m?.urlLocal?.startsWith("blob:")) { try { URL.revokeObjectURL(m.urlLocal); } catch {} }
}
function enviarDm() {
  if (!S.dmSel || !S.dmConv || S.dmConv.erroTela || S.dmAudio?.gravando || S.dmAudio?.preparando) return;
  const selecionada = { ...S.dmSel };
  let texto = (S.dmTexto || "").trim();
  let midia = S.dmMidia || null;
  const audio = S.dmAudio || null;
  const respostaA = null;
  if (!texto && !midia && !audio?.blob) return;
  // atalho de mídia salva: digitar a palavra e enviar manda a mídia (e o texto que veio com ela)
  if (!midia && !audio) {
    const rapida = acharRapida(texto);
    if (rapida) {
      if (rapida.midia?.url) midia = { url: rapida.midia.url, tipo: rapida.midia.tipo === "video" ? "video" : "image", nome: rapida.titulo || "Mídia salva", salva: true };
      texto = rapida.texto || (midia ? "" : texto);
    }
  }
  const item = {
    chave: "local-" + crypto.randomUUID(), idempotencia: crypto.randomUUID(),
    conversaId: selecionada.conversaId, accountId: selecionada.accountId, rede: selecionada.rede,
    texto, midia, audio, respostaA, quando: new Date().toISOString(), estado: "enviando", erro: null,
  };
  S.dmPendentes.push(item);
  S.dmTexto = ""; S.dmMidia = null; S.dmAudio = null; S.dmResposta = null; S.dmRapidasAbertas = false;
  S.dmForcarFim = true;
  render();
  const campo = document.querySelector("#dmTexto");
  if (campo && !campo.disabled) campo.focus({ preventScroll: true });
  const sair = () => executarEnvio(item);
  dmFilaEnvio = dmFilaEnvio.then(sair, sair).catch(() => {});
  return item;
}
async function executarEnvio(item) {
  item.estado = "enviando"; item.erro = null;
  renderDms();
  try {
    const espera = Math.max(0, (S.dmPausaAte || 0) - Date.now());
    if (espera > 0) {
      item.estado = "fila"; renderDms();
      await new Promise(resolve => setTimeout(resolve, espera));
      item.estado = "enviando"; renderDms();
    }
    let r, anexo = null;
    if (item.audio?.blob) {
      r = await api("direct-audio", { metodo: "POST", bruto: await item.audio.blob.arrayBuffer(), tipo: "audio/wav", cabecalhos: {
        "x-dm-conversa": encodeURIComponent(item.conversaId), "x-dm-conta": encodeURIComponent(item.accountId),
        "x-dm-texto": encodeURIComponent(item.texto || ""), "x-dm-resposta": encodeURIComponent(JSON.stringify(item.respostaA || null)),
        "x-dm-chave": item.idempotencia,
      } });
    } else {
      if (item.midia?.url || item.midia?.arquivo) {
        const url = item.midia.url || (await uploadDireto({ arquivo: item.midia.arquivo, nome: item.midia.nome || "dm", tipoMidia: item.midia.tipo, urlLocal: item.midia.urlLocal }, api)).url;
        anexo = { url, tipo: item.midia.tipo === "video" ? "video" : "image" };
      }
      r = await api("direct-responder", { metodo: "POST", corpo: {
        conversa: item.conversaId, conta: item.accountId, texto: item.texto,
        anexoUrl: anexo?.url || null, anexoTipo: anexo?.tipo || null, respostaA: item.respostaA, chaveUnica: item.idempotencia,
      } });
    }
    const id = r.mensagemId || "local-" + Date.now();
    recuoDm.zerar(); // acabou de responder: a conversa volta ao ritmo curto
    S.dmPausaAte = 0;
    S.dmPendentes = S.dmPendentes.filter((x) => x.chave !== item.chave);
    if (S.dmSel?.conversaId === item.conversaId && S.dmSel?.accountId === item.accountId && S.dmConv && !S.dmConv.erroTela) {
      S.dmConv.mensagens.push({
        id, platformId: id, texto: r.texto || item.texto || "", meu: true, statusEntrega: "sent",
        quando: new Date().toISOString(), reacoes: [],
        anexos: item.audio?.blob ? [{ tipo: "audio", url: r.url || item.audio.url }] : anexo ? [{ tipo: anexo.tipo, url: anexo.url }] : [],
      });
      S.dmForcarFim = true;
    }
    const c = S.dms?.conversas?.find((x) => x.id === item.conversaId && x.accountId === item.accountId);
    if (c) { c.ultima = item.texto || (item.audio ? "Mensagem de áudio" : "Anexo"); c.ultimaMinha = true; c.statusEntrega = "sent"; c.naoLida = false; c.nNaoLidas = 0; }
    if (item.audio?.url) { try { URL.revokeObjectURL(item.audio.url); } catch {} }
    soltarMidia(item.midia);
  } catch (e) {
    if (e.status === 429) S.dmPausaAte = Date.now() + (e.retryAfter || 60) * 1000;
    item.estado = "falhou";
    item.erro = e.message || "Não foi possível enviar.";
  }
  renderDms();
}
function reenviarPendente(chave) {
  const item = S.dmPendentes.find((x) => x.chave === chave);
  if (!item || item.estado === "enviando") return;
  item.estado = "enviando"; item.erro = null;
  renderDms();
  const sair = () => executarEnvio(item);
  dmFilaEnvio = dmFilaEnvio.then(sair, sair).catch(() => {});
}
function descartarPendente(chave) {
  const item = S.dmPendentes.find((x) => x.chave === chave);
  if (!item) return;
  S.dmPendentes = S.dmPendentes.filter((x) => x.chave !== chave);
  if (item.audio?.url) { try { URL.revokeObjectURL(item.audio.url); } catch {} }
  soltarMidia(item.midia);
  renderDms();
}

// ---------- foto/vídeo no direct ----------
function escolherMidiaDm() { document.querySelector("#dmArquivo")?.click(); }
function removerMidiaDm() { soltarMidia(); S.dmMidia = null; render(); }
function receberMidiaDm(arquivo) {
  if (!arquivo) return;
  if (!TIPOS_MIDIA_DM.includes(arquivo.type)) return aviso("Escolha uma foto JPG ou PNG, ou um vídeo MP4/MOV.", true);
  if (arquivo.size > LIMITE_MIDIA_DM) return aviso("O arquivo passa de 200 MB. Escolha um menor.", true);
  soltarMidia();
  S.dmMidia = {
    arquivo, nome: arquivo.name, bytes: arquivo.size,
    tipo: arquivo.type.startsWith("video/") ? "video" : "image",
    urlLocal: URL.createObjectURL(arquivo),
  };
  render();
  const t = document.querySelector("#dmTexto"); if (t) t.focus({ preventScroll: true });
}
async function salvarMidiaComGatilho() {
  const m = S.dmMidia;
  if (!m) return aviso("Escolha uma foto ou vídeo primeiro.", true);
  const gatilho = normalizarAtalho(prompt("Palavra que envia esta mídia (2 a 20 letras, números, _ ou -):") || "");
  if (!gatilho) return;
  if (!/^[a-zà-ÿ0-9_-]{2,20}$/i.test(gatilho)) return aviso("Use de 2 a 20 letras, números, _ ou -.", true);
  const titulo = (prompt("Nome para achar depois:", m.nome || "Mídia salva") || "").trim().slice(0, 40) || gatilho;
  if (S.dmSalvandoMidia) return;
  S.dmSalvandoMidia = true;
  try {
    const url = m.url || (await uploadDireto({ arquivo: m.arquivo, nome: m.nome || "dm", tipoMidia: m.tipo, urlLocal: m.urlLocal }, api)).url;
    m.url = url; m.salva = true;
    const r = await api("direct-rapidas", { metodo: "POST", corpo: { titulo, texto: "", gatilho, midia: { url, tipo: m.tipo } } });
    S.rapidas = r.rapidas || S.rapidas;
    aviso(`Mídia salva. Digite “${gatilho}” e envie para mandar.`);
  } catch (e) { aviso(e.message, true); }
  finally { S.dmSalvandoMidia = false; render(); }
}
function usarRapida(id) {
  const r = (S.rapidas || []).find((x) => x.id === id);
  if (!r) return;
  if (r.midia?.url) {
    soltarMidia();
    S.dmMidia = { url: r.midia.url, tipo: r.midia.tipo === "video" ? "video" : "image", nome: r.titulo || "Mídia salva", salva: true };
    if (r.texto) S.dmTexto = r.texto;
  } else {
    S.dmTexto = r.texto || "";
  }
  S.dmRapidasAbertas = false;
  render();
  const t = document.querySelector("#dmTexto");
  if (t) { t.value = S.dmTexto; t.focus({ preventScroll: true }); try { t.setSelectionRange(t.value.length, t.value.length); } catch {} }
}

async function reagirDm(id,emoji) {
  if(S.dmReagindo || !S.dmSel) return;
  const mensagem=S.dmConv?.mensagens?.find(m=>(m.platformId || m.id)===id); if(!mensagem)return;
  const selecionada=S.dmSel, remover=mensagem.reacoes?.some(r=>r.minha && r.emoji===emoji);
  S.dmReagindo=true;
  try { await api("direct-reacao",{metodo:"POST",corpo:{conversa:selecionada.conversaId,conta:selecionada.accountId,mensagem:id,emoji,remover:!!remover}}); mensagem.reacoes=(mensagem.reacoes || []).filter(r=>!r.minha); if(!remover)mensagem.reacoes.push({emoji,minha:true}); S.dmReacaoPara=null; }
  catch(e) { aviso(e.message,true); } finally { S.dmReagindo=false; render(); }
}
async function salvarRapida() {
  const titulo = prompt("Nome da mensagem rápida (ex.: Saudação):");
  if (!titulo) return;
  const texto = S.dmTexto.trim();
  if (!texto) { aviso("Escreva a mensagem antes de salvar.", true); return; }
  try { S.rapidas = (await api("direct-rapidas", { metodo: "POST", corpo: { titulo, texto } })).rapidas; aviso("Mensagem rápida salva."); render(); }
  catch (e) { aviso(e.message, true); }
}

function vDms() { return vCaixaDm(S, esc, contaDe("instagram")); }

async function carregarComentarios(forcar = false) {
  if (S.cCarregando) return;
  if (forcar) S.cPosts = null;
  S.cCarregando = true;
  try { S.cPosts = await api("comentarios"); }
  catch (e) { S.cPosts = { posts: [], cursor: null, avisos: [], erroTela: e.message }; }
  finally { S.cCarregando = false; }
  // no computador já abre a primeira conversa (no celular a lista vem primeiro)
  const primeiro = S.cPosts?.posts?.[0];
  if (!S.cSel && primeiro && matchMedia("(min-width: 901px)").matches && S.aba === "direct" && S.convParte === "comentarios") return abrirConversa(primeiro.postId, primeiro.accountId);
  if (S.aba === "direct" && S.convParte === "comentarios") render();
}
async function abrirConversa(postId, accountId) {
  S.cSel = { postId, accountId }; S.cConv = null; S.cResp = null; S.cRespTexto = ""; S.cConfirma = null;
  render();
  let conv;
  try { conv = await api(`comentarios/${encodeURIComponent(postId)}?conta=${encodeURIComponent(accountId)}`); }
  catch (e) { conv = { erroTela: e.message, comentarios: [] }; }
  if (S.cSel?.postId !== postId || S.cSel?.accountId !== accountId) return; // trocou de post no meio
  S.cConv = conv;
  if (S.aba === "direct" || S.postAberto) render();
}
const postSel = () => S.cPosts?.posts.find((p) => p.postId === S.cSel?.postId && p.accountId === S.cSel?.accountId) || null;
function acharComentario(id) {
  for (const c of S.cConv?.comentarios || []) {
    if (c.id === id) return c;
    const r = c.respostas.find((x) => x.id === id);
    if (r) return r;
  }
  return null;
}
const icRede = (rede) => (rede === "youtube" ? IC.yt : rede === "tiktok" ? IC.tt : IC.ig);

function vComentarios() {
  const demo = S.estado.demo ? `<div class="cartao comeco" style="grid-template-columns:1fr"><div><h2>Comentários de exemplo</h2><p>No modo demonstração os comentários abaixo são inventados, só pra você ver como funciona. Responder, ocultar e apagar aqui não mexe em nenhuma rede de verdade.</p></div></div>` : "";
  const topo = `<div class="sem-topo"><h1>Comentários</h1><div class="sem-acoes"><button class="btn" data-acao="comAtualizar">Atualizar</button></div></div>`;
  const r = S.cPosts;
  if (!r) return `${demo}${topo}<div class="cartao vazio"><h3>Buscando os comentários…</h3>Leva alguns segundos.</div>`;
  if (r.erroTela) return `${demo}${topo}<div class="cartao vazio"><h3>Não deu pra buscar os comentários agora</h3>${esc(r.erroTela)}</div>`;
  if (r.semConta) return `${topo}<div class="cartao vazio"><h3>Nenhuma conta conectada</h3>Conecte o Instagram ou o TikTok em <a href="#ajustes">Ajustes</a> pra ver e responder os comentários aqui.</div>`;
  const sel = S.cSel;
  const lista = r.posts.map((p) => `<button class="li" data-acao="comPost" data-p="${esc(p.postId)}" data-c="${esc(p.accountId)}" aria-current="${sel?.postId === p.postId && sel?.accountId === p.accountId}">
      <span class="th">${p.capa ? `<img src="${esc(p.capa)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="th-ic">${icRede(p.rede)}</span>`}</span>
      <span style="min-width:0">
        <span class="t">${esc(p.texto || "(post sem legenda)")}</span>
        <span class="m"><span class="redes-ic" title="${NOME_REDE[p.rede] || p.rede}">${icRede(p.rede)}</span>${p.nComentarios} comentário${p.nComentarios === 1 ? "" : "s"}${p.quando ? ` · ${fmtDia(p.quando)}` : ""}</span>
      </span>
    </button>`).join("");
  const avisos = r.avisos?.length ? `<div class="erro-post" style="margin:0 0 12px">Parte das contas não respondeu: ${esc(r.avisos.join(" · "))}</div>` : "";
  return `${demo}${topo}${avisos}
  <div class="posts ${sel ? "com-ed" : ""}">
    <aside class="cartao lista">
      <div class="lista-itens">${lista || `<div class="vazio"><h3>Nenhum comentário ainda</h3>Quando alguém comentar nos seus posts do Instagram ou do TikTok, aparece aqui. Comentário novo pode levar até 10 minutos pra chegar.</div>`}
        ${r.cursor ? `<button class="btn sm" data-acao="comMais" style="margin:6px">Carregar mais posts</button>` : ""}</div>
    </aside>
    <section id="conversa">${sel ? `<button class="btn sm voltar-lista" data-acao="comVoltar">${IC.esq}Posts com comentários</button>${vConversa()}` : `<div class="cartao vazio"><h3>Escolha um post</h3>Clique num post da lista pra ver e responder os comentários.</div>`}</section>
  </div>`;
}

function vConversa() {
  const c = S.cConv, p = postSel();
  const rede = c?.rede || p?.rede || "instagram";
  const cab = `<div class="ed-cab">
      <span class="redes-ic" title="${NOME_REDE[rede]}">${icRede(rede)}</span>
      <b class="conv-tit">${esc(p?.texto || "Post")}</b>
      ${p?.link ? `<a class="btn sm" href="${esc(p.link)}" target="_blank" rel="noopener">${IC.link}Ver no ${NOME_REDE[rede]}</a>` : ""}
      <label class="chave-liga sm"><input type="checkbox" id="cSoSem" ${S.cSoSem ? "checked" : ""}> Só sem resposta</label>
    </div>`;
  if (!c) return `<div class="cartao editor">${cab}<div class="vazio">Carregando os comentários…</div></div>`;
  if (c.erroTela) return `<div class="cartao editor">${cab}<div class="vazio"><h3>Não deu pra abrir os comentários</h3>${esc(c.erroTela)}</div></div>`;
  const lista = S.cSoSem ? c.comentarios.filter((x) => !x.meu && !x.respondido) : c.comentarios;
  const corpo = lista.length ? lista.map((x) => cartaoComentario(x, rede)).join("")
    : `<div class="vazio"><h3>${S.cSoSem ? "Tudo respondido" : "Sem comentários"}</h3>${S.cSoSem ? "Todos os comentários desse post já têm resposta sua." : "Esse post ainda não tem comentário pra mostrar."}</div>`;
  return `<div class="cartao editor">${cab}<div class="coment-lista">${corpo}</div>${c.cursor ? `<button class="btn sm" data-acao="comMaisComentarios">Carregar mais comentários</button>` : ""}
    <p class="ajuda coment-nota">Responder é público: a resposta aparece embaixo do comentário (não conta no limite de directs). Comentário novo pode levar até 10 minutos pra aparecer aqui.</p></div>`;
}

function cartaoComentario(x, rede, pai = null) {
  const abrindo = S.cResp === x.id;
  const acoes = [
    !pai && x.podeResponder ? `<button class="btn sm" data-acao="comResponder" data-cid="${esc(x.id)}">${abrindo ? "Fechar" : "Responder"}</button>` : "",
    x.podeOcultar ? `<button class="btn sm" data-acao="comOcultar" data-cid="${esc(x.id)}" data-v="${x.oculto ? "0" : "1"}">${x.oculto ? "Mostrar" : "Ocultar"}</button>` : "",
    x.url ? `<a class="btn sm fant" href="${esc(x.url)}" target="_blank" rel="noopener">Ver no ${NOME_REDE[rede]}</a>` : "",
    x.podeApagar ? `<button class="btn sm fant perigo" data-acao="comApagar" data-cid="${esc(x.id)}">${IC.lixo}${S.cConfirma === x.id ? "Clique de novo pra apagar" : "Apagar"}</button>` : "",
  ].join("");
  return `<article class="coment ${x.meu ? "meu" : ""} ${x.oculto ? "oculto" : ""}" data-cid="${esc(x.id)}">
    <div class="coment-cab"><b>@${esc(x.autor.usuario || "alguém")}</b>${x.meu ? '<span class="pill st-pronto">você</span>' : ""}${x.oculto ? '<span class="pill st-rascunho">Oculto</span>' : ""}${!pai && x.respondido ? '<span class="pill st-publicado">Respondido</span>' : ""}<span class="salvo">${fmtData(x.quando)}${x.curtidas ? ` · ${x.curtidas} curtida${x.curtidas === 1 ? "" : "s"}` : ""}</span></div>
    <p class="coment-txt">${esc(x.texto)}</p>
    ${acoes ? `<div class="auto-acoes">${acoes}</div>` : ""}
    ${abrindo ? `<div class="coment-resp">
      <textarea id="cTexto" maxlength="2200" style="min-height:80px" aria-label="Sua resposta">${esc(S.cRespTexto)}</textarea>
      <div class="contadores" id="cCont"></div>
      <div style="display:flex;gap:8px"><button class="btn prim sm" data-acao="comEnviar" data-cid="${esc(x.id)}">${IC.aviao}Enviar resposta</button><button class="btn sm" data-acao="comResponder" data-cid="${esc(x.id)}">Cancelar</button></div>
    </div>` : ""}
    ${!pai && x.respostas?.length ? `<div class="coment-resps">${x.respostas.map((r) => cartaoComentario(r, rede, x)).join("")}</div>` : ""}
  </article>`;
}
function pintarContResp() {
  const box = $("#cCont");
  if (!box) return;
  const n = S.cRespTexto.trim().length;
  box.innerHTML = `<span class="${n > 2200 ? "ruim" : n > 1980 ? "meio" : ""}">${n}/2200 caracteres</span><span>aparece pra todo mundo embaixo do comentário</span>`;
}

// ---------- saúde das contas (faixa vermelha quando alguma desconecta) ----------
async function carregarSaude() {
  try { S.saude = await api("saude"); } catch { return; } // se falhar agora, confere de novo daqui a pouco
  pintarFaixa();
  if (S.aba === "ajustes" && !document.activeElement?.closest?.(".ajustes")) render();
}
function pintarStatusOperacao() {
  const el = document.getElementById?.("opStatus"); if (!el) return;
  const ruins = (S.saude?.contas || []).filter((c) => !c.ok).length, sem = S.saude == null;
  el.dataset.estado = sem ? "carregando" : ruins ? "ruim" : "ok";
  const t = document.getElementById("opStatusTexto"), g = document.getElementById("opStatusTag");
  if (t) t.textContent = sem ? "Verificando as contas" : ruins ? `${ruins} conta${ruins > 1 ? "s" : ""} com problema` : "Tudo sincronizado";
  if (g) g.textContent = sem ? "…" : ruins ? "atenção" : "online";
}
function pintarFaixa() {
  pintarStatusOperacao();
  const f = $("#faixaSaude");
  if (!f) return;
  const ruins = (S.saude?.contas || []).filter((c) => !c.ok);
  f.hidden = !ruins.length;
  f.innerHTML = ruins.map((c) => `<div class="faixa-in">${IC.aviso}<span><b>Seu ${NOME_REDE[c.rede] || c.rede} @${esc(c.usuario)} ${c.reconectar ? "desconectou" : "não está conseguindo postar"}.</b> ${REC().conectarPelaTela ? "Reconecte antes do próximo post sair." : "Reconecte no Social Planner do GoHighLevel antes do próximo post sair."}${c.problemas.length ? ` <span class="faixa-det">(${esc(c.problemas.join("; "))})</span>` : ""}</span>${REC().conectarPelaTela ? `<button class="btn sm" data-acao="conectar" data-r="${esc(c.rede)}">Reconectar</button>` : `<a class="btn sm" href="#ajustes">Ver contas</a>`}</div>`).join("");
}

// ---------- PAUTA (ideias) ----------
const NOME_FMT = { reels: "Reels", carrossel: "Carrossel", foto: "Foto", story: "Story", "": "Formato livre" };
async function carregarPauta(forcar = false) {
  if (forcar) S.pauta = null;
  try { S.pauta = (await api("pauta")).ideias; } catch (e) { S.pauta = []; aviso(e.message, true); }
  pintarContPauta();
  if (S.aba === "pauta") render();
}
function pintarContPauta() {
  const c = $("#contPauta");
  if (!c) return;
  const n = (S.pauta || []).filter((i) => i.status === "ideia").length;
  c.hidden = !n; c.textContent = n;
}
const opcoesFmt = (atual) => Object.entries(NOME_FMT).map(([v, t]) => `<option value="${v}" ${atual === v ? "selected" : ""}>${t}</option>`).join("");
function cartaoIdeia(i) {
  if (S.pautaEd === i.id) {
    return `<article class="ideia editando">
      <div class="campo"><label for="iTit">Ideia</label><input type="text" id="iTit" value="${esc(i.titulo)}" maxlength="140"></div>
      <div class="campo"><label for="iGan">Gancho (a primeira frase do post)</label><input type="text" id="iGan" value="${esc(i.gancho)}" maxlength="220"></div>
      <div class="linha2"><div class="campo"><label for="iFmt">Formato</label><select id="iFmt">${opcoesFmt(i.formato)}</select></div>
      <div class="campo"><label for="iPz">Prazo (opcional)</label><input type="date" id="iPz" value="${esc(i.prazo || "")}"></div></div>
      <div class="campo"><label for="iNot">Notas</label><textarea id="iNot" maxlength="2000" style="min-height:80px">${esc(i.notas)}</textarea></div>
      <div class="campo"><label for="iFon">Referência (link, opcional)</label><input type="url" id="iFon" value="${esc(i.fonte)}" maxlength="500" placeholder="https://"></div>
      <div class="ideia-acoes"><button class="btn prim sm" data-acao="ideiaSalvar" data-id="${i.id}">Salvar</button><button class="btn sm" data-acao="ideiaEditar" data-id="">Cancelar</button></div>
    </article>`;
  }
  const post = i.itemId ? item(i.itemId) : null;
  const b = (acao, txt, extra = "") => `<button class="btn sm ${extra}" data-acao="${acao}" data-id="${i.id}">${txt}</button>`;
  const acoes = {
    ideia: `${b("ideiaClaude", "Pedir pro Claude", "prim")}${b("ideiaMover", "Já estou fazendo", "")}`,
    produzindo: `${b("ideiaClaude", "Pedir pro Claude", "")}${b("ideiaVoltar", "Voltar pras ideias", "")}`,
    feito: post ? `<button class="btn sm" data-acao="abrir" data-id="${post.id}">Abrir o post</button>` : "",
    descartada: `${b("ideiaVoltar", "Recuperar", "")}`,
  }[i.status];
  return `<article class="ideia ${i.status}">
    <div class="ideia-top"><span class="pill st-${i.formato ? "agendado" : "rascunho"}">${NOME_FMT[i.formato] || "Formato livre"}</span><span class="ideia-origem">${i.origem === "pessoa" ? "sua" : "do Claude"} · ${fmtDia(i.criadaEm)}</span></div>
    <h3>${esc(i.titulo)}</h3>
    ${i.prazo && i.status !== "feito" && i.status !== "descartada" ? (() => {
      const hoje = S.estado.agora.slice(0, 10), dias = Math.round((Date.parse(i.prazo) - Date.parse(hoje)) / 86400e3);
      const txt = dias < 0 ? `prazo passou (${fmtDia(i.prazo + "T12:00")})` : dias === 0 ? "prazo é hoje" : dias === 1 ? "prazo é amanhã" : `prazo ${fmtDia(i.prazo + "T12:00")} · faltam ${dias} dias`;
      return `<span class="ideia-prazo ${dias <= 2 ? "urgente" : dias <= 7 ? "perto" : ""}">${IC.relogio}${txt}</span>`;
    })() : ""}
    ${i.gancho ? `<p class="ideia-gancho">“${esc(i.gancho)}”</p>` : ""}
    ${i.notas ? `<p class="ideia-notas">${esc(i.notas)}</p>` : ""}
    ${i.fonte ? `<a class="ideia-fonte" href="${esc(i.fonte)}" target="_blank" rel="noopener">${IC.link}Referência</a>` : ""}
    ${i.status === "feito" && !post && i.itemId ? `<p class="ajuda" style="margin:0">O post dessa ideia foi excluído.</p>` : ""}
    <div class="ideia-acoes">${acoes}<span class="ideia-mais">
      <button class="btn sm fant" data-acao="ideiaEditar" data-id="${i.id}" aria-label="Editar">Editar</button>
      ${i.status === "descartada" ? `<button class="btn sm fant perigo" data-acao="ideiaExcluir" data-id="${i.id}">${IC.lixo}${S.confirmaAuto === i.id ? "Clique de novo" : "Excluir"}</button>` : i.status !== "feito" ? `<button class="btn sm fant" data-acao="ideiaDescartar" data-id="${i.id}">Descartar</button>` : ""}
    </span></div>
  </article>`;
}
function vPauta() {
  if (S.pauta === null) return `<div class="cartao vazio"><h3>Abrindo a pauta…</h3></div>`;
  const de = (st) => S.pauta.filter((i) => i.status === st);
  const col = (st, titulo, sub, vazio) => {
    const l = de(st);
    return `<section class="pauta-col">
      <div class="pauta-col-cab"><h2>${titulo}</h2><span class="pauta-n num">${l.length}</span></div>
      <p class="ajuda" style="margin:0 0 10px">${sub}</p>
      <div class="pauta-lista">${l.map(cartaoIdeia).join("") || `<div class="pauta-vazia">${vazio}</div>`}</div>
    </section>`;
  };
  const desc = de("descartada");
  return `<div class="sem-topo"><h1>Pauta</h1><div class="sem-acoes"><button class="btn" data-acao="pautaRecarregar">Atualizar</button></div></div>
  <form class="cartao pauta-add" data-form="pautaAdd" autocomplete="off">
    <input type="text" id="pNova" maxlength="140" placeholder="Anote uma ideia de post…" aria-label="Nova ideia">
    <select id="pFmt" aria-label="Formato">${opcoesFmt("")}</select>
    <button class="btn prim" type="submit">${IC.mais}Anotar</button>
  </form>
  <p class="ajuda pauta-dica">O Claude anota aqui as ideias que surgem na conversa (pesquisa de virais, perguntas de cliente, lançamentos). Pra virar post, clique em <b>Pedir pro Claude</b> e cole na conversa: ele faz o post e a ideia passa pra “Virou post” sozinha.</p>
  <div class="pauta-grade">
    ${col("ideia", "Ideias", "Ainda não viraram post.", "Nenhuma ideia ainda. Peça pro Claude: “me dá 10 ideias de post pro meu nicho”.")}
    ${col("produzindo", "Produzindo", "O Claude (ou você) está fazendo.", "Nada em produção.")}
    ${col("feito", "Virou post", "Já tem post feito com essa ideia.", "Quando um post nascer de uma ideia, ele aparece aqui.")}
  </div>
  ${desc.length ? `<div class="pauta-desc"><button class="btn sm fant" data-acao="pautaDescartadas">${S.verDescartadas ? "Esconder" : "Ver"} descartadas (${desc.length})</button>
    ${S.verDescartadas ? `<div class="pauta-lista desc">${desc.map(cartaoIdeia).join("")}</div>` : ""}</div>` : ""}`;
}

// ---------- RESULTADOS ----------
async function carregarRes(forcar = false) {
  if (forcar) S.res = null;
  if (S.resCarregando) return;
  S.resCarregando = true;
  if (S.aba === "resultados") render();
  try { S.res = await api(`resultados?dias=${ehGHL() ? 7 : S.resDias}${forcar === "novo" ? "&novo=1" : ""}`); }
  catch (e) { S.res = { erroTela: e.message }; }
  finally { S.resCarregando = false; }
  if (S.aba === "resultados") render();
}
const mil = (v) => (Math.abs(v) >= 10000 ? `${(v / 1000).toFixed(Math.abs(v) >= 100000 ? 0 : 1).replace(".", ",")} mil` : Number(v || 0).toLocaleString("pt-BR"));
const fmtDia = (iso) => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`; };
const ddmm = (data) => (data ? `${data.slice(8, 10)}/${data.slice(5, 7)}` : ""); // "2026-10-08" → "08/10" (dia do Zernio, sem fuso)
const diaSemDe = (data) => DIAS_C[new Date(`${data}T12:00:00Z`).getUTCDay()];
const pctBR = (v, casas = 1) => `${Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas })}%`;
const NOME_TIPO = { reels: "Reels", carrossel: "Carrossel", foto: "Foto", story: "Story" };
const METRICAS = { views: ["Visualizações", "visualizações"], alcance: ["Alcance", "contas alcançadas"], seguidores: ["Seguidores ganhos", "seguidores ganhos (saldo)"] };
const ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0]; // mapa de calor começa na segunda

// Seta de comparação: ↑ verde, ↓ vermelho, = cinza. "ponto" quando a métrica já é porcentagem.
function seta(c, { ponto = false, dias } = {}) {
  if (!c || c.antes == null) return `<div class="delta sem">sem comparação ainda</div>`;
  const quando = `vs. ${dias} dias antes`;
  if (!c.dif) return `<div class="delta igual">= igual <span>${quando}</span></div>`;
  const sobe = c.dif > 0, cls = sobe ? "sobe" : "desce", s = sobe ? "↑" : "↓";
  const dif = `${sobe ? "+" : "−"}${ponto ? Math.abs(c.dif).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : mil(Math.abs(c.dif))}`;
  if (ponto) return `<div class="delta ${cls}">${s} ${dif} ponto${Math.abs(c.dif) >= 2 ? "s" : ""} <span>${quando}</span></div>`;
  if (c.pct == null) return `<div class="delta ${cls}">${s} ${dif} <span>${quando} (antes: 0)</span></div>`;
  return `<div class="delta ${cls}">${s} ${pctBR(Math.abs(c.pct), Math.abs(c.pct) >= 10 ? 0 : 1)} <span>(${dif}) ${quando}</span></div>`;
}
const falta = (txt) => `<p class="res-falta">${IC.aviso}<span>${esc(txt || "Não deu pra carregar agora.")}</span></p>`;

function blocoKpis(r) {
  const c = r.comparacao || {}, t = r.totais, s = r.seguidores, d = r.dias;
  const k = (rot, v, delta, frase, cls = "") => `<div class="cartao numero kpi ${cls}"><div class="rotulo">${rot}</div><div class="v num">${v}</div>${delta}<p class="s">${frase}</p></div>`;
  const ganho = s?.ganho;
  const segDelta = c.seguidores?.antes != null && c.seguidores.dif
    ? `<div class="delta ${c.seguidores.dif > 0 ? "sobe" : "desce"}">${c.seguidores.dif > 0 ? "↑" : "↓"} ${mil(Math.abs(c.seguidores.dif))} ${c.seguidores.dif > 0 ? "a mais" : "a menos"} <span>que nos ${d} dias antes</span></div>`
    : seta(c.seguidores, { dias: d });
  return `<div class="res-kpis">
    ${k("Seguidores", s?.total != null ? mil(s.total) : "—", s?.semHistorico || ganho == null ? `<div class="kpi-ganho sem">ainda sem histórico de crescimento</div>` : `<div class="kpi-ganho num">${ganho >= 0 ? "+" : "−"}${mil(Math.abs(ganho))} no período</div>${segDelta}`, "Quem acompanha o perfil. Cresce quando o post faz a pessoa querer ver o próximo.")}
    ${k("Visualizações", mil(c.views?.agora ?? t.views), seta(c.views, { dias: d }), "Vezes que seus posts apareceram na tela no período, em qualquer post.")}
    ${k("Contas alcançadas", mil(c.alcance?.agora ?? t.alcance), seta(c.alcance, { dias: d }), "Pessoas diferentes que viram. Se cai, poste com mais constância.")}
    ${k("Engajamento", pctBR(c.engajamento?.agora ?? t.engajamento, 2), seta(c.engajamento, { ponto: true, dias: d }), "De cada 100 visualizações, quantas viraram curtida, comentário, salvo ou envio.")}
    ${k("Salvos e envios", mil(c.salvosEnvios?.agora ?? t.salvos + t.compart), seta(c.salvosEnvios, { dias: d }), "O sinal que mais faz o Instagram mostrar o post pra mais gente.")}
    ${k("Posts publicados", mil(c.posts?.agora ?? t.posts), seta(c.posts, { dias: d }), "Constância conta: o Instagram favorece quem posta toda semana.")}
  </div>`;
}

const IC_REC = { formato: IC.carrossel, horario: IC.relogio, ritmo: IC.raio, campeao: IC.coracao, vida: IC.balao, comeco: IC.mais };
function blocoFazer(r) {
  if (!r.recomendacoes?.length) return "";
  return `<section class="cartao secao res-fazer">
    <div class="sec-cab"><div><span class="rotulo">Feito com os seus números</span><h2>O que fazer essa semana</h2></div></div>
    <ol class="fazer">${r.recomendacoes.map((x, i) => `<li class="fazer-i"><span class="fazer-ic">${IC_REC[x.tipo] || IC.ok}</span>
      <div><b><span class="num">${i + 1}.</span> ${esc(x.titulo)}</b><p>${esc(x.texto)}</p>${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener">Abrir o post</a>` : ""}</div></li>`).join("")}</ol>
  </section>`;
}

function blocoGrafico(r) {
  const m = S.resMetrica;
  const opcoes = Object.entries(METRICAS).filter(([k]) => !(r.linha === "ghl" && k === "alcance")); // o GHL não dá alcance por dia
  return `<section class="cartao secao res-graf-c">
    <div class="sec-cab"><div><span class="rotulo">Dia a dia</span><h2>${METRICAS[m][0]} por dia</h2></div>
      <div class="seg" role="group" aria-label="O que mostrar">${opcoes.map(([k, [nome]]) => `<button data-acao="resMetrica" data-m="${k}" aria-pressed="${m === k}">${k === "seguidores" ? "Seguidores" : nome}</button>`).join("")}</div></div>
    ${r.serie?.length && !r.avisos?.serie ? `<div id="resGraf" class="graf"></div><p class="ajuda" id="resGrafResumo" style="margin:0"></p>` : falta(r.avisos?.serie)}
  </section>`;
}

function blocoSeguidores(r) {
  const g = r.ganhosPerdas;
  if (!g) return `<section class="cartao secao res-seg"><div class="sec-cab"><div><span class="rotulo">Seguidores</span><h2>Ganhos e perdas</h2></div></div>
    ${r.seguidores?.total != null ? `<div class="seg-total"><b class="num">${mil(r.seguidores.total)}</b><span>seguidores hoje</span></div>` : ""}${falta(r.avisos?.seguidores)}</section>`;
  const max = Math.max(1, ...g.dias.map((x) => Math.max(x.ganhos, x.perdidos)));
  const barras = g.dias.map((x) => `<span class="gp-d" title="${ddmm(x.data)}: ${g.fonte === "saldo" ? `saldo ${x.ganhos - x.perdidos >= 0 ? "+" : ""}${x.ganhos - x.perdidos}` : `+${x.ganhos} / −${x.perdidos}`}">
      <i class="gp-g" style="height:${((x.ganhos / max) * 100).toFixed(0)}%"></i><i class="gp-p" style="height:${((x.perdidos / max) * 100).toFixed(0)}%"></i></span>`).join("");
  return `<section class="cartao secao res-seg">
    <div class="sec-cab"><div><span class="rotulo">Seguidores</span><h2>Ganhos e perdas</h2></div></div>
    <div class="seg-resumo">
      <div class="seg-saldo"><span class="rotulo">Saldo</span><b class="num ${g.saldo < 0 ? "neg" : ""}">${g.saldo >= 0 ? "+" : "−"}${mil(Math.abs(g.saldo))}</b></div>
      <div class="seg-par"><span><i class="bola ok"></i>${mil(g.ganhos)} ${g.fonte === "saldo" ? "nos dias que subiu" : "ganhos"}</span><span><i class="bola ruim"></i>${mil(g.perdidos)} ${g.fonte === "saldo" ? "nos dias que caiu" : "deixaram de seguir"}</span></div>
    </div>
    <div class="gp-barras" role="img" aria-label="Seguidores ganhos e perdidos por dia">${barras}</div>
    <div class="gp-eixo"><span>${ddmm(g.dias[0]?.data)}</span><span>${ddmm(g.dias.at(-1)?.data)}</span></div>
    <p class="ajuda" style="margin:0">${g.perdidos > g.ganhos ? "Perdeu mais do que ganhou: veja quais posts saíram nesses dias e evite o que afastou gente." : "Perder alguns seguidores é normal. O que importa é o saldo ficar no verde."}</p>
  </section>`;
}

function blocoFormatos(r) {
  const f = r.formatos || [];
  if (!f.length) return `<section class="cartao secao"><div class="sec-cab"><div><span class="rotulo">Formatos</span><h2>Qual formato rende mais</h2></div></div><p class="ajuda" style="margin:0">Nenhum post publicado nesse período.</p></section>`;
  const max = Math.max(1, ...f.map((x) => x.views));
  const ganha = f.filter((x) => x.posts >= 2).length >= 2 && f[0].views >= 1.3 * (f.filter((x) => x.posts >= 2)[1]?.views || Infinity);
  return `<section class="cartao secao res-fmt">
    <div class="sec-cab"><div><span class="rotulo">Formatos</span><h2>Qual formato rende mais</h2></div></div>
    ${r.formatoDica ? `<p class="dica-l">${IC.raio}<span>${esc(r.formatoDica)}</span></p>` : ""}
    <div class="fmt-lista">${f.map((x, i) => `<div class="fmt ${i === 0 && ganha ? "top" : ""}">
      <div class="fmt-cab"><span class="fmt-ic">${x.tipo === "reels" ? IC.reels : x.tipo === "carrossel" ? IC.carrossel : IC.ig}</span><b>${esc(x.nome)}</b><span class="pill">${x.posts} post${x.posts > 1 ? "s" : ""}</span></div>
      <div class="fmt-v num">${mil(x.views)}</div><div class="fmt-s">visualizações por post, em média</div>
      <div class="fmt-barra"><i style="width:${Math.max(4, (x.views / max) * 100).toFixed(0)}%"></i></div>
      <div class="fmt-n"><span>Engajamento <b class="num">${pctBR(x.engajamento, 2)}</b></span><span>Alcance <b class="num">${mil(x.alcance)}</b></span></div>
    </div>`).join("")}</div>
  </section>`;
}

function blocoRitmo(r) {
  const fq = r.frequencia;
  if (!fq?.linhas?.length) return `<section class="cartao secao res-ritmo"><div class="sec-cab"><div><span class="rotulo">Ritmo</span><h2>Quantos posts por semana</h2></div></div>${falta(r.avisos?.frequencia)}</section>`;
  const max = Math.max(1, ...fq.linhas.map((x) => x.naSemana));
  return `<section class="cartao secao res-ritmo">
    <div class="sec-cab"><div><span class="rotulo">Ritmo</span><h2>Quantos posts por semana</h2></div></div>
    <p class="desc" style="margin:0">Interações somadas na semana, conforme quantos posts você fez nela.</p>
    <div class="ritmo">${fq.linhas.map((x) => `<div class="ritmo-l ${fq.ideal?.porSemana === x.porSemana ? "top" : ""}" title="${x.semanas} semana(s) assim · ${x.porPost.toLocaleString("pt-BR")} interações por post">
      <span class="num">${x.porSemana}/sem</span><span class="ritmo-b"><i style="width:${Math.max(3, (x.naSemana / max) * 100).toFixed(0)}%"></i></span><b class="num">${mil(x.naSemana)}</b></div>`).join("")}</div>
    ${fq.ideal ? `<p class="ajuda" style="margin:0">O melhor resultado veio com <b>${fq.ideal.porSemana} posts por semana</b> (só conta ritmo visto em 2 semanas ou mais).</p>` : falta(r.avisos?.frequencia)}
  </section>`;
}

function blocoMelhores(r) {
  const th = (p) => p.capa ? `<img src="${esc(p.capa)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="th-vazio">${p.tipo === "reels" ? IC.reels : p.tipo === "carrossel" ? IC.carrossel : IC.ig}</span>`;
  const media = r.totais.posts ? r.totais.views / r.totais.posts : 0;
  const melhor = (p, i) => `<button type="button" class="res-top" data-acao="feedAbrirPost" data-p="${esc(p.id)}">
      <span class="pos num">${i + 1}</span><span class="th">${th(p)}</span>
      <span class="q"><b>${esc(p.titulo)}</b><span>${NOME_TIPO[p.tipo]} · ${fmtDia(p.publicadoEm)}${p.doEstudio ? " · feito no estúdio" : ""}${media && p.n.views >= 1.3 * media ? ` · <em class="vezes">${(p.n.views / media).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}× a média</em>` : ""}</span></span>
      <span class="res-n"><b class="num">${mil(p.n.views)}</b><span>visualizações</span></span>
      <span class="res-n"><b class="num">${pctBR(p.n.engajamento, 2)}</b><span>engajamento</span></span>
    </button>`;
  return `<section class="cartao secao">
    <div class="sec-cab"><div><span class="rotulo">Campeões</span><h2>Melhores posts</h2></div></div>
    ${r.melhores.length ? r.melhores.map(melhor).join("") : `<p class="ajuda">Nenhum post publicado nesse período.</p>`}
    ${r.melhores.length ? `<p class="ajuda" style="margin:0">Faça mais posts parecidos com os do topo: mesmo assunto, mesmo começo, mesmo formato.</p>` : ""}
  </section>`;
}

function blocoHorarios(r) {
  const horas = r.horarios.length ? `<div class="res-horas">${r.horarios.map((h, i) => `<div class="res-hora ${i === 0 ? "top" : ""}"><b>${DIAS_C[h.dia]} ${h.hora}</b><span>${h.posts} post(s)</span><i style="width:${Math.max(8, (h.engajamento / r.horarios[0].engajamento) * 100).toFixed(0)}%"></i></div>`).join("")}</div>
      <button class="btn prim sm" data-acao="resGrade" ${r.horarios.length < 3 ? "disabled" : ""}>Usar esses horários na minha grade</button>
      <p class="ajuda" style="margin:0">Calculado com o engajamento dos seus posts dos últimos meses, já no seu fuso. A grade atual é trocada; dá pra ajustar depois em Ajustes.</p>`
    : `<p class="ajuda">Ainda não tem posts suficientes pra saber seus melhores horários. Poste por umas 2 semanas.</p>`;
  return `<section class="cartao secao"><div class="sec-cab"><div><span class="rotulo">Quando postar</span><h2>Melhores horários pra postar</h2></div></div>${horas}</section>`;
}

function blocoOnline(r) {
  const o = r.online;
  const cab = `<div class="sec-cab"><div><span class="rotulo">Mapa de calor · ${esc(r.fuso || "")}</span><h2>Quando seus seguidores estão online</h2></div></div>`;
  if (!o) return `<section class="cartao secao res-online">${cab}${falta(r.avisos?.online)}</section>`;
  // cor do menor ao maior valor (não do zero): conta com muita gente online o dia todo ainda mostra o contraste
  const min = Math.min(...o.grade.flat()), faixa = o.max - min || 1;
  const cel = (d, h) => {
    const v = o.grade[d][h], a = (v - min) / faixa;
    const pico = d === o.pico.dia && h === o.pico.hora;
    return `<i class="heat-cel${pico ? " pico" : ""}" style="--a:${a.toFixed(3)}" title="${DIAS[d]} ${h}h: ~${mil(v)} seguidores online"></i>`;
  };
  return `<section class="cartao secao res-online">${cab}
    <p class="dica-l">${IC.relogio}<span>Seus seguidores ficam mais online <b>${DIAS[o.diaForte]}</b> e por volta das <b>${o.horaForte}h</b>. O pico foi ${DIAS[o.pico.dia]} às ${o.pico.hora}h (~${mil(o.pico.valor)} pessoas).</span></p>
    <div class="heat-wrap"><div class="heat" role="img" aria-label="Seguidores online por dia e hora">
      <span></span>${Array.from({ length: 24 }, (_, h) => `<span class="heat-h">${h % 3 === 0 ? `${h}h` : ""}</span>`).join("")}
      ${ORDEM_SEMANA.map((d) => `<span class="heat-d">${DIAS_C[d]}</span>${Array.from({ length: 24 }, (_, h) => cel(d, h)).join("")}`).join("")}
    </div></div>
    <div class="heat-leg"><span>menos</span>${[0.1, 0.3, 0.55, 0.8, 1].map((a) => `<i class="heat-cel" style="--a:${a}"></i>`).join("")}<span>mais</span><span class="heat-nota">Média dos últimos ${o.dias} dias. O Instagram manda com até 2 dias de atraso.</span></div>
  </section>`;
}

function blocoPublico(r) {
  const p = r.publico;
  const cab = `<div class="sec-cab"><div><span class="rotulo">Público</span><h2>Quem te segue</h2></div></div>`;
  if (!p) return `<section class="cartao secao res-pub">${cab}${falta(r.avisos?.publico)}</section>`;
  const barras = (lista) => { const max = Math.max(1, ...lista.map((x) => x.pct)); return lista.map((x) => `<div class="pb-l"><span>${esc(x.rotulo)}</span><span class="pb-b"><i style="width:${Math.max(2, (x.pct / max) * 100).toFixed(0)}%"></i></span><b class="num">${pctBR(x.pct, x.pct < 1 ? 1 : 0)}</b></div>`).join(""); };
  const idadeTop = [...p.idade].sort((a, b) => b.pct - a.pct)[0];
  const genTop = p.genero.find((g) => g.chave !== "U");
  return `<section class="cartao secao res-pub">${cab}
    ${idadeTop ? `<p class="dica-l">${IC.seguir}<span>A maior parte tem <b>${esc(idadeTop.rotulo)} anos</b> (${pctBR(idadeTop.pct, 0)})${genTop ? ` e ${genTop.chave === "M" ? "são homens" : "são mulheres"} (${pctBR(genTop.pct, 0)})` : ""}. Escreva pensando nessa pessoa.</span></p>` : ""}
    <div class="pub-grade">
      <div><span class="rotulo">Idade</span>${barras(p.idade)}</div>
      <div><span class="rotulo">Gênero</span>
        <div class="gen-barra">${p.genero.map((g) => `<i class="gen-${g.chave}" style="width:${g.pct}%" title="${esc(g.rotulo)}: ${pctBR(g.pct)}"></i>`).join("")}</div>
        <div class="gen-leg">${p.genero.map((g) => `<span><i class="bola gen-${g.chave}"></i>${esc(g.rotulo)} <b class="num">${pctBR(g.pct, 0)}</b></span>`).join("")}</div>
      </div>
      <div><span class="rotulo">Principais cidades</span>${barras(p.cidades)}</div>
      <div class="publico-paises"><span class="rotulo">Países dos seguidores</span>${p.paises?.length?`${barras(p.paises)}<p class="ajuda">Distribuição entre os países retornados pelo Instagram. Países omitidos pela API não são estimados.</p>`:'<p class="ajuda">O Instagram não retornou a distribuição por país desta conta.</p>'}</div>
    </div>
    <p class="ajuda" style="margin:0">Dados do Instagram sobre quem segue o perfil neste mês (podem atrasar até 2 dias).</p>
  </section>`;
}

// Linha GoHighLevel: só o que o Social Planner dá (7 dias, sem mapa de calor, público, formatos e horários).
function vResultadosGHL() {
  const r = S.res;
  if (S.resMetrica === "alcance") S.resMetrica = "views";
  const topo = `<div class="sem-topo res-cab"><div><span class="rotulo">Instagram · últimos 7 dias · GoHighLevel</span><h1>Resultados</h1></div><div class="sem-acoes">
    <button class="btn" data-acao="resAtualizar">Atualizar</button></div></div>`;
  if (!r) return `${topo}<div class="cartao vazio"><h3>Buscando seus números no GoHighLevel…</h3>Leva alguns segundos.</div>`;
  if (r.erroTela) return `${topo}<div class="cartao vazio"><h3>Não deu pra buscar os números agora</h3>${esc(r.erroTela)}</div>`;
  const aviso = `<div class="cartao comeco" style="grid-template-columns:1fr"><div><h2>${r.demo ? "Números de exemplo" : "Números básicos do GoHighLevel"}</h2><p>${r.demo ? "No modo demonstração os números abaixo são inventados, só pra você ver como a tela fica. " : ""}${esc(r.avisos?.linha || "")}</p></div></div>`;
  if (r.semConta) return `${aviso}${topo}<div class="cartao vazio"><h3>Falta o Instagram</h3>${esc(r.avisos?.conta || "")}</div>`;
  const c = r.comparacao || {}, t = r.totais, g = r.seguidores?.ganho;
  const k = (rot, v, delta, frase, cls = "") => `<div class="cartao numero kpi ${cls}"><div class="rotulo">${rot}</div><div class="v num">${v}</div>${delta}<p class="s">${frase}</p></div>`;
  const semCmp = `<div class="delta sem">o GHL não compara esse número</div>`;
  const kpis = `<div class="res-kpis">
    ${k("Seguidores ganhos", g == null ? "—" : `${g >= 0 ? "+" : "−"}${mil(Math.abs(g))}`, semCmp, "Seguidores novos nos últimos 7 dias. O GHL não manda o total do perfil.")}
    ${k("Visualizações", mil(c.views?.agora ?? t.views), seta(c.views, { dias: 7 }), "Vezes que seus posts apareceram na tela nos 7 dias.")}
    ${k("Contas alcançadas", mil(c.alcance?.agora ?? t.alcance), seta(c.alcance, { dias: 7 }), "Pessoas diferentes que viram. Se cai, poste com mais constância.")}
    ${k("Interações", mil(c.interacoes?.agora ?? t.interacoes), seta(c.interacoes, { dias: 7 }), "Curtidas, comentários e envios somados.")}
    ${k("Engajamento", pctBR(t.engajamento, 2), semCmp, "De cada 100 visualizações, quantas viraram curtida, comentário ou envio.")}
    ${k("Posts publicados", mil(c.posts?.agora ?? t.posts), seta(c.posts, { dias: 7 }), "Constância conta: o Instagram favorece quem posta toda semana.")}
  </div>`;
  const soma = (p) => p.n.curtidas + p.n.comentarios + p.n.compart;
  const th = (p) => `<span class="th-vazio">${p.tipo === "reels" ? IC.reels : p.tipo === "carrossel" ? IC.carrossel : IC.ig}</span>`;
  const melhores = `<section class="cartao secao">
    <div class="sec-cab"><div><span class="rotulo">Campeões</span><h2>Posts com mais interação</h2></div></div>
    ${r.melhores.length ? r.melhores.map((p, i) => `<button type="button" class="res-top" data-acao="feedAbrirPost" data-p="${esc(p.id)}">
      <span class="pos num">${i + 1}</span><span class="th">${th(p)}</span>
      <span class="q"><b>${esc(p.titulo)}</b><span>${NOME_TIPO[p.tipo]} · ${fmtDia(p.publicadoEm)}${p.doEstudio ? " · feito no estúdio" : ""}</span></span>
      <span class="res-n"><b class="num">${mil(soma(p))}</b><span>interações</span></span>
      <span class="res-n"><b class="num">${mil(p.n.curtidas)}</b><span>curtidas</span></span>
    </button>`).join("") : `<p class="ajuda">${esc(r.avisos?.posts || "Nenhum post publicado nesses 7 dias.")}</p>`}
  </section>`;
  return `${aviso}${topo}
  ${r.erro ? `<div class="erro-post" style="margin:0 0 12px">Parte dos números não veio: ${esc(r.erro)}</div>` : ""}
  ${kpis}
  ${blocoFazer(r)}
  <div class="res-duo">${blocoGrafico(r)}${blocoSeguidores(r)}</div>
  ${melhores}
  ${r.posts.length ? `<section class="cartao secao">
    <div class="sec-cab"><div><span class="rotulo">Tabela</span><h2>Posts dos últimos 7 dias</h2></div></div>
    <div class="res-tab"><table><thead><tr><th>Post</th><th>Dia</th><th>Tipo</th><th>Curtidas</th><th>Coment.</th><th>Envios</th></tr></thead>
    <tbody>${r.posts.map((p) => `<tr><td class="t"><button class="midia-link" data-acao="feedAbrirPost" data-p="${esc(p.id)}">${esc(p.titulo)}</button></td><td class="num">${fmtDia(p.publicadoEm)}</td><td>${NOME_TIPO[p.tipo]}</td><td class="num">${mil(p.n.curtidas)}</td><td class="num">${mil(p.n.comentarios)}</td><td class="num">${mil(p.n.compart)}</td></tr>`).join("")}</tbody></table></div>
    <p class="ajuda" style="margin:0">Os números vêm das estatísticas do Social Planner do GoHighLevel.</p>
  </section>` : ""}`;
}

function vResultados() {
  if (ehGHL()) return vResultadosGHL();
  const r = S.res;
  const topo = `<div class="sem-topo res-cab"><div><span class="rotulo">Instagram · últimos ${S.resDias} dias</span><h1>Resultados</h1></div><div class="sem-acoes">
    <div class="seg" role="group" aria-label="Período">${[7, 30, 90].map((d) => `<button data-acao="resDias" data-d="${d}" aria-pressed="${S.resDias === d}">${d} dias</button>`).join("")}</div>
    <button class="btn" data-acao="resAtualizar">Atualizar</button></div></div>`;
  if (!r) return `${topo}<div class="cartao vazio"><h3>Buscando seus números no Instagram…</h3>Leva alguns segundos.</div>`;
  if (r.erroTela) return `${topo}<div class="cartao vazio"><h3>Não deu pra buscar os números agora</h3>${esc(r.erroTela)}</div>`;
  return `${r.demo ? `<div class="cartao comeco" style="grid-template-columns:1fr"><div><h2>Números de exemplo</h2><p>No modo demonstração os números abaixo são inventados, só pra você ver como a tela fica. Conecte o Zernio e o Instagram em Ajustes pra ver os seus de verdade.</p></div></div>` : ""}
  ${topo}
  ${r.erro ? `<div class="erro-post" style="margin:0 0 12px">Parte dos números não veio: ${esc(r.erro)}</div>` : ""}
  ${blocoKpis(r)}
  ${blocoFazer(r)}
  <div class="res-duo">${blocoGrafico(r)}${blocoSeguidores(r)}</div>
  <div class="res-duo inv">${blocoFormatos(r)}${blocoRitmo(r)}</div>
  <div class="res-grade">${blocoMelhores(r)}${blocoHorarios(r)}</div>
  ${blocoOnline(r)}
  ${blocoPublico(r)}
  ${r.posts.length ? `<section class="cartao secao">
    <div class="sec-cab"><div><span class="rotulo">Tabela</span><h2>Todos os posts do período</h2></div></div>
    <div class="res-tab"><table><thead><tr><th>Post</th><th>Dia</th><th>Tipo</th><th>Visualiz.</th><th>Alcance</th><th>Curtidas</th><th>Coment.</th><th>Salvos</th><th>Envios</th><th>Engaj.</th></tr></thead>
    <tbody>${r.posts.map((p) => `<tr><td class="t"><button class="midia-link" data-acao="feedAbrirPost" data-p="${esc(p.id)}">${esc(p.titulo)}</button></td><td class="num">${fmtDia(p.publicadoEm)}</td><td>${NOME_TIPO[p.tipo]}</td><td class="num">${mil(p.n.views)}</td><td class="num">${mil(p.n.alcance)}</td><td class="num">${mil(p.n.curtidas)}</td><td class="num">${mil(p.n.comentarios)}</td><td class="num">${mil(p.n.salvos)}</td><td class="num">${mil(p.n.compart)}</td><td class="num">${pctBR(p.n.engajamento, 2)}</td></tr>`).join("")}</tbody></table></div>
    <p class="ajuda" style="margin:0">Os números vêm do Instagram ${S.estado?.linha === 'instagram' ? 'pela API oficial' : 'pelo Zernio'} e são atualizados algumas vezes por dia${r.atualizadoEm ? ` (última: ${fmtData(r.atualizadoEm)})` : ""}.</p>
  </section>` : ""}`;
}

const eixoCurto = (v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : String(v)); // 7500 → "7,5 mil"
// Desenha o gráfico do tamanho da caixa (chamado depois do render e quando a janela muda de tamanho).
function pintarGrafico() {
  const caixa = document.getElementById("resGraf");
  const serie = S.res?.serie;
  if (!caixa || !serie?.length) return;
  const m = S.resMetrica, nome = METRICAS[m][1];
  const valores = serie.map((x) => x[m] || 0);
  const estreito = caixa.clientWidth < 520;
  const g = graficoLinha(valores, serie.map((x) => ddmm(x.data)), { largura: caixa.clientWidth, altura: estreito ? 200 : 250, fmt: eixoCurto, estreito });
  caixa.innerHTML = `${g.svg}<div class="g-dica" hidden></div>`;
  const svg = caixa.querySelector("svg"), dica = caixa.querySelector(".g-dica");
  const mira = svg.querySelector(".g-mira"), ponto = svg.querySelector(".g-mira-p");
  const mostrar = (ev) => {
    const x = ev.clientX - svg.getBoundingClientRect().left;
    let i = 0;
    for (let k = 1; k < g.xs.length; k++) if (Math.abs(g.xs[k] - x) < Math.abs(g.xs[i] - x)) i = k;
    mira.setAttribute("x1", g.xs[i]); mira.setAttribute("x2", g.xs[i]); mira.setAttribute("visibility", "visible");
    ponto.setAttribute("cx", g.xs[i]); ponto.setAttribute("cy", g.ys[i]); ponto.setAttribute("visibility", "visible");
    const v = valores[i];
    dica.innerHTML = `<span>${diaSemDe(serie[i].data)}, ${ddmm(serie[i].data)}</span><b class="num">${m === "seguidores" && v > 0 ? "+" : ""}${mil(v)}</b> ${nome}`;
    dica.hidden = false;
    const w = dica.offsetWidth;
    dica.style.left = `${Math.min(Math.max(g.xs[i] - w / 2, 4), g.largura - w - 4)}px`;
    dica.style.top = `${Math.max(0, g.ys[i] - 58)}px`;
  };
  const esconder = () => { dica.hidden = true; mira.setAttribute("visibility", "hidden"); ponto.setAttribute("visibility", "hidden"); };
  const toque = svg.querySelector(".g-toque");
  toque.addEventListener("pointermove", mostrar);
  toque.addEventListener("pointerdown", mostrar);
  toque.addEventListener("pointerleave", esconder);
  // frase de resumo embaixo do gráfico
  const resumo = document.getElementById("resGrafResumo");
  if (resumo) {
    const total = valores.reduce((s, v) => s + v, 0);
    const iMax = valores.indexOf(Math.max(...valores));
    resumo.innerHTML = m === "seguidores"
      ? (valores.some(Boolean) ? `Saldo de <b>${total >= 0 ? "+" : "−"}${mil(Math.abs(total))}</b> seguidores no período. Melhor dia: ${diaSemDe(serie[iMax].data)}, ${ddmm(serie[iMax].data)} (+${mil(valores[iMax])}).` : `O ${nomeLinha()} ainda não registrou variação de seguidores nesse período.`)
      : `Total de <b>${mil(total)}</b> ${nome} no período. Melhor dia: <b>${diaSemDe(serie[iMax].data)}, ${ddmm(serie[iMax].data)}</b> (${mil(valores[iMax])}): veja o que saiu nesse dia e repita.`;
  }
}
let redimensionar = null;
window.addEventListener("resize", () => { clearTimeout(redimensionar); redimensionar = setTimeout(() => { if (S.aba === "resultados") pintarGrafico(); }, 120); });

// ---------- AJUSTES ----------
const FUSOS = [
  ["America/Sao_Paulo", "Brasília (SP, RJ, MG, Sul, GO, DF, BA)"], ["America/Manaus", "Manaus (AM, RR, RO, MT, MS)"],
  ["America/Fortaleza", "Fortaleza (CE, MA, PI, RN, PB, PE, AL, SE, PA, AP, TO)"], ["America/Rio_Branco", "Rio Branco (AC)"],
  ["America/Noronha", "Fernando de Noronha"], ["Europe/Lisbon", "Lisboa"], ["America/New_York", "Nova York"],
];
// Linha GoHighLevel: só o bloco do GHL (status da integração, ID da subconta, token e passo a passo).
function secaoContasGHL() {
  const e = S.estado, g = e.ghl || {};
  const conta = (rede, ic) => {
    const c = contaDe(rede);
    const s = c && (S.saude?.contas || []).find((x) => x.rede === rede && (!x.id || x.id === c.id));
    const estado = !s ? "" : s.ok ? '<span class="conta-ok">Funcionando</span>'
      : `<span class="conta-ruim">${s.reconectar ? "Venceu: reconecte no Social Planner do GHL" : "Não está conseguindo postar"}${s.problemas.length ? ` (${esc(s.problemas.join("; "))})` : ""}</span>`;
    return `<div class="conta-l">${ic}<div class="q"><b>${NOME_REDE[rede]}</b><span>${c ? (e.demo ? `Conta de demonstração (@${esc(c.usuario)}): nada sai de verdade` : `Conectado no GHL como @${esc(c.usuario)}`) : "Conecte no Social Planner do GHL"}</span>${estado}</div></div>`;
  };
  const form = (botao) => `<div class="ghl-campos">
      <div class="campo"><label for="ajGhlToken">Token da integração privada</label><input type="password" id="ajGhlToken" placeholder="pit-..." autocomplete="off"></div>
      <div class="campo"><label for="ajGhlLocal">ID da subconta (Location ID)</label><input type="text" id="ajGhlLocal" value="${esc(g.locationId || "")}" placeholder="código de uns 20 caracteres" autocomplete="off" spellcheck="false"></div>
      <div class="campo"><label for="ajGhlUser">ID do usuário <span class="rotulo">opcional</span></label><input type="text" id="ajGhlUser" value="${esc(g.userId || "")}" placeholder="deixe vazio: o estúdio descobre sozinho" autocomplete="off" spellcheck="false"></div>
      <button class="btn prim" data-acao="salvarGhl" style="align-self:flex-start">${botao}</button>
    </div>`;
  const cadeado = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
  return `<section class="cartao secao">
      <h2>Contas</h2>
      <p class="desc">Conexão de publicação via Zernio / Social Planner. É separada da autorização OAuth da Meta abaixo.</p>
      ${g.conectado ? `<div class="conta-l">${cadeado}<div class="q ghl-info"><b>GoHighLevel conectado</b><span>${g.subconta ? `Subconta ${esc(g.subconta)} · ` : ""}<span class="num">ID ${esc(g.locationId)}</span></span><span class="num">Token ${esc(g.token)}${g.usuario ? ` · posts saem como ${esc(g.usuario)}` : ""}</span></div><button class="btn sm" data-acao="trocarGhl">${S.ghlTrocando ? "Fechar" : "Trocar token"}</button></div>
      ${S.ghlTrocando ? form("Salvar") : ""}` : `
        <div class="passo-z"><span class="b">1</span><div><b>Crie a integração privada na subconta</b><p>No GoHighLevel, entre na subconta e vá em <b>Configurações → Integrações privadas → Criar nova integração</b>. Dê um nome (ex.: Estúdio) e marque estes escopos:</p>
          <ul class="escopos">${(g.escopos || []).map((x) => `<li><code>${esc(x.escopo)}</code><span>${esc(x.para)}</span></li>`).join("")}</ul>
          <p>Copie o token (começa com pit-). O GHL mostra ele uma vez só.</p></div></div>
        <div class="passo-z"><span class="b">2</span><div><b>Cole o token e o ID da subconta</b><p>O ID da subconta aparece no endereço do navegador, logo depois de <span class="num">/location/</span>.</p>${form("Conectar")}</div></div>
        <div class="passo-z"><span class="b">3</span><div><b>Conecte o Instagram e o TikTok no Social Planner</b><p>As contas você conecta no próprio GHL, em Marketing → Social Planner. Depois toque em “Atualizar contas” aqui embaixo.</p></div></div>`}
      ${conta("instagram", IC.ig)}
      ${conta("tiktok", IC.tt)}
      <p class="ajuda" style="margin:0">As contas do Instagram e do TikTok você conecta no Social Planner do GHL. Conectou ou trocou lá? Toque em Atualizar contas.</p>
      <button class="btn sm" data-acao="atualizarContas" style="align-self:flex-start">Atualizar contas</button>
    </section>`;
}

// Cartão "Conta Meta" em Ajustes: mostra se o login com Meta está ligado e como a pessoa entrou.
function secaoLoginMeta() {
  const login = S.loginUsuario;
  if (!login) return "";
  const ligado = S.metaLoginLigado === true, entrouMeta = (login.provedores || []).includes("facebook");
  const estado = entrouMeta ? '<span class="pill st-publicado">Entrou com Meta</span>' : ligado ? '<span class="pill st-rascunho">Disponível</span>' : '<span class="pill st-rascunho">Desligado</span>';
  const texto = entrouMeta ? `Você está usando a sua conta do Meta (${esc(login.email || "")}) para entrar no Estúdio.`
    : ligado ? "O login com Meta está ligado. Na próxima vez, na tela de entrada, clique em “Continuar com Meta”. Se o seu email do Meta for o mesmo desta conta, ela é reconhecida."
    : "O login com Meta ainda não está ligado neste Estúdio. O administrador liga em Admin › Configurações › Login com Meta.";
  return `<section class="cartao secao meta-connect-card"><div class="meta-connect-head"><div><h2>Entrar no Estúdio com Meta</h2><p class="desc">${texto}</p></div>${estado}</div>
    <p class="ajuda" style="margin:0">As contas nascem no Criador e ficam no Cofre. O login com Meta só identifica você no Estúdio.</p></section>`;
}
// Publicar direto no Instagram (Reel, foto, Story ou carrossel) pela conta conectada, sem passar pelo Zernio.
function vPublicarInstagram(conexoes) {
  const ativas = conexoes.filter((c) => c.status === "connected");
  if (!ativas.length) return "";
  const pode = (c) => (c.permissions || []).includes("instagram_business_content_publish");
  return `<div class="ig-publicar" id="ig-publicar"><h3>Publicar direto no Instagram</h3>
    <p class="ajuda">O arquivo precisa estar em um endereço https público (por exemplo, o link do vídeo enviado). Vídeos podem levar alguns minutos para o Instagram processar.</p>
    <label>Conta<select id="igPubConta">${ativas.map((c) => `<option value="${esc(c.id)}">@${esc(c.username)}${pode(c) ? "" : " (sem permissão de publicar: reconecte)"}</option>`).join("")}</select></label>
    <label>Tipo<select id="igPubTipo"><option value="reel">Reel (vídeo)</option><option value="foto">Foto</option><option value="story">Story</option><option value="carrossel">Carrossel (2 a 10, um link por linha)</option></select></label>
    <label>Endereço(s) do arquivo<textarea id="igPubUrls" rows="3" placeholder="https://..."></textarea></label>
    <label>Legenda<textarea id="igPubLegenda" rows="3" maxlength="2200"></textarea></label>
    <button class="btn prim" data-acao="publicarInstagram" ${S.instagramPublicando ? "disabled" : ""}>${S.instagramPublicando ? "Publicando… pode levar alguns minutos" : "Publicar agora"}</button></div>`;
}
function secaoMeta() {
  const instagram = S.instagramStatus || { configured: false, connected: false, missing: ["IG_APP_ID", "IG_APP_SECRET", "IG_REDIRECT_URI", "STATE_SECRET", "SITE_URL"] };
  const connections = instagram.connections || [];
  const label = S.instagramConnecting ? "Conectando…" : instagram.state === "reconnect_required" ? "Reconexão necessária" : instagram.connected ? "Instagram conectado" : instagram.error ? "Erro na conexão" : "Desconectado";
  return `<section class="cartao secao meta-connect-card">
    <div class="meta-connect-head"><div><h2>Contas do Instagram</h2><p class="desc">As contas são criadas e conectadas no Criador e guardadas no Cofre. Esta tela só mostra o que já está conectado e permite desconectar.</p></div><span class="pill ${instagram.connected ? 'st-publicado' : 'st-rascunho'}">${label}</span></div>
    ${connections.map(c => `<div class="meta-connected-row">${c.profile_picture_url ? `<img src="${esc(c.profile_picture_url)}" alt="" width="44" height="44" style="border-radius:50%;object-fit:cover">` : ""}<div class="campo"><b>@${esc(c.username)}</b><span>${esc(c.name || "")} · ${esc(c.account_type)}</span><span class="ajuda">${c.status === "reconnect_required" ? "Reconexão necessária" : `Acesso válido até ${esc(new Date(c.expires_at).toLocaleDateString("pt-BR"))}`}</span>${c.webhook_status === "pending" ? `<span class="ajuda">Assinatura de eventos pendente.</span>` : ""}</div>${c.status === "reconnect_required" ? `<button class="btn" data-acao="conectarInstagram" ${!instagram.configured ? "disabled" : ""}>Reconectar</button>` : ""}<button class="btn fant perigo" data-acao="desconectarInstagram" data-connection="${esc(c.id)}">Desconectar</button></div>`).join("") || '<p class="ajuda" style="margin:0">Nenhuma conta conectada. Crie a primeira no Criador.</p>'}
    ${instagram.error ? `<div class="meta-connect-note">${esc(instagramLoginErrorMessage(instagram.error))}</div>` : ""}
    ${instagram.authenticated === undefined ? `<p class="ajuda">Reinicie o servidor do Estúdio para carregar a conexão por usuário.</p>` : ""}
    <p class="ajuda" style="margin:0">As contas conectadas aparecem no seletor lateral e usam a API oficial nas telas de publicação, conversas, resultados e automações.</p>
  </section>`;
}

async function carregarInstagramStatus() {
  try { S.instagramStatus = await api("instagram/status"); }
  catch (e) { S.instagramStatus = { configured: false, connected: false, missing: ["IG_APP_ID", "IG_APP_SECRET", "IG_REDIRECT_URI", "STATE_SECRET", "SITE_URL"], error: e.message }; }
  if (["ajustes", "cofre"].includes(S.aba)) render();
}

function vAjustes() {
  if(S.restrito)return vAjustesLimitados(S);
  const e = S.estado;
  const conta = (rede, ic) => {
    const c = contaDe(rede);
    // estado vindo do Zernio (token vencido, sem permissão pra postar…)
    const s = c && (S.saude?.contas || []).find((x) => x.rede === rede && (!x.id || x.id === c.id));
    const estado = !s ? "" : s.ok ? '<span class="conta-ok">Funcionando</span>'
      : `<span class="conta-ruim">${s.reconectar ? "Desconectou: clique em Reconectar" : "Não está conseguindo postar"}${s.problemas.length ? ` (${esc(s.problemas.join("; "))})` : ""}</span>`;
    return `<div class="conta-l">${ic}<div class="q"><b>${NOME_REDE[rede]}</b><span>${c ? `Conectado como @${esc(c.usuario)}` : rede === "instagram" ? "Precisa ser conta profissional (empresa ou criador)" : "Conta comercial ou de criador"}</span>${estado}</div>
      <button class="btn ${c && (!s || s.ok) ? "" : "prim"} sm" data-acao="conectar" data-r="${rede}">${rotuloConexaoPublicacao(!!c)}</button></div>`;
  };
  const porDia = [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const horas = e.grade.filter((s) => s.dia === d).map((s) => s.hora).sort();
    return `<div class="grade-dia"><span class="d">${DIAS_C[d]}</span><div class="horas">
      ${horas.map((h) => `<span class="hora-chip">${h}<button data-acao="tirarHora" data-dia="${d}" data-h="${h}" aria-label="Tirar ${h}">×</button></span>`).join("")}
      <input type="time" class="hora-add" data-dia="${d}" aria-label="Adicionar horário na ${DIAS[d]}">
    </div></div>`;
  }).join("");
  const TABS_AJ = [["contas","Contas"],["meta","Instagram oficial"],["avisos","Alertas e app"],["publicacao","Publicação"],["edicao","Edição de vídeo"],["aparencia","Aparência e sons"],["conta","Perfil e conta"]], ICO_AJ = {"contas":"<circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2.5 20a6.5 6.5 0 0 1 13 0M17 5.5a3.5 3.5 0 0 1 0 6.5M18.5 20a6 6 0 0 0-2-4.4\"/>","meta":"<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M17.5 6.5h.01\"/>","avisos":"<path d=\"M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21a2 2 0 0 0 4 0\"/>","publicacao":"<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"3\"/><path d=\"M3 10h18M8 3v4M16 3v4\"/>","edicao":"<path d=\"m4 20 4-1 11-11-3-3L5 16zM14 6l3 3\"/>","aparencia":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 3a9 9 0 0 0 0 18z\" fill=\"currentColor\"/>","conta":"<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21a8 8 0 0 1 16 0\"/>"}, abaAj = TABS_AJ.some(([g]) => g === S.ajusteAba) ? S.ajusteAba : "contas";
  return `<div class="ajustes ajustes-organizados" data-aba="${abaAj}"><header class="ajustes-cab"><div class="ajt-titulo"><span class="rotulo">DO SEU JEITO</span><h1>Ajustes do Hydra Scale</h1><p>Suas contas, alertas e preferências, cada coisa na sua seção.</p></div><nav class="ajustes-atalhos ajt-tabs" role="tablist" aria-label="Seções dos ajustes">${TABS_AJ.map(([g,n])=>`<button type="button" role="tab" class="ajt-tab" data-acao="ajusteAba" data-g="${g}" aria-selected="${abaAj===g}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO_AJ[g]}</svg><span>${n}</span></button>`).join("")}</nav></header>
    <div class="ajt-g" data-g="contas">${vIntegracoes(S,esc).replace('<section ','<section id="config-contas" ')}
    ${ehGHL() ? secaoContasGHL() : S.integracoes?.length || e.demo ? "" : `<section class="cartao secao">
      <h2>Contas</h2>
      <p class="desc">O Zernio conecta suas redes e envia as publicações. Os recursos dependem do plano e das permissões de cada conta.</p>
      ${e.demo ? `
        <div class="passo-z"><span class="b">1</span><div><b>Crie sua conta grátis no Zernio</b><p>Não pede cartão. <a href="https://zernio.com" target="_blank" rel="noopener">Abrir zernio.com</a></p></div></div>
        <div class="passo-z"><span class="b">2</span><div><b>Copie sua chave e cole aqui</b><p>No Zernio, vá em <a href="https://zernio.com/dashboard/api-keys" target="_blank" rel="noopener">API Keys</a> e crie uma chave. Ela começa com sk_.</p>
          <div class="chave-l"><input type="password" id="ajChave" placeholder="sk_..." autocomplete="off" aria-label="Chave do Zernio"><button class="btn prim" data-acao="salvarChave">Salvar</button></div></div></div>
        <div class="passo-z"><span class="b">3</span><div><b>Conecte suas redes</b><p>Você pode testar os botões abaixo no modo demonstração.</p></div></div>
      ` : `<div class="conta-l"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><div class="q"><b>Zernio conectado</b><span class="num">Chave ${esc(e.chave)}</span></div><button class="btn sm" data-acao="tirarChave">Trocar chave</button></div>`}
      ${conta("instagram", IC.ig)}
      ${conta("tiktok", IC.tt)}
      <button class="btn sm" data-acao="atualizarContas" style="align-self:flex-start">Atualizar contas conectadas</button>
    </section>`}
    </div>
    <div class="ajt-g" data-g="meta">${secaoMeta().replace('<section ', '<section id="config-meta" ')}${secaoLoginMeta()}</div>
    <div class="ajt-g" data-g="avisos">${vAlertas(S,esc)}${vPwa()}</div>
    <div class="ajt-g" data-g="edicao">${secaoEdicaoLocal().replace('<section ','<section id="config-edicao" ')}</div>
    <div class="ajt-g" data-g="publicacao">
    <section class="cartao secao" id="config-publicacao">
      <h2>Grade de horários</h2>
      <p class="desc">Os horários em que seus posts saem. “Encaixar prontos” usa esta grade.</p>
      <div class="presets">
        <button class="btn sm" data-acao="preset" data-p="1">1 por dia</button>
        <button class="btn sm" data-acao="preset" data-p="2">2 por dia</button>
        <button class="btn sm" data-acao="preset" data-p="3">3 por dia</button>
        <button class="btn sm" data-acao="preset" data-p="u">Só dias úteis</button>
      </div>
      <div class="grade-ed">${porDia}</div>
      <div class="campo"><label for="ajFuso">Fuso horário</label><select id="ajFuso">${FUSOS.map(([v, t]) => `<option value="${v}" ${e.fuso === v ? "selected" : ""}>${t}</option>`).join("")}${FUSOS.some(([v]) => v === e.fuso) ? "" : `<option value="${esc(e.fuso)}" selected>${esc(e.fuso)}</option>`}</select></div>
    </section>
    </div>
    <div class="ajt-g" data-g="aparencia">
    <section class="cartao secao" id="config-aparencia">
      <h2>Aparência</h2>
      <p class="desc">Escolha o visual do Hydra Scale. A mudança vale na hora e fica salva neste aparelho.</p>
      <div class="tema-cards" role="group" aria-label="Tema">
        ${[["dark", "Azul noturno", "O visual original, escuro com brilho azul.", "azul"], ["foxpriv", "Vermelho e preto", "Grafite e preto, com detalhes em vermelho.", "vermelho"], ["monobots", "Mono Bots", "Preto e branco, com bonequinhos coloridos.", "mono"]].map(([v, t, d, c]) => `<button type="button" class="tema-card" data-acao="tema" data-t="${v}" aria-pressed="${S.tema === v}"><span class="tema-previa ${c}" aria-hidden="true"><i></i><b></b></span><strong>${t}</strong><small>${d}</small></button>`).join("")}
      </div>
    </section>
    <section class="cartao secao" id="config-idioma">
      <h2>Idioma da plataforma</h2>
      <p class="desc">Português ou inglês. A escolha vale para a plataforma inteira neste aparelho.</p>
      <div class="tema-cards" role="group" aria-label="Idioma">
        ${[["pt", "Português", "Português (Brasil)", "BR"], ["en", "English", "English (US)", "US"]].map(([v, t, d, sigla]) => `<button type="button" class="tema-card" data-acao="idioma" data-l="${v}" aria-pressed="${idioma() === v}"><span class="tema-previa idioma-previa" aria-hidden="true">${sigla}</span><strong>${t}</strong><small>${d}</small></button>`).join("")}
      </div>
    </section>
    <section class="cartao secao" id="config-sons">
      <h2>Sons e lembretes</h2>
      <p class="desc">Sons de toque e um lembrete amigável quando você fica um tempo sem mexer no Hydra Scale. Tudo é opcional e fica salvo neste aparelho.</p>
      ${(() => { const so = window.foxSons?.config?.() || { ligado: true, volume: 0.45, toque: true }, le = window.foxLembrete?.config?.() || { ligado: true, minutos: 45 }; return `
      <div class="fx-linha"><div><b>Sons do app</b><small>Toques e confirmações dentro do app.</small></div><label class="chave-liga"><input type="checkbox" data-fx="som-ligado" ${so.ligado ? "checked" : ""} aria-label="Ligar sons do app"></label></div>
      <div class="fx-linha"><div><b>Som ao tocar nos botões</b><small>Um clique suave em botões, abas e chaves.</small></div><label class="chave-liga"><input type="checkbox" data-fx="som-toque" ${so.toque ? "checked" : ""} aria-label="Som ao tocar nos botões"></label></div>
      <div class="fx-linha"><div><b>Volume</b><small>Teste para ouvir como ficou.</small></div><input type="range" min="0" max="100" step="5" value="${Math.round(so.volume * 100)}" data-fx="som-volume" aria-label="Volume dos sons"><output>${Math.round(so.volume * 100)}%</output><button type="button" class="btn sm" data-fx="som-teste" data-sem-som>Ouvir</button></div>
      <div class="fx-linha"><div><b>Lembrete de ociosidade</b><small>Com o app aberto, envia um lembrete à central de notificações.</small></div><label class="chave-liga"><input type="checkbox" data-fx="lembrete-ligado" ${le.ligado ? "checked" : ""} aria-label="Ligar lembrete de ociosidade"></label></div>
      <div class="fx-linha"><div><b>Avisar depois de</b><small>Tempo parado até o lembrete aparecer.</small></div><select data-fx="lembrete-min" aria-label="Tempo até o lembrete">${[[15, "15 minutos"], [30, "30 minutos"], [45, "45 minutos"], [60, "1 hora"], [120, "2 horas"], [240, "4 horas"]].map(([m, n]) => `<option value="${m}" ${le.minutos === m ? "selected" : ""}>${n}</option>`).join("")}</select><button type="button" class="btn sm" data-fx="lembrete-teste">Ver exemplo</button></div>`; })()}
    </section>
    </div>
    <div class="ajt-g" data-g="conta">
    ${vPerfilRanking()}
    ${S.loginUsuario ? `
    <section class="cartao secao">
      <h2>Sua conta</h2>
      <p class="desc">Entrou como <b>${esc(S.loginUsuario.email || "")}</b>. Os eventos do estúdio ficam registrados no Supabase.</p>
      <button class="btn sm" data-acao="sairConta">Sair da conta</button>
    </section>` : ""}
    </div>
  </div>`;
}

// ---------- desenhar ----------
function render() {
  const posicaoPublicacao = capturarPublicacao();
  const fluxoAnterior=document.querySelector(".dm-fluxo"); const posicaoAnterior=fluxoAnterior?.scrollTop;
  const ativoAnterior=document.activeElement;
  const restaurarTextoDm=ativoAnterior?.id==="dmTexto";
  const selecaoDm=restaurarTextoDm ? [ativoAnterior.selectionStart,ativoAnterior.selectionEnd] : null;
  document.querySelectorAll(".aba").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.aba === (["clientes", "redirecionador"].includes(S.aba) ? "bio-priv" : S.aba))));
  tela.setAttribute?.("data-aba", S.aba);
  pintarStatusOperacao();
  if (!S.estado && S.aba!=="integracoes" && S.aba!=="cloacker") {
    const titulo = { semana: "Dashboard", pauta: "Pauta", posts: "Posts", direct: "Conversas", resultados: "Resultados", biblioteca: "Acervo", ranking:"Ranking", hydrasms: "Hydra SMS", ajustes: "Ajustes", integracoes:"Integrações", "clientes":"Clientes e rastreamento", "importar-perfil":"Importar perfil", "bio-priv":"Hydra Priv", redirecionador:"Redirecionador", "priv-painel":"Painel Priv", transacoes:"Transações", remarketing:"Remarketing", cloacker:"Cloacker", ferramentas:"Ferramentas", storylink: "Story com link", "reels-massa": "Biblioteca", clonador: "Clonador", canvas: "Canvas de funil", telegram: "Bots de Telegram", cofre: "Cofre de contas", admin: "Administração", proxies: "Proxies", navegadores: "Navegadores anti-detect", criador: "Criador de contas", prospeccao: "Prospecção por engajamento" }[S.aba] || "Hydra Scale";
    document.body.classList.remove("dm-ativa", "modal-aberto");
    tela.innerHTML = `<div class="sem-topo"><h1>${titulo}</h1></div><section class="cartao vazio" role="alert"><h2>${S.erroCarregamento ? "Não foi possível carregar o estúdio" : "Carregando o estúdio…"}</h2><p>${S.erroCarregamento ? esc(S.erroCarregamento) : "Aguarde a conexão com o servidor."}</p>${S.erroCarregamento ? '<p>Os dados desta seção estarão disponíveis quando a conexão for restabelecida.</p><button class="btn prim" data-acao="recarregarEstudio">Tentar novamente</button>' : ""}</section>`;
    return;
  }
  const v = { semana: vSemana, pauta: vPauta, posts: vPosts, feed: vFeed, direct: vConversas, resultados: vResultados, biblioteca: vBibliotecaConteudo, ranking:vRanking, ajustes: vAjustes, integracoes:()=>vPainelPagamentos(S,esc), "clientes":()=>abasPriv("clientes")+vClientesBio(S,esc),"importar-perfil":()=>vImportarPerfil(), "bio-priv":()=>abasPriv("bio-priv")+vBioPriv(S,esc),redirecionador:()=>abasPriv("redirecionador")+vRedirecionador(S,esc),"priv-painel":()=>vPainelPriv(S,esc),transacoes:()=>vTransacoesPriv(S,esc),remarketing:()=>vRemarketing(S,esc),cloacker:()=>vCloacker(S,esc), ferramentas:()=>vFerramentas(S,esc), storylink: () => vStoryLink(S, esc, IC), "reels-massa": () => vReelsMassa(S), clonador: vClonador, canvas: () => vCanvas(S, esc), telegram: () => vTelegram(), machine: () => vMachine(S, esc), cofre: () => vCofre(), hydrasms: () => vHydraSms(), proxies: () => vProxies(), navegadores: () => vNavegadores(), criador: () => vCriador(), prospeccao: () => vProspeccao(), admin: () => vAdmin() }[S.aba] || vSemana;
  document.body.classList.toggle("dm-ativa", S.aba === "direct" && S.convParte === "dms");
  document.documentElement.style.setProperty("--dm-topo-altura", `${document.querySelector(".topo")?.getBoundingClientRect().height || 70}px`);
  limparPrivVisual();
  const html=v() + vPostAberto() + vNovaPub();
  tela.innerHTML = S.integracaoId ? html.replace(/(src|poster)="(\/midia\/[^"?]+)"/g,(_,attr,url)=>`${attr}="${url}?integracao=${encodeURIComponent(S.integracaoId)}&conta=${encodeURIComponent(S.contaId)}"`) : html;
  if (S.aba === "cloacker") montarCloacker(tela);
  if(S.aba==="priv-painel"){
    const pararGlobo=iniciarGlobo(tela,S.privPainel?.regioes?.lista||[]),pararPeriodo=iniciarPeriodoPriv(tela,S.privDias,dia=>{S.privDias=dia;carregarPrivPainel();});
    limparPrivVisual=()=>{pararGlobo();pararPeriodo();};
  }else limparPrivVisual=()=>{};
  restaurarPublicacao(posicaoPublicacao);
  const seletor=document.querySelector("#contaAtiva"); if(seletor)seletor.innerHTML=vSeletorIntegracoes(S,esc);
  // o campo de mensagem não pode perder o foco nem o cursor quando a tela é redesenhada
  if (restaurarTextoDm) {
    const ta=document.querySelector("#dmTexto");
    if (ta && !ta.disabled) {
      ta.focus({preventScroll:true});
      try { ta.setSelectionRange(selecaoDm[0],selecaoDm[1]); } catch {}
      ta.style.height="auto"; ta.style.height=Math.min(ta.scrollHeight,112)+"px";
    }
  }
  const modalPub=document.querySelector(".np-tela");
  if(modalPub && window.visualViewport){
    const ajustarViewport=()=>{
      if(!document.querySelector(".np-tela"))return;
      const vv=window.visualViewport;
      document.documentElement.style.setProperty("--teclado-viewport-altura",`${vv.height}px`);
      document.documentElement.style.setProperty("--teclado-viewport-topo",`${vv.offsetTop}px`);
    };
    ajustarViewport();
    if(!window.__npViewportBound){window.visualViewport.addEventListener("resize",()=>{document.querySelector(".np-tela")&&document.documentElement.style.setProperty("--teclado-viewport-altura",`${window.visualViewport.height}px`);});window.visualViewport.addEventListener("scroll",()=>{document.querySelector(".np-tela")&&document.documentElement.style.setProperty("--teclado-viewport-topo",`${window.visualViewport.offsetTop}px`);});window.__npViewportBound=true;}
  }else{document.documentElement.style.removeProperty("--teclado-viewport-altura");document.documentElement.style.removeProperty("--teclado-viewport-topo");}  document.body.classList.toggle("modal-aberto", !!S.postAberto || !!S.novaPubAberta);
  const fluxo = document.querySelector(".dm-fluxo"); if (fluxo) {
    const estavaNoFim = !!fluxoAnterior && fluxoAnterior.scrollHeight - fluxoAnterior.clientHeight - posicaoAnterior < 80;
    const irAoFim = !!S.dmForcarFim || posicaoAnterior == null || estavaNoFim;
    fluxo.scrollTop = irAoFim ? fluxo.scrollHeight : posicaoAnterior;
    fluxo.onscroll = () => { S.dmAutoFim = fluxo.scrollHeight - fluxo.clientHeight - fluxo.scrollTop < 80; };
    if (irAoFim) {
      S.dmAutoFim = true;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!fluxo.isConnected || !S.dmAutoFim) return;
        fluxo.scrollTop = fluxo.scrollHeight;
        fluxo.querySelectorAll("img,video").forEach((media) => {
          const manterFim = () => { if (S.dmAutoFim) fluxo.scrollTop = fluxo.scrollHeight; };
          media.addEventListener("load", manterFim, { once: true });
          media.addEventListener("loadedmetadata", manterFim, { once: true });
        });
      }));
    }
    S.dmForcarFim = false;
  }
  if (S.aba === "posts" && S.ed) { pintarConferencia(); pintarContadores(); pintarMsgCont(); }
  if (S.aba === "direct" && REC().direct && S.convParte === "respostas" && S.autos === null) carregarAutos();
  if (S.aba === "direct" && S.convParte === "dms" && !S.dms) carregarDms();
  if (S.postAberto && S.postComentarios) pintarContResp();
  if (S.aba === "direct" && REC().comentarios && S.convParte === "comentarios") { if (S.cPosts === null && !S.cCarregando) carregarComentarios(); pintarContResp(); }
  if (S.aba === "resultados" && S.res === null && !S.resCarregando) carregarRes();
  if (S.aba === "resultados") pintarGrafico();
  if (S.aba === "pauta" && S.pauta === null) carregarPauta();
  if (!S.restrito && ["ajustes", "cofre"].includes(S.aba) && S.instagramStatus === null) carregarInstagramStatus();
  if (!S.restrito && S.aba === "ajustes" && S.alertas === null) carregarAlertas();
  if (S.aba === "clonador" && S.clonador === null) carregarClonador();
  if (S.aba === "canvas" && S.estado) montarCanvas(S, api, aviso);
  if (S.aba === "semana" && S.estado) montarDashboard(S, api);
  if (S.aba === "telegram" && S.estado) montarTelegram(S, api, aviso);
  if (S.aba === "cofre") montarCofre(S, aviso);
  if (S.aba === "hydrasms") montarHydraSms(S, aviso, api);
if (S.aba === "proxies") montarProxies(S, aviso, api);
  if (S.aba === "navegadores") montarNavegadores(S, aviso, api);
  if (S.aba === "reels-massa") montarReelsMassa(S, api, render, aviso);
  if (S.aba === "prospeccao") montarProspeccao(S, aviso, render);
  if (S.aba === "criador") montarCriador(S, aviso, api);
  if (S.aba === "admin" && S.ehAdmin) montarAdmin(S, aviso, api);
  if (S.aba === "storylink" && S.licExt === undefined) carregarChaveExt(S, api, render);
  if(S.aba==="priv-painel" && S.privPainel===null)carregarPrivPainel();
  if(S.aba==="transacoes" && S.transacoes===null)carregarTransacoes();
  if(S.aba==="ferramentas" && S.ftAba==="prompts" && S.ftBib===null)carregarFerramentas();
  if(S.aba==="ferramentas" && S.ftAba==="workflows" && S.ftWf===null)carregarWorkflows();
  if(S.aba==="redirecionador")redirecionadorPainel.garantir();else redirecionadorPainel.sair();
  if(S.aba==="remarketing" && S.remarketing===null)carregarRemarketing();
  if(S.aba==="bio-priv" && S.bioPriv===null)carregarBio();
  if(S.aba==="bio-priv" && S.bioBots===undefined)carregarBotsEntrega();
  if(S.aba==="bio-priv" && S.bioPriv && !S.bioPriv.carregando && (S.pagamentos==null||S.pagamentos.owner!==(S.loginUsuario?.id||"local")||(!S.pagamentos.integracoes&&!S.pagamentos.carregando&&!S.pagamentos.erro)))carregarPagamentos(S,api,render);
  if(S.aba==="integracoes" && (S.pagamentos==null||S.pagamentos.owner!==(S.loginUsuario?.id||"local")||!S.pagamentos.integracoes&&!S.pagamentos.carregando&&!S.pagamentos.erro))carregarPagamentos(S,api,render);
  if(S.aba==='machine'&&(!S.machine||S.machine.chave!==[S.loginUsuario?.id||'local',S.integracaoId||'local',S.contaId||'local'].join('/')||!S.machine.cfg&&!S.machine.carregando&&!S.machine.erro))carregarMachine(S,api,render);
  if(S.aba==="clientes" && S.clientes===null)carregarClientes();
  if(S.aba==="clientes" && S.clientes && !S.clientes.carregando && !S.clientes.erro)desenharCalorBio(S.clientes,S.clientesFoco);
}

// Clientes fica dentro da Hydra Priv.
const abasPriv = (atual) => `<nav class="priv-abas" aria-label="Hydra Priv">${[["bio-priv", "Minha página"], ["redirecionador", "Redirecionador"], ["clientes", "Clientes"]].map(([k, t]) => `<a href="#${k}"${atual === k ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;

function irPara(hash) {
  let [aba, id] = hash.replace(/^#/, "").split("/");
  // Conversas e Importar perfil saíram do menu: link antigo cai no Dashboard.
  if (["comentarios", "direct", "mensagens", "importar-perfil"].includes(aba)) {
    aba = "semana";
    id = undefined;
  }
  if (aba === "feed") aba = "posts";
  if (aba === "maturador") aba = "criador"; // a criação inteira vive na tela cheia do criador
  if (["pauta", "canvas", "resultados", "ranking"].includes(aba)) aba = "semana"; // telas retiradas do menu
  // Cada endereço tem o seu menu: o Estúdio não abre as telas privadas e a Área privada não abre o Estúdio.
  const pedida = aba;
  if (AREA_PRIVADA) { if (!ABAS_PRIVADAS.includes(aba)) aba = "priv-painel"; }
  else if (["machine", "bio-priv", "priv-painel", "remarketing", "clientes", "redirecionador", "ferramentas", "cloacker"].includes(aba)) aba = "semana";
  if (aba !== pedida && location.hash && !["posts", "feed"].includes(pedida)) history.replaceState(null, "", "#" + aba);
  if (AREA_PRIVADA && !location.hash) history.replaceState(null, "", "#" + (ABAS_PRIVADAS.includes(pedida) ? pedida : "priv-painel"));
  if(S.restrito && !["priv-painel","bio-priv","remarketing","clientes","redirecionador","integracoes","ajustes"].includes(aba)){aba="priv-painel";id=undefined;if(location.hash!=="#priv-painel")history.replaceState(null,"","#priv-painel");}
  const abaAnterior = S.aba;
  S.aba = ["semana", "pauta", "posts", "feed", "resultados", "biblioteca", "ranking", "ajustes", "integracoes", "storylink", "reels-massa", "clonador", "canvas", "telegram", "machine", "ferramentas", "bio-priv", "redirecionador", "priv-painel", "transacoes", "remarketing", "cloacker", "clientes", "cofre", "hydrasms", "proxies", "navegadores", "criador", "prospeccao", "admin"].includes(aba) ? aba : "semana";
  // Ao abrir Ferramentas pelo menu, mostra as opções fechadas; só carrega depois de escolher uma.
  if (S.aba === "ferramentas" && abaAnterior !== "ferramentas") S.ftAba = "inicio";
  if (S.aba==="storylink" && typeof detectarCompanion==="function") {
    if(!S.storyLink.quando){const d=new Date(Date.now()+23*60*60*1000);S.storyLink.quando=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
    checarExtensaoCompanion().then(()=>Promise.all([carregarCofreStory(),carregarAgendamentosStory()])).then(()=>{if(S.aba==="storylink"&&S.estado)render();});
    api('biblioteca').then(r=>{if(S.aba==='storylink'){S.storyLink.campanhasStory=r.campanhas||[];render();}}).catch(()=>{});
    api('clonador').then(r=>{if(S.aba==='storylink'){S.storyLink.contasStory=(r.contas||[]).filter(c=>c.rede==='instagram'&&c.ativa!==false&&c.ativo!==false&&!c.precisaReconectar);render();}}).catch(()=>{});
  }
  if (S.estado && ["feed", "posts"].includes(S.aba) && (S.feedAba || "publicado") === "publicado") carregarFeedPublicado();
  if (S.aba === "posts" && id && item(id)) abrirEditor(id, false);
  else if (S.aba === "posts" && !id && S.sel && item(S.sel)) abrirEditor(S.sel, false);
  render();
}
function abrirEditor(id, desenhar = true) {
  if (S.ed && S.ed.id !== id) salvarAgora();
  const it = item(id);
  if (!it) return;
  S.sel = id;
  S.ed = structuredClone(it);
  if(it.redes.tiktok)carregarCriadorTikTok();
  S.slide = 0;
  S.confirmaExcluir = false;
  S.previa = it.redes.youtube ? "youtube" : it.redes.instagram || !it.redes.tiktok ? "instagram" : "tiktok";
  S.legRede = S.previa;
  if (desenhar) {
    if (location.hash !== `#posts/${id}`) history.replaceState(null, "", `#posts/${id}`);
    S.aba = "posts";
    render();
  }
}

// ---------- ações ----------
document.addEventListener("click", async (ev) => {
  const midiaLink=ev.target.closest?.("a[href]");
  if(midiaLink?.href){
    let u;try{u=new URL(midiaLink.href,location.href);}catch{}
    if(u&&/(^|\.)(instagram\.com|tiktok\.com|youtube\.com|youtu\.be|facebook\.com)$/.test(u.hostname)&&(/\/(p|reel|reels|stories|video|watch|shorts)\b/.test(u.pathname)||u.hostname==="youtu.be")){
      ev.preventDefault();await abrirMidiaInterna(u.href);return;
    }
  }

  const aba = ev.target.closest(".aba");
  if (aba) {
    const d = aba.dataset.aba;
    if(d === "direct") S.convParte = "dms";
    location.hash = d === "posts" && S.sel ? `posts/${S.sel}` : d === "direct" ? (S.convParte === "dms" ? "mensagens" : S.convParte === "respostas" ? "direct" : "comentarios") : d;
    return;
  }
  const el = ev.target.closest("[data-acao]");
  if (!el) return;
  const a = el.dataset.acao;
  if (a === "recarregarEstudio") return comBotao(el, async () => {
    await carregarIntegracoes();
    try { await carregar(); }
    finally { irPara(location.hash || "#semana"); }
  });
  if(a==="recarregarCriadorTikTok")return carregarCriadorTikTok(true);
  if (a === "copiarPrompt") return comBotao(el, async () => {
    const texto = el.closest("[data-prompt]")?.dataset.prompt || "";
    if (!texto) throw new Error("Prompt vazio.");
    let copiou = false;
    if (navigator.clipboard?.writeText) {
      // Aba em segundo plano pode deixar a promessa pendurada: corre contra o relógio e cai no fallback.
      try { await Promise.race([navigator.clipboard.writeText(texto).then(() => { copiou = true; }), new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error("tempo")), 1200))]); } catch {}
    }
    if (!copiou) {
      const area = document.createElement("textarea");
      area.value = texto; area.setAttribute("readonly", ""); area.style.cssText = "position:fixed;left:-9999px;top:0";
      document.body.append(area); area.select();
      try { copiou = document.execCommand("copy"); } catch { copiou = false; }
      area.remove();
    }
    if (!copiou) throw new Error("Não foi possível copiar o prompt. Selecione o texto e copie manualmente.");
    el.classList.add("ft-copiado");
    setTimeout(() => el.classList.remove("ft-copiado"), 1600);
    aviso("Prompt copiado. Cole no seu modelo de imagem.");
  });
  if (a === "ftCategoria") { S.ftCat = el.dataset.cat || "todas"; S.ftLimite = 24; render(); return; }
  if (a === "ftMais") { S.ftLimite = (Number(S.ftLimite) || 24) + 24; render(); return; }
  if (a === "ftBuscar") { S.ftBusca = String(document.getElementById("ftBusca")?.value || "").trim(); S.ftLimite = 24; render(); return; }
  if (a === "ftLimparBusca") { S.ftBusca = ""; S.ftLimite = 24; render(); return; }
  if (a === "ftRecarregar") { S.ftBib = null; return carregarFerramentas(); }
  if (a === "ftAba") { const alvo = el.dataset.ftAba; S.ftAba = alvo === "workflows" || alvo === "prompts" ? alvo : "inicio"; render(); return; }
  if (a === "wfRecarregar") { S.ftWf = null; return carregarWorkflows(); }
  if (a === "copiarWorkflow") return comBotao(el, async () => {
    const arquivo = String(el.dataset.arquivo || "");
    if (!/^workflows\/[a-z0-9.-]+\.json$/.test(arquivo)) throw new Error("Workflow inválido.");
    const r = await fetch("/" + arquivo, { cache: "no-store" });
    if (!r.ok) throw new Error("O workflow respondeu " + r.status + ".");
    const texto = await r.text();
    if (!texto.trim()) throw new Error("Workflow vazio.");
    let copiou = false;
    if (navigator.clipboard?.writeText) {
      // Aba em segundo plano pode deixar a promessa pendurada: corre contra o relógio e cai no fallback.
      try { await Promise.race([navigator.clipboard.writeText(texto).then(() => { copiou = true; }), new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error("tempo")), 1200))]); } catch {}
    }
    if (!copiou) {
      const area = document.createElement("textarea");
      area.value = texto; area.setAttribute("readonly", ""); area.style.cssText = "position:fixed;left:-9999px;top:0";
      document.body.append(area); area.select();
      try { copiou = document.execCommand("copy"); } catch { copiou = false; }
      area.remove();
    }
    if (!copiou) throw new Error("Não foi possível copiar o workflow. Baixe o JSON manualmente.");
    el.classList.add("ft-copiado");
    setTimeout(() => el.classList.remove("ft-copiado"), 1600);
    aviso("Workflow copiado. Importe no ComfyUI ou RunningHub.");
  });
  if(a==="conectarIntegracaoRede")return comBotao(el,async()=>{const r=await api("integracoes/conectar",{metodo:"POST",corpo:{id:el.dataset.integracao,rede:el.dataset.rede}});const url=new URL(r.url);if(url.protocol!=="https:")throw Error("O provedor não devolveu uma conexão HTTPS.");location.assign(url.toString());});
  if (a === "atualizarIntegracao") return comBotao(el,async()=>{await api("integracoes/atualizar",{metodo:"POST",corpo:{id:el.dataset.integracao}});await carregarIntegracoes();await carregar();render();aviso("Contas da integração atualizadas.");});
  if (a === "cancelarRemocaoIntegracao") { el.closest("dialog")?.remove(); return; }
  if (a === "removerIntegracao") {
    if (S.dmPendentes?.length || S.dmEnviando || S.dmAudio || S.novaPub?.publicando || S.salvando) return aviso("Conclua os envios e o salvamento antes de remover uma integração.", true);
    const integracao = S.integracoes?.find(i => i.id === el.dataset.integracao);
    if (!integracao || document.querySelector(".dialog-remover-integracao")) return;
    const dialog = document.createElement("dialog");
    dialog.className = "dialog-remover-integracao";
    dialog.setAttribute("aria-labelledby", "removerIntegracaoTitulo");
    dialog.innerHTML = vConfirmarRemocaoIntegracao(integracao, esc);
    dialog.addEventListener("cancel", () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
    return;
  }
  if (a === "confirmarRemocaoIntegracao") return comBotao(el, async () => {
    if (S.removendoIntegracao) return;
    if (S.dmPendentes?.length || S.dmEnviando || S.dmAudio || S.novaPub?.publicando || S.salvando) throw new Error("Conclua os envios e o salvamento antes de remover uma integração.");
    S.removendoIntegracao = true;
    try {
      const id = el.dataset.integracao, eraAtiva = S.integracaoId === id;
      await api("integracoes", { metodo: "DELETE", corpo: { id } });
      el.closest("dialog")?.remove();
      for (const chave of rascunhosPorConta.keys()) if (chave.startsWith(id + "/")) rascunhosPorConta.delete(chave);
      if (eraAtiva) {
        clearTimeout(S.salvarTimer); S.salvarTimer = null;
        S.integracaoId = null; S.contaId = null;
        gravarLocal("estudio-contexto-" + (S.loginUsuario?.id || "local"), "");
        limparDadosDaConta();
      }
      await carregarIntegracoes();
      if (eraAtiva) {
        if (S.integracoesErro) { S.erroCarregamento = S.integracoesErro; render(); throw new Error(S.integracoesErro); }
        gravarLocal("estudio-contexto-" + (S.loginUsuario?.id || "local"), S.integracaoId ? S.integracaoId + "/" + S.contaId : "");
        const draft = rascunhosPorConta.get(S.integracaoId + "/" + S.contaId) || {};
        limparDadosDaConta(draft);
        try { await carregar(); } finally { irPara(location.hash || "#ajustes"); }
      } else render();
      aviso("Integração e chave removidas do estúdio.");
    } finally { S.removendoIntegracao = false; }
  });
  if (a === "instalarPwa") return comBotao(el,async()=>aviso(await instalarPwa()));
  if (a === "ativarNotificacoes") return comBotao(el,async()=>{ aviso(await ativarNotificacoes(api)); await carregarAlertas(); });
  if (a === "desativarNotificacoes") return comBotao(el,async()=>{ aviso(await desativarNotificacoes(api)); await carregarAlertas(); });
  if (a === "atualizarAlertas") return comBotao(el,carregarAlertas);
  if (a === "salvarAlertas") return comBotao(el,async()=>{ const preferencias=Object.fromEntries([...document.querySelectorAll("[data-alerta]")].map(c=>[c.dataset.alerta,c.checked])); await api("notificacoes",{metodo:"PATCH",corpo:{preferencias}}); await carregarAlertas(); aviso("Preferências dos alertas salvas para esta conta."); });
  if (["conectarEventosAlertas","conferirAlertas","testarAlertas"].includes(a)) return comBotao(el,async()=>{ const rota={conectarEventosAlertas:"eventos",conferirAlertas:"conferir",testarAlertas:"teste"}[a]; const r=await api("notificacoes/"+rota,{metodo:"POST"}); await carregarAlertas(); aviso(r.avisoEntrega || (rota==="eventos"?"Eventos da conta conectados.":rota==="teste"?"Teste enviado por push. Confira a central de notificações do aparelho.":"Alertas verificados."),!!r.avisoEntrega); });
  if (el.classList.contains("modal-fundo") && ev.target !== el) return;
  if (a === "criarIntegracao") { return comBotao(el,async()=>{ const nome=document.querySelector("#integracaoNome").value,token=document.querySelector("#integracaoToken").value.trim(); const r=await api("integracoes",{metodo:"POST",corpo:{nome,token}}); document.querySelector("#integracaoToken").value=""; await carregarIntegracoes(); const c=r.integracao.contas.find(c=>c.ativa); if(c) await trocarContexto(r.integracao.id,c.id); else { render(); aviso("Token conectado. Conecte uma conta no Zernio para começar."); } }); }
  if (a.startsWith("chaveExt")) { await acaoChaveExt(a, el, S, api, render, aviso); return; }
  if (a === "tornarMae") { await tornarMae(el.dataset.integracao, el.dataset.conta); return; }
  if (a === "escolherMae") { escolherMae(el.dataset.integracao, el.dataset.conta); return; }
  if (a === "removerMae") { await removerMae(el.dataset.integracao, el.dataset.conta); return; }
  if (a === "novaMaeSel") { const v = String($("#clnNovaMae")?.value || ""), [i, c] = v.split("/"); if (i && c) await novaMae(i, c); return; }
  if (a === "npMae") { await trocarContexto(el.dataset.integracao, el.dataset.conta); if (S.integracaoId === el.dataset.integracao && S.contaId === el.dataset.conta) { gravarLocal(chaveMae(), el.dataset.integracao + "/" + el.dataset.conta); await abrirNovaPub(); } return; }
  if (a === "trocarIntegracao") { await trocarContexto(el.dataset.integracao,el.dataset.conta); return; }
  if (a === "panoramaAtualizar") { await carregarPanorama(true); return; }
  if (a === "postSlide") { S.postSlide=Math.max(0,Math.min((S.postAberto?.midias?.length || 1)-1,(S.postSlide || 0)+Number(el.dataset.d))); render(); return; }
  if(a==='limparFila')return comBotao(el,async()=>{
    const contexto=S.integracaoId+'/'+S.contaId,alvos=S.itens.filter(i=>i.origem!=='exemplo'&&(i.status==='pronto'||i.status==='erro'&&!i.zernio?.postId));let removidos=0;S.limpandoFila=true;render();
    try{for(const i of alvos){if(contexto!==S.integracaoId+'/'+S.contaId)throw Error('A conta mudou. A limpeza foi interrompida.');await api('lixeira',{metodo:'POST',corpo:{id:i.id}});removidos++;}await carregar();aviso(removidos+' post(s) movido(s) para a lixeira. Você pode restaurá-los.');}finally{S.limpandoFila=false;render();}
  });
  if (a === "abrirLixeira") { const r=await api("lixeira"); const d=document.createElement("dialog"); d.className="dialog-lixeira"; d.innerHTML=`<h2>Lixeira do Estúdio</h2><p>Os arquivos podem ser restaurados. Isso não apaga publicações no Instagram.</p>${r.itens.map(i=>`<div class="lixeira-item"><span>${esc(i.titulo)}</span><button class="btn sm" data-acao="restaurarLixo" data-id="${esc(i.lixoId)}">Restaurar</button></div>`).join("") || "<p>A lixeira está vazia.</p>"}<button class="btn" data-acao="fecharLixeira">Fechar</button>`; document.body.append(d);d.showModal(); return; }
  if (a === "fecharLixeira") { el.closest("dialog").remove(); return; }
  if (a === "restaurarLixo") { await api("lixeira/restaurar",{metodo:"POST",corpo:{id:el.dataset.id}}); el.closest(".lixeira-item")?.remove(); await carregar(); render(); aviso("Post restaurado."); return; }
  if (a === "feedAba") { S.feedAba = el.dataset.p === "agendados" ? "agendados" : "publicado"; if (S.feedAba === "publicado" && !S.feedPub) carregarFeedPublicado(); render(); return; }
  if (a === "feedAtualizar") { carregarFeedPublicado(true); return; }
  if (a === "novaFiltroComentario") { lerNovaAuto(); S.novaAuto.qualquerComentario=el.dataset.modo==="todos"; render(); return; }
  if (a === "feedAbrirPost") { abrirPostPublicado(el.dataset.p); return; }
  if (a === "postComentarios") {
    const p = S.postAberto; if (!p) return; S.postComentarios = true;
    S.cPosts ||= { posts: [], avisos: [], cursor: null };
    if (!S.cPosts.posts.some(x=>x.postId === p.id && x.accountId === p.accountId)) S.cPosts.posts.push({ postId:p.id, accountId:p.accountId, rede:p.rede || "instagram", texto:p.titulo, link:p.link, nComentarios:p.n?.comentarios || 0 });
    await abrirConversa(p.id, p.accountId); return;
  }
  if (a === "fecharPostAberto") { S.postAberto = null; render(); return; }
  if (a === "novaPublicacao") { abrirNovaPub(); return; }
  if (a === "npFecharModal") { if (S.novaPub?.publicando) return; lerNpCampos(); S.novaPubAberta = false; render(); return; }
  if (a === "npEscolher") { $("#npArquivos")?.click(); return; }
  if (a === "npSortear") { const np = S.novaPub; if (!np || np.publicando) return; lerNpCampos(); np.fila = normalizarFila({ ...np.fila, semente: Math.floor(Math.random() * 2147483000) + 1 }); if (np.fila.ordem === "aleatoria") reordenarNp(); np.revisao = null; render(); return; }
  if (a === "npRepetirFila") {
    const np = S.novaPub; if (!np || np.publicando) return;
    lerNpCampos();
    const voltas = normalizarFila(np.fila).repetir, base = np.itens.filter((i) => !i.enviado && !i.copia);
    try {
      if (np.itens.length + base.length * (voltas - 1) > LIMITE_FILA) throw Object.assign(new Error(`A fila passaria de ${LIMITE_FILA} posts. Reduza as voltas ou os arquivos.`), {});
      np.itens.push(...copiasDaFila(base, voltas, (it, v) => ({ ...it, urlLocal: URL.createObjectURL(it.arquivo), enviado: false, erro: null, copia: true, volta: v })));
      np.fila = normalizarFila({ ...np.fila, repetir: 1 }); np.revisao = null; aviso(`Fila repetida: ${voltas} voltas.`);
    } catch (e) { np.erro = e.message; }
    render(); return;
  }
  if (a === "npCapaEscolher") { $("#npCapaArquivo")?.click(); return; }
  if (a === "npCapaRemover") { const np = S.novaPub; if (np?.publicando) return; if (np?.capaGeral?.urlLocal) URL.revokeObjectURL(np.capaGeral.urlLocal); if (np) { np.capaGeral = null; np.revisao = null; } render(); return; }
  if (a === "npAudioVoltar") { if (S.novaPub) S.novaPub.avisoAudio = false; render(); return; }
  if (a === "npAudioContinuar") { if (!S.novaPub) return; S.novaPub.audioCiente = true; S.novaPub.avisoAudio = false; publicarEmMassa(false); return; }
  if (a === "npAudioDescartar") { const np = S.novaPub; if (!np || np.publicando) return; for (const it of np.itens) URL.revokeObjectURL(it.urlLocal); if (np.capaGeral?.urlLocal) URL.revokeObjectURL(np.capaGeral.urlLocal); S.novaPub = null; S.novaPubAberta = false; render(); aviso("Publicação descartada."); return; }
  if (a === "npTirar") { if (S.novaPub?.publicando) return; lerNpCampos(); const [removido] = S.novaPub.itens.splice(Number(el.dataset.i), 1); if (removido) URL.revokeObjectURL(removido.urlLocal); render(); return; }
  if (a === "npRede") { if (S.novaPub?.publicando || !contaDe(el.dataset.r)?.ativa) return; lerNpCampos(); S.novaPub.redes[el.dataset.r] = !S.novaPub.redes[el.dataset.r]; render(); if(el.dataset.r==="tiktok"&&S.novaPub.redes.tiktok)carregarCriadorTikTok();return; }
  if (a === "npModo") { if (S.novaPub.publicando) return; lerNpCampos(); S.novaPub.modo = el.dataset.m; render(); return; }
  if (a === "npAutoGerar") { lerNpCampos(); const it=S.novaPub.itens[Number(el.dataset.i)]; const base=(it?.nome||"").replace(/\.[^.]+$/,"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9 ]/g," ").trim().split(/\s+/).filter(w=>w.length>2).slice(0,2).join("").toUpperCase().slice(0,20); S.novaPub.automacaoModelo.palavra=base||"QUERO"; S.novaPub.automacaoModo="modelo"; render(); return; }
  if (a === "npMover") { if (S.novaPub.publicando) return; lerNpCampos(); const i=Number(el.dataset.i), j=i+Number(el.dataset.direcao), itens=S.novaPub.itens; if (j>=0 && j<itens.length) [itens[i],itens[j]]=[itens[j],itens[i]]; render(); return; }
  if (a === "npAplicarHashtags") { lerNpCampos(); S.novaPub.hashtags=normalizarHashtags(S.novaPub.hashtags); for(const it of S.novaPub.itens)if(!it.enviado)it.hashtags=S.novaPub.hashtags; render(); aviso("Hashtags aplicadas aos arquivos pendentes."); return; }
  if (a === "npAplicarLegenda") { lerNpCampos(); for(const it of S.novaPub.itens)if(!it.enviado)it.legenda=S.novaPub.legendaUnica; render(); aviso("Legenda aplicada aos arquivos pendentes."); return; }
  if (a === "npCalendario") { lerNpCampos(); S.novaPub.calAberto=!S.novaPub.calAberto; render(); return; }
  if (a === "npCalMes") { lerNpCampos(); const np=S.novaPub; const mes=np.calMes || np.comecarEm?.slice(0,7) || new Date().toISOString().slice(0,7); const d=new Date(mes+"-01T12:00:00"); d.setMonth(d.getMonth()+Number(el.dataset.direcao)); np.calMes=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"); render(); return; }
  if (a === "npCalDia" || a === "npCalHoje") { lerNpCampos(); const np=S.novaPub,agoraConta=somaMinutos(agoraNoFuso(np.fuso || "America/Sao_Paulo"),10); const dia=el.dataset.dia || agoraConta.slice(0,10); np.comecarEm=dia+"T"+(document.querySelector("#npHora")?.value || np.comecarEm?.slice(11,16) || agoraConta.slice(11,16)); np.calAberto=false; render(); return; }
  if (a === "npPublicar") { publicarEmMassa(); return; }
  if(a==="rmSegmento"){S.rmSeg=el.dataset.seg;return render();}
  if(a==="rmAtualizar"){S.remarketing=null;return carregarRemarketing();}
  if(a==="rmCopiar"){try{await navigator.clipboard.writeText(el.dataset.msg||"");aviso("Mensagem copiada.");}catch{aviso("Não consegui copiar. Selecione o texto e copie.",true);}return;}
  if(a==="rmAbriu"){const dono=rmLer();if(el.dataset.copiar){try{await navigator.clipboard.writeText(el.dataset.copiar);aviso("Mensagem copiada. Cole no Telegram.");}catch{}}S.rmFeitos[el.dataset.visitante]=Date.now();gravarLocal(dono+"-feitos",JSON.stringify(S.rmFeitos));setTimeout(render,400);return;}
  if(a==="rmFeito"){const dono=rmLer(),id=el.dataset.visitante;if(S.rmFeitos[id])delete S.rmFeitos[id];else S.rmFeitos[id]=Date.now();gravarLocal(dono+"-feitos",JSON.stringify(S.rmFeitos));return render();}
  if(a==="rmExportar"){const lista=contatosDoSegmento(S.remarketing,S.rmSeg);if(!lista.length)return;const u=URL.createObjectURL(new Blob([csvRemarketing(lista)],{type:"text/csv;charset=utf-8"})),link=document.createElement("a");link.href=u;link.download="Remarketing-Hydra-Priv.csv";link.click();setTimeout(()=>URL.revokeObjectURL(u),30000);return;}
  if(a==="privPeriodo"){S.privDias=el.dataset.dias||7;S.privPainel=null;return carregarPrivPainel();}
  if(a==="privAtualizar"){S.privPainel=null;return carregarPrivPainel();}
  if(a==="transPeriodo"){S.transacoesDias=el.dataset.dias||7;S.transacoes=null;return carregarTransacoes();}
  if(a==="transFiltro"){S.transacoesFiltro=el.dataset.filtro||"todos";return render();}
  if(a==="transAtualizar"){S.transacoes=null;return carregarTransacoes();}
  // "clientesPagina" tem dois usos: trocar a página rastreada (data-id) e paginar a tabela (data-pagina).
  if(a==="clientesPagina"){
    if(el.dataset.pagina!==undefined){S.clientesPagina=Math.max(0,Number(el.dataset.pagina)||0);render();return;}
    if(!el.dataset.id||el.dataset.id===S.bioPaginaId&&S.clientes?.atual===el.dataset.id)return;
    S.bioPaginaId=el.dataset.id;S.bioPriv=null;S.clientesFoco=null;S.clientes=null;return carregarClientes();
  }
  if(a==="clientesAtualizar")return carregarClientes();
  if(a==="clientesExportar"){if(!S.clientes?.clientes)return;const u=URL.createObjectURL(new Blob([csvClientes(S.clientes)],{type:"text/csv;charset=utf-8"})),link=document.createElement("a");link.href=u;link.download="Clientes-Bio-Priv.csv";link.click();setTimeout(()=>URL.revokeObjectURL(u),30000);return;}
  if(a==="clientesFiltrar"){S.clientesBusca=document.getElementById("clientesBusca")?.value||"";S.clientesPagina=0;render();return;}
  if(a==="clienteEntregue")return comBotao(el,async()=>{await api(bioUrl("clientes/entregue"),{metodo:"POST",corpo:{visitante:el.dataset.visitante}});await carregarClientes();});
  if (a === "ajusteAba") { S.ajusteAba = el.dataset.g; render(); document.querySelector(".ajustes")?.scrollIntoView({ block: "start" }); return; }
  if (a === "contaDetalhe") { S.contaDetalhe = S.contaDetalhe === el.dataset.chave ? null : el.dataset.chave; render(); return; }
  if (a === "contaFechar") { S.contaDetalhe = null; render(); return; }
  if (a === "contaMetricas") { await trocarContexto(el.dataset.integracao, el.dataset.conta); S.contaDetalhe = null; location.hash = "#resultados"; return; }
  if(a==="clienteMapa"){S.clientesFoco=el.dataset.visitante;render();document.querySelector(".clientes-map-card")?.scrollIntoView({behavior:"smooth",block:"start"});return;}
  if(a==="clienteMapaSair"){S.clientesFoco=null;render();return;}
  if(a==="mimoLido")return comBotao(el,async()=>{await api("bio-priv/mimos/lido",{metodo:"POST",corpo:{id:el.dataset.id}});const m=S.clientes?.mimos?.find(x=>x.id===el.dataset.id);if(m)m.status="lido";render();});
  if(a==="bioCarregar")return carregarBio();
  if(a==="bioTrocarPagina"){if(el.dataset.id===S.bioPaginaId)return;S.bioPaginaId=el.dataset.id;S.bioPriv=null;S.clientes=null;render();return;}
  if(a==="bioNovaPagina"||a==="bioDuplicarPagina")return comBotao(el,async()=>{const contexto=S.integracaoId+"/"+S.contaId;const r=await api("bio-priv/paginas",{metodo:"POST",corpo:a==="bioDuplicarPagina"?{duplicarDe:S.bioPriv.rascunho.id}:{}});if(contexto!==S.integracaoId+"/"+S.contaId)return;S.bioPriv=r;S.bioPaginaId=r.atual;S.clientes=null;S.clientesFoco=null;render();aviso(a==="bioDuplicarPagina"?"Página duplicada. Ajuste e publique quando quiser.":"Nova página criada.");});
  if(a==="bioExcluirPagina")return comBotao(el,async()=>{const atual=S.bioPriv?.rascunho;if(!atual||(S.bioPriv.paginas||[]).length<2)return;if(!confirm("Excluir a página “"+(atual.nome||atual.slug)+"”? Se estiver no ar, ela sai do ar e o endereço fica livre."))return;const contexto=S.integracaoId+"/"+S.contaId;const r=await api("bio-priv/paginas/"+encodeURIComponent(atual.id),{metodo:"DELETE"});if(contexto!==S.integracaoId+"/"+S.contaId)return;S.bioPriv=r;S.bioPaginaId=r.atual;S.clientes=null;S.clientesFoco=null;render();aviso("Página excluída.");});
  if(["bioSalvar","bioPublicar","bioDespublicar","bioInstagram"].includes(a))return comBotao(el,async()=>{
    const contexto=S.integracaoId+"/"+S.contaId;
    const rota={bioPublicar:"publicar",bioDespublicar:"despublicar",bioInstagram:"instagram"}[a];
    let r;
    if(["bioSalvar","bioPublicar","bioInstagram"].includes(a))r=await api(bioUrl(),{metodo:"PUT",corpo:S.bioPriv.rascunho});
    if(contexto!==S.integracaoId+"/"+S.contaId)throw Error("A conta mudou durante a operação. Recarregue a Hydra Priv.");
    if(rota)r=await api(bioUrl(rota),{metodo:"POST"});
    if(contexto!==S.integracaoId+"/"+S.contaId)return;
    S.bioPriv=r;render();aviso({bioSalvar:"Rascunho da bio salvo.",bioPublicar:"Sua Hydra Priv foi publicada.",bioDespublicar:"Página retirada do ar.",bioInstagram:"Perfil importado da conta conectada."}[a]);
  });
  if(a?.startsWith("bio") && S.bioPriv?.rascunho){
    const c=S.bioPriv.rascunho,i=Number(el.dataset.i);
    if(a==="bioAbrirTeste"){try{localStorage.setItem("hydra-teste-config",JSON.stringify(c));}catch{return aviso("Não consegui preparar o teste neste navegador.",true);}window.open("/teste.html","_blank");aviso("Teste aberto em uma nova aba. Nenhum pagamento real é feito.");return;}
    if(a==="bioTema")Object.assign(c,{cor:el.dataset.cor,fundo:el.dataset.fundo,texto:el.dataset.texto});
    if(a==="bioModelo"){c.modelo=el.dataset.modelo==="x"?"x":"priv";c.x={ativo:c.modelo==="x",titulo:c.x?.titulo||"Atenção: este perfil pode incluir conteúdo sensível",texto:c.x?.texto||"Você está vendo este aviso porque as publicações podem conter imagens ou linguagem sensível. Deseja continuar e ver o perfil?",botao:c.x?.botao||"Sim, ver perfil",nivel:c.x?.nivel||"sensitive",posicao:c.x?.posicao||"antes"};}
    if(a==="bioAdicionar"){if(c.botoes.length>=20)return aviso("Use até 20 botões.",true);c.botoes.push({id:crypto.randomUUID(),titulo:"Meu conteúdo",subtitulo:"",tipo:c.pagamento?.provedor==="nxgate"?"pix":"link",url:"",centavos:0,ativo:true});}
    if(a==="bioAdicionarExtra"){if(c.botoes.length>=20)return aviso("Use até 20 botões.",true);c.botoes.push({id:crypto.randomUUID(),grupo:"extra",titulo:"Novo pack",subtitulo:"",rotulo:"Quero",tipo:c.pagamento?.provedor==="nxgate"?"pix":"link",url:"",centavos:0,ativo:true});}
    if(a==="bioExtrasPadrao"){const faltam=EXTRAS_PADRAO().filter(x=>!c.botoes.some(b=>b.id===x.id)).map(x=>c.pagamento?.provedor==="nxgate"&&!x.url?{...x,tipo:"pix"}:x);if(!faltam.length)return aviso("Os packs prontos já estão na página.",true);if(c.botoes.length+faltam.length>20)return aviso("Use até 20 botões.",true);c.botoes.push(...faltam);aviso("Pack de fotos e ligação de vídeo adicionados. Defina o checkout ou o Pix de cada um.");}
    if(a==="bioEntAdd"){c.entregavel||={tipo:"area",itens:[]};c.entregavel.itens||=[];if(c.entregavel.itens.length>=50)return aviso("Use até 50 itens.",true);const tp=el.dataset.tipo;c.entregavel.itens.push({id:"item-"+Date.now().toString(36),tipo:["link","video","imagem","texto","telegram"].includes(tp)?tp:"link",titulo:tp==="telegram"?"Grupo do Telegram":"Novo conteúdo",valor:tp==="texto"?"Escreva aqui…":tp==="telegram"?"":"https://"});}
    if(a==="bioEntRemover")(c.entregavel?.itens||[]).splice(i,1);
    if(a==="bioEntTestar"){const e=c.entregavel||{};el.disabled=true;el.textContent="Gerando…";try{S.bioEntTeste=await api(bioUrl("entrega-teste"),{metodo:"POST",corpo:{botId:e.botId,grupoId:e.grupoId||"vip"}});}catch(err){S.bioEntTeste={ok:false,passos:[{ok:false,txt:err.message}]};}}
    if(a==="bioMidiasAuto"){const pv=c.previas||[];c.midias={...(c.midias||{}),ativo:true,fotos:pv.filter(p=>p.tipo!=="video").length,videos:pv.filter(p=>p.tipo==="video").length,bloqueados:pv.filter(p=>p.ofuscacao>0).length};aviso(pv.length?"Contadores preenchidos com as suas prévias. Ajuste para os totais reais do seu conteúdo.":"Você ainda não enviou prévias. Digite os totais reais do seu conteúdo.");}
    if(a==="bioFunilPronto"){const planos=(c.botoes||[]).filter(b=>b.grupo!=="extra"&&b.ativo!==false&&b.centavos>0).sort((x,y)=>y.centavos-x.centavos);if(!planos.length)return aviso("Defina o preço de pelo menos um plano para montar o funil.",true);c.upsell={...OFERTAS_PADRAO.upsell,ativa:true,botaoId:planos[0].id};c.downsell={...OFERTAS_PADRAO.downsell,ativa:true,botaoId:planos[planos.length-1].id};c.bumps||=[];for(const id of ["ligacao-video","nome-no-corpo"]){const p=BUMPS_PRONTOS.find(x=>x.id===id);if(p&&!c.bumps.some(b=>b.id===id)&&c.bumps.length<6)c.bumps.push({...p,ativo:true});}aviso(c.pagamento?.provedor==="nxgate"?"Funil montado: 2 extras, upsell e downsell. Revise os textos e publique.":"Funil montado. Ative o Pix automático (gateway) em Ajustes para o upsell e o downsell aparecerem.");}
    if(a==="bioOfertasPronto"){const planos=(c.botoes||[]).filter(b=>b.grupo!=="extra"&&b.ativo!==false&&b.centavos>0).sort((x,y)=>y.centavos-x.centavos);if(!planos.length)return aviso("Defina o preço de pelo menos um plano para montar as ofertas.",true);c.upsell={...OFERTAS_PADRAO.upsell,ativa:true,botaoId:planos[0].id};c.downsell={...OFERTAS_PADRAO.downsell,ativa:true,botaoId:planos[planos.length-1].id};if(c.pagamento?.provedor!=="nxgate")aviso("Modelos montados. Ative o Pix automático (gateway) em Ajustes para eles aparecerem na página.");else aviso("Upsell e downsell montados. Revise os textos e publique.");}
    if(a==="bioBumpAdd"){c.bumps||=[];if(c.bumps.length>=6)return aviso("Use até 6 extras.",true);c.bumps.push({id:"bump-"+Date.now().toString(36),titulo:"Meu extra",descricao:"",centavos:599,ativo:true});}
    if(a==="bioBumpPreset"){c.bumps||=[];const p=BUMPS_PRONTOS.find(x=>x.id===el.dataset.id);if(!p||c.bumps.some(b=>b.id===p.id))return;if(c.bumps.length>=6)return aviso("Use até 6 extras.",true);c.bumps.push({...p,ativo:true});}
    if(a==="bioBumpRemover")(c.bumps||[]).splice(i,1);
    if(a==="bioRemover")c.botoes.splice(i,1);
    if(a==="bioMover"){const j=i+Number(el.dataset.direcao);if(c.botoes[i] && c.botoes[j])[c.botoes[i],c.botoes[j]]=[c.botoes[j],c.botoes[i]];}
    {const painel=document.querySelector(".bio-inspector-panel:not([hidden])"),topo=painel?.scrollTop||0,y=window.scrollY,aberto=[...document.querySelectorAll("details.bio-tool[open],details.bio-oferta-card[open]")].map(d=>d.id||d.querySelector("summary")?.textContent?.trim());render();requestAnimationFrame(()=>{const p=document.querySelector(".bio-inspector-panel:not([hidden])");if(p)p.scrollTop=topo;window.scrollTo(0,y);for(const d of document.querySelectorAll("details.bio-tool,details.bio-oferta-card"))if(aberto.includes(d.id||d.querySelector("summary")?.textContent?.trim()))d.open=true;});}return;
  }
  if (a === "npConfirmarEnvio") { publicarEmMassa(true); return; }
  if (a === "npVoltarRevisao") { S.novaPub.revisao=null;render();return; }
  if (a === "abrir") { abrirEditor(el.dataset.id); return; }
  if (a === "semana") {
    const d = Number(el.dataset.d);
    S.semanaIni = d === 0 ? inicioSemana(S.estado.agora.slice(0, 10)) : somaDias(S.semanaIni, d);
    render(); return;
  }
  if (a === "filtro") { S.filtro = el.dataset.f; render(); return; }
  if (a === "previa") { S.previa = el.dataset.r; S.slide = 0; render(); return; }
  if (a === "legRede") { S.legRede = el.dataset.r; render(); return; }
  if (a === "slide") { S.slide = Math.max(0, Math.min(S.ed.midias.length - 1, S.slide + Number(el.dataset.d))); $("#previa").innerHTML = vPrevia(); return; }
  if (a === "legMais") { const b = $("#igLeg"); if (b) b.innerHTML = `<b>${esc(b.querySelector("b").textContent)}</b> ${esc(S.ed.legenda.instagram)}`; return; }
  if (a === "proximo") {
    return comBotao(el, async () => {
      const { quando } = await api(`proximo?item=${encodeURIComponent(S.ed.id)}`);
      if (!quando) return aviso("A grade não tem horário livre. Adicione horários em Ajustes.", true);
      S.ed.quando = quando; $("#edQuando").value = quando; agendarSalvar();
    });
  }
  if (a === "agendar" || a === "agora") {
    return comBotao(el, async () => {
      await salvarAgora();
      const { item: novo, clones } = await api(`itens/${S.ed.id}/agendar`, { metodo: "POST", corpo: a === "agora" ? { agora: true } : { quando: S.ed.quando || null } });
      trocarItem(novo); abrirEditor(novo.id);
      aviso(a === "agora" ? (novo.status === "publicado" ? "Publicado!" : "Enviado. Em instantes aparece no ar.") : `Agendado pra ${quandoLegivel(novo.quando)}.`);
      avisoClones(clones);
      aplicarMarca();
    });
  }
  if (a === "cancelar") {
    return comBotao(el, async () => {
      const { item: novo } = await api(`itens/${S.ed.id}/cancelar`, { metodo: "POST" });
      trocarItem(novo); abrirEditor(novo.id); aviso("Agendamento cancelado. O post voltou pra Prontos.");
    });
  }
  if (a === "excluir") {
    if (!S.confirmaExcluir) { S.confirmaExcluir = true; el.innerHTML = `${IC.lixo}Clique de novo pra excluir`; setTimeout(() => { S.confirmaExcluir = false; }, 4000); return; }
    return comBotao(el, async () => {
      clearTimeout(S.salvarTimer);
      await api(`itens/${S.ed.id}`, { metodo: "DELETE" });
      S.itens = S.itens.filter((i) => i.id !== S.ed.id); S.ed = null; S.sel = null;
      history.replaceState(null, "", "#posts"); render(); aplicarMarca(); aviso("Post excluído.");
    });
  }
  if (a === "tirarArq") {
    ev.preventDefault();
    return comBotao(null, async () => {
      const { item: novo } = await api(`itens/${S.ed.id}/arquivos/${encodeURIComponent(el.dataset.arq)}`, { metodo: "DELETE" });
      trocarItem(novo); abrirEditor(novo.id);
    });
  }
  if (a === "encaixar") {
    return comBotao(el, async () => {
      const r = await api("encaixar", { metodo: "POST" });
      await carregar(); render();
      if (r.ok.length) aviso(`${r.ok.length} post(s) encaixado(s) na grade.`);
      if (r.falhas.length) aviso(`${r.falhas.length} não entrou: ${r.falhas[0].erro}`, true);
      if (!r.ok.length && !r.falhas.length) aviso("Nenhum post pronto e sem erro pra encaixar.");
    });
  }
  if (a === "slot") {
    const prontos = S.itens.filter((i) => i.status === "pronto" && nivelConf(i) !== "erro");
    if (!prontos.length) return aviso("Nenhum post pronto pra esse horário. Peça pro Claude fazer um.");
    return abrirEscolha(el.dataset.quando, prontos);
  }
  if (a === "publicarInstagram") {
    if (S.instagramPublicando) return;
    const val = (id) => document.getElementById(id)?.value || "", urls = val("igPubUrls").split(/\s+/).map((x) => x.trim()).filter(Boolean), tipo = val("igPubTipo"), conta = val("igPubConta");
    if (!conta) return aviso("Escolha a conta conectada.", true);
    if (!urls.length) return aviso("Cole o endereço (https) do arquivo.", true);
    if (!confirm(`Publicar agora no Instagram (${tipo})? Isso vai ao ar de verdade.`)) return;
    S.instagramPublicando = true; render();
    try {
      const r = await api(`instagram/publicar?connection=${encodeURIComponent(conta)}`, { metodo: "POST", corpo: { tipo, urls, legenda: val("igPubLegenda") } });
      aviso(r.permalink ? "Publicado no Instagram! " + r.permalink : "Publicado no Instagram.");
    } catch (e) { aviso(e.message || "Não consegui publicar.", true); }
    finally { S.instagramPublicando = false; render(); }
    return;
  }
  if (a === "conectarInstagram") {
    // atalho da barra lateral: pode ser clicado antes de Ajustes carregar o status
    if (!S.instagramStatus) await carregarInstagramStatus();
    if (S.instagramStatus?.configured && S.instagramStatus.authenticated === false) { aviso("Entre no Estúdio de novo para conectar o Instagram oficial.", true); return; }
    if (!S.instagramStatus?.configured) { aviso("A conexão aguarda a configuração do servidor e uma sessão ativa do Estúdio.", true); return; }
    S.instagramConnecting = true; S.instagramStatus.error = null; render();
    try {
      const result = await api("instagram/auth", { metodo: "POST", corpo: {} });
      const authUrl = new URL(result.url);
      if (authUrl.origin !== "https://www.instagram.com" || authUrl.pathname !== "/oauth/authorize") throw new Error("O servidor não retornou uma autorização oficial do Instagram.");
      window.location.assign(authUrl.toString());
    } catch (e) { S.instagramConnecting = false; S.instagramStatus.error = e.code || "authorization"; render(); aviso(e.message, true); }
    return;
  }
  if (a === "desconectarInstagram") {
    return comBotao(el, async () => {
      await api(`instagram/disconnect?connection=${encodeURIComponent(el.dataset.connection || "")}`, { metodo: "POST", corpo: {} });
      S.instagramStatus = null;
      await carregarInstagramStatus();
      aviso("Instagram desconectado deste navegador.");
    });
  }
  if (a === "conectar") {
    return comBotao(el, async () => {
      const { url } = await api(`conectar?rede=${el.dataset.r}`);
      location.href = url;
    });
  }
  if (a === "atualizarContas") {
    return comBotao(el, async () => { S.estado = await api("contas", { metodo: "POST" }); render(); aviso("Contas atualizadas."); });
  }
  if (a === "salvarChave") {
    return comBotao(el, async () => {
      S.estado = await api("chave", { metodo: "POST", corpo: { chave: $("#ajChave").value } });
      await carregar(); registrarZernioNoBanco(); render(); aviso("Zernio conectado. Agora conecte o Instagram.");
    });
  }
  if (a === "salvarGhl") {
    return comBotao(el, async () => {
      S.estado = await api("ghl", { metodo: "POST", corpo: { token: $("#ajGhlToken").value, locationId: $("#ajGhlLocal").value, userId: $("#ajGhlUser").value } });
      S.ghlTrocando = false; S.res = null;
      await carregar(); render(); carregarSaude();
      aviso(contaDe("instagram") ? "GoHighLevel conectado." : "GoHighLevel conectado. Agora conecte o Instagram no Social Planner do GHL e toque em Atualizar contas.");
    });
  }
  if (a === "trocarGhl") { S.ghlTrocando = !S.ghlTrocando; render(); return; }
  if (a === "tirarChave") {
    return comBotao(el, async () => { S.estado = await api("chave", { metodo: "DELETE" }); await carregar(); render(); aviso("Chave removida. Voltou pro modo demonstração."); });
  }
  if (a === "salvarMarca") {
    return comBotao(el, async () => {
      const corpo = { nome: $("#mNome").value, usuario: $("#mUsuario").value, cor: $("#mCorT").value, nicho: $("#mNicho").value, oferta: $("#mOferta").value, tom: $("#mTom").value, cta: $("#mCta").value, linkBio: $("#mLink").value, logo: $("#mLogo").value };
      const { marca } = await api("marca", { metodo: "POST", corpo });
      S.estado.marca = marca; aplicarMarca(); render(); aviso("Marca salva.");
    });
  }
  if (a === "tirarHora") {
    const grade = S.estado.grade.filter((s) => !(s.dia === Number(el.dataset.dia) && s.hora === el.dataset.h));
    return salvarGrade(grade);
  }
  if (a === "preset") {
    const p = el.dataset.p;
    const horas = { 1: ["19:00"], 2: ["11:30", "19:00"], 3: ["08:00", "12:30", "19:00"], u: ["11:30", "19:00"] }[p];
    const dias = p === "u" ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
    return salvarGrade(dias.flatMap((dia) => horas.map((hora) => ({ dia, hora }))));
  }
  if (a === "tema") { definirTema(el.dataset.t); render(); return; }
  if (a === "idioma") {
    const alvo = el.dataset.l === "en" ? "en" : "pt";
    // Inglês: liga o tradutor, redesenha e traduz o que já está na tela.
    // Português: recarrega, porque a troca de texto não é reversível.
    if (alvo === "en") { definirIdioma(alvo); instalarIdioma(); render(); traduzir(document.body); }
    else { definirIdioma(alvo); location.reload(); }
    return;
  }
  if (a === "clnModo") { if (el.dataset.modo !== (S.clonador?.modo || "fixo")) salvarClonador({ modo: el.dataset.modo === "aleatorio" ? "aleatorio" : "fixo" }); return; }
  if (a === "sairConta") {
    return comBotao(el, async () => {
      await fetch("/api/auth/sair", { method: "POST", headers: { "x-estudio": "1" } });
      location.reload();
    });
  }
  if (a === "autoRecarregar") { return comBotao(el, () => carregarAutos(true)); }
  if (a === "autoRegistro") {
    const id = el.dataset.id;
    if (S.autoAberta === id) { S.autoAberta = null; render(); return; }
    S.autoAberta = id; render();
    try { S.registro[id] = await api(`automacoes/${id}/registro`); } catch (e) { S.registro[id] = { linhas: [], total: 0 }; aviso(e.message, true); }
    render(); return;
  }
  if (a === "autoEditar") { S.autoEditando = el.dataset.id || null; render(); return; }
  if (a === "pautaRecarregar") return comBotao(el, () => carregarPauta(true));
  if (a === "pautaDescartadas") { S.verDescartadas = !S.verDescartadas; render(); return; }
  if (a === "ideiaEditar") { S.pautaEd = el.dataset.id || null; render(); return; }
  if (a === "ideiaSalvar") {
    const id = el.dataset.id;
    return comBotao(el, async () => {
      const { ideia } = await api(`pauta/${id}`, { metodo: "PATCH", corpo: { titulo: $("#iTit").value, gancho: $("#iGan").value, formato: $("#iFmt").value, notas: $("#iNot").value, fonte: $("#iFon").value, prazo: $("#iPz").value } });
      S.pauta = S.pauta.map((x) => (x.id === id ? ideia : x)); S.pautaEd = null; render(); aviso("Ideia salva.");
    });
  }
  if (["ideiaMover", "ideiaVoltar", "ideiaDescartar"].includes(a)) {
    const id = el.dataset.id, status = { ideiaMover: "produzindo", ideiaVoltar: "ideia", ideiaDescartar: "descartada" }[a];
    return comBotao(el, async () => {
      const { ideia } = await api(`pauta/${id}`, { metodo: "PATCH", corpo: { status } });
      S.pauta = S.pauta.map((x) => (x.id === id ? ideia : x)); pintarContPauta(); render();
      aviso({ produzindo: "Movida pra Produzindo.", ideia: "Voltou pras ideias.", descartada: "Ideia descartada. Dá pra recuperar embaixo." }[status]);
    });
  }
  if (a === "ideiaExcluir") {
    const id = el.dataset.id;
    if (S.confirmaAuto !== id) { S.confirmaAuto = id; render(); setTimeout(() => { if (S.confirmaAuto === id) { S.confirmaAuto = null; render(); } }, 4000); return; }
    return comBotao(el, async () => { await api(`pauta/${id}`, { metodo: "DELETE" }); S.pauta = S.pauta.filter((x) => x.id !== id); S.confirmaAuto = null; render(); aviso("Ideia excluída."); });
  }
  if (a === "ideiaClaude") {
    const i = S.pauta.find((x) => x.id === el.dataset.id);
    const pedido = `Faz o post da ideia "${i.titulo}" da minha Pauta (id ${i.id}).`;
    let copiou = false;
    try { await navigator.clipboard.writeText(pedido); copiou = true; } catch {}
    aviso(copiou ? "Pedido copiado. Cole na conversa com o Claude." : `Cole isso no Claude: ${pedido}`);
    return;
  }
  if (a === "voltarLista") { await salvarAgora(); S.ed = null; S.sel = null; history.replaceState(null, "", "#posts"); render(); window.scrollTo(0, 0); return; }
  if (a === "novaAbrir") { S.novaAuto = { tipo: "conta", palavra: "", mensagem: "", link: "", textoBotao: "", exigirSeguir: false, mensagemSeguir: "", textoBotaoSeguir: "Já sigo", postId: "" }; S.novaBaseMensagem = ""; S.novaVariacoes = montarVariacoes(S.novaAuto); S.novaVariacao = 0; render(); return; }
  if (a === "novaFechar") { S.novaAuto = null; S.novaBaseMensagem = ""; S.novaVariacoes = []; render(); return; }
  if (a === "novaTipo") { lerNovaAuto(); S.novaAuto.tipo = el.dataset.t; S.novaVariacoes = montarVariacoes({ ...S.novaAuto, mensagem: S.novaBaseMensagem }); S.novaVariacao = 0; render(); return; }
  if (a === "novaPreview") { S.novaPreview = el.dataset.p; render(); return; }
  if (a === "autoFiltro") { S.autoFiltro = el.dataset.f; render(); return; }
  if (a === "novaVariacoes") { lerNovaAuto(); S.novaBaseMensagem = S.novaAuto.mensagem; S.novaVariacoes = montarVariacoes({ ...S.novaAuto, mensagem: S.novaBaseMensagem }); S.novaVariacao = 0; render(); return; }
  if (a === "novaVariacao") { lerNovaAuto(); const i = Number(el.dataset.i); S.novaVariacao = Number.isInteger(i) ? i : 0; const v = S.novaVariacoes[S.novaVariacao]; if (v) S.novaAuto.mensagem = v.mensagem; render(); return; }
  if (a === "novaCriar") {
    lerNovaAuto();
    return comBotao(el, async () => {
      await api("automacoes", { metodo: "POST", corpo: S.novaAuto });
      S.novaAuto = null; await carregarAutos(true); aviso("Resposta automática criada e ligada.");
    });
  }
  if (a === "resDias") { S.resDias = Number(el.dataset.d); return carregarRes(true); }
  if (a === "resAtualizar") { return comBotao(el, () => carregarRes("novo")); }
  if (a === "resMetrica") {
    S.resMetrica = el.dataset.m;
    document.querySelectorAll('[data-acao="resMetrica"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === S.resMetrica)));
    const h2 = el.closest(".res-graf-c")?.querySelector("h2");
    if (h2) h2.textContent = `${METRICAS[S.resMetrica][0]} por dia`;
    pintarGrafico();
    return;
  }
  if (a === "resGrade") {
    return comBotao(el, async () => {
      S.estado = await api("resultados/grade", { metodo: "POST" });
      aviso("Grade trocada pelos seus melhores horários. Confira em Ajustes."); render();
    });
  }
  // ----- Conversas → Comentários -----
  if (a === "convParte") {
    const p = el.dataset.p;
    S.convParte = p;
    gravarLocal("estudio-conversas", p);
    history.replaceState(null, "", p === "dms" ? "#mensagens" : p === "respostas" ? "#direct" : "#comentarios");
    if (p === "dms" && !S.dms) carregarDms();
    render();
    return;
  }
  if (a === "dmAtualizar") { const sel=S.dmSel, texto=S.dmTexto; await carregarDms(true); if(sel) { const c=S.dms?.conversas?.find(x=>x.id===sel.conversaId && x.accountId===sel.accountId); await abrirDm(sel.conversaId,sel.accountId,sel.rede,c || sel.conversa); S.dmTexto=texto; render(); } return; }
  if (a === "dmAbrir") { const c = (S.dms?.conversas || []).find((x) => x.id === el.dataset.c && (x.accountId || contaDe(x.rede)?.id) === el.dataset.a); abrirDm(el.dataset.c, el.dataset.a, el.dataset.r || "instagram", c || null); return; }
  if (a === "dmFechar") { if(S.dmAudio) return aviso("Envie ou descarte o áudio antes de sair da conversa.",true); S.dmSel = null; S.dmConv = null; render(); return; }
  if (a === "dmMaisMensagens") { return comBotao(el, async()=> { const sel = S.dmSel; if (!sel || !S.dmConv?.cursor) return; const r = await api(`direct-mensagens?${new URLSearchParams({conversa:sel.conversaId, conta:sel.accountId, rede:sel.rede, cursor:S.dmConv.cursor})}`); if (S.dmSel !== sel) return; const ids = new Set(S.dmConv.mensagens.map(m=>m.id)); S.dmConv = {...r, mensagens:[...r.mensagens.filter(m=>!ids.has(m.id)), ...S.dmConv.mensagens]}; render(); const fluxo=document.querySelector(".dm-fluxo"); if(fluxo)fluxo.scrollTop=0; }); }
  if (a === "dmMaisConversas") { return comBotao(el, async()=> { const r=await api(`direct-conversas?cursor=${encodeURIComponent(S.dms.cursor)}`); const ids=new Set(S.dms.conversas.map(c=>c.accountId+"/"+c.id)); S.dms={...r, conversas:[...S.dms.conversas, ...r.conversas.filter(c=>!ids.has(c.accountId+"/"+c.id))]}; aplicarLeiturasDm(S, S.dms.conversas); render(); }); }
  if (a === "comMaisComentarios") { return comBotao(el, async()=> { const sel=S.cSel; const r=await api(`comentarios/${encodeURIComponent(sel.postId)}?${new URLSearchParams({conta:sel.accountId,cursor:S.cConv.cursor})}`); if(S.cSel !== sel)return; const ids=new Set(S.cConv.comentarios.map(c=>c.id)); S.cConv={...r, comentarios:[...S.cConv.comentarios,...r.comentarios.filter(c=>!ids.has(c.id))]}; render(); }); }
  if (a === "dmReacoes") { S.dmReacaoPara=S.dmReacaoPara===el.dataset.mid ? null : el.dataset.mid; render(); return; }
  if (a === "dmReagir") { await reagirDm(el.dataset.mid,el.dataset.emoji); return; }
  if (a === "dmResponderMensagem") {
    const m=(S.dmConv?.mensagens||[]).find(m=>(m.platformId||m.id)===el.dataset.mid);
    if(!m)return;
    S.dmResposta={id:m.platformId||m.id,texto:m.texto||"Anexo"};
    renderDms();document.querySelector("#dmTexto")?.focus({preventScroll:true});return;
  }
  if(a==="dmCancelarResposta"){S.dmResposta=null;renderDms();return;}
  if(a==="dmAbrirAnexo"){
    const m=(S.dmConv?.mensagens||[]).find(m=>(m.platformId||m.id)===el.dataset.mid);
    const anexo=m?.anexos?.[Number(el.dataset.indice)];if(!anexo)return;
    const midia=anexo.midiaUrl || anexo.url;
    const direta=midia&&!/^https?:\/\/(?:www\.)?(instagram\.com|tiktok\.com|youtube\.com)\//i.test(midia);
    S.postAberto={id:m.id,accountId:S.dmSel?.accountId,titulo:anexo.titulo||"Publicação compartilhada",legenda:anexo.titulo||"",capa:anexo.capa||null,midiaUrl:direta?midia:null,embedUrl:anexo.tipoMidia==='video'?urlEmbedInstagram(anexo.link):null,tipoMidia:anexo.tipoMidia==='video'||/video/i.test(anexo.originalType||anexo.tipo)?"video":"imagem",origemDm:true,indisponivel:!direta,n:{}};
    S.postSlide=0;S.postComentarios=false;render();return;
  }
  if (a === "dmCancelarResposta") { S.dmResposta=null; render(); return; }
  if (a === "dmMostrarRapidas") { S.dmRapidasAbertas=!S.dmRapidasAbertas; render(); return; }
  if (a === "dmGravarAudio") { await gravarAudioDm(); return; }
  if (a === "dmPararAudio") { await pararAudioDm(); return; }
  if (a === "dmDescartarAudio") { descartarAudioDm(); render(); return; }
  if (a === "dmEnviar") { enviarDm(); return; }
  if (a === "dmSalvarRapida") { salvarRapida(); return; }
  if (a === "dmEscolherMidia") { escolherMidiaDm(); return; }
  if (a === "dmRemoverMidia") { removerMidiaDm(); return; }
  if (a === "dmSalvarMidiaGatilho") { await salvarMidiaComGatilho(); return; }
  if (a === "dmReenviarPendente") { reenviarPendente(el.dataset.chave); return; }
  if (a === "dmDescartarPendente") { descartarPendente(el.dataset.chave); return; }
  if (a === "dmUsarRapida") { usarRapida(el.dataset.r); return; }
  if (a === "comAtualizar") {
    return comBotao(el, async () => { const sel = S.cSel; await carregarComentarios(true); if (sel) await abrirConversa(sel.postId, sel.accountId); });
  }
  if (a === "comMais") {
    return comBotao(el, async () => {
      const r = await api(`comentarios?cursor=${encodeURIComponent(S.cPosts.cursor)}`);
      const ja = new Set(S.cPosts.posts.map((p) => `${p.accountId}/${p.postId}`));
      S.cPosts = { ...S.cPosts, posts: [...S.cPosts.posts, ...r.posts.filter((p) => !ja.has(`${p.accountId}/${p.postId}`))], cursor: r.cursor, avisos: [...(S.cPosts.avisos || []), ...(r.avisos || [])] };
      render();
    });
  }
  if (a === "comPost") { abrirConversa(el.dataset.p, el.dataset.c); return; }
  if (a === "comVoltar") { S.cSel = null; S.cConv = null; S.cResp = null; render(); window.scrollTo(0, 0); return; }
  if (a === "comResponder") {
    const id = el.dataset.cid;
    if (S.cResp === id) S.cResp = null;
    else { const x = acharComentario(id); S.cResp = id; S.cRespTexto = x?.autor.usuario && !x.meu ? `@${x.autor.usuario} ` : ""; }
    render();
    const t = $("#cTexto");
    if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
    return;
  }
  if (a === "comEnviar") {
    const id = el.dataset.cid, texto = ($("#cTexto")?.value || "").trim();
    if (!texto) return aviso("Escreva a resposta antes de enviar.", true);
    return comBotao(el, async () => {
      const sel = S.cSel;
      const r = await api(`comentarios/${encodeURIComponent(sel.postId)}`, { metodo: "POST", corpo: { conta: sel.accountId, texto, comentarioId: id } });
      // mostra na hora (a lista do Zernio pode levar até 10 minutos pra trazer a resposta)
      const pai = acharComentario(id);
      if (pai?.respostas) {
        pai.respostas.push({ id: r.comentarioId || `local-${Date.now()}`, texto: r.texto, quando: new Date().toISOString(), autor: { nome: "", usuario: r.conta || "você", foto: null },
          meu: true, curtidas: 0, nRespostas: 0, url: null, podeResponder: false, podeApagar: !!r.comentarioId, podeOcultar: false, oculto: false });
        pai.respondido = true;
      }
      const p = postSel();
      if (p) p.nComentarios++;
      S.cResp = null; S.cRespTexto = "";
      render(); aviso("Resposta enviada. Ela já aparece no post.");
    });
  }
  if (a === "comOcultar") {
    const id = el.dataset.cid, ocultar = el.dataset.v === "1";
    return comBotao(el, async () => {
      const sel = S.cSel;
      const r = await api(`comentarios/${encodeURIComponent(sel.postId)}/ocultar`, { metodo: "POST", corpo: { conta: sel.accountId, comentarioId: id, ocultar } });
      const x = acharComentario(id);
      if (x) x.oculto = r.oculto;
      render(); aviso(r.oculto ? "Comentário ocultado. Só quem comentou ainda vê." : "Comentário aparece de novo pra todo mundo.");
    });
  }
  if (a === "comApagar") {
    const id = el.dataset.cid;
    if (S.cConfirma !== id) { S.cConfirma = id; render(); setTimeout(() => { if (S.cConfirma === id) { S.cConfirma = null; if (S.aba === "direct") render(); } }, 4000); return; }
    return comBotao(el, async () => {
      const sel = S.cSel;
      await api(`comentarios/${encodeURIComponent(sel.postId)}?conta=${encodeURIComponent(sel.accountId)}&comentario=${encodeURIComponent(id)}`, { metodo: "DELETE" });
      S.cConv.comentarios = S.cConv.comentarios.filter((x) => x.id !== id).map((x) => {
        const respostas = x.respostas.filter((r) => r.id !== id);
        return { ...x, respostas, respondido: respostas.some((r) => r.meu) };
      });
      const p = postSel();
      if (p && p.nComentarios > 0) p.nComentarios--;
      S.cConfirma = null; render(); aviso("Comentário apagado.");
    });
  }
  if (a === "autoSalvar") {
    const id = el.dataset.id;
    return comBotao(el, async () => {
      const { automacao } = await api(`automacoes/${id}`, { metodo: "PATCH", corpo: { ...($("#aPal") ? { palavra: $("#aPal").value } : {}), ...($("#aQualquer") ? { qualquerComentario: $("#aQualquer").checked } : {}), mensagem: $("#aMsg").value, link: $("#aLink").value, textoBotao: $("#aBot").value } });
      S.autos = S.autos.map((x) => (x.id === id ? automacao : x)); S.autoEditando = null; render(); aviso("Resposta automática atualizada.");
    });
  }
  if (a === "autoAtiva") {
    const id = el.dataset.id, ativa = el.dataset.v === "1";
    return comBotao(el, async () => {
      const { automacao } = await api(`automacoes/${id}`, { metodo: "PATCH", corpo: { ativa } });
      S.autos = S.autos.map((x) => (x.id === id ? automacao : x)); render(); aviso(ativa ? "Resposta automática ligada." : "Resposta automática pausada.");
    });
  }
  if (a === "storyEscolherArquivo") {
    if(ev?.target?.closest?.('video, .story-sticker-overlay, .story-mention-overlay'))return;
    if (S.storyLink.aguardandoPublicacao || S.storyLink.publicacaoIndefinida || S.storyLink.publicado) return aviso("Limpe este rascunho para escolher outra imagem.", true);
    $("#stArquivoInput")?.click(); return;
  }
  if (a === "storyCor") { S.storyLink.corBotao = el.dataset.cor; render(); return; }
  if (a === "storyCentralizar") { Object.assign(S.storyLink,{stickerX:50,stickerY:70});render();return; }
  if (a === "storyTestarConexao") return comBotao(el,async()=>{const r=await testarConexaoStory();aviso(r.note);});
  if (a === "storyChecarExtensao") return comBotao(el,async()=>{
    await checarExtensaoCompanion();const detectado=S.storyLink.extensaoInstalada;
    render();aviso(detectado?"Companion detectado nesta página.":"Companion não respondeu. Recarregue esta página após instalar a extensão e confira o acesso ao site.",!detectado);
  });
  if(a==="storyBaixarOriginal"){
    const file=S.storyLink.arquivo;if(!file)return;
    const url=URL.createObjectURL(file),link=document.createElement("a");link.href=url;link.download=file.name||"story-original.jpg";link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);return;
  }
  if(a==="storyCopiarLink")return comBotao(el,async()=>{await navigator.clipboard.writeText(S.storyLink.link.trim());aviso("Link copiado.");});
  if(a==="storyReverEditor"){S.storyLink.editorIndisponivel=false;render();return;}
  if(a==="storyAtualizarAgendamentos")return comBotao(el,carregarAgendamentosStory);
  if(a==="storyCancelarAgendamento")return comBotao(el,async()=>{
    const r=await pedirCompanion("ESTUDIO_STORY_CANCELAR_AGENDADO","ESTUDIO_STORY_CANCELAR_RESULT",{ownerKey:chaveStory(),jobId:el.dataset.jobId});
    if(!r?.ok)throw Error(r?.note || "Não foi possível cancelar.");
    if(S.storyLink.agendado && r.job?.id===S.storyLink.jobId){S.storyLink.agendado=false;salvarStoryPublicationState();}
    await carregarAgendamentosStory();aviso("Agendamento cancelado. Nenhum Story foi enviado por ele.");
  });
  if(a==="storyAgendar")return comBotao(el,async()=>{
    const d=S.storyLink,when=new Date(d.quando).getTime();
    if(!d.aguardandoPublicacao || d.publicado || d.publicacaoIndefinida)throw Error("Prepare e confira o Story antes de agendar.");
    if(!Number.isFinite(when) || when<Date.now()+60000)throw Error("Escolha um horário pelo menos um minuto à frente.");
    const r=await pedirCompanion("ESTUDIO_STORY_AGENDAR","ESTUDIO_STORY_AGENDAR_RESULT",{draftId:d.draftId,when,ownerKey:chaveStory(),repeatEveryMs:d.repetir23h?23*60*60*1000:0,campaignId:d.campanhaId||'',campaignName:d.campanhaNome||''},20000);
    if(!r?.scheduled)throw Error(r?.note || "O Chrome não confirmou o agendamento.");
    Object.assign(d,{aguardandoPublicacao:false,agendado:true,agendadoQuando:r.job.when,jobId:r.job.id});salvarStoryPublicationState();
    await carregarAgendamentosStory();render();aviso(r.note);
  });
  if (a === "storyReplicasFechar") { S.storyReplicas = null; render(); return; }
  if (a === "storyReplicasTodas") {
    const R = S.storyReplicas; if (!R) return;
    if (R.itens.some((j) => replicaPendente(j) && !mencaoReplicaValida(j.mencao))) return aviso("Corrija a menção marcada em vermelho antes de publicar.", true);
    for (const j of R.itens) if (replicaPendente(j)) { j.quando = Date.now(); j.proximaChecagem = 0; j.nota = ""; }
    render(); processarReplicasStory(); return;
  }
  if (a === "storyReplicaAgora" || a === "storyReplicaPular" || a === "storyReplicaConferido" || a === "storyReplicaRepetir") {
    const R = S.storyReplicas, j = R?.itens.find((x) => x.id === el.dataset.id); if (!j) return;
    if (a === "storyReplicaPular") { if (replicaPendente(j)) { j.estado = "pulado"; j.nota = ""; } render(); return; }
    if (a === "storyReplicaConferido") return comBotao(el, async () => { await publicarPreparado(R, j, { pedir: pedirCompanion }); render(); });
    if (!mencaoReplicaValida(j.mencao)) return aviso("Menção inválida: use só o @usuário (letras, números, ponto e _).", true);
    j.estado = "aguardando"; j.quando = Date.now(); j.proximaChecagem = 0; j.nota = ""; render(); processarReplicasStory(); return;
  }
  // Mesmo Story em outra conta: mantém mídia, link e sticker; libera preparar e publicar de novo.
  if (a === "storyOutraConta") {
    const d=S.storyLink;Object.assign(d,{aguardandoPublicacao:false,publicacaoIndefinida:false,publicado:false,publicadoEm:"",draftId:null,ajustesManuais:false,estiloConfirmado:false,linkVerificado:false,mediaId:null,agendado:false,agendadoQuando:null,jobId:null,contaAlvo:"",diagnostico:null,confirmarConta:false});
    salvarStoryPublicationState();render();
    return comBotao(el,async()=>{try{const r=await testarConexaoStory();aviso(r.note||"Conta identificada.");}catch(e){aviso(e.message,true);}});
  }
  if (a === "storyLimpar") {
    if(S.storyLink.midiaPreview?.startsWith('blob:'))URL.revokeObjectURL(S.storyLink.midiaPreview);
    S.storyLink = { arquivo: null, midiaPreview: "", tipoMidia: "image", link: "", textoBotao: "Ver mais", corBotao: "#ffffff", tamanhoBotao: 100, stickerX:50,stickerY:70,quando: "",repetir23h:true,campanhaId:'',campanhaNome:'',campanhasStory:S.storyLink.campanhasStory||[],contasStory:S.storyLink.contasStory||[],todoDia:S.storyLink.todoDia, extensaoInstalada: S.storyLink.extensaoInstalada,extensaoVersao:S.storyLink.extensaoVersao, aguardandoPublicacao: false, publicacaoIndefinida: false, publicado: false };
    gravarLocal(chaveStory(), "{}");
    render();
    return;
  }
  if (a === 'officialStorySend') return comBotao(el, async () => {
    if (S.estado?.linha !== 'instagram') throw Error('Selecione a conta Instagram oficial.');
    const file = document.querySelector('#officialStoryFile')?.files?.[0], quandoLocal = document.querySelector('#officialStoryWhen')?.value;
    if (!file) throw Error('Escolha a imagem ou o vídeo do Story.');
    const contexto = S.integracaoId + '/' + S.contaId, local = URL.createObjectURL(file);
    const call = (path, options = {}) => api(path, { ...options, cabecalhos: { ...options.cabecalhos, ...cabecalhosDe(contexto) } });
    S.officialStorySending = true;
    try {
      const midia = await uploadDireto({ arquivo: file, nome: file.name, urlLocal: local }, call);
      await call('novo-post-remoto', { metodo: 'POST', corpo: { nome: file.name, story: true, legenda: '', midia, redes: { instagram: true, tiktok: false, youtube: false }, agora: !quandoLocal, ...(quandoLocal ? { quandoLocal } : {}) } });
      aviso(quandoLocal ? 'Story agendado pela API oficial.' : 'Story enviado para processamento no Instagram.');
    } finally { S.officialStorySending = false; URL.revokeObjectURL(local); }
  });
  // Guarda este Story como padrão do Companion; o popup da extensão publica na conta aberta no Instagram.
  if (a === "storyPadrao") {
    const d = S.storyLink;
    return comBotao(el, async () => {
      await definirPadraoStory(d, { estilo: estiloSticker(d), mencao: estiloMencao(d) });
      aviso("Story guardado como padrão da extensão. Abra o Instagram na conta desejada, clique na extensão e toque em Postar Story com link.");
    });
  }
  if (a === "storyExtraRemover") { const d = S.storyLink, i = Number(el.dataset.i); const x = d.extras?.[i]; if (x?.preview?.startsWith("blob:")) URL.revokeObjectURL(x.preview); d.extras?.splice(i, 1); render(); return; }
  // Sequência: a mídia principal + as extras saem como Stories seguidos, pela sessão do cofre, com espera humana entre eles.
  if (a === "storySequencia") {
    const d = S.storyLink, owner = chaveStory();
    const esperado = usuarioDoStory(d, contaDe("instagram")?.usuario), noCofre = contaNoCofre(d, esperado);
    if (!d.extensaoInstalada) return aviso("Instale o Companion e recarregue esta página.", true);
    if (!noCofre) return aviso("A sequência publica só por conta do cofre. Escolha uma conta marcada com cofre.", true);
    if (!d.arquivo) return aviso("Escolha a mídia principal.", true);
    if (!/^https:\/\/\S+$/i.test(d.link || "") || !d.textoBotao?.trim()) return aviso("Informe o link https:// e o texto do sticker.", true);
    if (d.seq?.rodando) return;
    const lista = [{ arquivo: d.arquivo, tipoMidia: d.tipoMidia }, ...(d.extras || [])];
    d.seq = { rodando: true, feitos: 0, total: lista.length, msg: "Iniciando.", erro: "" }; render();
    try {
      for (let i = 0; i < lista.length; i++) {
        if (chaveStory() !== owner || S.storyLink !== d) throw Error("A conta mudou durante a sequência.");
        d.seq.msg = `Preparando ${i + 1} de ${lista.length}.`; render();
        const prep = await pedirCompanion("ESTUDIO_STORY_PREPARAR", "ESTUDIO_STORY_PREPARAR_RESULT", { tabId: null, expectedUsername: esperado, confirmAccount: false, draft: { file: lista[i].arquivo, link: d.link.trim(), buttonText: d.textoBotao.trim() || "Ver mais", style: estiloSticker(d), mention: d.mencao ? { username: d.mencao, ...estiloMencao(d) } : null } }, 90_000);
        if (!prep?.ok) throw Error(prep?.note || "Não foi possível preparar o Story " + (i + 1) + ".");
        d.seq.msg = `Publicando ${i + 1} de ${lista.length}.`; render();
        const pub = await pedirCompanion("ESTUDIO_STORY_PUBLICAR", "ESTUDIO_STORY_PUBLICAR_RESULT", { draftId: prep.draftId, confirmAccount: false }, 110_000);
        if (pub?.uncertain) throw Error("O Instagram não confirmou o Story " + (i + 1) + ". Confira o perfil antes de repetir; a sequência parou.");
        if (pub?.published !== true) throw Error(pub?.note || "O Instagram não confirmou o Story " + (i + 1) + ".");
        d.seq.feitos = i + 1;
        if (i < lista.length - 1) { const s = 20 + Math.round(Math.random() * 25); d.seq.msg = `Story ${i + 1} publicado. Próximo em ${s} s.`; render(); await new Promise((ok) => setTimeout(ok, s * 1000)); }
      }
      d.seq.msg = `${lista.length} Stories publicados em @${esperado}.`; aviso(d.seq.msg);
    } catch (e) { d.seq.erro = e.message; aviso(e.message, true); }
    d.seq.rodando = false; render(); return;
  }
  if (a === "storyPreparar") {
    const d = S.storyLink;
    const ownerPreparacao=chaveStory();
    if (!S.storyLink.extensaoInstalada) return aviso("Instale o Companion e recarregue esta página.", true);
    if (!d.arquivo) return aviso("Escolha uma imagem JPEG ou vídeo MP4 para o Story.", true);
    if (!/^https:\/\/\S+$/i.test(d.link || "")) return aviso("O link do sticker precisa começar com https://.", true);
    if (!d.textoBotao?.trim() || d.textoBotao.trim().length > 30) return aviso("Informe um texto de sticker com até 30 caracteres.", true);
    return comBotao(el, async () => {
      await testarConexaoStory();
      if(chaveStory()!==ownerPreparacao||S.storyLink!==d)throw Error('A conta mudou durante a preparação. Abra o rascunho na conta correta.');
      const esperado=usuarioDoStory(d,contaDe("instagram")?.usuario), noCofre=contaNoCofre(d,esperado);
      if(!noCofre){
        if(!d.instagramTabId) throw Error("Selecione a aba do Instagram no teste de conexão.");
        if(!d.diagnostico?.abas?.find(a=>a.id===d.instagramTabId)?.username && !d.confirmarConta) throw Error("Confirme a conta aberta no Instagram antes de preparar.");
      }
      const requestId = globalThis.crypto?.randomUUID?.() || `story-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const resultado = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          window.removeEventListener("message", receber);
          reject(new Error("O Companion não respondeu. Confirme que a extensão está instalada e tente novamente."));
        }, 90_000);
        function receber(event) {
          if (event.source !== window || event.origin !== location.origin || event.data?.tipo !== "ESTUDIO_STORY_PREPARAR_RESULT" || event.data?.requestId !== requestId) return;
          clearTimeout(timeout);
          window.removeEventListener("message", receber);
          resolve(event.data.resultado);
        }
        window.addEventListener("message", receber);
        window.postMessage({
          tipo: "ESTUDIO_STORY_PREPARAR",
          requestId,
          tabId:noCofre?null:d.instagramTabId,expectedUsername:esperado,confirmAccount:!!d.confirmarConta,
          draft: { file: d.arquivo, link: d.link.trim(), buttonText: d.textoBotao.trim() || "Ver mais", style:estiloSticker(d),mention:d.mencao?{username:d.mencao,...estiloMencao(d)}:null },
        }, location.origin);
      });
      if(chaveStory()!==ownerPreparacao||S.storyLink!==d)throw Error('A conta mudou. A mídia não foi publicada; confira a preparação na aba do Instagram.');
      if (!resultado?.ok) {
        if(/botão Criar|opção Story|ferramenta Figurinhas|figurinha de link/i.test(resultado?.note||"")){d.editorIndisponivel=true;render();}
        throw new Error(resultado?.note || "Não foi possível preparar o Story.");
      }
      S.storyLink.aguardandoPublicacao = true;
      S.storyLink.publicacaoIndefinida = false;
      S.storyLink.publicado = false;
      S.storyLink.draftId=resultado.draftId; S.storyLink.instagramTabId=noCofre?null:resultado.tabId;S.storyLink.ajustesManuais=!!resultado.ajustesManuais;S.storyLink.estiloConfirmado=false;S.storyLink.contaCofre=noCofre?esperado:"";
      salvarStoryPublicationState();
      render();
      aviso(resultado.note || (noCofre?`Story pronto na conta @${esperado} pelo cofre. Confirme para publicar, sem aba do Instagram.`:"Rascunho preparado. Confira o Instagram antes de publicar."));
    });
  }
  if (a === "storyPublicar") {
    if (!S.storyLink.aguardandoPublicacao || S.storyLink.publicacaoIndefinida || S.storyLink.publicado) return aviso("Prepare um rascunho novo antes de publicar.", true);
    if(S.storyLink.ajustesManuais && !S.storyLink.estiloConfirmado) return aviso("Confira os ajustes no Instagram e marque a confirmação.",true);
    return comBotao(el, async () => {
      const requestId = globalThis.crypto?.randomUUID?.() || `publish-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const resultado = await new Promise((resolve) => {
        const timeout = setTimeout(() => {
          window.removeEventListener("message", receber);
          resolve({ ok: false, published: false, uncertain: true, note: "O Companion não confirmou o resultado. Confira seu perfil antes de tentar novamente; não publique outra vez enquanto não verificar." });
        }, 110_000);
        function receber(event) {
          if (event.source !== window || event.origin !== location.origin || event.data?.tipo !== "ESTUDIO_STORY_PUBLICAR_RESULT" || event.data?.requestId !== requestId) return;
          clearTimeout(timeout);
          window.removeEventListener("message", receber);
          resolve(event.data.resultado);
        }
        window.addEventListener("message", receber);
        window.postMessage({ tipo: "ESTUDIO_STORY_PUBLICAR", requestId,draftId:S.storyLink.draftId,confirmAccount:!!S.storyLink.confirmarConta }, location.origin);
      });
      if (resultado?.published === true) {
        S.storyLink.aguardandoPublicacao = false;
        S.storyLink.publicado = true; S.storyLink.publicadoEm = usuarioDoStory(S.storyLink, contaDe("instagram")?.usuario);
        S.storyLink.linkVerificado = resultado.linkVerified === true;
        S.storyLink.mencaoVerificada = resultado.mentionVerified === true;
        S.storyLink.mediaId = resultado.mediaId || null;
        salvarStoryPublicationState();
        render();
        aviso(resultado.note || "O Instagram confirmou a publicação do Story.");
        iniciarReplicasStory();
        return;
      }
      if (resultado?.uncertain) {
        S.storyLink.aguardandoPublicacao = false;
        S.storyLink.publicacaoIndefinida = true;
        salvarStoryPublicationState();
        render();
        aviso(resultado.note || "O Instagram não confirmou. Confira seu perfil antes de tentar novamente.", true);
        return;
      }
      throw new Error(resultado?.note || "O Instagram não confirmou a publicação.");
    });
  }
  if (a === "autoExcluir") {
    const id = el.dataset.id;
    if (S.confirmaAuto !== id) { S.confirmaAuto = id; render(); setTimeout(() => { if (S.confirmaAuto === id) { S.confirmaAuto = null; render(); } }, 4000); return; }
    return comBotao(el, async () => {
      await api(`automacoes/${id}`, { metodo: "DELETE" });
      S.autos = S.autos.filter((x) => x.id !== id); S.confirmaAuto = null; render(); aviso("Resposta automática excluída. O post continua no ar.");
      await carregar();
    });
  }
});

function lerNovaAuto() {
  const f = S.novaAuto;
  if (!f) return;
  if ($("#nPal")) f.palavra = $("#nPal").value.trim();
  if ($("#nMsg")) f.mensagem = $("#nMsg").value;
  if ($("#nMsgSeguir")) f.mensagemSeguir = $("#nMsgSeguir").value;
  if ($("#nBotSeguir")) f.textoBotaoSeguir = $("#nBotSeguir").value;
  if ($("#nLink")) f.link = $("#nLink").value.trim();
  if ($("#nBot")) f.textoBotao = $("#nBot").value;
  if ($("#nPost")) f.postId = $("#nPost").value;
  if ($("#nSeg")) f.exigirSeguir = $("#nSeg").checked;
  if (f.tipo === "mencao") f.palavra = "";
  if (f.tipo !== "post") f.postId = "";
}

async function salvarGrade(grade) {
  try { S.estado = await api("ajustes", { metodo: "POST", corpo: { grade } }); render(); }
  catch (e) { aviso(e.message, true); }
}

document.addEventListener("change", async (ev) => {
  if(ev.target.id==="aQualquer"){const input=$("#aPal");if(input)input.disabled=ev.target.checked;return;}
  if(ev.target.id==="integracaoAtiva") { const [i,c]=ev.target.value.split("/"); await trocarContexto(i,c); return; }
  const t = ev.target;
  if(t.id==="stAbaInstagram") { S.storyLink.instagramTabId=Number(t.value)||null;S.storyLink.confirmarConta=false;render();return; }
  if(t.id==="stConfirmarConta") { S.storyLink.confirmarConta=t.checked;return; }
  if(t.id==="stConfirmarAjustes") { S.storyLink.estiloConfirmado=t.checked;salvarStoryPublicationState();render();return; }
  if(t.id==="stModoAgora" || t.id==="stModoAgendar") { S.storyLink.modoEnvio=t.value;salvarStoryPublicationState();render();return; }
  if(t.id==="stAgendarEm") { S.storyLink.quando=t.value;salvarStoryPublicationState();render();return; }
  if(t.id==="stRepetir23h") {S.storyLink.repetir23h=t.checked;salvarStoryPublicationState();render();return;}
  if(t.id==="stContaAlvo") {S.storyLink.contaAlvo=t.value;S.storyLink.diagnostico=null;S.storyLink.instagramTabId=null;render();return;}
  if(t.id==="stCampanha") {S.storyLink.campanhaId=t.value;S.storyLink.campanhaNome=S.storyLink.campanhasStory?.find(c=>c.id===t.value)?.nome||'';salvarStoryPublicationState();render();return;}
  if (t.id === "npArquivos") { await escolherArquivosNp(); return; }
  if(t.hasAttribute('data-np-meta-limpar') || t.hasAttribute('data-np-meta-aparelho')) {
    const i=Number(t.dataset.npMetaLimpar ?? t.dataset.npMetaAparelho),it=S.novaPub?.itens[i];
    if(!it || it.enviado || S.novaPub.publicando)return;
    lerNpCampos();
    it.metadados={limpar:document.getElementById('npMetaLimpar'+i).checked,aparelho:document.getElementById('npMetaAparelho'+i).value};
    S.novaPub.revisao=null;render();return;
  }
  if (t.classList.contains("hora-add") && t.value) {
    const dia = Number(t.dataset.dia);
    if (S.estado.grade.some((s) => s.dia === dia && s.hora === t.value)) return aviso("Esse horário já está na grade.");
    return salvarGrade([...S.estado.grade, { dia, hora: t.value }]);
  }
  if (t.id === "filtroPasta") { S.filtroPasta = t.value; render(); return; }
  if (t.id === "npCapaArquivo") return escolherCapaNp();
  if (t.dataset?.npFila) {
    const np = S.novaPub; if (!np) return;
    const antes = normalizarFila(np.fila).ordem; lerNpCampos();
    if (normalizarFila(np.fila).ordem !== antes) reordenarNp();
    np.revisao = null; render(); return;
  }
  if(t.matches?.("[data-np-audio]")){lerNpCampos();const np=S.novaPub,it=np?.itens[Number(t.dataset.npAudio)];if(it&&!it.enviado&&["","br","musica","outro"].includes(t.value)){it.audioPublico=t.value;np.audioCiente=false;np.revisao=null;}render();return;}
  if (t.id === "npAudio") { lerNpCampos(); render(); return; }
  if (t.id === "clnLigado") return salvarClonador({ ligado: t.checked });
  if (t.id === "clnAtraso") { const min = Math.min(120, Math.max(0, Math.round(Number(t.value) || 0))); return salvarClonador({ atrasoMin: min, atrasoMaxMin: Math.max(min, Number(S.clonador?.atrasoMaxMin) || min) }); }
  if (t.id === "clnAtrasoMax") return salvarClonador({ atrasoMaxMin: Math.min(240, Math.max(Number(S.clonador?.atrasoMin) || 0, Math.round(Number(t.value) || 0))) });
  if (t.classList.contains("cln-dest")) {
    if (t.checked) { const idAtual = lerLocal(chaveMae()), outra = (S.maes || []).find((m) => m.integracao + "/" + m.conta !== idAtual && (m.destinos || []).some((d) => d.integracao === t.dataset.i && d.conta === t.dataset.c)); if (outra) { t.checked = false; return aviso("Essa conta já é filha da " + outra.rotulo + ". Tire-a de lá antes.", true); } }
    const resto = (S.clonador?.destinos || []).filter((d) => !(d.integracao === t.dataset.i && d.conta === t.dataset.c));
    return salvarClonador({ destinos: t.checked ? [...resto, { integracao: t.dataset.i, conta: t.dataset.c }] : resto });
  }
  if (t.id === "ajFuso") { try { S.estado = await api("ajustes", { metodo: "POST", corpo: { fuso: t.value } }); render(); aviso("Fuso salvo."); } catch (e) { aviso(e.message, true); } return; }
  if (t.id === "mCor") { $("#mCorT").value = t.value; document.documentElement.style.setProperty("--marca", t.value); return; }
  if (t.id === "cSoSem") { S.cSoSem = t.checked; render(); return; }
  if (t.dataset.seguir) {
    const id = t.dataset.seguir, ligar = t.checked;
    t.disabled = true;
    try {
      const { automacao } = await api(`automacoes/${id}`, { metodo: "PATCH", corpo: { exigirSeguir: ligar } });
      S.autos = S.autos.map((x) => (x.id === id ? automacao : x));
      aviso(ligar ? "Agora só recebe quem segue o perfil." : "Agora todo mundo que comentar recebe.");
    } catch (e) { aviso(e.message, true); }
    render(); return;
  }
  if (t.id === "nSeg") { lerNovaAuto(); render(); return; }
  if (t.id === "stExtrasInput" && t.files?.length) {
    const d = S.storyLink, owner = chaveStory(); d.extras ||= [];
    for (const f of [...t.files]) {
      if (d.extras.length >= 9) { aviso("Máximo de 10 Stories por sequência.", true); break; }
      const video = f.type === "video/mp4";
      if (!video && f.type !== "image/jpeg") { aviso(f.name + ": use JPEG ou MP4.", true); continue; }
      if (f.size > (video ? 30 : 10) * 1024 * 1024) { aviso(f.name + ": arquivo grande demais.", true); continue; }
      try {
        let m;
        if (video) m = await new Promise((ok, no) => { const v = document.createElement("video"), u = URL.createObjectURL(f); v.preload = "metadata"; v.onloadedmetadata = () => { ok({ width: v.videoWidth, height: v.videoHeight, duration: v.duration }); URL.revokeObjectURL(u); }; v.onerror = () => { URL.revokeObjectURL(u); no(Error("Vídeo inválido.")); }; v.src = u; });
        else { const b = await createImageBitmap(f); m = { width: b.width, height: b.height }; b.close(); }
        if (Math.abs(m.width / m.height - 9 / 16) > 0.005) { aviso(f.name + ": precisa estar em 9:16.", true); continue; }
        if (video && (!(m.duration > 0) || m.duration > 60)) { aviso(f.name + ": o vídeo deve ter até 60 s.", true); continue; }
      } catch { aviso(f.name + ": não consegui ler.", true); continue; }
      if (chaveStory() !== owner || S.storyLink !== d) return;
      d.extras.push({ arquivo: f, tipoMidia: video ? "video" : "image", nome: f.name, preview: URL.createObjectURL(f) });
    }
    t.value = ""; render(); return;
  }
  if (t.id === "stArquivoInput" && t.files && t.files[0]) {
    const f = t.files[0];
    const owner=chaveStory(),destino=S.storyLink;
    const video=f.type==='video/mp4';
    if (!video&&f.type!=="image/jpeg") { aviso("Escolha uma imagem JPEG ou vídeo MP4.", true); t.value = ""; return; }
    if (f.size > (video?30:10) * 1024 * 1024) { aviso(video?"O vídeo precisa ter até 30 MB.":"A imagem precisa ter até 10 MB.", true); t.value = ""; return; }
    let medidas;
    try {if(video){medidas=await new Promise((resolve,reject)=>{const v=document.createElement('video'),url=URL.createObjectURL(f);v.preload='metadata';v.onloadedmetadata=()=>{resolve({width:v.videoWidth,height:v.videoHeight,duration:v.duration});URL.revokeObjectURL(url);};v.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Vídeo inválido.'));};v.src=url;});}else {const bitmap=await createImageBitmap(f);medidas={width:bitmap.width,height:bitmap.height};bitmap.close();}}
    catch { aviso("Não foi possível ler esta mídia.", true); t.value = ""; return; }
    const proporcaoValida = Math.abs(medidas.width / medidas.height - 9 / 16) <= 0.005;
    if(chaveStory()!==owner||S.storyLink!==destino)return;
    if (!proporcaoValida) { aviso("A mídia precisa estar na proporção 9:16.", true); t.value = ""; return; }
    if(video&&(!Number.isFinite(medidas.duration)||medidas.duration<=0||medidas.duration>60)){aviso('O vídeo deve ter até 60 segundos.',true);t.value='';return;}
    S.storyLink.tipoMidia = video?"video":"image";
    S.storyLink.arquivo = f;
    procurarBotao(destino,{linkSalvo:lerLocal(chaveMeuLink())||'',repintar:()=>{if(S.storyLink===destino&&S.aba==="storylink")render();}});
    if(video){if(destino.midiaPreview?.startsWith('blob:'))URL.revokeObjectURL(destino.midiaPreview);destino.midiaPreview=URL.createObjectURL(f);render();return;}
    const leitor = new FileReader();
    leitor.onload = (e) => {if(chaveStory()!==owner||S.storyLink!==destino)return;destino.midiaPreview = e.target.result; render();};
    leitor.readAsDataURL(f);
    return;
  }
  if (!S.ed) return;
  if (t.id === "edIg" || t.id === "edTt" || t.id === "edYt") {
    S.ed.redes = { instagram: $("#edIg").checked, tiktok: $("#edTt").checked,youtube:$("#edYt")?.checked===true };
    await salvarAgora(); abrirEditor(S.ed.id); return;
  }
  if (t.id === "edStory") {
    // Story: só Instagram e sem "comentou a palavra" (Story não tem comentário)
    S.ed.story = t.checked;
    if (t.checked) { S.ed.redes = { instagram: true, tiktok: false }; S.ed.automacao.ativa = false; }
    await salvarAgora(); abrirEditor(S.ed.id); return;
  }
  if(t.id?.startsWith("edYt")||t.id?.startsWith("edIg")||t.id?.startsWith("edTt_")){lerOpcoesPlataformas(S.ed,document,"ed");await salvarAgora();return;}
  if (t.id === "edMesma") {
    if (t.checked) S.ed.legenda.tiktok = S.ed.legenda.instagram;
    else S.ed.legenda.tiktok = S.ed.legenda.instagram + " ";
    await salvarAgora(); render(); return;
  }
  if (t.id === "edAuto") {
    S.ed.automacao.ativa = t.checked;
    if (t.checked && !S.ed.automacao.palavra) {
      const achou = S.ed.legenda.instagram.match(/coment[ae]\s+["“]?([A-ZÁ-Ú0-9]{3,20})["”]?/i);
      if (achou) S.ed.automacao.palavra = achou[1].toUpperCase();
    }
    await salvarAgora(); render(); return;
  }
  if (t.id === "edSeguir") {
    const ligar = t.checked, idAuto = S.ed.automacao.automacaoId;
    t.disabled = true;
    try {
      if (idAuto) {
        // já está rodando no Instagram: muda direto na resposta automática
        await api(`automacoes/${idAuto}`, { metodo: "PATCH", corpo: { exigirSeguir: ligar } });
        S.autos = null;
        const { itens } = await api("itens");
        S.itens = itens; const novo = item(S.ed.id); if (novo) S.ed = structuredClone(novo);
      } else { S.ed.automacao.exigirSeguir = ligar; await salvarAgora(); }
      aviso(ligar ? "Agora só recebe quem segue o perfil." : "Agora todo mundo que comentar recebe.");
    } catch (e) { aviso(e.message, true); }
    render(); return;
  }
  if (t.id === "edQuando") { S.ed.quando = t.value || null; agendarSalvar(); }
});

document.addEventListener("input", (ev) => {
  if (ev.target.dataset?.replicaMencao) { // menção de cada conta filha (sem redesenhar a tela enquanto digita)
    const j = S.storyReplicas?.itens.find((x) => x.id === ev.target.dataset.replicaMencao);
    if (j) { j.mencao = ev.target.value.trim().replace(/^@/, "").toLowerCase(); ev.target.setAttribute("aria-invalid", String(!mencaoReplicaValida(j.mencao))); }
    return;
  }
  const t = ev.target;
  if (t.id === "cTexto") { S.cRespTexto = t.value; pintarContResp(); return; }
  if (t.id === "dmTexto") {
    S.dmTexto = t.value; t.style.height="auto"; t.style.height=Math.min(t.scrollHeight,112)+"px";
    const enviar = document.querySelector('[data-acao="dmEnviar"]');
    if (enviar) enviar.disabled = !String(t.value).trim() && !S.dmMidia && !S.dmAudio?.blob;
    return;
  }
  if (t.id === "dmBusca") { S.dmBusca=t.value; const pos=t.selectionStart; render(); const input=document.querySelector("#dmBusca"); input?.focus(); try { input?.setSelectionRange(pos,pos); } catch {} return; }
  if (S.novaAuto && ["nPal", "nMsg", "nMsgSeguir", "nBotSeguir", "nLink", "nBot", "nPost"].includes(t.id)) {
    lerNovaAuto();
    if (t.id === "nMsg") S.novaBaseMensagem = t.value;
    const msgOuts = document.querySelectorAll(".msg-out p");
    const entrega = [...msgOuts].at(-1);
    if (entrega) entrega.textContent = textoPreview({ mensagem: S.novaAuto.mensagem, link: S.novaAuto.link, textoBotao: S.novaAuto.textoBotao });
    const gate = document.querySelector(".msg-gate-request p");
    if (gate) gate.textContent = S.novaAuto.mensagemSeguir || "Pra eu te mandar, é só seguir o perfil e tocar no botão aqui embaixo.";
    const gateBtn = document.querySelector(".msg-gate-request .msg-btn-gate");
    if (gateBtn) gateBtn.textContent = S.novaAuto.textoBotaoSeguir || "Já sigo";
    let linkBtn = document.querySelector(".msg-btn-link");
    if (S.novaAuto.link && S.novaAuto.textoBotao) {
      if (!linkBtn) {
        linkBtn = document.createElement("a");
        linkBtn.className = "msg-btn-link";
        linkBtn.target = "_blank";
        linkBtn.rel = "noopener";
        document.querySelector(".msg-out")?.appendChild(linkBtn);
      }
      linkBtn.href = S.novaAuto.link;
      linkBtn.textContent = S.novaAuto.textoBotao;
    } else if (linkBtn) {
      linkBtn.remove();
    }
    const msgIn = document.querySelector(".msg-in p");
    if (msgIn) msgIn.textContent = S.novaAuto.palavra || "QUERO";
    const postComent = document.querySelector(".ig-post-comentario i");
    if (postComent) postComent.textContent = `"${S.novaAuto.palavra || "QUERO"}"`;
    const storyBadge = document.querySelector(".ig-story-badge");
    if (storyBadge) storyBadge.textContent = `Manda ${S.novaAuto.palavra || "QUERO"} no direct`;
    const storyResp = document.querySelector(".ig-story-resposta b");
    if (storyResp) storyResp.textContent = S.novaAuto.palavra || "QUERO";
    return;
  }
  if (t.id === "stLink" || t.id === "stTextoBotao") {
    if (t.id === "stLink") { S.storyLink.link = t.value.trim(); if(/^https:\/\/[^\s/]+\.[^\s]+$/i.test(S.storyLink.link))gravarLocal(chaveMeuLink(),S.storyLink.link); }
    else S.storyLink.textoBotao = t.value;
    const preparar = document.querySelector('[data-acao="storyPreparar"]');
    if (preparar) {
      preparar.disabled = !podePrepararStory(S.storyLink);
      preparar.title = preparar.disabled ? "Instale a extensão, escolha uma imagem e informe um link HTTPS" : "Preparar o rascunho no Instagram";
    }
    const textoPreview = document.querySelector(".story-sticker-overlay span");
    if (textoPreview && t.id === "stTextoBotao") textoPreview.textContent = S.storyLink.textoBotao || "Ver mais";
    return;
  }
  if (S.novaPubAberta && (t.id?.startsWith("np") || t.hasAttribute("data-np-leg"))) { lerNpCampos(); S.novaPub.revisao=null;const resumo=document.getElementById("npAgendaPreview");if(resumo)resumo.innerHTML=vResumoAgenda(S.novaPub,esc);const confirmar=document.querySelector('[data-acao="npConfirmarEnvio"]');if(confirmar){confirmar.dataset.acao="npPublicar";confirmar.textContent="Revisar envio";} const botao=document.querySelector('[data-acao="npPublicar"]'); if(botao) botao.disabled = S.novaPub.publicando || !S.novaPub.itens.some(i=>!i.enviado) || (S.novaPub.modo === "agendar" && !S.novaPub.comecarEm) || !Object.values(S.novaPub.redes).some(Boolean); return; }
  if (!S.ed) return;
  if(t.id==="edYtDescricao"){S.ed.legenda.youtube=t.value;agendarSalvar();return;}
  if(t.id?.startsWith("edYt")||t.id?.startsWith("edIg")||t.id?.startsWith("edTt")){lerOpcoesPlataformas(S.ed,document,"ed");agendarSalvar();return;}
  if (t.id === "edTitulo") { S.ed.titulo = t.value; agendarSalvar(); return; }
  if (t.id === "edLeg") {
    if (S.legRede === "tiktok") S.ed.legenda.tiktok = t.value;
    else {
      const mesma = S.ed.legenda.tiktok === S.ed.legenda.instagram;
      S.ed.legenda.instagram = t.value;
      if (mesma) S.ed.legenda.tiktok = t.value;
    }
    pintarParcial(); agendarSalvar(); return;
  }
  if (t.id === "edCom") { S.ed.primeiroComentario = t.value; agendarSalvar(); return; }
  if (t.id === "edPalavra") { S.ed.automacao.palavra = t.value.trim(); pintarParcial(); agendarSalvar(); return; }
  if (t.id === "edMsg") { S.ed.automacao.mensagem = t.value; pintarParcial(); pintarMsgCont(); agendarSalvar(); return; }
  if (t.id === "edLink") { S.ed.automacao.link = t.value.trim(); pintarParcial(); pintarMsgCont(); agendarSalvar(); return; }
  if (t.id === "edBotao") { S.ed.automacao.textoBotao = t.value; agendarSalvar(); }
});

document.addEventListener("error", (ev) => {
  if (ev.target.matches?.(".modal-post-midia video")) { const lado=ev.target.parentElement; if(!lado.querySelector(".midia-erro")) lado.insertAdjacentHTML("beforeend", '<p class="midia-erro" role="alert">Não foi possível carregar o vídeo. Atualize as publicações e tente novamente no Estúdio.</p>'); }
}, true);

document.addEventListener("submit", async (ev) => {
  if (ev.target.dataset.form !== "pautaAdd") return;
  ev.preventDefault();
  const titulo = $("#pNova").value.trim();
  if (!titulo) return aviso("Escreva a ideia antes de anotar.", true);
  const btn = ev.target.querySelector("button");
  await comBotao(btn, async () => {
    const r = await api("pauta", { metodo: "POST", corpo: { titulo, formato: $("#pFmt").value } });
    if (r.repetidas.length) aviso("Essa ideia já está na pauta.");
    else aviso("Ideia anotada.");
    await carregarPauta(); $("#pNova")?.focus();
  });
});

document.addEventListener("change", (ev) => {
  if (ev.target.id !== "dmArquivo") return;
  const arquivo = ev.target.files?.[0];
  ev.target.value = "";
  receberMidiaDm(arquivo);
});

document.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && ev.target.id === "ajChave") { ev.preventDefault(); document.querySelector('[data-acao="salvarChave"]')?.click(); }
  if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches('.story-dropzone[role="button"]')) { ev.preventDefault(); ev.target.click(); return; }
  if (ev.key === "Enter" && !ev.shiftKey && ev.target.id === "dmTexto") { ev.preventDefault(); document.querySelector('[data-acao="dmEnviar"]')?.click(); }
  if (ev.key === "Enter" && ev.target.id === "ftBusca") { ev.preventDefault(); document.querySelector('[data-acao="ftBuscar"]')?.click(); }
});

// ---------- arrastar: posts pro calendário, arquivos pra reordenar ----------
document.addEventListener("dragstart", (ev) => {
  const p = ev.target.closest?.("[data-arrasta]");
  const arq = ev.target.closest?.("[data-arq].arq");
  if (p) { document.querySelector("#arrastarLixeira").hidden=false; S.arrastando = { tipo: "post", id: p.dataset.arrasta }; p.classList.add("arrastando"); ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", p.dataset.arrasta); }
  else if (arq) { S.arrastando = { tipo: "arq", arq: arq.dataset.arq }; ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", arq.dataset.arq); }
});
document.addEventListener("dragend", () => {
  S.arrastando = null;
  document.querySelector("#arrastarLixeira").hidden=true;
  document.querySelectorAll(".arrastando,.alvo").forEach((x) => x.classList.remove("arrastando", "alvo"));
});
document.addEventListener("dragover", (ev) => {
  if (!S.arrastando) return;
  const alvo = S.arrastando.tipo === "post" ? ev.target.closest("[data-solta],[data-solta-dia],[data-lixeira]") : ev.target.closest(".arq[data-arq]");
  if (!alvo) return;
  ev.preventDefault();
  document.querySelectorAll(".alvo").forEach((x) => x !== alvo && x.classList.remove("alvo"));
  alvo.classList.add("alvo");
});
document.addEventListener("drop", async (ev) => {
  const ar = S.arrastando;
  if (!ar) return;
  ev.preventDefault();
  document.querySelectorAll(".alvo").forEach((x) => x.classList.remove("alvo"));
  if (ar.tipo === "post" && ev.target.closest("[data-lixeira]")) { try { await api("lixeira",{metodo:"POST",corpo:{id:ar.id}}); await carregar(); render(); aviso("Post movido para a lixeira. Você pode restaurá-lo."); } catch(e) { aviso(e.message,true); } document.querySelector("#arrastarLixeira").hidden=true; return; }
  if (ar.tipo === "post") {
    const slot = ev.target.closest("[data-solta]");
    const dia = ev.target.closest("[data-solta-dia]");
    const it = item(ar.id);
    if (!it || (!slot && !dia)) return;
    let quando = slot ? slot.dataset.solta : null;
    if (!quando) {
      const hora = it.quando?.slice(11) || S.estado.grade.find((s) => s.dia === diaDaSemana(dia.dataset.soltaDia))?.hora || "19:00";
      quando = `${dia.dataset.soltaDia}T${hora}`;
    }
    if (quando === it.quando && it.status === "agendado") return;
    if (quando <= somaMinutos(S.estado.agora, 5)) return aviso("Esse horário já passou.", true);
    try {
      const { item: novo, clones } = await api(`itens/${it.id}/agendar`, { metodo: "POST", corpo: { quando } });
      trocarItem(novo); render(); aplicarMarca(); aviso(`Agendado pra ${quandoLegivel(novo.quando)}.`); avisoClones(clones);
    } catch (e) {
      aviso(e.message, true);
      if (e.conferencia) abrirEditor(it.id);
    }
    return;
  }
  if (ar.tipo === "arq" && S.ed) {
    const alvo = ev.target.closest(".arq[data-arq]");
    if (!alvo || alvo.dataset.arq === ar.arq) return;
    const ordem = S.ed.midias.map((m) => m.arquivo).filter((x) => x !== ar.arq);
    ordem.splice(ordem.indexOf(alvo.dataset.arq), 0, ar.arq);
    try {
      const { item: novo } = await api(`itens/${S.ed.id}/ordem`, { metodo: "POST", corpo: { ordem } });
      trocarItem(novo); abrirEditor(novo.id);
    } catch (e) { aviso(e.message, true); }
  }
});

// escolher qual post vai num horário livre
function abrirEscolha(quando, prontos) {
  const d = document.createElement("dialog");
  d.innerHTML = `<div class="dlg-c"><h2>${esc(quandoLegivel(quando))}</h2><p style="margin:0;color:var(--texto-2)">Qual post sai nesse horário?</p>
    <div style="display:flex;flex-direction:column;gap:6px;max-height:50vh;overflow:auto">${prontos.map((p) => cartaoPost(p, { arrastavel: false }).replace('data-acao="abrir"', 'data-escolhe')).join("")}</div>
    <div class="dlg-pe"><button class="btn" data-fecha>Fechar</button></div></div>`;
  document.body.append(d);
  d.showModal();
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", async (ev) => {
    if (ev.target === d || ev.target.closest("[data-fecha]")) return d.close();
    const b = ev.target.closest("[data-escolhe]");
    if (!b) return;
    ev.stopPropagation();
    b.disabled = true;
    try {
      const { item: novo, clones } = await api(`itens/${b.dataset.id}/agendar`, { metodo: "POST", corpo: { quando } });
      trocarItem(novo); d.close(); render(); aplicarMarca(); aviso(`Agendado pra ${quandoLegivel(novo.quando)}.`); avisoClones(clones);
    } catch (e) { b.disabled = false; aviso(e.message, true); }
  });
}

// ---------- tema ----------
// Três temas: "dark" (azul noturno), "foxpriv" (vermelho e preto) e "monobots". Valores antigos (claro/sistema) caem no azul noturno.
function definirTema(t) {
  const efetivo = ["foxpriv", "monobots"].includes(t) ? t : "dark";
  S.tema = efetivo;
  try { localStorage.setItem("estudio-tema-v2", efetivo); } catch {}
  document.documentElement.setAttribute("data-theme", efetivo);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", { foxpriv: "#09090B", monobots: "#000000" }[efetivo] || "#050508");
}

// ---------- começo ----------
// Conta restrita: só Hydra Priv e integrações de pagamento. O servidor também recusa todo o resto.
function aplicarRestrito() {
  document.querySelectorAll("#trocaArea, .privado-voltar").forEach((a) => { a.hidden = true; a.style.display = "none"; a.removeAttribute("href"); });
  document.querySelectorAll(".aba").forEach((b) => { const ok = ["priv-painel", "bio-priv", "remarketing", "clientes", "integracoes", "ajustes"].includes(b.dataset.aba); b.hidden = !ok; b.style.display = ok ? "" : "none"; });
  document.querySelectorAll("[data-admin]").forEach((b) => { b.style.display = "none"; });
  document.querySelectorAll(".nav-grupo").forEach((g) => { const grupo = g.dataset.grupoToggle, tem = [...document.querySelectorAll('.aba[data-grupo="' + grupo + '"]')].some((b) => !b.hidden); g.style.display = tem ? "" : "none"; });
  document.body.classList.add("conta-restrita");
}
function estadoRestrito() {
  S.estado = { agora: new Date().toISOString().replace(/.d+Z$/, ""), fuso: "America/Sao_Paulo", marca: { nome: "Hydra Scale", cor: "#2952E3" }, contas: [], demo: false };
  S.itens = []; S.erroCarregamento = null; if (!S.semanaIni) S.semanaIni = inicioSemana(S.estado.agora.slice(0, 10)); aplicarMarca();
}
async function iniciar() {
  iniciarPwa();
  const sc = new URLSearchParams(location.search);
  if (sc.get("integracao") && sc.get("conta")) { S.integracaoId = sc.get("integracao"); S.contaId = sc.get("conta"); }
  try { definirTema(localStorage.getItem("estudio-tema-v2") || "monobots"); } catch { definirTema("monobots"); }

  const q = new URLSearchParams(location.search);
  // Login: sem Supabase ou já logado, nada muda. Não logado, o gate cobre a tela.
  const estadoLogin = await lerEstadoLogin();
  S.loginUsuario = estadoLogin.logado ? estadoLogin.usuario : null; S.ehAdmin = !!estadoLogin.admin; S.metaLoginLigado = estadoLogin.metaLogin === true;
  if (estadoLogin.logado && (estadoLogin.bloqueio || estadoLogin.manutencao)) {
    tela.innerHTML = ""; document.body.insertAdjacentHTML("beforeend", estadoLogin.bloqueio ? vBloqueio(estadoLogin.bloqueio) : vManutencao(estadoLogin.manutencao));
    document.querySelector("[data-bloqueio=recarregar]")?.addEventListener("click", () => location.reload());
    document.querySelector("[data-bloqueio=sair]")?.addEventListener("click", async () => { try { await fetch("/api/auth/sair", { method: "POST", headers: { "x-estudio": "1" } }); } catch {} location.reload(); });
    return;
  }
  document.querySelectorAll("[data-admin]").forEach((b) => { b.style.display = estadoLogin.admin ? "" : "none"; });  S.restrito=!!estadoLogin.usuario?.restrito;S.modoHot=S.restrito||(estadoLogin.usuario?.modo || estadoLogin.modo)==="hot";document.querySelectorAll("[data-modo-hot]").forEach(b=>b.hidden=!S.modoHot);if(S.restrito)aplicarRestrito();else configurarTrocaArea(false);
  if (estadoLogin.precisaConfigurar || estadoLogin.supabase && !estadoLogin.logado) {
    tela.innerHTML = "";
    document.body.insertAdjacentHTML("beforeend", vLogin());
    montarLogin(iniciar);
    return;
  }
  iniciarPainelVendasPush(api,S.loginUsuario?.id||"local");
  mostrarBoasVindas(S.loginUsuario);
  if(!S.restrito)instalarRankingGeral(api);
  if(q.get("integracaoRetorno")){try{const atualizado=await api("integracoes/atualizar",{metodo:"POST",corpo:{id:q.get("integracaoRetorno")}});const conta=atualizado.integracao?.contas.find(c=>c.rede===q.get("redeRetorno")&&c.ativa);if(conta){S.integracaoId=atualizado.integracao.id;S.contaId=conta.id;}q.delete("redeRetorno");q.delete("integracaoRetorno");q.delete("voltou");history.replaceState(null,"",location.pathname+"#ajustes");}catch(e){aviso(e.message,true);}}
  try {
    await carregarIntegracoes();
    if (S.integracoesErro) throw new Error(S.integracoesErro);
    Object.assign(S.storyLink,lerStoryPublicationState());
    if (S.integracaoId && S.contaId) gravarLocal("estudio-contexto-"+(S.loginUsuario?.id || "local"),S.integracaoId+"/"+S.contaId);
    if (sc.has("integracao")) { sc.delete("integracao");sc.delete("conta");history.replaceState(null,"",location.pathname+(sc.size?"?"+sc:"")+location.hash); }
    if (S.restrito) estadoRestrito(); else await carregar();
  } catch (e) {
    S.erroCarregamento = e.message;
    irPara(location.hash || "#semana");
    return;
  }
  const instagramResultado = q.get("instagram");
  if (instagramResultado) {
    const reason = q.get("reason");
    history.replaceState(null, "", "/#ajustes");
    S.instagramStatus = null;
    await carregarInstagramStatus();
    if (instagramResultado === "connected") aviso("Instagram conectado com Instagram Login.");
    else { S.instagramStatus.error = reason || "authorization"; aviso(instagramLoginErrorMessage(reason), true); }
  }
  if (q.get("voltou")) {
    const rede = q.get("connected");
    history.replaceState(null, "", "/#ajustes");
    try { S.estado = await api("contas", { metodo: "POST" }); } catch (e) { aviso(e.message, true); }
    if (rede) aviso(`${NOME_REDE[rede] || rede} conectado.`);
    else if (q.get("error")) aviso("A conexão não terminou. Tente de novo.", true);
  }
  irPara(location.hash || "#semana");
  if (S.restrito) return;
  if (S.pauta === null) carregarPauta();
  mostrarAvisos(api); setInterval(() => mostrarAvisos(api), 10 * 60_000);
  carregarSaude(); // sem esperar: a tela abre antes e a faixa aparece se alguma conta desconectou
  setInterval(carregarSaude, 30 * 60_000);
  api("sincronizar", { metodo: "POST" }).then(async (r) => { if (r.mudou) { await carregar(); if (!document.activeElement?.closest?.("#editor")) render(); } }).catch(() => {});
}
window.addEventListener("hashchange", () => irPara(location.hash));
// pasta "postar": avisa quando chegou post novo e atualiza a lista
let postarDesde = Date.now();
setInterval(async () => {
  if (!painelLocal(location.hostname) || document.hidden || !S.estado || S.restrito) return;
  try {
    const r = await api(`postar?desde=${postarDesde}`);
    postarDesde = r.agora;
    if (!r.novos.length) return;
    aviso(r.novos.length === 1 ? `Chegou 1 post da pasta postar: “${r.novos[0].titulo}”.` : `Chegaram ${r.novos.length} posts da pasta postar.`);
    await carregar();
    if (S.aba !== "posts" || !document.activeElement?.closest?.("#editor")) render();
  } catch {}
}, 8_000);

// Sincroniza a cada 5 min com a aba visível; ao voltar para ela, na hora se o prazo já passou.
let ultimaSincronia = Date.now();
async function sincronizarVisivel() {
  if (document.hidden || S.restrito || !vencido(ultimaSincronia, INTERVALO_SINCRONIA, Date.now())) return;
  ultimaSincronia = Date.now();
  try {
    const r = await api("sincronizar", { metodo: "POST" });
    if (r.mudou) {
      const id = S.ed?.id;
      await carregar();
      if (S.aba !== "posts" || !document.activeElement?.closest?.("#editor")) {
        if (id && item(id)) S.ed = structuredClone(item(id));
        render();
      }
    }
  } catch {}
}
setInterval(sincronizarVisivel, 30_000);
document.addEventListener("visibilitychange", sincronizarVisivel);
// Conversa aberta: busca só o que mudou (visualizado, entregue, mensagem nova) sem recarregar a tela toda.
setInterval(async () => {
  if (document.hidden || S.aba !== "direct" || S.convParte !== "dms") return;
  const sel = S.dmSel;
  if (!sel || !S.dmConv || S.dmConv.erroTela) return;
  if (!atividade.ativa() || !recuoDm.pronto(sel.conversaId + "/" + sel.accountId)) return;
  if ([...document.querySelectorAll(".dm-fluxo video")].some((v) => !v.paused)) return;
  recuoDm.iniciar();
  try {
    const r = await api(`direct-mensagens?conversa=${encodeURIComponent(sel.conversaId)}&conta=${encodeURIComponent(sel.accountId)}&rede=${encodeURIComponent(sel.rede)}`);
    if (S.dmSel?.conversaId !== sel.conversaId || S.dmSel?.accountId !== sel.accountId || !S.dmConv || S.dmConv.erroTela) return;
    const antes = S.dmConv.mensagens || [];
    const depois = r.mensagens || [];
    const chaveDe = (m) => String(m.platformId || m.id || "");
    const assinatura = (l) => l.map((m) => `${chaveDe(m)}:${m.statusEntrega || ""}`).join("|");
    const antesServidor = antes.filter((m) => !chaveDe(m).startsWith("local-"));
    const novaRecebida = depois.some(m => !m.meu && !antesServidor.some(a => chaveDe(a) === chaveDe(m)));
    const mudou = assinatura(antesServidor) !== assinatura(depois);
    const selosMudaram = S.dmConv.seguindoVoce !== r.seguindoVoce || S.dmConv.voceSegue !== r.voceSegue;
    recuoDm.registrar(mudou || selosMudaram);
    if (!mudou && !selosMudaram) return;
    // mantém as mensagens recém-enviadas que o provedor ainda não devolveu na lista
    const mapa = new Map(antes.map((m) => [chaveDe(m), m]));
    const lista = depois.map((m) => mapa.get(chaveDe(m)) || m);
    const vistos = new Set(lista.map(chaveDe));
    for (const m of antes) if (!vistos.has(chaveDe(m))) lista.push(m);
    lista.sort((a, b) => String(a.quando || "").localeCompare(String(b.quando || "")));
    S.dmConv = { ...S.dmConv, mensagens: lista, participante: r.participante || S.dmConv.participante, seguindoVoce: r.seguindoVoce, voceSegue: r.voceSegue };
    const c = S.dms?.conversas?.find((x) => x.id === sel.conversaId && x.accountId === sel.accountId);
    if (c && depois.length && assinatura(depois) !== assinatura(antesServidor)) { const u = depois.at(-1); c.ultima = u.texto || (u.anexos?.some((a) => a.tipo === "audio") ? "Mensagem de áudio" : "Anexo"); c.ultimaMinha = u.meu; c.statusEntrega = u.meu ? u.statusEntrega || null : null; c.naoLida = false; c.nNaoLidas = 0; }
    render();
    if (novaRecebida) registrarLeituraDm(sel);
  } catch { recuoDm.registrar(false); }
}, 15_000);
async function checarExtensaoCompanion() {
  const resultado=await detectarCompanion();
  Object.assign(S.storyLink,{extensaoInstalada:resultado.instalada,extensaoVersao:resultado.versao});
  return resultado;
}
window.addEventListener("message", (ev) => {
  if (ev.source===window && ev.origin===location.origin && ev.data?.tipo === "ESTUDIO_COMPANION_PONG") {
    S.storyLink.extensaoInstalada = true;
    S.storyLink.extensaoVersao=ev.data.versao;
    if (S.aba === "storylink") render();
  }
});
window.addEventListener("estudio-companion-ready", () => {
  checarExtensaoCompanion().then(()=>carregarCofreStory()).then(()=>{if(S.aba==="storylink" && S.estado)render();});
});

instalarLixeiraToque(async id=>{try{await api("lixeira",{metodo:"POST",corpo:{id}});await carregar();render();aviso("Post movido para a lixeira. Você pode restaurá-lo.");}catch(e){aviso(e.message,true);}});
new ResizeObserver(()=>document.documentElement.style.setProperty("--dm-topo-altura",`${document.querySelector(".topo").getBoundingClientRect().height}px`)).observe(document.querySelector(".topo"));

document.addEventListener("error", event => {
  const previa = event.target;
  if (previa?.matches?.('.dm-previa-video,.dm-previa-imagem')) {
    previa.hidden = true;
    previa.closest('.dm-previa-media')?.classList.add('falhou');
    ativarEmbedReel(previa);
    return;
  }
  const video = event.target;
  if (video?.matches?.(".dm-video")) { video.hidden = true; video.closest(".dm-anexo-video")?.classList.add("falhou"); return; }
  if (video?.tagName !== "VIDEO" || !video.dataset.mediaFallback || video.dataset.mediaRetry) return;
  video.dataset.mediaRetry = "1"; video.src = video.dataset.mediaFallback; video.load();
}, true);


let criadorChave=null,criadorBuscando=null;
async function carregarCriadorTikTok(forcar=false){
 const c=contaDe("tiktok"),destino=S.novaPubAberta?S.novaPub:S.ed;if(!c||!destino)return;
 const tipo=S.novaPubAberta?(destino.itens.some(i=>i.tipoMidia==="video")?"video":"photo"):(destino.midias?.some(m=>m.tipo==="video")?"video":"photo");
 const key=S.integracaoId+"/"+c.id+"/"+tipo;if(criadorBuscando===key||!forcar&&criadorChave===key&&S.criadorTikTok)return;
 criadorChave=key;criadorBuscando=key;S.criadorTikTok=null;if(S.novaPubAberta)destino.criadorTikTok=null;
 let info;try{info=await api("tiktok-criador?tipo="+tipo);}catch(e){info={erro:e.message};}
 finally{if(criadorBuscando===key)criadorBuscando=null;}
 if(contaDe("tiktok")?.id!==c.id || (S.novaPubAberta?S.novaPub:S.ed)!==destino)return;
 if(S.novaPubAberta)lerNpCampos();S.criadorTikTok=info;if(S.novaPubAberta)destino.criadorTikTok=info;render();
}

document.addEventListener("change",ev=>{if(ev.target.id==="clnComentarioAtivo"){salvarClonador({comentarioAtivo:ev.target.checked});return;}if(ev.target.id==="clnComentario"){salvarClonador({comentario:ev.target.value});return;}if(ev.target.id==="clientesTela"){S.clientesTela=ev.target.value;carregarClientes();}if(ev.target.id==="clientesPeriodo"){S.clientesPeriodo=ev.target.value;carregarClientes();}if(ev.target.id==="clientesFiltro"){S.clientesFiltro=ev.target.value;S.clientesPagina=0;render();}});
async function abrirMidiaInterna(url) {
  const contexto=S.integracaoId+"/"+S.contaId;
  const pool=()=>[...(S.feedPub?.posts||[]),...(S.res?.posts||[]),...(S.res?.melhores||[]),...(S.panorama?.videos||[])];
  const norm=u=>String(u||"").replace(/[?#].*$/,"").replace(/\/$/,"");
  let p=pool().find(p=>norm(p.link)===norm(url));
  if(!p) {
    try { const feed=await api("feed-publicado");if(contexto!==S.integracaoId+"/"+S.contaId)return;p=feed.posts.find(p=>norm(p.link)===norm(url));if(p)S.feedPub=feed; }
    catch(e) {aviso(e.message,true);return;}
  }
  if(!p)return aviso("Esta mídia não está disponível para visualização no Estúdio.",true);
  S.postAberto=p;S.postSlide=0;S.postComentarios=false;render();
}
iniciar();
