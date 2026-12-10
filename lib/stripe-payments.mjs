// Stripe como mais um gateway multi-cliente: cada usuário conecta a própria conta (chave secreta ou restrita),
// guardada cifrada como as demais. Cobrança por Checkout Session hospedada (cartão; Pix e boleto quando o dono
// habilita esses meios no Dashboard — não passamos lista fixa de métodos). Sem SDK: fetch direto na API REST.
import {randomUUID,randomBytes,createHmac,timingSafeEqual} from 'node:crypto';
import {GatewayPayments} from './savagepay-payments.mjs';
import {cifrarSessaoMeta} from './meta-session.mjs';
const falha=(m,status=400)=>Object.assign(Error(m),{status});
const uuid=v=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v||'');
export const STRIPE_API='https://api.stripe.com';
export const TOLERANCIA_STRIPE=300; // segundos (5 min), padrão da documentação oficial
const CHAVE=/^(sk|rk)_(test|live)_[A-Za-z0-9]{10,250}$/;
const WHSEC=/^whsec_[A-Za-z0-9+/=_-]{16,250}$/;
const SESSAO=/^cs_(test|live)_[A-Za-z0-9]{10,250}$/;
export const ambienteDaChave=k=>CHAVE.exec(k||'')?.[2]==='live'?'producao':'sandbox';

// Stripe-Signature: t=<unix>,v1=<hex>[,v1=<hex>...]. Assinado: HMAC-SHA256(whsec, "<t>.<corpo bruto>").
// Pode haver mais de um v1 durante a rotação do segredo; basta um bater. v0 e campos de depuração são ignorados.
export function verificarAssinaturaStripe(raw,header,segredo,{agora=Date.now(),tolerancia=TOLERANCIA_STRIPE}={}){
 if(!Buffer.isBuffer(raw))throw falha('Corpo do evento inválido.');
 if(!WHSEC.test(segredo||''))throw falha('Cole o segredo do webhook (whsec_) desta conexão antes de receber eventos.',401);
 let t='';const v1=[];
 for(const parte of String(header||'').slice(0,4096).split(',')){const i=parte.indexOf('=');if(i<1)continue;const k=parte.slice(0,i).trim(),v=parte.slice(i+1).trim();if(k==='t'&&/^\d{1,12}$/.test(v))t=v;else if(k==='v1'&&/^[0-9a-f]{64}$/i.test(v))v1.push(v.toLowerCase());}
 if(!t||!v1.length)throw falha('Assinatura do Stripe ausente ou mal formada.',400);
 if(Math.abs(Math.floor(agora/1000)-Number(t))>tolerancia)throw falha('Evento do Stripe fora da janela de 5 minutos.',400);
 const esperado=Buffer.from(createHmac('sha256',segredo).update(t+'.').update(raw).digest('hex'));
 let ok=false;for(const s of v1){const b=Buffer.from(s);if(b.length===esperado.length&&timingSafeEqual(b,esperado))ok=true;}
 if(!ok)throw falha('Assinatura do Stripe inválida.',400);
 return Number(t);
}

const formulario=(obj,prefixo='',out=new URLSearchParams())=>{
 for(const [k,v] of Object.entries(obj)){if(v===undefined||v===null)continue;const nome=prefixo?`${prefixo}[${k}]`:k;
  if(Array.isArray(v))v.forEach((x,i)=>typeof x==='object'?formulario(x,`${nome}[${i}]`,out):out.append(`${nome}[${i}]`,String(x)));
  else if(typeof v==='object')formulario(v,nome,out);else out.append(nome,String(v));}
 return out;
};
// Mensagens próprias: o texto de erro do Stripe nunca é repassado (pode citar parte da chave).
const erroStripe=(status,code)=>falha(status===401?'O Stripe recusou a chave desta conexão. Confira se ela foi revogada.':status===403?'A chave não tem permissão suficiente. Numa chave restrita, libere Checkout Sessions (gravação).':status===404||code==='resource_missing'?'Sessão de checkout não encontrada nesta conta Stripe.':status===429?'O Stripe limitou as requisições. Tente novamente em instantes.':status>=400&&status<500?'O Stripe recusou os dados da cobrança.':'O Stripe não respondeu. Tente novamente.',status===404||code==='resource_missing'?404:status===401||status===403?409:502);

export class Stripe{
 constructor(chave,{fetcher=globalThis.fetch,timeout=15000}={}){
  if(!CHAVE.test(chave||''))throw falha('Chave do Stripe inválida.');
  Object.defineProperty(this,'chave',{value:chave,enumerable:false}); // fora de JSON.stringify/inspeção casual
  this.fetcher=fetcher;this.timeout=timeout;
 }
 async req(metodo,caminho,corpo,idem){
  const headers={Authorization:'Bearer '+this.chave};
  if(corpo){headers['Content-Type']='application/x-www-form-urlencoded';if(idem)headers['Idempotency-Key']=idem;}
  let r;try{r=await this.fetcher(STRIPE_API+caminho,{method:metodo,headers,body:corpo?formulario(corpo).toString():undefined,redirect:'error',signal:AbortSignal.timeout(this.timeout)});}
  catch{throw falha('O Stripe não respondeu. Tente novamente.',503);}
  let j=null;try{j=await r.json();}catch{}
  if(!r.ok)throw erroStripe(r.status,j?.error?.code);
  if(!j||typeof j!=='object')throw falha('Resposta inválida do Stripe.',502);
  return j;
 }
 testar(){return this.req('GET','/v1/checkout/sessions?limit=1');}
 criarSessao({centavos,titulo,pedido,integracao,sucesso,cancelamento}){
  return this.req('POST','/v1/checkout/sessions',{mode:'payment',client_reference_id:pedido,success_url:sucesso,cancel_url:cancelamento,
   line_items:[{quantity:1,price_data:{currency:'brl',unit_amount:centavos,product_data:{name:titulo}}}],
   metadata:{pedido,integracao},payment_intent_data:{metadata:{pedido,integracao}}},'hydra-'+pedido);
 }
 consultarSessao(id){if(!SESSAO.test(id||''))throw falha('Sessão de checkout inválida.');return this.req('GET','/v1/checkout/sessions/'+encodeURIComponent(id));}
}

const NOMES={'checkout.session.completed':'Checkout concluído','checkout.session.async_payment_succeeded':'Pagamento assíncrono confirmado','checkout.session.async_payment_failed':'Pagamento assíncrono falhou','checkout.session.expired':'Checkout expirado'};
export const checkoutStripe=u=>{let x;try{x=new URL(u);}catch{throw falha('O Stripe retornou um link de checkout inválido.',502);}if(x.protocol!=='https:'||x.hostname!=='checkout.stripe.com')throw falha('O Stripe retornou um link de checkout inesperado.',502);return x.href;};

export class StripePayments extends GatewayPayments{
 constructor(manager,options={}){super(manager,options);this.makeStripe=options.makeStripe||(chave=>new Stripe(chave));this._eventosStripe=new Map();}
 async publica(row,origin){
  if(row.provedor!=='stripe')return super.publica(row,origin);
  // `abrir` em vez de `credenciais`: uma linha que não decifra mais não pode
  // derrubar a lista nem impedir o dono de colar a chave de novo.
  const d=await this.abrir(row);
  return{id:row.id,provedor:'stripe',nome:row.nome,ambiente:row.ambiente,mascara:row.mascara,ativa:row.ativa,verificadaEm:row.verificada_em,criadaEm:row.criado_em,chaveIlegivel:!d,webhookConfigurado:WHSEC.test(d?.webhookSecret||''),webhook:d?origin.replace(/\/$/,'')+'/api/webhooks/stripe/'+row.id:''};
 }
 async stripe(r){return this.makeStripe((await this.credenciais(r)).chave);}
 async salvarStripe(owner,b,origin){
  const amb=b.ambiente==='sandbox'?'sandbox':'producao',old=(await this.store.integracoes(owner)).find(r=>r.provedor==='stripe'&&r.ambiente===amb),d=(old?await this.abrir(old):null)||{};
  const chave=String(b.chave||d.chave||'').trim(),webhookSecret=String(b.segredoWebhook||d.webhookSecret||'').trim();
  if(!CHAVE.test(chave))throw falha('Informe a chave secreta (sk_) ou restrita (rk_) completa do Stripe.');
  if(ambienteDaChave(chave)!==amb)throw falha(amb==='sandbox'?'No ambiente de teste use uma chave sk_test_ ou rk_test_.':'Em produção use uma chave sk_live_ ou rk_live_.');
  if(webhookSecret&&!WHSEC.test(webhookSecret))throw falha('O segredo do webhook do Stripe começa com whsec_.');
  const id=old?.id||randomUUID(),agora=new Date().toISOString();
  const row={id,usuario_id:owner,provedor:'stripe',ambiente:amb,nome:String(b.nome||'Stripe').trim().slice(0,80)||'Stripe',mascara:chave.slice(0,8)+'…'+chave.slice(-4),ativa:b.ativa!==false,verificada_em:old&&chave===d.chave?old.verificada_em:null,criado_em:old?.criado_em||agora,atualizado_em:agora,token_ciphertext:cifrarSessaoMeta({owner,id,chave,webhookSecret},await this.segredo())};
  await this.store.salvarIntegracao(row);return{integracao:await this.publica(row,origin)};
 }
 async testar(owner,id){
  const r=await this.propria(owner,id);if(r.provedor!=='stripe')return super.testar(owner,id);
  await(await this.stripe(r)).testar();r.verificada_em=new Date().toISOString();await this.store.salvarIntegracao(r);
  return{ok:true,verificadaEm:r.verificada_em,mensagem:'Chave do Stripe confirmada (leitura de Checkout Sessions). Nenhuma cobrança foi criada.'};
 }
 async criarCheckout(owner,b,origin=''){
  const r=await this.propria(owner,b.id);if(r.provedor!=='stripe')return super.criarCheckout(owner,b);
  if(!r.ativa)throw falha('Ative novas cobranças nesta conexão.',409);
  const cred=await this.credenciais(r);if(!WHSEC.test(cred.webhookSecret||''))throw falha('Cole o segredo do webhook (whsec_) na Configuração antes de criar links.',409);
  if(!uuid(b.requestId)||!Number.isSafeInteger(b.centavos)||b.centavos<100||b.centavos>10000000)throw falha('Informe um valor entre R$ 1,00 e R$ 100.000,00.');
  const titulo=String(b.titulo||'Pagamento').trim().slice(0,120)||'Pagamento',base=String(origin||'').replace(/\/$/,'');
  let retorno=base+'/';if(b.retorno){let u;try{u=new URL(String(b.retorno));}catch{}if(!u||u.protocol!=='https:'||String(b.retorno).length>500)throw falha('A página de retorno precisa ser um endereço https completo.');retorno=u.href;}
  let p=await this.store.pedidoDoPainel(owner,b.requestId);
  if(p){if(p.integracao_id!==r.id||p.centavos!==b.centavos||p.titulo!==titulo)throw falha('Os dados deste pedido mudaram. Inicie um novo pedido.',409);if(p.transaction_id||p.status!=='error')return this.dto(p);}
  const agora=new Date().toISOString();
  if(!p){p={id:randomUUID(),usuario_id:owner,integracao_id:r.id,pagina_id:null,request_id:b.requestId,visitante:null,plano_id:null,titulo,centavos:b.centavos,original_centavos:b.centavos,desconto:false,moeda:'BRL',ambiente:r.ambiente,status:'creating',transaction_id:null,codigo:null,checkout_url:null,provider_state:null,acesso_hash:randomBytes(32).toString('hex'),criado_em:agora,atualizado_em:agora,pago_em:null};if(!await this.store.inserirPedido(p))return this.criarCheckout(owner,b,origin);}
  try{
   // Idempotency-Key derivada do pedido: repetir após timeout devolve a mesma sessão em vez de criar outra.
   const j=await this.makeStripe(cred.chave).criarSessao({centavos:p.centavos,titulo,pedido:p.id,integracao:r.id,sucesso:retorno,cancelamento:retorno});
   if(!SESSAO.test(j.id||'')||j.amount_total!==p.centavos||j.currency!=='brl'||j.client_reference_id!==p.id)throw falha('O Stripe retornou uma sessão incompatível com o pedido.',502);
   const checkout_url=checkoutStripe(j.url);
   await this.store.atualizarPedido(p.id,{transaction_id:j.id,checkout_url,provider_state:`${j.status}/${j.payment_status}`.slice(0,60),status:'waiting',atualizado_em:new Date().toISOString()});
   await this.log(r,{origem:'api',tipo:'checkout-criado',nome:'Checkout criado',referencia:j.id,resposta:200,verificacao:'API Stripe',duracao_ms:0});
   return this.dto(await this.store.pedido(p.id));
  }catch(e){await this.store.atualizarPedido(p.id,{status:'error',atualizado_em:new Date().toISOString()});await this.log(r,{origem:'api',tipo:'checkout-erro',nome:'Criação não confirmada',referencia:p.id,resposta:e.status||503,verificacao:'Repita com os mesmos dados',duracao_ms:0});throw e;}
 }
 // Marca pago uma única vez mesmo com eventos repetidos ou concorrentes (UPDATE condicional devolve as linhas alteradas).
 async atualizarEnquantoPendente(id,patch){
  const s=this.store;
  if(s.m?.cloud)return((await s.db(s.m.db.from('estudio_pagamento_pedidos').update(patch).eq('id',id).neq('status','paid').select('id')))||[]).length===1;
  return s.local(d=>{const r=d.pedidos.find(r=>r.id===id);if(!r||r.status==='paid')return false;Object.assign(r,patch);return true;});
 }
 async confirmarUmaVez(id,patch){return this.atualizarEnquantoPendente(id,patch);}
 async consultarPedido(p,r,{falhou=false}={}){
  if(r?.provedor!=='stripe')return super.consultarPedido(p,r);
  if(p.status==='paid'||!p.transaction_id)return p;
  if(r.usuario_id!==p.usuario_id||p.integracao_id!==r.id)throw falha('Pedido não pertence a esta conexão.',404);
  const j=await(await this.stripe(r)).consultarSessao(p.transaction_id);
  if(j.id!==p.transaction_id||j.amount_total!==p.centavos||j.currency!=='brl'||j.client_reference_id!==p.id||j.mode!=='payment')throw falha('A sessão do Stripe não corresponde ao pedido, valor e moeda desta cobrança.',409);
  if(j.livemode!==(r.ambiente==='producao'))throw falha('A sessão do Stripe é de outro ambiente.',409);
  const agora=new Date().toISOString(),patch={provider_state:`${j.status}/${j.payment_status}`.slice(0,60),atualizado_em:agora};
  if(j.status==='complete'&&j.payment_status==='paid'){
   if(await this.confirmarUmaVez(p.id,{...patch,status:'paid',pago_em:agora})){try{await this.aoPagar?.({...p,...patch,status:'paid',pago_em:agora});}catch{}}
  }else{
   // expired = sessão encerrada sem pagamento; complete+unpaid é Pix/boleto aguardando, ou já falhado (o evento async_payment_failed diz qual).
   if(j.status==='expired'||falhou)patch.status='error';
   await this.atualizarEnquantoPendente(p.id,patch);
  }
  return this.store.pedido(p.id);
 }
 async webhookStripe(id,raw,headers){
  const inicio=Date.now(),r=uuid(id)?await this.store.integracao(id):null;
  if(r?.provedor!=='stripe')throw falha('Destino não encontrado.',404);
  const cred=await this.credenciais(r);verificarAssinaturaStripe(raw,headers?.['stripe-signature'],cred.webhookSecret);
  let ev;try{ev=JSON.parse(raw.toString('utf8'));}catch{throw falha('Evento inválido.');}
  const evId=typeof ev?.id==='string'&&/^evt_[A-Za-z0-9]{6,250}$/.test(ev.id)?ev.id:'',tipo=String(ev?.type||'desconhecido').slice(0,100),obj=ev?.data?.object||{};
  if(!evId)throw falha('Evento sem identificação.');
  const vistos=this._eventosStripe,chaveEv=r.id+'/'+evId,lembrar=()=>{vistos.set(chaveEv,1);if(vistos.size>5000)vistos.delete(vistos.keys().next().value);};
  if(vistos.has(chaveEv))return{ok:true,repetido:true};
  const log=(resposta,verificacao)=>this.log(r,{origem:'webhook',tipo,nome:NOMES[tipo]||tipo,referencia:String(SESSAO.test(obj.id||'')?obj.id:evId).slice(0,200),resposta,verificacao,duracao_ms:Date.now()-inicio});
  if(ev.livemode!==(r.ambiente==='producao')){await log(200,'Assinatura válida · ambiente diferente, ignorado');lembrar();return{ok:true};}
  if(!NOMES[tipo]||obj.object!=='checkout.session'||!SESSAO.test(obj.id||'')){await log(200,'Assinatura válida · informativo');lembrar();return{ok:true};}
  try{
   let p=await this.store.pedidoTransacao(r.id,obj.id);
   if(!p&&uuid(obj.client_reference_id)){const c=await this.store.pedido(obj.client_reference_id);if(c&&c.integracao_id===r.id&&c.usuario_id===r.usuario_id&&!c.transaction_id){
    // Criação sem resposta (timeout): só vincula a sessão ao pedido depois que a API, com a chave do dono, confirmar que ela é deste pedido.
    const j=await(await this.stripe(r)).consultarSessao(obj.id);
    if(j.id===obj.id&&j.client_reference_id===c.id&&j.amount_total===c.centavos&&j.currency==='brl'){await this.store.atualizarPedido(c.id,{transaction_id:obj.id});p={...c,transaction_id:obj.id};}}}
   if(!p){await log(200,'Assinatura válida · sessão não criada por esta conexão');lembrar();return{ok:true};}
   // Nunca confia só no evento: a sessão é consultada na API com a chave do dono desta conexão.
   const atual=await this.consultarPedido(p,r,{falhou:tipo==='checkout.session.async_payment_failed'});
   await log(200,atual.status==='paid'?'Assinatura + sessão paga na API':atual.status==='error'?'Assinatura + sessão sem pagamento':'Assinatura + aguardando pagamento ('+(atual.provider_state||'pendente')+')');
   lembrar();return{ok:true};
  }catch(e){await log(e.status||503,'Assinatura válida · falha na consulta');throw e;}
 }
 async pedidosDoPainel(owner,id){
  const r=await this.propria(owner,id);if(r.provedor!=='stripe')return super.pedidosDoPainel(owner,id);
  const {pedidos}=await this.store.dados(owner,new Date(Date.now()-30*86400000).toISOString());
  return{pedidos:await Promise.all(pedidos.filter(p=>p.integracao_id===r.id&&!p.pagina_id).sort((a,b)=>b.criado_em.localeCompare(a.criado_em)).slice(0,30).map(p=>this.dto(p)))};
 }
 async consultarDoPainel(owner,id,pedido){
  const r=await this.propria(owner,id);if(r.provedor!=='stripe')return super.consultarDoPainel(owner,id,pedido);
  const p=uuid(pedido)?await this.store.pedido(pedido):null;if(!p||p.usuario_id!==owner||p.integracao_id!==r.id)throw falha('Pedido não encontrado nesta conexão.',404);
  return this.dto(await this.consultarPedido(p,r));
 }
}
