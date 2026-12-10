import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {Payments} from './payments.mjs';
import {cifrarSessaoMeta} from './meta-session.mjs';
import {Revolut,chaveAssinaturaRevolut,checkoutRevolut,verificarWebhookRevolut} from './revolut.mjs';
const fail=(m,status=400)=>Object.assign(Error(m),{status});
const uuid=v=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v||'');
export class MerchantPayments extends Payments{
 constructor(manager,options={}){super(manager,options);this.makeRevolut=options.makeRevolut||((key,amb,privateKey)=>new Revolut(key,{ambiente:amb,privateKey}));}
 async publica(row,origin){
  if(row.provedor!=='revolut')return{...await super.publica(row,origin),provedor:'nxgate'};
  const d=await this.abrir(row);
  return{id:row.id,provedor:'revolut',nome:row.nome,ambiente:row.ambiente,mascara:row.mascara,ativa:row.ativa,verificadaEm:row.verificada_em,criadaEm:row.criado_em,chaveIlegivel:!d,assinaturaConfigurada:!!d?.privateKey,webhookConfigurado:!!d?.signingSecret,webhook:origin.replace(/\/$/,'')+'/api/webhooks/revolut/'+row.id};
 }
 async revolutDoDono(owner,id){const r=await this.propria(owner,id);if(r.provedor!=='revolut')throw fail('Esta conexão não é da Revolut.',404);return r;}
 async client(r){const d=await this.credenciais(r);return this.makeRevolut(d.chave,r.ambiente,d.privateKey);}
 async salvarRevolut(owner,b,origin){
  const amb=b.ambiente==='sandbox'?'sandbox':'producao',old=(await this.store.integracoes(owner)).find(r=>r.provedor==='revolut'&&r.ambiente===amb),d=old?await this.abrir(old)||{}:{};
  const chave=String(b.chave||d.chave||'').trim(),privateKey=b.removerAssinatura?'':String(b.privateKey||d.privateKey||'').trim();
  if(!/^sk_[A-Za-z0-9_.-]{12,500}$/.test(chave))throw fail('Informe a Secret API key Merchant completa da Revolut, começando por sk_.');
  chaveAssinaturaRevolut(privateKey);
  const id=old?.id||randomUUID(),now=new Date().toISOString(),same=chave===d.chave;
  const row={id,usuario_id:owner,provedor:'revolut',ambiente:amb,nome:String(b.nome||'Revolut').trim().slice(0,80),mascara:chave.slice(0,7)+'…'+chave.slice(-4),ativa:b.ativa!==false,verificada_em:same&&privateKey===d.privateKey?old?.verificada_em:null,criado_em:old?.criado_em||now,atualizado_em:now,token_ciphertext:cifrarSessaoMeta({owner,id,chave,privateKey,signingSecret:same?d.signingSecret||'':'',webhookId:same?d.webhookId||'':''},await this.segredo())};
  await this.store.salvarIntegracao(row);return{integracao:await this.publica(row,origin)};
 }
 async testar(owner,id){const r=await this.propria(owner,id);if(r.provedor!=='revolut')return super.testar(owner,id);await(await this.client(r)).testar();r.verificada_em=new Date().toISOString();await this.store.salvarIntegracao(r);return{ok:true,mensagem:'Consulta Merchant confirmada. Nenhum pedido de pagamento foi criado.'};}
 async registrarWebhook(owner,id,origin){
  const r=await this.revolutDoDono(owner,id),url=(await this.publica(r,origin)).webhook,u=new URL(url);
  if(u.protocol!=='https:'||/^(localhost|127\.|\[::1\])/.test(u.hostname))throw fail('Publique o servidor e configure SITE_URL com o endereço público HTTPS antes de registrar os eventos.');
  const client=await this.client(r),list=await client.listarWebhooks(),existente=list.webhooks?.find(w=>w.url===url);
  // Recuperar o endpoint existente torna uma repetição segura mesmo após timeout na criação.
  const hook=existente?await client.obterWebhook(existente.id):await client.criarWebhook(url);
  if(!uuid(hook.id)||typeof hook.signing_secret!=='string'||!hook.signing_secret||hook.url!==url)throw fail('Não foi possível conferir o segredo do webhook Revolut.',502);
  const d=await this.credenciais(r);r.token_ciphertext=cifrarSessaoMeta({...d,signingSecret:hook.signing_secret,webhookId:hook.id},await this.segredo());r.atualizado_em=new Date().toISOString();await this.store.salvarIntegracao(r);
  return{ok:true,mensagem:'Endpoint registrado. Assinaturas dos eventos serão verificadas no servidor.'};
 }
 async dto(p){return{...await super.dto(p),moeda:p.moeda||'BRL',checkoutUrl:p.checkout_url||'',estadoProvedor:p.provider_state||'',criadaEm:p.criado_em};}
 async criarCheckout(owner,b){
  const r=await this.revolutDoDono(owner,b.id);if(!r.ativa)throw fail('Ative novas cobranças nesta conexão.',409);
  const cred=await this.credenciais(r);if(!cred.signingSecret)throw fail('Registre o endpoint de eventos antes de criar links de pagamento.',409);
  if(!uuid(b.requestId)||!['EUR','GBP','USD'].includes(b.moeda)||!Number.isSafeInteger(b.centavos)||b.centavos<100||b.centavos>10000000)throw fail('Escolha EUR, GBP ou USD e um valor entre 1,00 e 100.000,00, sem conversão automática.');
  const titulo=String(b.titulo||'Pagamento').trim().slice(0,120);let p=await this.store.pedidoDoPainel(owner,b.requestId);
  if(p){if(p.integracao_id!==r.id||p.centavos!==b.centavos||p.moeda!==b.moeda||p.titulo!==titulo)throw fail('Os dados deste pedido mudaram. Inicie um novo pedido.',409);return this.dto(p);}
  const now=new Date().toISOString();p={id:randomUUID(),usuario_id:owner,integracao_id:r.id,pagina_id:null,request_id:b.requestId,visitante:null,plano_id:null,titulo,centavos:b.centavos,original_centavos:b.centavos,desconto:false,moeda:b.moeda,ambiente:r.ambiente,status:'creating',transaction_id:null,codigo:null,checkout_url:null,provider_state:null,acesso_hash:randomBytes(32).toString('hex'),criado_em:now,atualizado_em:now,pago_em:null};
  if(!await this.store.inserirPedido(p))return this.criarCheckout(owner,b);
  try{
   const j=await(await this.client(r)).criar({centavos:p.centavos,moeda:p.moeda,titulo,pedido:p.id});
   if(!uuid(j.id)||j.amount!==p.centavos||j.currency!==p.moeda)throw fail('A Revolut retornou um pedido incompatível.',502);
   const checkout_url=checkoutRevolut(j.checkout_url,r.ambiente);
   await this.store.atualizarPedido(p.id,{transaction_id:j.id,checkout_url,provider_state:j.state,status:'waiting',atualizado_em:new Date().toISOString()});
   await this.log(r,{origem:'api',tipo:'order-created',nome:'Pedido criado',referencia:j.id,resposta:201,verificacao:'API Revolut',duracao_ms:0});
   return this.dto(await this.store.pedido(p.id));
  }catch(e){await this.store.atualizarPedido(p.id,{status:'error',atualizado_em:new Date().toISOString()});await this.log(r,{origem:'api',tipo:'order-create-error',nome:'Criação não confirmada',referencia:p.id,resposta:e.status||503,verificacao:'Consultar antes de repetir',duracao_ms:0});throw e;}
 }
 // Plano internacional da bio: pedido Revolut criado pela API, vinculado à página, ao plano e ao visitante.
 // O comprador só escolhe o plano; valor, moeda e conexão vêm da página publicada. Cartão é digitado só na Revolut.
 async criarRevolutNaPagina(page,b){
  if(!uuid(b.requestId)||!uuid(b.visitante))throw fail('Requisição de pagamento inválida.');
  const plano=(page.config.botoes||[]).find(x=>x.id===b.plano&&x.ativo!==false&&x.tipo==='link'&&x.cobranca==='revolut');
  if(!plano)throw fail('Plano não disponível.',404);
  if(!['EUR','GBP','USD'].includes(plano.moeda)||!Number.isSafeInteger(plano.centavos)||plano.centavos<100||plano.centavos>10000000)throw fail('Este plano precisa de moeda EUR, GBP ou USD e valor entre 1,00 e 100.000,00.',409);
  const amb=plano.ambienteCobranca==='sandbox'?'sandbox':'producao',r=(await this.integracoesRapido(page.usuario_id)).find(x=>x.provedor==='revolut'&&x.ambiente===amb&&x.ativa);
  if(!r)throw fail('O recebedor ainda não conectou a Revolut para pagamentos internacionais.',409);
  const cred=await this.credenciais(r);if(!cred.signingSecret)throw fail('O recebedor ainda não ativou a confirmação automática da Revolut.',409);
  const titulo=String(plano.titulo||'Pagamento').trim().slice(0,120);
  let p=await this.store.pedirPorChave(page.id,b.requestId);
  if(p&&(p.visitante!==b.visitante||p.plano_id!==plano.id||p.centavos!==plano.centavos||p.moeda!==plano.moeda||p.integracao_id!==r.id))throw fail('O plano ou os dados mudaram. Recarregue a página antes de tentar de novo.',409);
  if(p&&(p.checkout_url||p.status==='paid'))return this.dto(p);
  if(!p){const now=new Date().toISOString();p={id:randomUUID(),usuario_id:page.usuario_id,integracao_id:r.id,pagina_id:page.id,request_id:b.requestId,visitante:b.visitante,plano_id:plano.id,titulo,centavos:plano.centavos,original_centavos:plano.centavos,desconto:false,moeda:plano.moeda,ambiente:r.ambiente,status:'creating',transaction_id:null,codigo:null,checkout_url:null,provider_state:null,acesso_hash:'',criado_em:now,atualizado_em:now,pago_em:null};p.acesso_hash=createHash('sha256').update(await this.tokenPedido(p)).digest('hex');if(!await this.store.inserirPedido(p))return this.criarRevolutNaPagina(page,b);}
  try{
   const j=await(await this.client(r)).criar({centavos:p.centavos,moeda:p.moeda,titulo,pedido:p.id});
   if(!uuid(j.id)||j.amount!==p.centavos||j.currency!==p.moeda)throw fail('A Revolut retornou um pedido incompatível.',502);
   const checkout_url=checkoutRevolut(j.checkout_url,r.ambiente),agora=new Date().toISOString();
   await this.store.atualizarPedido(p.id,{transaction_id:j.id,checkout_url,provider_state:j.state,status:'waiting',atualizado_em:agora});
   await this.log(r,{origem:'api',tipo:'order-created',nome:'Pedido criado (bio)',referencia:j.id,resposta:201,verificacao:'API Revolut',duracao_ms:0});
   return this.dto({...p,transaction_id:j.id,checkout_url,provider_state:j.state,status:'waiting',atualizado_em:agora});
  }catch(e){await this.store.atualizarPedido(p.id,{status:'error',atualizado_em:new Date().toISOString()});await this.log(r,{origem:'api',tipo:'order-create-error',nome:'Criação não confirmada (bio)',referencia:p.id,resposta:e.status||503,verificacao:'Consultar antes de repetir',duracao_ms:0});throw e;}
 }
 async consultarPedido(p,r){
  if(r?.provedor!=='revolut')return super.consultarPedido(p,r);
  // Pago é final: não consulta de novo (e não apaga o estado da entrega guardado no pedido).
  if(p.status==='paid'||!p.transaction_id)return p;
  const j=await(await this.client(r)).consultar(p.transaction_id);
  if(j.id!==p.transaction_id||j.amount!==p.centavos||j.currency!==p.moeda)throw fail('A confirmação não corresponde ao pedido, valor e moeda desta cobrança.',409);
  const patch={provider_state:String(j.state||'').slice(0,60),atualizado_em:new Date().toISOString()};
  if(j.state==='completed'){patch.status='paid';patch.pago_em=p.pago_em||new Date().toISOString();await this.store.confirmarPedido(p.id,patch);try{await this.aoPagar?.({...p,...patch});}catch{}}
  else{if(['failed','cancelled'].includes(j.state))patch.status='error';await this.store.atualizarPedido(p.id,patch);}
  return this.store.pedido(p.id);
 }
 async webhookRevolut(id,raw,headers){
  const r=uuid(id)?await this.store.integracao(id):null;if(r?.provedor!=='revolut')throw fail('Destino não encontrado.',404);
  const cred=await this.credenciais(r);verificarWebhookRevolut(raw,headers,cred.signingSecret);
  let body;try{body=JSON.parse(raw.toString('utf8'));}catch{throw fail('Evento inválido.');}
  const tipo=String(body.event||'UNKNOWN').slice(0,100),ref=uuid(body.order_id)?body.order_id:'';if(!ref)throw fail('Evento sem identificação do pedido.');
  const inicio=Date.now();let verificacao='Assinatura HMAC · informativo';
  try{
   let p=await this.store.pedidoTransacao(r.id,ref);
   if(!p){const j=await(await this.client(r)).consultar(ref),reference=j.merchant_order_data?.reference;if(uuid(reference)){const candidate=await this.store.pedido(reference);if(candidate?.integracao_id===r.id&&!candidate.transaction_id&&j.amount===candidate.centavos&&j.currency===candidate.moeda){await this.store.atualizarPedido(candidate.id,{transaction_id:ref});p={...candidate,transaction_id:ref};}}}
   if(p){const updated=await this.consultarPedido(p,r);verificacao=updated.status==='paid'?'HMAC + pedido completed':'HMAC + consulta '+(updated.provider_state||'pendente');}
   await this.log(r,{origem:'webhook',tipo,nome:({ORDER_COMPLETED:'Pagamento concluído',ORDER_AUTHORISED:'Pagamento autorizado',ORDER_CANCELLED:'Pedido cancelado'})[tipo]||tipo,referencia:ref,resposta:200,verificacao,duracao_ms:Date.now()-inicio});return{ok:true};
  }catch(e){await this.log(r,{origem:'webhook',tipo,nome:tipo,referencia:ref,resposta:e.status||503,verificacao:'HMAC válido · falha na consulta',duracao_ms:Date.now()-inicio});throw e;}
 }
 async pedidosDoPainel(owner,id){const r=await this.revolutDoDono(owner,id),{pedidos}=await this.store.dados(owner,new Date(Date.now()-30*86400000).toISOString());return{pedidos:await Promise.all(pedidos.filter(p=>p.integracao_id===r.id).sort((a,b)=>b.criado_em.localeCompare(a.criado_em)).slice(0,30).map(p=>this.dto(p)))};}
 async consultarDoPainel(owner,id,pedido){const r=await this.revolutDoDono(owner,id),p=await this.store.pedido(pedido);if(!p||p.usuario_id!==owner||p.integracao_id!==r.id)throw fail('Pedido não encontrado nesta conexão.',404);return this.dto(await this.consultarPedido(p,r));}
}
