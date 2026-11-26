// Cadastro com e-mail comprado no Hydra SMS: o painel busca o código no servidor e entrega ao Companion.
const SEM_VOLTA=new Set(['refund','canceled','failed','recusado']);
export const emailHydra=email=>/^[a-z0-9.+_-]+@(?:mail|email)\.com$/.test(String(email||'').trim().toLowerCase());

export function escolherPedido(pedidos,email){
  const alvo=String(email||'').toLowerCase();
  return (pedidos||[]).filter(p=>String(p.email||'').toLowerCase()===alvo).sort((a,b)=>String(b.criadoEm).localeCompare(String(a.criadoEm)))[0]||null;
}
export function acaoHydra({pedido,enviados}){
  if(!pedido)return {tipo:'sem-pedido'};
  if(SEM_VOLTA.has(pedido.status))return {tipo:'expirado'};
  const codigo=/^\d{6}$/.test(pedido.codigo||'')?pedido.codigo:(String(pedido.mensagem||'').match(/\b\d{6}\b/)||[])[0];
  if(pedido.status!=='received'||!codigo)return {tipo:'esperar'};
  return enviados.has(pedido.id+':'+codigo)?{tipo:'novo-codigo'}:{tipo:'enviar',codigo};
}

export const vComprarEmailHydra=()=>`<section class="mat-bulk" aria-label="E-mail do Hydra SMS"><div class="mat-bulk-head"><div><b>Não tem e-mail?</b><small>Compramos um mail.com ou email.com, usamos no cadastro e o código entra sozinho. Se o código não chegar, o valor volta para o seu saldo. Mantenha esta tela aberta durante o cadastro.</small></div><button type="button" class="btn sm prim" data-mat-auto="hydra-comprar">Comprar e-mail via Hydra SMS (R$ 1,50)</button></div></section>`;
export const vNovoCodigoHydra=job=>job?.codigoHydra?`<p class="ajuda">O código deste e-mail chega sozinho. Se o Instagram pedir outro, <button type="button" class="btn sm" data-mat-auto="hydra-novo-codigo">pedir novo código (R$ 1,50)</button></p>`:'';
export function adicionarContaHydra(config,email,username){
  config.contas=[...(config.modo==='nova'?config.contas||[]:[]).filter(c=>c.email),{email,username,pulaLogin:true}];config.modo='nova';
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
