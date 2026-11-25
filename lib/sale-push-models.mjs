export const MODELOS_VENDA=[
 {titulo:'Validou, mestre! {valor}',corpo:'{instagram} · Mais uma venda confirmada. Pode comemorar!'},
 {titulo:'Pode clonar, mestre! {valor}',corpo:'{instagram} · Pix aprovado. Mais um resultado no seu conteúdo!'},
 {titulo:'Mais uma na conta, meu rei! {valor}',corpo:'{instagram} · Venda confirmada pela NxGate.'},
 {titulo:'O conteúdo validou! {valor}',corpo:'{instagram} · Mais um pagamento aprovado, mestre!'},
 {titulo:'Boa, mestre! Entraram {valor}',corpo:'{instagram} · Sua venda foi confirmada pela NxGate.'},
];
export const MODELOS_RESUMO=[
 {titulo:'Mestre, hoje você faturou {valor}!',corpo:'{instagram} · {quantidade} vendas confirmadas até as 20h.'},
 {titulo:'Hoje a janta é sushi, meu rei! {valor}',corpo:'{instagram} · {quantidade} vendas confirmadas. Merecido!'},
 {titulo:'Hoje o jantar é filé mignon! {valor}',corpo:'{instagram} · {quantidade} vendas confirmadas até agora, mestre!'},
 {titulo:'Fechou bonito, mestre! {valor}',corpo:'{instagram} · Seu resumo das 20h: {quantidade} vendas confirmadas.'},
 {titulo:'Dia de vitória, meu rei! {valor}',corpo:'{instagram} · {quantidade} vendas aprovadas. Esse é o resumo de hoje!'},
];
export function configVendaPush(v={}){
 const modelos=(lista,padrao)=>Array.from({length:5},(_,i)=>({titulo:String(lista?.[i]?.titulo||padrao[i].titulo).trim().slice(0,100),corpo:String(lista?.[i]?.corpo||padrao[i].corpo).trim().slice(0,300)}));
 return {ativo:v.ativo===true,resumo:v.resumo!==false,instagram:String(v.instagram||'').replace(/^@/,'').replace(/[^a-zA-Z0-9._]/g,'').slice(0,40),modelos:modelos(v.modelos,MODELOS_VENDA),modelos_resumo:modelos(v.modelos_resumo,MODELOS_RESUMO)};
}
export function textoVendaPush(modelo,{centavos,instagram='',quantidade=1}){
 const valor=(centavos/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const traduz=s=>s.replace(/\{(valor|instagram|quantidade)\}/g,(_,k)=>({valor,instagram:instagram?'@'+instagram:'',quantidade:String(quantidade)})[k]).replace(/^\s*·\s*/,'').replace(/\s+/g,' ').trim();
 return {title:traduz(modelo.titulo).slice(0,140),body:traduz(modelo.corpo).slice(0,360)};
}
export function diaResumoVenda(agora=Date.now()){
 const p=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date(agora)).map(x=>[x.type,x.value]));
 return {dia:`${p.year}-${p.month}-${p.day}`,hora:Number(p.hour)};
}
export const referenciaVenda=v=>v.integracao_id&&v.transaction_id?`${v.integracao_id}/${v.transaction_id}`:`pedido/${v.id}`;
