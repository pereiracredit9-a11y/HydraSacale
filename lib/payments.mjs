import {anonimoCompra} from '../public/js/bio-purchase-identities.mjs';
import {bumpsSelecionados,aplicarBumps} from './bio-bumps.mjs';
import {randomUUID,randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {cifrarSessaoMeta,decifrarSessaoMeta} from './meta-session.mjs';
import {NxGate,classificarEventoNxGate} from './nxgate.mjs';
import {PaymentStore} from './payment-store.mjs';
const falha=(m,status=400)=>Object.assign(Error(m),{status});
const digest=s=>createHash('sha256').update(String(s)).digest('hex');
const igual=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y);};
const uuid=s=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s||'');
const ambiente=s=>s==='sandbox'?'sandbox':'producao';
export class Payments{
 // Cache curto das conexões do recebedor: evita uma ida ao banco a cada Pix gerado. Limpa ao salvar ou remover uma integração.
 async integracoesRapido(owner){const mapa=this._integCache||=new Map(),c=mapa.get(owner),agora=Date.now();const ver=this.store.versaoInteg||0;if(c&&agora-c.t<10000&&c.ver===ver)return c.v;const v=await this.store.integracoes(owner);mapa.set(owner,{t:agora,v,ver});if(mapa.size>500)mapa.delete(mapa.keys().next().value);return v;}
 constructor(manager,{store=new PaymentStore(manager),makeClient=(key,amb)=>new NxGate(key,{ambiente:amb})}={}){this.m=manager;this.store=store;this.makeClient=makeClient;}
 async segredo(){return 'pagamentos-v1/'+await this.m.segredo();}
 // Abre a credencial sem derrubar a tela: null quando a cifra deste servidor não
 // confere mais com a linha salva (chave de cifra trocada, backup restaurado etc.).
 // A chave de cifra do servidor pode ter mudado (env trocada, backup restaurado). Em vez
 // de exigir que cada criador cole a chave NxGate de novo, tentamos as chaves conhecidas.
 async segredosCifra(){
  const lista=[];
  const add=async(k)=>{try{const v=typeof k==='function'?await k():k;if(v&&!lista.includes(v))lista.push(v);}catch{}};
  await add(()=>this.segredo());
  await add(()=>this.m.segredo());
  for(const bruto of [process.env.ZERNIO_TOKEN_ENCRYPTION_KEY,process.env.INSTAGRAM_TOKEN_ENCRYPTION_KEY]){
   if(typeof bruto==='string'&&bruto.length>=32){await add(bruto);await add('pagamentos-v1/'+bruto);}
  }
  return lista;
 }
 async abrir(row){
  for(const segredo of await this.segredosCifra()){
   try{const d=decifrarSessaoMeta(row.token_ciphertext,segredo);if(d&&d.owner===row.usuario_id&&d.id===row.id)return d;}catch{}
  }
  return null;
 }
 async motivoIlegivel(row){
  for(const segredo of await this.segredosCifra()){
   let d=null;try{d=decifrarSessaoMeta(row.token_ciphertext,segredo);}catch{continue;}
   if(!d)continue;
   if(d.owner!==row.usuario_id)return 'dono-diferente';
   if(d.id!==row.id)return 'id-diferente';
   return 'ok';
  }
  const campos = Object.keys(row || {}).length;
  const cifra = String((row && row.token_ciphertext) || '').length;
  const lista = await this.segredosCifra();
  return 'nenhuma-chave-abre:campos=' + campos + ',cifra=' + cifra + ',chaves=' + lista.length;
 }
 async credenciais(row){const d=await this.abrir(row);if(!d)throw falha('A chave salva desta conexão não abre mais neste servidor ('+(await this.motivoIlegivel(row))+'). Cole a chave NxGate de novo em Pagamentos para reconectar.',409);return d;}
 async publica(row,origin){const d=await this.abrir(row);return{id:row.id,nome:row.nome,ambiente:row.ambiente,mascara:row.mascara,ativa:row.ativa,verificadaEm:row.verificada_em,criadaEm:row.criado_em,chaveIlegivel:!d,webhook:d?origin.replace(/\/$/,'')+'/api/webhooks/nxgate/'+row.id+'/'+d.webhook:''};}
 async listar(owner,origin){return{integracoes:await Promise.all((await this.store.integracoes(owner)).map(r=>this.publica(r,origin)))};}
 async salvar(owner,b,origin){
  // `abrir` em vez de `credenciais`: uma linha que não decifra mais não pode
  // impedir o dono de colar a chave de novo e reconectar a conexão.
  const amb=ambiente(b.ambiente),antes=(await this.store.integracoes(owner)).find(r=>(r.provedor||'nxgate')==='nxgate'&&r.ambiente===amb),old=antes?await this.abrir(antes):null;
  const token=String(b.chave||old?.chave||'').trim();
  if(!/^[A-Za-z0-9_.-]{16,512}$/.test(token)||amb==='sandbox'&&!token.startsWith('nxg_test_')||amb==='producao'&&token.startsWith('nxg_test_'))throw falha('Informe uma chave NxGate completa e compatível com o ambiente escolhido.');
  const id=antes?.id||randomUUID(),now=new Date().toISOString();
  const row={id,usuario_id:owner,ambiente:amb,nome:String(b.nome||'NxGate').trim().slice(0,80),mascara:token.slice(0,8)+'…'+token.slice(-4),ativa:b.ativa!==false,verificada_em:old&&old.chave===token?antes.verificada_em:null,criado_em:antes?.criado_em||now,atualizado_em:now,token_ciphertext:cifrarSessaoMeta({owner,id,chave:token,webhook:old?.webhook||randomBytes(24).toString('base64url')},await this.segredo())};
  await this.store.salvarIntegracao(row);return{integracao:await this.publica(row,origin)};
 }
 // Conexão NxGate da conta: vira o meio de pagamento automático das páginas que
 // não escolheram provedor. Prefere a que já foi verificada; usa a ativa como reserva.
 async nxgateDaConta(owner){
  const regs=await this.integracoesRapido(owner);
  const nx=(regs||[]).filter(r=>(r.provedor||'nxgate')==='nxgate'&&r.ativa!==false);
  // Produção verificada manda; sandbox só entra se for a única conexão da conta.
  const ordem=(r)=>(r.ambiente==='producao'?0:2)+(r.verificada_em?0:1);
  return nx.sort((a,b)=>ordem(a)-ordem(b))[0]||null;
 }
 async propria(owner,id){const r=await this.store.integracao(id);if(!r||r.usuario_id!==owner)throw falha('Integração não encontrada nesta conta.',404);return r;}
 async testar(owner,id){const r=await this.propria(owner,id),d=await this.credenciais(r);await this.makeClient(d.chave,r.ambiente).testar();r.verificada_em=new Date().toISOString();await this.store.salvarIntegracao(r);return{ok:true,verificadaEm:r.verificada_em,mensagem:'Permissão de consulta confirmada. Nenhuma cobrança foi criada.'};}
 async log(row,event){await this.store.evento({usuario_id:row.usuario_id,integracao_id:row.id,ambiente:row.ambiente,...event});}
 async tokenPedido(p){return createHmac('sha256',await this.segredo()).update('pedido/'+p.id+'/'+p.visitante).digest('base64url');}
 async dto(p){return{pedido:p.id,acesso:await this.tokenPedido(p),status:p.status,codigo:p.codigo||'',centavos:p.centavos,original:p.original_centavos,titulo:p.titulo,ambiente:p.ambiente,pagoEm:p.pago_em||null};}
 // Compras confirmadas nas últimas 24 h, sem dados pessoais: alimenta a notificação de prova social da página.
 async comprasRecentes(page){
  const c=page.config;if(c.provaSocial?.ativa===false||c.pagamento?.provedor!=='nxgate'||c.pagamento?.ambiente==='sandbox')return{compras:[]};
  const agora=Date.now(),desde=new Date(agora-86400000).toISOString();
  const pedidos=await this.store.comprasPublicas(page.usuario_id,page.id,desde);
  const compras=pedidos.filter(p=>p.pagina_id===page.id&&p.usuario_id===page.usuario_id&&p.status==='paid'&&p.ambiente==='producao'&&Number.isFinite(Date.parse(p.pago_em))&&Date.parse(p.pago_em)<=agora&&Date.parse(p.pago_em)>=agora-86400000).sort((a,b)=>String(b.pago_em).localeCompare(String(a.pago_em))).slice(0,100).map(p=>({titulo:String(p.titulo||'').split(' + ')[0].slice(0,80),segundos:Math.round((agora-Date.parse(p.pago_em))/1000),...(c.provaSocial.anonimos!==false?{anonimo:anonimoCompra(page.id+'/'+p.id)}:{})}));
  return{compras};
 }
 // Varias conexoes NxGate podem coexistir (duplicadas, uma sem permissao). A verificada
 // vai primeiro e, se a chave recusar a cobranca, a proxima assume sem o comprador ver erro.
 async criarComFallback(candidatas,cobranca,origin){
  let ultimo=null;
  for(const cand of candidatas){
   let cred;try{cred=await this.credenciais(cand);}catch(e){ultimo=e;continue;}
   const webhook=origin.replace(/\/$/,'')+'/api/webhooks/nxgate/'+cand.id+'/'+cred.webhook;
   try{
    const resposta=await this.makeClient(cred.chave,cand.ambiente).criar({...cobranca,webhook});
    return{resposta,integracao:cand};
   }catch(e){
    ultimo=e;
    if(e?.status!==401&&e?.status!==403)break; // chave recusada: tenta a proxima
   }
  }
  if(ultimo&&(ultimo.status===401||ultimo.status===403))throw falha('O pagamento desta p\u00e1gina est\u00e1 indispon\u00edvel agora. Avise quem te enviou o link; nenhuma cobran\u00e7a foi criada.',503);
  throw ultimo||falha('O pagamento desta p\u00e1gina est\u00e1 indispon\u00edvel agora.',503);
 }
 async criarNaPagina(page,b,origin){
  if(!uuid(b.requestId)||!uuid(b.visitante))throw falha('Requisição de pagamento inválida.');
  const c=page.config;if(c.pagamento?.provedor!=='nxgate')throw falha('Esta página não utiliza o Pix NxGate.',409);
  const pPed=this.store.m?.cloud?this.store.pedirPorChave(page.id,b.requestId):null;pPed?.catch(()=>{}); // em nuvem a leitura corre em paralelo; local segue em sequência (gravação em arquivo)
  const regs=await this.integracoesRapido(page.usuario_id),ambienteAlvo=ambiente(c.pagamento.ambiente),candidatas=regs.filter(r=>(r.provedor||'nxgate')==='nxgate'&&r.ambiente===ambienteAlvo&&r.ativa!==false).sort((a,b)=>(b.verificada_em?1:0)-(a.verificada_em?1:0)),r=candidatas[0];
  if(!r)throw falha('O recebedor ainda não conectou a NxGate neste ambiente.',409);
  const oferta=b.oferta===true||b.oferta==='upsell'||b.oferta==='downsell',mimo=b.mimo===true,cfgOferta=b.oferta==='upsell'||b.oferta==='downsell'?c[b.oferta]:c.saida;
  let plano=mimo?(c.mimo?.ativo?{id:'mimo',titulo:'Mimo',centavos:Math.round(Number(b.centavos))}:null):oferta?(c.botoes.find(x=>x.id===cfgOferta?.botaoId&&x.ativo!==false)||(b.oferta===true?c.botoes.find(x=>x.ativo!==false):null)):c.botoes.find(x=>x.id===b.plano&&x.ativo!==false&&x.tipo==='pix');
  if(!plano||oferta&&!cfgOferta?.ativa)throw falha('Plano não disponível.',404);
  const valorBase=oferta?Math.max(1,Math.round(plano.centavos*(100-cfgOferta.desconto)/100)):plano.centavos,extras=oferta||mimo?[]:bumpsSelecionados(c,b.bumps),ap=aplicarBumps(plano,valorBase,extras),centavos=ap.centavos;plano=ap.plano;
  if(!Number.isSafeInteger(centavos)||centavos<100||centavos>10000000)throw falha('O valor desta cobrança deve ficar entre R$ 1,00 e R$ 100.000,00.');
  let p=pPed?await pPed:await this.store.pedirPorChave(page.id,b.requestId);
  // Reaproveita a conexao que ja criou este pedido, se ela ainda estiver na conta.
  if(p&&p.integracao_id){const i=candidatas.findIndex(c=>c.id===p.integracao_id);if(i>0)candidatas.unshift(candidatas.splice(i,1)[0]);}
  if(p&&(p.visitante!==b.visitante||p.plano_id!==plano.id||p.centavos!==centavos||p.desconto!==oferta))throw falha('O plano ou os dados mudaram. Recarregue a página antes de gerar outro Pix.',409);
  if(!p){p={id:randomUUID(),usuario_id:page.usuario_id,integracao_id:r.id,pagina_id:page.id,request_id:b.requestId,visitante:b.visitante,plano_id:plano.id,titulo:plano.titulo,centavos,original_centavos:plano.centavos,desconto:oferta,ambiente:r.ambiente,status:'creating',transaction_id:null,codigo:null,acesso_hash:'',criado_em:new Date().toISOString(),atualizado_em:new Date().toISOString(),pago_em:null};p.acesso_hash=digest(await this.tokenPedido(p));if(!await this.store.inserirPedido(p))return this.criarNaPagina(page,b,origin);}
  if(p.transaction_id||p.status==='paid')return this.dto(p);
  // A credencial do vendedor é problema do painel dele: o comprador recebe um
  // aviso neutro e nenhuma cobrança é criada.
  let criada;try{criada=await this.criarComFallback(candidatas,{centavos,pedido:p.id,descricao:plano.titulo},origin);}catch(e){await this.store.atualizarPedido(p.id,{status:'error',atualizado_em:new Date().toISOString()});if(candidatas[0])this.log(candidatas[0],{origem:'api',tipo:'cobranca-falhou',nome:'Falha ao criar cobranca',referencia:String(e&&e.message||'').slice(0,300),resposta:Number(e&&e.status)||0,verificacao:'API NxGate',duracao_ms:0}).catch(()=>{});throw e;}
  const resposta=criada.resposta,usado=criada.integracao;
  try{
   if(usado.id!==p.integracao_id)await this.store.atualizarPedido(p.id,{integracao_id:usado.id,pagina_id:page.id});
   if(typeof resposta.idTransaction!=='string'||!resposta.idTransaction||resposta.idTransaction.length>200)throw falha('A NxGate não retornou uma identificação válida para a cobrança.',502);
   const codigo=typeof resposta.paymentCode==='string'?resposta.paymentCode.slice(0,4096):'';
   const agoraIso=new Date().toISOString();
   await Promise.all([this.store.atualizarPedido(p.id,{transaction_id:resposta.idTransaction,codigo,status:'waiting',atualizado_em:agoraIso}),this.log(usado,{origem:'api',tipo:'cobranca-criada',nome:'Cobrança criada',referencia:resposta.idTransaction,resposta:200,verificacao:'API NxGate',duracao_ms:0})]);
   return this.dto({...p,transaction_id:resposta.idTransaction,codigo,status:'waiting',atualizado_em:agoraIso});
  }catch(e){await this.store.atualizarPedido(p.id,{status:'error',atualizado_em:new Date().toISOString()});throw e;}
 }
 async consultarPedido(p,r){
  if(p.status==='paid')return p;
  if(!p.transaction_id)return p;
  // A conexão pode ter sido removida depois da cobrança: sem ela não há como consultar, mas o comprador não pode ver um erro de servidor.
  if(!r)throw falha('A conexão de pagamento desta cobrança não está mais disponível. Peça um novo link a quem te enviou a página.',409);
  const cred=await this.credenciais(r),j=await this.makeClient(cred.chave,r.ambiente).consultar(p.transaction_id);
  if(j.transaction_id!==p.transaction_id||j.currency!=='BRL'||Math.round(Number(j.amount)*100)!==p.centavos)throw falha('A confirmação da NxGate não corresponde ao valor e à moeda desta cobrança.',409);
  const patch={atualizado_em:new Date().toISOString()};
  if(j.status==='paid'){patch.status='paid';patch.pago_em=j.paid_at&&Number.isFinite(Date.parse(j.paid_at))?new Date(j.paid_at).toISOString():new Date().toISOString();await this.store.confirmarPedido(p.id,patch);try{await this.aoPagar?.({...p,...patch});}catch{}}   // gancho: aviso push da venda (nunca derruba a confirmação)
  else if(j.status==='waiting'){const codigo=j.payment_instruction?.pix_copy_and_paste;if(typeof codigo==='string')patch.codigo=codigo.slice(0,4096);await this.store.atualizarPedido(p.id,patch);}
  else throw falha('A NxGate ainda não retornou um status de cobrança reconhecido.',503);
  return await this.store.pedido(p.id);
 }
 async statusNaPagina(page,b){const p=uuid(b.pedido)?await this.store.pedido(b.pedido):null;if(!p||p.pagina_id!==page.id||!igual(p.acesso_hash,digest(b.acesso||'')))throw falha('Cobrança não encontrada.',404);if(p.status!=='paid'){const t=this._consultas||=new Map(),ult=t.get(p.id),agora=Date.now();if(ult&&agora-ult<8000)return this.dto(p);t.set(p.id,agora);if(t.size>2000)t.delete(t.keys().next().value);}const r=await this.store.integracao(p.integracao_id);return this.dto(await this.consultarPedido(p,r));}
 async webhook(id,token,body){
  const inicio=Date.now(),r=uuid(id)?await this.store.integracao(id):null;
  if(!r||(r.provedor||'nxgate')!=='nxgate')throw falha('Destino não encontrado.',404);
  const cred=await this.credenciais(r);if(!igual(token,cred.webhook))throw falha('Destino não autorizado.',401);
  const e=classificarEventoNxGate(body);let verificacao='Informativo',resposta=200;
  try{
   if(e.tipo==='pix-pago'){
    if(!e.referencia)throw falha('Evento sem referência de transação.',400);
    let p=await this.store.pedidoTransacao(r.id,e.referencia);
    if(!p&&uuid(body.data?.magic_id)){const candidato=await this.store.pedido(body.data.magic_id);if(candidato?.integracao_id===r.id&&(!candidato.transaction_id||candidato.transaction_id===e.referencia)){p=candidato;await this.store.atualizarPedido(p.id,{transaction_id:e.referencia});p.transaction_id=e.referencia;}}
    if(p){await this.consultarPedido(p,r);verificacao=(await this.store.pedido(p.id)).status==='paid'?'Confirmado por consulta':'Aguardando confirmação';}
    else{
     const j=await this.makeClient(cred.chave,r.ambiente).consultar(e.referencia),centavos=Math.round(Number(j.amount)*100);
     if(j.status==='paid'&&j.transaction_id===e.referencia&&j.currency==='BRL'&&Number.isSafeInteger(centavos)&&centavos>=100&&centavos<=10000000){const nova={id:randomUUID(),usuario_id:r.usuario_id,integracao_id:r.id,pagina_id:null,request_id:null,visitante:null,plano_id:null,titulo:'Cobrança externa · NxGate',centavos,original_centavos:centavos,desconto:false,ambiente:r.ambiente,status:'paid',transaction_id:e.referencia,codigo:null,acesso_hash:randomBytes(32).toString('hex'),criado_em:new Date().toISOString(),atualizado_em:new Date().toISOString(),pago_em:j.paid_at&&Number.isFinite(Date.parse(j.paid_at))?new Date(j.paid_at).toISOString():new Date().toISOString()};if(await this.store.inserirPedido(nova)){try{await this.aoPagar?.(nova);}catch{}}verificacao='Cobrança externa confirmada';}
     else verificacao='Aguardando confirmação';
    }
   }
  }catch(err){resposta=err.status===404?200:err.status||503;verificacao=err.status===404?'Referência não localizada nesta conta':'Falha na consulta';if(resposta!==200){await this.log(r,{origem:'webhook',...e,resposta,verificacao,duracao_ms:Date.now()-inicio});throw err;}}
  await this.log(r,{origem:'webhook',...e,resposta,verificacao,duracao_ms:Date.now()-inicio});return{ok:true};
 }
 async painel(owner,q={}){
  const dias=[1,7,30].includes(Number(q.dias))?Number(q.dias):1,desde=new Date(Date.now()-dias*86400000).toISOString();
  const amb=ambiente(q.ambiente);
  // A conexão selecionada precisa pertencer ao usuário; não basta filtrar no navegador.
  if(q.integracao)await this.propria(owner,q.integracao);
  const {eventos,pedidos}=await this.store.dados(owner,desde,{integracao:q.integracao,ambiente:amb});
  const ids=new Set((await this.store.integracoes(owner)).filter(r=>!q.provedor||(r.provedor||'nxgate')===q.provedor).map(r=>r.id));
  const pertence=r=>r.ambiente===amb&&ids.has(r.integracao_id)&&(!q.integracao||r.integracao_id===q.integracao);
  const todos=eventos.filter(pertence),ps=pedidos.filter(pertence),receitaPorMoeda={};
  for(const p of ps.filter(p=>p.status==='paid'))receitaPorMoeda[p.moeda||'BRL']=(receitaPorMoeda[p.moeda||'BRL']||0)+p.centavos;
  const busca=String(q.busca||'').toLowerCase().slice(0,200),status=q.status||'todos';
  const filtrados=todos.filter(e=>(status==='todos'||status==='sucesso'&&e.resposta<400||status==='falha'&&e.resposta>=400)&&(!busca||`${e.referencia} ${e.nome} ${e.tipo}`.toLowerCase().includes(busca)));
  const paginas=Math.max(1,Math.ceil(filtrados.length/25)),pagina=Math.min(paginas,Math.max(1,Math.floor(Number(q.pagina)||1)));
  return{ambiente:amb,dias,resumo:{eventos:todos.length,entregues:todos.filter(e=>e.resposta<400).length,falhas:todos.filter(e=>e.resposta>=400).length,cobrancas:ps.filter(p=>p.transaction_id).length,pagas:ps.filter(p=>p.status==='paid').length,receitaCentavos:receitaPorMoeda.BRL||0,receitaPorMoeda},eventos:filtrados.slice((pagina-1)*25,pagina*25),pagina,paginas,total:filtrados.length,limitado:eventos.length>=10000};
 }
 async reconciliar(owner,amb,id){if(id)await this.propria(owner,id);const {pedidos}=await this.store.dados(owner,new Date(Date.now()-30*86400000).toISOString());const pendentes=pedidos.filter(p=>p.ambiente===ambiente(amb)&&(!id||p.integracao_id===id)&&p.transaction_id&&p.status!=='paid').slice(0,8);const resultados=await Promise.allSettled(pendentes.map(async p=>this.consultarPedido(p,await this.store.integracao(p.integracao_id))));return{consultadas:pendentes.length,confirmadas:resultados.filter(r=>r.status==='fulfilled'&&r.value.status==='paid').length,falhas:resultados.filter(r=>r.status==='rejected').length};}
}
