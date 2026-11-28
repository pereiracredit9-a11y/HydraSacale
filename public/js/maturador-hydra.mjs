// Cadastro com e-mail comprado no Hydra SMS: o painel busca o código no servidor e entrega ao Companion.
const SEM_VOLTA=new Set(['refund','canceled','failed','recusado']);
export const emailHydra=email=>/^[a-z0-9.+_-]+@(?:mail|email)\.com$/.test(String(email||'').trim().toLowerCase());

export function escolherPedido(pedidos,email){
  const alvo=String(email||'').toLowerCase();
  const todos=(pedidos||[]).filter(p=>String(p.email||'').toLowerCase()===alvo).sort((a,b)=>String(b.criadoEm).localeCompare(String(a.criadoEm)));
  return todos.find(p=>p.status!=='recusado')||todos[0]||null;
}
export function acaoHydra({pedido,enviados}){
  if(!pedido)return {tipo:'sem-pedido'};
  if(SEM_VOLTA.has(pedido.status))return {tipo:'expirado'};
  const codigo=/^\d{6}$/.test(pedido.codigo||'')?pedido.codigo:(String(pedido.mensagem||'').match(/\b\d{6}\b/)||[])[0];
  if(pedido.status!=='received'||!codigo)return {tipo:'esperar'};
  return enviados.has(pedido.id+':'+codigo)?{tipo:'novo-codigo'}:{tipo:'enviar',codigo};
}

export const vComprarEmailHydra=()=>`<section class="mat-bulk" aria-label="E-mail do Hydra SMS"><div class="mat-bulk-head"><div><b>Não tem e-mail?</b><small>Compramos um mail.com ou email.com, usamos no cadastro e o código entra sozinho. Se o código não chegar, o valor volta para o seu saldo. Mantenha esta tela aberta durante o cadastro.</small></div><button type="button" class="btn sm prim" data-mat-auto="hydra-comprar">Comprar e-mail via Hydra SMS (R$ 0,50)</button></div></section>`;
export const vNovoCodigoHydra=job=>job?.codigoHydra?`<p class="ajuda">O código deste e-mail chega sozinho. Se o Instagram pedir outro, <button type="button" class="btn sm" data-mat-auto="hydra-novo-codigo">pedir novo código (R$ 0,50)</button></p>`:'';
export function adicionarContaHydra(config,email,username){
  config.contas=[...(config.modo==='nova'?config.contas||[]:[]).filter(c=>c.email),{email,username,pulaLogin:true}];config.modo='nova';
}

export const temLista=c=>!!c.contas?.some(x=>x.email);
const quantidade=n=>Math.min(5,Math.max(1,Math.trunc(Number(n))||1));
export const resumoCompra=n=>quantidade(n)+' e-mail(s) × R$ 0,50 = R$ '+(quantidade(n)*.5).toFixed(2).replace('.',',')+', comprados um por vez, na hora de cada conta.';
// Contas sem e-mail ainda: o endereço "comprar-N" é trocado pelo comprado quando a conta começa.
export const baseUsuario=nome=>String(nome||'').normalize('NFD').toLowerCase().replace(/[^a-z0-9_]/g,'').slice(0,20);
export function contasParaComprar(n,nome,rnd=Math.random){
  const base=baseUsuario(nome)||'conta',usados=new Set();
  return Array.from({length:quantidade(n)},(_,i)=>{let username;do username=base+Math.floor(rnd()*900+100);while(usados.has(username));usados.add(username);return {email:'comprar-'+(i+1)+'@mail.com',username,senha:'',pulaLogin:true};});
}

// Ao refazer um lote, endereço provisório nunca volta como e-mail: vira quantidade a comprar.
export function semProvisorios(c){
  const reais=(c.contas||[]).filter(x=>!/^comprar-\d+@mail\.com$/.test(x.email)),provisorias=(c.contas||[]).length-reais.length;
  if(!provisorias)return c;
  if(!reais.length){c.quantas=quantidade(provisorias);c.contas=[{email:'',username:''}];c.email='';c.username='';}else c.contas=reais;
  return c;
}

// Compra o e-mail da conta que está começando. A chave guardada impede cobrar de novo se a tela recarregar.
export async function comprarEmailDaVez({job,api,enviar,storage=globalThis.localStorage}){
  if(job?.status!=='aguardando'||!job.precisaEmail)return null;
  const {indice}=job.precisaEmail,nome='hydrasms-chave-'+job.id+':'+indice;
  let chave=storage.getItem(nome);if(!chave){chave=crypto.randomUUID();storage.setItem(nome,chave);}
  let r;try{r=await api('hydrasms/email/comprar',{metodo:'POST',corpo:{uso:'cadastro',chave}});}catch(e){return /saldo insuficiente/i.test(e.message)?'Saldo insuficiente para a próxima conta: recarregue na aba Hydra SMS. O lote espera por aqui.':'Não consegui comprar o e-mail agora: '+e.message;}
  if(SEM_VOLTA.has(r.status)){storage.removeItem(nome);return 'A compra do e-mail não foi concluída e nada foi descontado. Tentando de novo.';}
  if(!r.email)return 'A compra do e-mail ainda está sendo confirmada.';
  await enviar(indice,r.email);return 'E-mail '+r.email+' comprado. Abrindo o cadastro desta conta.';
}

// Um passo da entrega do código: consulta o pedido do e-mail da conta atual e age.
export async function entregarCodigoHydra({job,api,enviados,enviar}){
  const email=job?.lote?.contas?.[job.lote.indice]?.email;
  if(!job?.codigoHydra||job.status!=='aguardando'||!email)return null;
  const achado=escolherPedido((await api('hydrasms/pedidos')).pedidos,email);
  let pedido=achado;
  if(achado&&!SEM_VOLTA.has(achado.status))pedido=await api('hydrasms/email/pedido/'+encodeURIComponent(achado.id));
  const acao=acaoHydra({pedido,enviados});
  if(acao.tipo==='enviar'){await enviar(acao.codigo);enviados.add(pedido.id+':'+acao.codigo);return 'Código do Hydra SMS recebido e enviado ao Instagram.';}
  return {esperar:'Aguardando o código do e-mail '+email+'. Mantenha esta tela aberta.',expirado:'O e-mail '+email+' expirou sem código e o valor voltou para o saldo. Compre outro e refaça esta conta.','sem-pedido':'Não achei a compra de '+email+' no Hydra SMS. Digite o código manualmente ou compre outro e-mail.','novo-codigo':'O Instagram pediu outro código. Use o botão para pedir um novo.'}[acao.tipo];
}

// Códigos já entregues ficam guardados: recarregar o painel (ou repetir o e-mail em outra conta) não reenvia código antigo.
export function codigosEnviados(storage=globalThis.localStorage){
  const CHAVE='hydrasms-codigos-enviados',memoria=new Set();
  const ler=()=>{try{const a=JSON.parse(storage?.getItem(CHAVE)||'[]');return Array.isArray(a)?a:[];}catch{return [];}};
  return {has:v=>memoria.has(v)||ler().includes(v),add(v){memoria.add(v);try{storage?.setItem(CHAVE,JSON.stringify([...ler().filter(x=>x!==v),v].slice(-100)));}catch{}}};
}
const expirado=(pedidos,email)=>SEM_VOLTA.has(escolherPedido(pedidos,email)?.status);
export async function emailsExpirados(contas,api){
  const alvos=(contas||[]).map(c=>String(c.email||'').toLowerCase()).filter(emailHydra);if(!alvos.length)return [];
  const {pedidos}=await api('hydrasms/pedidos');return alvos.filter(e=>expirado(pedidos,e));
}
// Antes do envio do cadastro: se o e-mail da vez já expirou, pausa o lote para não criar conta com endereço perdido.
export async function conferirEmailHydra({job,api,pausar}){
  const email=job?.lote?.contas?.[job.lote.indice]?.email;
  if(job?.status!=='ativo'||job.emailPendente||job.cadastroEnviado||!emailHydra(email))return null;
  if(!(await emailsExpirados([{email}],api)).length)return null;
  await pausar();return 'O e-mail '+email+' expirou antes do cadastro e o valor voltou para o saldo. O lote foi pausado: compre outro e refaça esta conta.';
}
