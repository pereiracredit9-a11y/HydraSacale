// Regras do saldo do Hydra SMS: recarga por Pix (NxGate do administrador), compra com dono, preço e estorno.
// Nada que o navegador ou um webhook diga vale dinheiro: pagamento e pedido são sempre confirmados na origem.
import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
// Gmail no cadastro: preço = custo do fornecedor + MARGEM_ABA (admin 0); nunca compra acima de TETO_CADASTRO_GMAIL de custo.
export const PRECO_CADASTRO=50,TETO_CADASTRO=70,TETO_CADASTRO_GMAIL=300,MARGEM_ABA=0,RECARGA_MIN=150,RECARGA_MAX=100000;
const DOMINIO_CADASTRO=/^(?:mail|email|yandex|icloud)\.com$/;
// Oferta mail.com/email.com/yandex.com/icloud.com mais barata no teto. Com domínio pedido, só ele serve: nunca troca por outro.
const ofertaMail=(precos,domain)=>precos.filter(p=>(domain?p.domain===domain:DOMINIO_CADASTRO.test(p.domain))&&p.estoque>0&&p.centavos<=TETO_CADASTRO).sort((a,b)=>a.centavos-b.centavos)[0];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,ID_FORNECEDOR=/^[a-zA-Z0-9]{8,64}$/;
const DEVOLVIDOS=new Set(['refund','canceled','failed']),FINAIS=new Set([...DEVOLVIDOS,'received','sms_received','recusado']);
// Recusas que garantem que nada foi comprado, mesmo depois de uma tentativa sem resposta.
const RECUSAS=new Set(['NO_STOCK','MAX_PRICE_EXCEEDED','INSUFFICIENT_BALANCE','OUT_OF_STOCK','DOMAIN_UNAVAILABLE','SERVICE_NOT_FOUND','SALES_PAUSED','VALIDATION_ERROR','IDEMPOTENCY_CONFLICT','UNAUTHORIZED','IP_NOT_ALLOWED','API_BLOCKED','ACCOUNT_BLOCKED','API_DISABLED','NOT_CONFIGURED','PRICE_CHANGED']);
const INDISPONIVEL='Compra indisponível agora. Seu saldo não foi descontado.';
const falha=(m,status=400)=>Object.assign(Error(m),{status});
const igual=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y);};

export class HydraCarteira{
 constructor({store,smsbear,sirius=null,pagamentos,agora=Date.now,espera=ms=>new Promise(r=>setTimeout(r,ms))}){Object.assign(this,{store,smsbear,sirius,pagamentos,agora,espera});this.consultas=new Map();}
 async assinatura(tipo,id){return createHmac('sha256',await this.pagamentos.segredo()).update('hydra/'+tipo+'/'+id).digest('base64url');}
 async webhook(tipo,id,origin){return /^https:\/\//.test(origin||'')?origin.replace(/\/$/,'')+'/api/webhooks/hydrasms/'+tipo+'/'+id+'/'+await this.assinatura(tipo,id):undefined;}
 // No máximo uma consulta externa a cada 5 s por item.
 liberar(chave){const agora=this.agora(),ult=this.consultas.get(chave);if(ult!==undefined&&agora-ult<5000)return false;this.consultas.set(chave,agora);if(this.consultas.size>2000)this.consultas.delete(this.consultas.keys().next().value);return true;}

 async definirRecebedor(adminId,integracaoId){
  const r=await this.pagamentos.propria(adminId,integracaoId);
  if((r.provedor||'nxgate')!=='nxgate'||r.ambiente!=='producao'||!r.ativa)throw falha('Escolha uma integração NxGate ativa, em produção.');
  await this.store.salvarConfig({usuario_id:adminId,integracao_id:r.id});return {ok:true,integracaoId:r.id};
 }
 async recebedor(){return (await this.store.config())?.integracao_id||'';}
 recargaDto(r){return {id:r.id,centavos:r.centavos,codigo:r.codigo||'',status:r.status};}
 async clienteDe(integracaoId){
  const r=await this.pagamentos.store.integracao(integracaoId);if(!r||!r.ativa)throw falha('A recarga por Pix ainda não está disponível. Avise o administrador.',409);
  const cred=await this.pagamentos.credenciais(r);return this.pagamentos.makeClient(cred.chave,r.ambiente);
 }
 async recarregar(owner,centavos,origin){
  if(!Number.isSafeInteger(centavos)||centavos<RECARGA_MIN||centavos>RECARGA_MAX)throw falha('A recarga vai de R$ 1,50 a R$ 1.000,00.');
  const cfg=await this.store.config();if(!cfg)throw falha('A recarga por Pix ainda não está disponível. Avise o administrador.',409);
  const client=await this.clienteDe(cfg.integracao_id);
  const r={id:randomUUID(),usuario_id:owner,centavos,status:'criando',integracao_id:cfg.integracao_id,transaction_id:null,codigo:null,criado_em:new Date(this.agora()).toISOString()};
  await this.store.salvarRecarga(r);
  try{
   const j=await client.criar({centavos,pedido:r.id,webhook:await this.webhook('pix',r.id,origin),descricao:'Saldo Hydra SMS'});
   if(typeof j.idTransaction!=='string'||!j.idTransaction||j.idTransaction.length>200)throw falha('A NxGate não retornou uma identificação válida para a cobrança.',502);
   Object.assign(r,{transaction_id:j.idTransaction,codigo:String(j.paymentCode||'').slice(0,4096),status:'aguardando'});
  }catch(e){await this.store.salvarRecarga({...r,status:'erro'});throw e;}
  await this.store.salvarRecarga(r);return this.recargaDto(r);
 }
 async confirmarRecarga(r){
  if(r.status!=='aguardando'||!r.transaction_id)return r;
  const j=await (await this.clienteDe(r.integracao_id)).consultar(r.transaction_id);
  if(j.status!=='paid'||j.currency!=='BRL'||j.transaction_id!==r.transaction_id||Math.round(Number(j.amount)*100)!==r.centavos)return r;
  await this.store.creditar(r.usuario_id,r.centavos,'recarga:'+r.id);
  const paga={...r,status:'paga'};await this.store.salvarRecarga(paga);return paga;
 }
 async conferirRecarga(owner,id){
  let r=UUID.test(id||'')?await this.store.recarga(id):null;if(!r||r.usuario_id!==owner)throw falha('Recarga não encontrada.',404);
  if(r.status==='aguardando'&&this.liberar('pix/'+r.id))r=await this.confirmarRecarga(r);
  return {...this.recargaDto(r),saldo:await this.store.saldo(owner)};
 }
 async webhookRecarga(id,assinatura){
  if(!igual(assinatura,await this.assinatura('pix',id)))throw falha('Destino não autorizado.',401);
  const r=await this.store.recarga(id);if(!r)throw falha('Recarga não encontrada.',404);
  await this.confirmarRecarga(r);return {ok:true};
 }

 dto(p,admin=false){
  const d=p.dados||{};
  return {id:p.id,tipo:p.tipo,uso:p.uso,status:p.status,provedor:d.provedor||'smsbear',servidor:d.servidor||null,preco:p.preco,...(admin?{custo:p.custo}:{}),email:d.email||'',numero:d.numero||'',codigo:d.codigo||'',codigos:d.codigos||[],mensagem:d.mensagem||'',site:d.site||'',domain:d.domain||'',service:d.service||'',country:d.country||'',estornado:!!p.estornado,criadoEm:p.criado_em};
 }
 async precos(admin,tipo,filtro){
  const r=await (tipo==='sms'?this.smsbear.precosSms(filtro):this.smsbear.precosEmail(filtro));
  return admin?r:{precos:r.precos.map(p=>({...p,centavos:p.centavos+MARGEM_ABA}))};
 }
 // Ofertas do domínio para o Instagram. Se o filtro por domínio do fornecedor vier vazio, confere a lista do site (a mesma da aba Hydra SMS).
 async ofertasDe(domain){
  const doDominio=r=>r.precos.map(p=>({...p,domain:String(p.domain).trim().toLowerCase()})).filter(p=>p.domain===domain);
  const filtrado=doDominio(await this.smsbear.precosEmail({site:'instagram.com',domain}));
  return filtrado.length?filtrado:doDominio(await this.smsbear.precosEmail({site:'instagram.com'}));
 }
 // Oferta de Gmail mais barata para cadastro do Instagram, dentro do teto de custo; sem oferta, diz por quê.
 async analisarGmail(){
  const todas=await this.ofertasDe('gmail.com'),comEstoque=todas.filter(p=>p.estoque>0&&p.centavos>0).sort((a,b)=>a.centavos-b.centavos),oferta=comEstoque.find(p=>p.centavos<=TETO_CADASTRO_GMAIL)||null;
  const falta=oferta?'':!todas.length?'nao-listado':!comEstoque.length?'sem-estoque':'acima-do-teto';
  return {oferta,falta,menor:comEstoque[0]?.centavos};
 }
 async ofertaGmail(){return (await this.analisarGmail()).oferta;}
 // Preço que a tela mostra antes de comprar o e-mail do cadastro (sem cobrar nada).
 async precoCadastro(admin,domain){
  domain=String(domain||'').trim().toLowerCase();
  if(domain==='gmail.com'){const o=await this.ofertaGmail();return {domain,centavos:o?(admin?0:o.centavos+MARGEM_ABA):null,tetoCusto:TETO_CADASTRO_GMAIL,disponivel:!!o};}
  if(domain&&!DOMINIO_CADASTRO.test(domain))throw falha('O cadastro aceita e-mail Gmail, Yandex, iCloud, mail.com ou email.com.');
  const precos=domain?await this.ofertasDe(domain):(await this.smsbear.precosEmail({site:'instagram.com',domain})).precos;
  const o=ofertaMail(precos,domain);
  return {domain:o?.domain||domain||'mail.com',centavos:admin?0:PRECO_CADASTRO,tetoCusto:TETO_CADASTRO,disponivel:!!o};
 }
 // Define o que será pedido ao fornecedor, quanto a pessoa paga e o teto de custo.
 // Gmail do Sirius Mail na aba: o usuário paga do saldo (custo + margem), o administrador compra sem cobrança.
 async ofertaSirius(admin){
  if(!this.sirius?.configurado())return {disponivel:false,configurado:false,servidores:[]};
  try{return {disponivel:true,configurado:true,site:'instagram.com',domain:'gmail.com',gratis:true,saldoSirius:await this.sirius.saldo?.()??null,servidores:(await this.sirius.servidores()).map(s=>({servidor:s.servidor,estoque:s.estoque,disponivel:s.disponivel,centavos:s.centavos}))};}
  catch(e){return {disponivel:false,configurado:true,servidores:[],motivo:admin?String(e.message||e).slice(0,160):'Consulta indisponível agora.'};}
 }
 async cotarSirius({admin,uso,tipo,servidor,maxPrice}){
  if(tipo!=='email'||uso!=='aba'||!this.sirius?.configurado())throw falha('O Gmail do Sirius não está disponível agora.',409);
  servidor=Number(servidor);if(![1,2].includes(servidor))throw falha('Escolha o Servidor 1 ou 2.');
  const s=(await this.sirius.servidores()).find(x=>x.servidor===servidor);
  if(!s?.disponivel)throw falha('Sem Gmail neste servidor agora. Seu saldo não foi descontado.',409);
  const final=s.centavos+MARGEM_ABA,limite=maxPrice===undefined||maxPrice===null||maxPrice===''?null:Number(maxPrice);
  if(!admin&&limite!==null&&final>Math.round(limite*100))throw falha('O preço atual passou do limite que você definiu.',409);
  return {preco:admin?0:final,dados:{provedor:'sirius',site:'instagram.com',domain:'gmail.com',servidor,maxPrice:s.centavos/100}};
 }
 async cotar({admin,tipo,uso,service,country,site,domain,maxPrice,provedor,servidor}){
  if(provedor==='sirius')return this.cotarSirius({admin,uso,tipo,servidor,maxPrice});
  const norm=v=>String(v||'').trim().toLowerCase();
  // Número SMS para o cadastro: mesmo caminho da aba, com o serviço e o país do Instagram.
  if(uso==='cadastro'&&tipo==='sms'){
   const dados={service:norm(service)||'instagram',country:norm(country)||'brazil'};
   const {precos}=await this.smsbear.precosSms(dados);
   const o=precos.find(p=>p.service===dados.service&&p.country===dados.country&&p.estoque>0&&p.centavos>0);
   if(!o)throw falha('Sem número de '+dados.service+' no país '+dados.country+' agora. Seu saldo não foi descontado.',409);
   const limite=maxPrice===undefined||maxPrice===null||maxPrice===''?null:Number(maxPrice);
   if(!admin&&limite!==null&&(o.centavos+MARGEM_ABA)>Math.round(limite*100))throw falha('O preço atual passou do limite que você definiu.',409);
   return {preco:admin?0:o.centavos+MARGEM_ABA,dados:{...dados,maxPrice:o.centavos/100}};
  }
  if(uso==='cadastro'){
   domain=norm(domain);if(tipo!=='email'||domain&&domain!=='gmail.com'&&!DOMINIO_CADASTRO.test(domain))throw falha('O cadastro aceita e-mail Gmail, Yandex, iCloud, mail.com ou email.com.');
   if(domain==='gmail.com'){
    const o=await this.ofertaGmail();if(!o)throw falha('Sem Gmail disponível por este preço agora. Seu saldo não foi descontado.',409);
    return {preco:admin?0:o.centavos+MARGEM_ABA,dados:{site:'instagram.com',domain:'gmail.com',maxPrice:o.centavos/100}};
   }
   const precos=domain?await this.ofertasDe(domain):(await this.smsbear.precosEmail({site:'instagram.com',domain})).precos;
   const o=ofertaMail(precos,domain);
   if(!o)throw falha('Sem '+(domain||'e-mail')+' disponível por este preço agora. Seu saldo não foi descontado.',409);
   return {preco:admin?0:PRECO_CADASTRO,dados:{site:'instagram.com',domain:o.domain,maxPrice:TETO_CADASTRO/100}};
  }
  const dados=tipo==='sms'?{service:norm(service),country:norm(country)}:{site:norm(site),domain:norm(domain)};
  if(Object.values(dados).some(v=>!v))throw falha(tipo==='sms'?'Escolha o serviço e o país.':'Escolha o site e o domínio do e-mail.');
  const limite=maxPrice===undefined||maxPrice===null||maxPrice===''?null:Number(maxPrice);
  if(admin)return {preco:0,dados:{...dados,...(limite===null?{}:{maxPrice:limite})}};
  const {precos}=await (tipo==='sms'?this.smsbear.precosSms(dados):this.smsbear.precosEmail(dados));
  const o=precos.find(p=>(tipo==='sms'?p.service===dados.service&&p.country===dados.country:p.domain===dados.domain)&&p.estoque>0&&p.centavos>0);
  if(!o)throw falha('Sem estoque agora. Seu saldo não foi descontado.',409);
  // Na tela o limite é sobre o preço final (já com a margem).
  if(limite!==null&&(o.centavos+MARGEM_ABA)>Math.round(limite*100))throw falha('O preço atual passou do limite que você definiu.',409);
  return {preco:o.centavos+MARGEM_ABA,dados:{...dados,maxPrice:o.centavos/100}};
 }
 async abrir({owner,tipo,uso,preco,dados,origin,id=randomUUID()}){
  const p={id,usuario_id:owner,tipo,uso,fornecedor_id:null,status:'comprando',preco,custo:0,dados:{...dados,origin:origin||''},estornado:false,criado_em:new Date(this.agora()).toISOString()};
  if(preco>0)await this.store.debitar(owner,preco,'compra:'+p.id);
  try{await this.store.salvarPedido(p);}catch(e){if(preco>0)await this.store.creditar(owner,preco,'estorno:'+p.id);throw e;}
  return p;
 }
 async estornar(p){if(p.preco>0)await this.store.creditar(p.usuario_id,p.preco,'estorno:'+p.id);p.estornado=p.preco>0;}
 // Compra no fornecedor. A chave é o id do pedido local: repetir não cobra de novo.
 async tentar(p,admin,houveDuvida=false){
  const d=p.dados,extra={chave:p.id,webhook:await this.webhook('pedido',p.id,d.origin),maxPrice:d.maxPrice};
  for(let i=0;i<3;i++){
   let r;
   try{
    r=d.reusoDe?await this.smsbear.reutilizarEmail(d.reusoDe,{chave:p.id,webhook:extra.webhook})
     :d.provedor==='sirius'?await this.sirius.comprarEmail({chave:p.id,maxPrice:d.maxPrice,servidor:d.servidor})
     :p.tipo==='sms'?await this.smsbear.comprarSms({service:d.service,country:d.country,...extra})
     :await this.smsbear.comprarEmail({site:d.site,domain:d.domain,...extra});
    if(!ID_FORNECEDOR.test(r?.id||''))throw Object.assign(falha('Resposta incompleta do fornecedor.',502),{incerto:true});
   }catch(e){
    if(e.incerto||houveDuvida&&!RECUSAS.has(e.codigo)){houveDuvida=true;if(i<2)await this.espera(500*(i+1));continue;}
    await this.estornar(p);p.status='recusado';await this.store.salvarPedido(p);
    if(!admin&&e.codigo==='INSUFFICIENT_BALANCE')throw falha(INDISPONIVEL,409);
    throw e;
   }
   p.fornecedor_id=r.id;p.status=r.status;p.custo=r.centavos;p.dados={...d,...(r.email?{email:r.email}:{}),...(r.numero?{numero:r.numero}:{})};
   const final=r.centavos+MARGEM_ABA;
   if((p.uso==='aba'||p.uso==='cadastro'&&d.domain==='gmail.com')&&p.preco>final&&r.centavos>0){await this.store.creditar(p.usuario_id,p.preco-final,'diferenca:'+p.id);p.preco=final;}
   if(DEVOLVIDOS.has(p.status))await this.estornar(p);
   await this.store.salvarPedido(p);return p;
  }
  return p;
 }
 async comprar({owner,admin=false,uso='aba',tipo,origin,chave,...pedido}){
  uso=uso==='cadastro'?'cadastro':'aba';tipo=tipo==='sms'?'sms':'email';
  // Com chave, repetir o pedido (página recarregada, clique duplo) devolve a mesma compra.
  const id=UUID.test(chave||'')?chave.toLowerCase():undefined;
  if(!id)return this.comprarNova({owner,admin,uso,tipo,origin,pedido});
  this.emCurso??=new Map();const trava=owner+'/'+id;
  if(!this.emCurso.has(trava))this.emCurso.set(trava,(async()=>{
   const antes=await this.store.pedido(id);
   if(!antes)return this.comprarNova({owner,admin,uso,tipo,origin,pedido,id});
   if(antes.usuario_id!==owner)throw falha('Pedido não encontrado.',404);
   if(antes.status==='comprando'&&this.agora()-Date.parse(antes.criado_em)>60000&&this.liberar('compra/'+antes.id))return this.dto(await this.tentar(antes,admin,true),admin);
   return this.dto(antes,admin);
  })().finally(()=>this.emCurso.delete(trava)));
  return this.emCurso.get(trava);
 }
 async comprarNova({owner,admin,uso,tipo,origin,pedido,id}){
  const adminReal=admin;if(pedido.provedor==='sirius')admin=true; // carteira pública: o Gmail sai do saldo do Sirius, ninguém é debitado
  const cot=await this.cotar({admin,tipo,uso,...pedido});
  const p=await this.abrir({owner,tipo,uso,origin,id,...cot});
  return this.dto(await this.tentar(p,admin),adminReal);
 }
 async meu(owner,admin,id){const p=UUID.test(id||'')?await this.store.pedido(id):null;if(!p||!admin&&p.usuario_id!==owner)throw falha('Pedido não encontrado.',404);return p;}
 async atualizar(p){
  if(FINAIS.has(p.status)||!p.fornecedor_id)return p;
  const r=await (p.dados?.provedor==='sirius'?this.sirius.pedidoEmail(p.fornecedor_id):p.tipo==='sms'?this.smsbear.pedidoSms(p.fornecedor_id):this.smsbear.pedidoEmail(p.fornecedor_id));
  const atual=await this.store.pedido(p.id);if(!atual||FINAIS.has(atual.status))return atual||p;
  atual.status=r.status||atual.status;
  atual.dados={...atual.dados,...(r.email&&!atual.dados?.email?{email:r.email}:{}),...(r.codigo?{codigo:r.codigo}:{}),...(r.codigos?.length?{codigos:r.codigos,codigo:r.codigos.at(-1).codigo}:{}),...(r.mensagem?{mensagem:r.mensagem}:{})};
  if(DEVOLVIDOS.has(atual.status))await this.estornar(atual);
  await this.store.salvarPedido(atual);return atual;
 }
 async consultar(owner,admin,id){let p=await this.meu(owner,admin,id);if(this.liberar('pedido/'+p.id))p=await this.atualizar(p);return this.dto(p,admin);}
 async cancelar(owner,admin,id){
  const p=await this.meu(owner,admin,id);if(FINAIS.has(p.status)||!p.fornecedor_id)throw falha('Este pedido não pode mais ser cancelado.',409);
  await (p.dados?.provedor==='sirius'?this.sirius.cancelarEmail(p.fornecedor_id):p.tipo==='sms'?this.smsbear.cancelarSms(p.fornecedor_id):this.smsbear.cancelarEmail(p.fornecedor_id));
  return this.dto(await this.atualizar(p),admin);
 }
 async reutilizar(owner,admin,id,origin){
  const p=await this.meu(owner,admin,id);if(p.tipo!=='email'||p.status!=='received')throw falha('Só e-mails com mensagem recebida podem receber outro código.',409);
  if(p.dados?.provedor==='sirius')throw falha('Este Gmail do Sirius recebe os novos códigos sozinho enquanto estiver ativo. Use o mesmo endereço.',409);
  let preco=0;
  if(!admin){
   if(p.uso==='cadastro')preco=p.dados.domain==='gmail.com'?(await this.cotar({admin,tipo:'email',uso:'cadastro',domain:'gmail.com'})).preco:PRECO_CADASTRO;
   else preco=(await this.cotar({admin,tipo:'email',uso:'aba',site:p.dados.site,domain:p.dados.domain})).preco;
  }
  const {site,domain,email}=p.dados;
  const novo=await this.abrir({owner,tipo:'email',uso:p.uso,preco,origin,dados:{site,domain,email,reusoDe:p.fornecedor_id}});
  return this.dto(await this.tentar(novo,admin),admin);
 }
 async listar(owner,admin=false){return (await this.store.pedidos(owner)).map(p=>this.dto(p,admin));}
 // Retoma compras sem resposta e confere pedidos abertos, para o estorno valer mesmo com a página fechada.
 async reconciliar(owner){
  const abertos=(await this.store.pedidos(owner)).filter(p=>!FINAIS.has(p.status)).slice(0,10);
  for(const p of abertos){
   try{
    const idade=this.agora()-Date.parse(p.criado_em);
    if(p.status==='comprando'){if(idade>60000&&idade<86400000&&this.liberar('compra/'+p.id))await this.tentar(p,false,true);}
    else if(this.liberar('pedido/'+p.id))await this.atualizar(p);
   }catch{ /* um pedido com problema não trava a carteira */ }
  }
 }
 async resumo(owner,admin=false){
  await this.reconciliar(owner);
  const recargas=[];
  for(const r of await this.store.recargasPendentes(owner)){
   let atual=r;if(this.liberar('pix/'+r.id))try{atual=await this.confirmarRecarga(r);}catch{}
   if(atual.status==='aguardando')recargas.push(this.recargaDto(atual));
  }
  // Preço do Gmail no cadastro que a pessoa paga (admin 0). null = indisponível, com o motivo; nunca quebra o resumo.
  let precoCadastroGmail=null,motivoGmail='';
  try{
   const {oferta,falta,menor}=await this.analisarGmail(),reais=c=>'R$ '+(c/100).toFixed(2).replace('.',',');
   if(oferta)precoCadastroGmail=admin?0:oferta.centavos+MARGEM_ABA;
   else motivoGmail={'nao-listado':'o fornecedor não listou gmail.com para instagram.com','sem-estoque':'sem estoque no fornecedor','acima-do-teto':'preço do fornecedor acima do limite'+(admin?' ('+reais(menor)+', limite '+reais(TETO_CADASTRO_GMAIL)+')':'')}[falta];
  }catch(e){motivoGmail='não consegui consultar o fornecedor'+(admin?': '+String(e.message||e).slice(0,160):' agora');}
  return {saldo:await this.store.saldo(owner),recargas,precoCadastro:PRECO_CADASTRO,precoCadastroGmail,...(motivoGmail?{motivoGmail}:{})};
 }
 async webhookPedido(id,assinatura){
  if(!igual(assinatura,await this.assinatura('pedido',id)))throw falha('Destino não autorizado.',401);
  const p=await this.store.pedido(id);if(!p)throw falha('Pedido não encontrado.',404);
  await this.atualizar(p);return {ok:true};
 }
}
