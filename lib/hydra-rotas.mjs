// Rotas autenticadas do Hydra SMS. Dono e papel vêm sempre da sessão, nunca do navegador. O token do fornecedor fica só no servidor.
export async function rotaHydra({m,seg,userId,admin,body,q,origin,carteira,smsbear,registrar}){
 const ok=v=>[200,v],[,area,acao,id]=seg;
 if(m==='GET'&&area==='estado')return ok({configurado:smsbear.configurado(),sirius:!!carteira.sirius?.configurado?.(),admin});
 if(m==='GET'&&area==='saldo'){
  // Saldo da conta pública do SMS Bear: é uma só para todos, então todos veem o valor real.
  if(!smsbear.configurado())return ok({centavos:null,publico:true,configurado:false});
  const saldo=await smsbear.saldo();
  return ok({...saldo,publico:true,configurado:true,em:new Date().toISOString()});
 }
 if(m==='GET'&&area==='pedidos')return ok({pedidos:await carteira.listar(userId,admin)});
 if(area==='carteira'){
  if(m==='GET'&&!acao){const r=await carteira.resumo(userId,admin);return ok(admin?{...r,recebedor:await carteira.recebedor()}:r);}
  if(m==='POST'&&acao==='recarga'&&!id)return ok(await carteira.recarregar(userId,Number(body.centavos),origin));
  if(m==='GET'&&acao==='recarga'&&id)return ok(await carteira.conferirRecarga(userId,id));
  if(m==='POST'&&acao==='recebedor')return admin?ok(await carteira.definirRecebedor(userId,String(body.integracaoId||''))):[403,{erro:'Só o administrador escolhe quem recebe.'}];
 }
 if(area==='sms'||area==='email'){
  if(m==='GET'&&acao==='sirius'&&area==='email')return ok(await carteira.ofertaSirius(admin));
  if(m==='GET'&&acao==='precos'&&area==='email'&&q('uso')==='cadastro')return ok(await carteira.precoCadastro(admin,q('domain')));
  if(m==='GET'&&acao==='precos')return ok(await carteira.precos(admin,area,area==='sms'?{service:q('service'),country:q('country')}:{site:q('site'),domain:q('domain')}));
  if(m==='POST'&&acao==='comprar'){const r=await carteira.comprar({...body,owner:userId,admin,tipo:area,origin});registrar('hydrasms.compra',{tipo:area,uso:r.uso,preco:r.preco});return ok(r);}
  if(m==='GET'&&acao==='pedido')return ok(await carteira.consultar(userId,admin,id));
  if(m==='POST'&&acao==='cancelar')return ok(await carteira.cancelar(userId,admin,id));
  if(m==='POST'&&acao==='reutilizar'&&area==='email'){const r=await carteira.reutilizar(userId,admin,id,origin);registrar('hydrasms.compra',{tipo:'email-reuso',preco:r.preco});return ok(r);}
 }
 return [404,{erro:'Rota do Hydra SMS não encontrada.'}];
}
