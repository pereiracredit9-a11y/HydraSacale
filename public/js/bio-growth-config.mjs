const t=(s,n)=>String(s||"").trim().slice(0,n);
const link=s=>{if(!s)return"";try{const u=new URL(s);if(u.protocol==="https:"&&!u.username&&!u.password)return u.href;}catch{}throw Error("Use um link HTTPS válido para a entrega do material.");};
export function normalizarCrescimento(v={}){return{
  brinde:{ativo:v.brinde?.ativo===true,titulo:t(v.brinde?.titulo,90)||"Receba um presente exclusivo",descricao:t(v.brinde?.descricao,300)||"Deixe seu nome e escolha como prefere receber.",entrega:["manual","aviso"].includes(v.brinde?.entrega)?v.brinde.entrega:"link",link:link(v.brinde?.link),whatsapp:v.brinde?.whatsapp!==false,telegram:v.brinde?.telegram!==false},
  saida:{ativa:v.saida?.ativa===true,titulo:t(v.saida?.titulo,90)||"Antes de ir, uma oferta para você",texto:t(v.saida?.texto,250)||"Aproveite um desconto especial no seu pacote.",desconto:Math.max(1,Math.min(70,Math.round(Number(v.saida?.desconto)||50))),botaoId:t(v.saida?.botaoId,64),minutos:15},
  transicao:{ativa:v.transicao?.ativa===true,segundos:Number.isFinite(Number(v.transicao?.segundos))?Math.max(0,Math.min(15,Math.round(Number(v.transicao.segundos)))):5,titulo:t(v.transicao?.titulo,90)||"Seu próximo passo está pronto",texto:t(v.transicao?.texto,250)||"Você será direcionado ao checkout deste plano. Confira o destino antes de continuar."},
  rastreamento:{ativo:v.rastreamento?.ativo!==false,mapaCalor:v.rastreamento?.mapaCalor!==false},
};}
