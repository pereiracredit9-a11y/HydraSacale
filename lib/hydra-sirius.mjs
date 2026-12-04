// Gmail do Sirius Mail dentro da carteira do Hydra SMS.
// O servidor compra com a chave da plataforma (SIRIUS_API_KEY); quem paga o usuário é a carteira (custo + margem).
// Aqui o cliente do Sirius (lib/sirius-mail.mjs) é traduzido para o formato que a carteira já usa com o SMSBear.
import {servidoresSirius} from './sirius-ofertas.mjs';
const falha=(m,status=409)=>Object.assign(Error(m),{status});
const STATUS={creating:'waiting',waiting_code:'waiting',completed:'received',expired:'received',cancelled:'canceled',failed:'failed'};
// Erros em que o Sirius garante que nada foi cobrado: a carteira devolve o saldo na hora.
const RECUSAS=new Set(['OUT_OF_STOCK','DOMAIN_UNAVAILABLE','SERVICE_NOT_FOUND','SALES_PAUSED','INSUFFICIENT_BALANCE','VALIDATION_ERROR','IDEMPOTENCY_CONFLICT','UNAUTHORIZED','IP_NOT_ALLOWED','API_BLOCKED','ACCOUNT_BLOCKED','API_DISABLED','NOT_CONFIGURED','PRICE_CHANGED']);
// Sem resposta clara: pode ter cobrado. A carteira repete com a mesma chave, que não cobra duas vezes.
const INCERTOS=new Set(['CONNECTION_ERROR','RATE_LIMITED','SERVICE_UNAVAILABLE','INVALID_RESPONSE','INTERNAL_ERROR']);
const AO_USUARIO={OUT_OF_STOCK:'Sem Gmail do Sirius agora. Seu saldo não foi descontado.',DOMAIN_UNAVAILABLE:'Gmail do Sirius indisponível agora. Seu saldo não foi descontado.',SALES_PAUSED:'As vendas do Sirius estão pausadas por alguns minutos. Seu saldo não foi descontado.',PRICE_CHANGED:'O preço mudou. Atualize a lista e tente de novo. Seu saldo não foi descontado.',NOT_CANCELLABLE:'Este pedido não pode mais ser cancelado. Se o código não chegar, o valor volta sozinho.'};
const GENERICA='Compra indisponível agora. Seu saldo não foi descontado.';
const traduzir=e=>{
 const codigo=String(e?.code||e?.codigo||'');
 return Object.assign(falha(AO_USUARIO[codigo]||(e?.status===429?'Muitas consultas agora. Tente em instantes.':GENERICA),e?.status===429?429:409),{codigo,incerto:INCERTOS.has(codigo)||Number(e?.status)>=500&&!RECUSAS.has(codigo)});
};
export const gmailSirius={site:'instagram.com',domain:'gmail.com'};
export class HydraSirius{
 constructor({client,agora=Date.now,validadeMs=30000}={}){Object.assign(this,{client,agora,validadeMs});this.cache=null;}
 configurado(){return !!this.client?.configurado?.();}
 // Servidores 1 e 2 do Gmail para o Instagram, cada um com preço (centavos) e estoque, como no painel do Sirius.
 async servidoresAtuais(){
  try{return servidoresSirius(await this.client.services()).map(s=>({servidor:s.servidor,centavos:s.precoCadastroGmail,estoque:s.estoque,disponivel:s.disponivel===true&&Number.isSafeInteger(s.precoCadastroGmail)&&s.precoCadastroGmail>0}));}
  catch(e){throw traduzir(e);}
 }
 // Lista com uma pequena memória para a tela não consultar o fornecedor a cada clique.
 // Saldo da conta do Sirius da plataforma (só o administrador vê): é de onde saem as compras.
 async saldo(){
  try{const m=await this.client.me();if(Number.isSafeInteger(m?.balance_cents))return m.balance_cents;const v=Number(m?.balance);return Number.isFinite(v)?Math.round(v*100):null;}catch{return null;}
 }
 async servidores(){
  if(this.cache&&this.agora()-this.cache.em<this.validadeMs)return this.cache.valor;
  const valor=await this.servidoresAtuais();this.cache={em:this.agora(),valor};return valor;
 }
 // Compra de verdade: confere o preço do servidor escolhido de novo e nunca compra acima do que a pessoa viu.
 async comprarEmail({chave,maxPrice,servidor=1}={}){
  servidor=Number(servidor);
  const atual=await this.servidoresAtuais();this.cache={em:this.agora(),valor:atual};
  const s=atual.find(x=>x.servidor===servidor);
  if(!s?.disponivel)throw Object.assign(falha(AO_USUARIO.OUT_OF_STOCK),{codigo:'OUT_OF_STOCK'});
  if(Number.isFinite(maxPrice)&&maxPrice>0&&s.centavos>Math.round(maxPrice*100))throw Object.assign(falha(AO_USUARIO.PRICE_CHANGED),{codigo:'PRICE_CHANGED'});
  let o;try{o=await this.client.comprar(chave,{servidor});}catch(e){throw traduzir(e);}
  return {id:String(o.id||''),email:String(o.email||''),status:STATUS[o.status]||'waiting',centavos:Number.isSafeInteger(o.price_cents)?o.price_cents:s.centavos,tipo:'email',servidor,...gmailSirius};
 }
 async pedidoEmail(id){
  let o;try{o=await this.client.pedido(id);}catch(e){throw traduzir(e);}
  const codigos=(Array.isArray(o.codes)?o.codes:[]).filter(c=>/^\d{6}$/.test(c?.code||'')).map(c=>({codigo:c.code,texto:''}));
  const ultimo=/^\d{6}$/.test(o.last_code||'')?o.last_code:codigos.at(-1)?.codigo||'';
  return {id:String(o.id||id),tipo:'email',status:STATUS[o.status]||'waiting',email:String(o.email||''),codigo:ultimo,codigos,mensagem:'',centavos:Number.isSafeInteger(o.price_cents)?o.price_cents:0,...gmailSirius};
 }
 async cancelarEmail(id){try{await this.client.cancelar(id);}catch(e){throw traduzir(e);}return {ok:true};}
}
