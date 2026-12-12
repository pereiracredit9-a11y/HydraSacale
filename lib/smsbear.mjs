import {randomUUID} from 'node:crypto';
// Cliente da API do SMSBear (números SMS e e-mails temporários). O token vem só de SMSBEAR_API_TOKEN, no servidor.
// Valores em dinheiro vêm em centavos; maxPrice vai em reais. Nenhuma rota daqui compra sozinha: toda compra nasce de um clique de um administrador.
const BASE='https://api.smsbear.net';
const falha=(m,status=400)=>Object.assign(Error(m),{status});
const ID=/^[a-zA-Z0-9]{8,64}$/;
const TEXTO=/^[a-z0-9._-]{1,60}$/i;
const MENSAGENS={API_TOKEN_INVALID:'O token do SMSBear está errado ou foi revogado.',INSUFFICIENT_BALANCE:'Saldo insuficiente no SMSBear.',MAX_PRICE_EXCEEDED:'O preço atual passou do limite que você definiu.',MAX_PENDING_QUANTITY:'Há pedidos aguardando demais. Finalize ou cancele algum.',ORDER_NOT_FOUND:'Pedido não encontrado.',ORDER_ID_INVALID:'Código de pedido inválido.',TEMP_EMAIL_INVALID_SITE:'Site inválido para o e-mail temporário.',TEMP_EMAIL_SITE_FORBIDDEN:'Sites governamentais não são permitidos.',TEMP_EMAIL_EARLY_CANCEL:'Ainda é cedo para cancelar. Tente em alguns minutos.',TEMP_EMAIL_MESSAGE_RECEIVED:'A mensagem já chegou; não dá para cancelar.',TEMP_EMAIL_NOT_REORDERABLE:'Só e-mails com mensagem recebida podem ser reutilizados.',SMS_ALREADY_USED:'Este número já foi usado na verificação; o pedido não pode mais ser cancelado.',WEBHOOK_INVALID:'O SMSBear recusou o endereço de aviso (webhook) do pedido. Confira se o site está publicado em HTTPS no domínio oficial e tente de novo.',NO_STOCK:'Sem estoque agora. Tente outro país, serviço ou domínio.'};
// Sem número de pedido não dá para saber se cobrou: trata como incerto e repete com a mesma chave.
const idDa=j=>{const id=String(j?.id??'');if(!id||!ID.test(id))throw Object.assign(falha('Resposta incompleta do SMSBear.',502),{incerto:true});return id;};
export class SmsBear{
 constructor({env=process.env,fetchImpl=globalThis.fetch,timeoutMs=15000,tentativas=3,espera=ms=>new Promise(r=>setTimeout(r,ms))}={}){this.env=env;this.fetch=fetchImpl;this.timeoutMs=timeoutMs;this.tentativas=Math.max(1,Number(tentativas)||1);this.espera=espera;}
 configurado(){return !!String(this.env.SMSBEAR_API_TOKEN||'').trim();}
 // Espera antes da tentativa seguinte: o que o SMSBear pedir em Retry-After (até 30s), ou 300ms/600ms/1,2s.
 atraso(tentativa,segundos=0){const pedido=Math.min(30,Math.max(0,Number(segundos)||0))*1000;return pedido||Math.min(4000,300*2**tentativa)+Math.floor(Math.random()*150);}
 async chamar(metodo,caminho,{query,corpo,idempotencia=false}={}){
  const token=String(this.env.SMSBEAR_API_TOKEN||'').trim();if(!token)throw falha('Defina SMSBEAR_API_TOKEN nas variáveis de ambiente do servidor (Vercel) para usar o Hydra SMS.',503);
  const url=new URL(BASE+caminho);for(const [k,v] of Object.entries(query||{}))if(v!==undefined&&v!=='')url.searchParams.set(k,String(v));
  const headers={'x-api-token':token,Accept:'application/json'};if(corpo)headers['Content-Type']='application/json';
  // A chave é criada uma vez: a retentativa da mesma compra nunca cobra de novo.
  if(idempotencia)headers['Idempotency-Key']=typeof idempotencia==='string'?idempotencia:randomUUID();
  for(let i=0;i<this.tentativas;i++){
   const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),this.timeoutMs);let r;
   try{r=await this.fetch(url,{method:metodo,headers,body:corpo?JSON.stringify(corpo):undefined,signal:ctl.signal});}
   catch{r=null;}finally{clearTimeout(t);}
   if(!r){
    const erro=Object.assign(falha('O SMSBear não respondeu. Tente de novo em instantes.',502),{incerto:true});
    if(i===this.tentativas-1)throw erro;
    await this.espera(this.atraso(i));continue;
   }
   let j={};try{j=await r.json();}catch{}
   if(r.ok)return j;
   const id=String(j.id||j.code||'');
   const erro=Object.assign(falha(MENSAGENS[id]||String(j.message||'O SMSBear recusou a solicitação.').slice(0,200),r.status===429?429:r.status===401?502:r.status>=500?502:400),{codigo:id,incerto:r.status===429||r.status>=500});
   // 4xx de negócio (saldo, preço, estoque) não se repete: repetir não muda a resposta.
   if(!erro.incerto||i===this.tentativas-1)throw erro;
   await this.espera(this.atraso(i,Number(r.headers?.get?.('retry-after'))||0));
  }
  throw Object.assign(falha('O SMSBear não respondeu. Tente de novo em instantes.',502),{incerto:true});
 }
 async saldo(){const j=await this.chamar('GET','/v1/getBalance');return {centavos:Number.isFinite(j.balance)?j.balance:0};}
 async precosSms({service='',country=''}={}){
  service=String(service||'').trim().toLowerCase();country=String(country||'').trim().toLowerCase();
  if(!service&&!country)throw falha('Informe o serviço ou o país.');
  if(service&&!TEXTO.test(service)||country&&!TEXTO.test(country))throw falha('Serviço ou país inválido.');
  const j=await this.chamar('GET','/v1/sms/prices',{query:{service,country}});
  return {precos:(j.prices||[]).map(p=>({service:String(p.service),country:String(p.country),centavos:Number(p.cost)||0,estoque:Number(p.stock)||0})).slice(0,1500)};
 }
 async comprarSms({service,country,maxPrice,webhook,chave}={}){
  service=String(service||'').trim().toLowerCase();country=String(country||'').trim().toLowerCase();
  if(!TEXTO.test(service)||!TEXTO.test(country))throw falha('Escolha o serviço e o país.');
  const corpo={service,country};if(webhook)corpo.webhook=webhook;if(maxPrice!==undefined&&maxPrice!==null&&maxPrice!==''){const v=Number(maxPrice);if(!Number.isFinite(v)||v<=0||v>1000)throw falha('Limite de preço inválido.');corpo.maxPrice=v;}
  const j=await this.chamar('POST','/v1/sms/buy',{corpo,idempotencia:chave||true});
  if(j.success===false)throw Object.assign(falha(MENSAGENS[j.code]||String(j.message||'Não foi possível comprar o número.').slice(0,200),409),{codigo:String(j.code||'')});
  return {id:idDa(j),numero:String(j.number||''),status:String(j.status||'awaiting_sms'),centavos:Number(j.cost)||0,tipo:'sms',service,country};
 }
 async pedidoSms(id){
  if(!ID.test(String(id||'')))throw falha('Código de pedido inválido.');
  const j=await this.chamar('GET','/v1/sms/orders/'+id),o=j.order||{};
  return {id:String(o.id||id),tipo:'sms',status:String(o.status||''),service:String(o.service||''),country:String(o.country||''),numero:String(o.number||''),codigos:(o.sms||[]).map(s=>({codigo:String(s.code||''),texto:String(s.text||'').slice(0,300)})),centavos:Number(o.cost)||0,criadoEm:o.created_at||null};
 }
 async cancelarSms(id){if(!ID.test(String(id||'')))throw falha('Código de pedido inválido.');await this.chamar('POST','/v1/sms/cancel/'+id);return {ok:true};}
 async precosEmail({site='',domain=''}={}){
  site=String(site||'').trim().toLowerCase();domain=String(domain||'').trim().toLowerCase();
  if(!site||site.length>200)throw falha('Informe o site (ex.: instagram.com).');
  if(domain&&!TEXTO.test(domain))throw falha('Domínio inválido.');
  const j=await this.chamar('GET','/v1/email/prices',{query:{site,domain}});
  return {precos:(j.prices||[]).map(p=>({site:String(p.site),domain:String(p.domain),centavos:Number(p.cost)||0,estoque:Number(p.stock)||0})).slice(0,200)};
 }
 async comprarEmail({site,domain,maxPrice,webhook,chave}={}){
  site=String(site||'').trim().toLowerCase();domain=String(domain||'').trim().toLowerCase();
  if(!site||site.length>200||!TEXTO.test(domain))throw falha('Escolha o site e o domínio do e-mail.');
  const corpo={site,domain};if(webhook)corpo.webhook=webhook;if(maxPrice!==undefined&&maxPrice!==null&&maxPrice!==''){const v=Number(maxPrice);if(!Number.isFinite(v)||v<=0||v>1000)throw falha('Limite de preço inválido.');corpo.maxPrice=v;}
  const j=await this.chamar('POST','/v1/email/buy',{corpo,idempotencia:chave||true});
  if(j.success===false)throw Object.assign(falha(MENSAGENS[j.code]||String(j.message||'Não foi possível comprar o e-mail.').slice(0,200),409),{codigo:String(j.code||'')});
  return {id:idDa(j),email:String(j.email||''),status:String(j.status||'waiting'),centavos:Number(j.cost)||0,tipo:'email',site,domain};
 }
 async pedidoEmail(id){
  if(!ID.test(String(id||'')))throw falha('Código de pedido inválido.');
  const j=await this.chamar('GET','/v1/email/orders/'+id),o=j.order||{};
  return {id:String(o.id||id),tipo:'email',status:String(o.status||''),site:String(o.site||''),domain:String(o.domain||''),email:String(o.email||''),codigo:String(o.code||''),mensagem:String(o.message||'').slice(0,500),centavos:Number(o.cost)||0,criadoEm:o.created_at||null};
 }
 async cancelarEmail(id){if(!ID.test(String(id||'')))throw falha('Código de pedido inválido.');await this.chamar('POST','/v1/email/cancel/'+id);return {ok:true};}
 async reutilizarEmail(id,{webhook,chave}={}){
  if(!ID.test(String(id||'')))throw falha('Código de pedido inválido.');
  const j=await this.chamar('POST','/v1/email/reorder/'+id,{corpo:webhook?{webhook}:{},idempotencia:chave||true});
  if(j.success===false)throw Object.assign(falha(MENSAGENS[j.code]||String(j.message||'Não foi possível pedir outra mensagem.').slice(0,200),409),{codigo:String(j.code||'')});
  return {id:idDa(j),email:String(j.email||''),status:String(j.status||'waiting'),centavos:Number(j.cost)||0,tipo:'email',site:String(j.site||''),domain:String(j.domain||'')};
 }
}
