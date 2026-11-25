import {urlTelegram} from "./bio-telegram-links.mjs";
const t=(s,n)=>String(s||"").trim().slice(0,n);
const link=s=>{if(!s)return"";try{const u=new URL(s);if(u.protocol==="https:"&&!u.username&&!u.password)return u.href;}catch{}throw Error("Use um link HTTPS válido para a entrega do material.");};
const inteiro=(n,min,max)=>{const x=Math.round(Number(n));return Number.isFinite(x)?Math.max(min,Math.min(max,x)):0;};
export const BUMPS_PRONTOS=[
  {id:"ligacao-video",titulo:"Ligação de vídeo comigo",descricao:"Leve uma ligação de vídeo só nossa.",centavos:599},
  {id:"nome-no-corpo",titulo:"Seu nome no meu corpo",descricao:"Eu escrevo o seu nome no meu corpo e mando a foto.",centavos:1990},
  {id:"video-personalizado",titulo:"Vídeo personalizado",descricao:"Um vídeo gravado para você, falando o seu nome.",centavos:2990},
  {id:"audio-nome",titulo:"Áudio com seu nome",descricao:"Um áudio carinhoso, só seu.",centavos:990},
  {id:"pack-fotos",titulo:"Pack de fotos extra",descricao:"Mais 10 fotos exclusivas.",centavos:1490},
];
export const OFERTAS_PADRAO={
  upsell:{ativa:false,titulo:"Quer levar mais tempo de acesso?",texto:"Seu pagamento foi confirmado! Aproveite agora uma condição especial para ficar mais tempo comigo.",desconto:20,botaoId:"plano-semestral"},
  downsell:{ativa:false,titulo:"Espera! Que tal começar mais leve?",texto:"Se o valor pesou, leve o plano mensal agora com um desconto só para você.",desconto:30,botaoId:"plano-mensal"},
};
function ofertaExtra(v,tipo){const p=OFERTAS_PADRAO[tipo],o=v?.[tipo]||{};return{ativa:o.ativa===true,titulo:t(o.titulo,90)||p.titulo,texto:t(o.texto,250)||p.texto,desconto:Math.max(0,Math.min(90,Math.round(Number(o.desconto??p.desconto))||0)),botaoId:t(o.botaoId,64)};}
const TIPOS_ENTREGA=["nenhum","telegram_bot","telegram_grupo","area"],TIPOS_ITEM=["link","texto","video","imagem","telegram"];
const urlHttps=s=>{try{const u=new URL(String(s||""));return u.protocol==="https:"&&!u.username&&!u.password?u.href:"";}catch{return "";}};
export const TITULO_ENTREGA="Obrigado pela compra!";
export const MENSAGENS_ENTREGA={
  nenhum:"Seu pagamento foi confirmado. Muito obrigado pela confiança!",
  telegram_bot:"Pagamento confirmado! Estou te levando agora para o Telegram, onde o seu conteúdo será liberado.",
  telegram_grupo:"Pagamento confirmado! Toque no botão para entrar no grupo VIP. O convite é exclusivo e vale para uma pessoa só.",
  area:"Pagamento confirmado! Guarde o seu usuário e a sua senha e entre na área de membros para acessar todo o conteúdo.",
};
export function normalizarEntregavel(e){
  e=e&&typeof e==="object"?e:{};const itens=[];
  for(const [i,x] of (Array.isArray(e.itens)?e.itens:[]).slice(0,50).entries()){
    const tp=TIPOS_ITEM.includes(x?.tipo)?x.tipo:"link",titulo=t(x?.titulo,80),valor=tp==="texto"?t(x?.valor,4000):tp==="telegram"?urlTelegram(x?.valor):urlHttps(x?.valor);
    if(!titulo||!valor)continue;itens.push({id:/^[a-z0-9-]{1,64}$/i.test(x.id||"")?String(x.id):"item-"+(i+1),tipo:tp,titulo,valor});
  }
  return{tipo:TIPOS_ENTREGA.includes(e.tipo)?e.tipo:"nenhum",titulo:t(e.titulo,90)||TITULO_ENTREGA,texto:t(e.texto,250)||MENSAGENS_ENTREGA[TIPOS_ENTREGA.includes(e.tipo)?e.tipo:"nenhum"],botId:t(e.botId,64),grupoId:t(e.grupoId,40)||"vip",validadeHoras:Math.max(1,Math.min(168,Math.round(Number(e.validadeHoras))||24)),areaTitulo:t(e.areaTitulo,80)||"Área de membros",itens};
}
function normalizarBumps(lista){const vistos=new Set(),saida=[];for(const [i,b] of (Array.isArray(lista)?lista:[]).slice(0,6).entries()){const titulo=t(b?.titulo,60);if(!titulo)continue;let id=/^[a-z0-9-]{1,64}$/i.test(b.id||"")?String(b.id):"bump-"+(i+1);while(vistos.has(id))id+="-x";vistos.add(id);const centavos=inteiro(b.centavos,0,1000000);saida.push({id,titulo,descricao:t(b.descricao,140),centavos,ativo:b.ativo!==false&&centavos>=100});}return saida;}
export function normalizarCrescimento(v={}){const m0=v.midias||{},nunca=!Number(m0.fotos)&&!Number(m0.videos)&&!Number(m0.bloqueados)&&!m0.curtidas,m=nunca?{}:m0,sem=k=>m[k]===undefined||m[k]===null||m[k]==="";return{
  // Contador de conteúdo ligado por padrão, com números iniciais editáveis no Ajustes.
  midias:{ativo:m.ativo!==false,fotos:sem("fotos")?21:inteiro(m.fotos,0,9999999),videos:sem("videos")?17:inteiro(m.videos,0,9999999),bloqueados:sem("bloqueados")?24:inteiro(m.bloqueados,0,9999999),curtidas:sem("curtidas")?"17.5K":t(m.curtidas,8)},
  online:{ativo:v.online?.ativo!==false,mensagem:t(v.online?.mensagem,80)},
  abas:{ativo:v.abas?.ativo!==false,vinculado:v.abas?.vinculado===true,postagens:v.abas?.postagens==null||v.abas.postagens===""?57:inteiro(v.abas.postagens,0,999999),midias:v.abas?.midias==null||v.abas.midias===""?38:inteiro(v.abas.midias,0,999999)},
  bumps:normalizarBumps(v.bumps),
  entregavel:normalizarEntregavel(v.entregavel),
  verificado:{ativo:v.verificado?.ativo===true,confirmo:v.verificado?.confirmo===true},
  provaSocial:{ativa:v.provaSocial?.ativa!==false,anonimos:v.provaSocial?.anonimos!==false,intervalo:Math.max(5,Math.min(120,Math.round(Number(v.provaSocial?.intervalo))||10)),duracao:Math.max(3,Math.min(10,Math.round(Number(v.provaSocial?.duracao))||5))},
  upsell:ofertaExtra(v,"upsell"),
  downsell:ofertaExtra(v,"downsell"),
  contato:{obrigatorio:v.contato?.obrigatorio===true,whatsapp:v.contato?.whatsapp!==false,telegram:v.contato?.telegram!==false,titulo:t(v.contato?.titulo,80)||"Antes de continuar",texto:t(v.contato?.texto,200)||"Deixe seu contato para receber a entrega e as novidades."},
  brinde:{ativo:v.brinde?.ativo===true,titulo:t(v.brinde?.titulo,90)||"Receba um presente exclusivo",descricao:t(v.brinde?.descricao,300)||"Deixe seu nome e escolha como prefere receber.",entrega:["manual","aviso"].includes(v.brinde?.entrega)?v.brinde.entrega:"link",link:link(v.brinde?.link),whatsapp:v.brinde?.whatsapp!==false,telegram:v.brinde?.telegram!==false},
  saida:{ativa:v.saida?.ativa===true,titulo:t(v.saida?.titulo,90)||"Antes de ir, uma oferta para você",texto:t(v.saida?.texto,250)||"Aproveite um desconto especial no seu pacote.",desconto:Math.max(1,Math.min(90,Math.round(Number(v.saida?.desconto)||50))),botaoId:t(v.saida?.botaoId,64),minutos:15,gatilho:["saida","tempo","ambos"].includes(v.saida?.gatilho)?v.saida.gatilho:"saida",atrasoSeg:Math.max(5,Math.min(3600,Math.round(Number(v.saida?.atrasoSeg)||60)))},
  transicao:{ativa:v.transicao?.ativa===true,segundos:Number.isFinite(Number(v.transicao?.segundos))?Math.max(0,Math.min(15,Math.round(Number(v.transicao.segundos)))):5,titulo:t(v.transicao?.titulo,90)||"Seu próximo passo está pronto",texto:t(v.transicao?.texto,250)||"Você será direcionado ao checkout deste plano. Confira o destino antes de continuar."},
  rastreamento:{ativo:v.rastreamento?.ativo!==false,mapaCalor:v.rastreamento?.mapaCalor!==false},
};}
