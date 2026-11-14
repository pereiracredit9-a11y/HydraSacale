import {createHmac,timingSafeEqual,createPrivateKey,sign} from 'node:crypto';
export const REVOLUT_VERSION='2026-08-17';
export const REVOLUT_EVENTS=['ORDER_COMPLETED','ORDER_AUTHORISED','ORDER_CANCELLED'];
const fail=(message,status=502)=>Object.assign(Error(message),{status});
export function chaveAssinaturaRevolut(pem){
 if(!pem)return null;
 try{const key=createPrivateKey(pem);if(key.asymmetricKeyType!=='ed25519')throw Error();return key;}catch{throw fail('Informe uma chave privada Ed25519 válida, em formato PEM.',400);}
}
export function verificarWebhookRevolut(raw,headers,secret,now=Date.now()){
 const timestamp=String(headers['revolut-request-timestamp']||'');
 if(!secret||!/^\d{13}$/.test(timestamp)||Math.abs(now-Number(timestamp))>300000)throw fail('Assinatura ou data do evento inválida.',401);
 const expected=createHmac('sha256',secret).update('v1.'+timestamp+'.').update(raw).digest();
 const valid=String(headers['revolut-signature']||'').split(',').some(s=>{const hex=s.trim().match(/^v1=([a-f0-9]{64})$/i)?.[1];return hex&&timingSafeEqual(Buffer.from(hex,'hex'),expected);});
 if(!valid)throw fail('Assinatura do evento inválida.',401);
}
export function checkoutRevolut(url,ambiente){
 try{const u=new URL(url),host=ambiente==='sandbox'?'sandbox-checkout.revolut.com':'checkout.revolut.com';if(u.protocol==='https:'&&u.hostname===host&&!u.username&&!u.password&&!u.port)return u.href;}catch{}
 throw fail('A Revolut não retornou um link de checkout válido.');
}
export class Revolut{
 constructor(chave,{ambiente='producao',privateKey='',fetcher=fetch,now=Date.now}={}){this.chave=chave;this.host=ambiente==='sandbox'?'https://sandbox-merchant.revolut.com':'https://merchant.revolut.com';this.key=chaveAssinaturaRevolut(privateKey);this.fetcher=fetcher;this.now=now;}
 async pedir(method,path,body){
  const json=body===undefined?'':JSON.stringify(body),headers={Authorization:'Bearer '+this.chave,'Revolut-Api-Version':REVOLUT_VERSION,'Content-Type':'application/json'};
  if(this.key){const timestamp=String(this.now()),[pathname,query='']=path.split('?');headers['Revolut-Api-Timestamp']=timestamp;headers['Revolut-Api-Signature']=sign(null,Buffer.from(timestamp+method+pathname+query+json),this.key).toString('base64');}
  let r;try{r=await this.fetcher(this.host+path,{method,headers,...(json?{body:json}:{}),redirect:'error',signal:AbortSignal.timeout(8000)});}catch{throw fail('A Revolut não respondeu. Consulte o pedido antes de tentar criar outra cobrança.',503);}
  if(!r.ok)throw fail(r.status===401||r.status===403?'A Revolut recusou a credencial, assinatura ou permissão. Confira a chave e o ambiente.':'A Revolut não aceitou a operação. Confira os dados e as permissões no painel Merchant.',r.status===429?429:r.status===404?404:502);
  try{return await r.json();}catch{throw fail('A Revolut retornou uma resposta inválida.');}
 }
 testar(){return this.pedir('GET','/api/orders?limit=1');}
 criar({centavos,moeda,titulo,pedido}){return this.pedir('POST','/api/orders',{amount:centavos,currency:moeda,description:titulo,capture_mode:'automatic',merchant_order_data:{reference:pedido}});}
 consultar(id){return this.pedir('GET','/api/orders/'+encodeURIComponent(id));}
 listarWebhooks(){return this.pedir('GET','/api/webhooks');}
 obterWebhook(id){return this.pedir('GET','/api/webhooks/'+encodeURIComponent(id));}
 criarWebhook(url){return this.pedir('POST','/api/webhooks',{url,events:REVOLUT_EVENTS});}
}
