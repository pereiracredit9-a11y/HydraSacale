// O servidor confirma a abertura de checkout; a cópia é uma ação opcional.
export const pedidosCheckout=pedidos=>pedidos.filter(p=>p.pagina_id&&p.visitante&&!['error','creating'].includes(p.status)&&p.ambiente!=='teste'&&p.plano_id!=='mimo');
// Mesmo resultado de funilBio, mas com as pessoas dos eventos já contadas (banco ou agregarEventos). Todo pedido de checkout
// entra na própria jornada, então "pagos" depende só dos pedidos.
export function funilBioAgregado(a, pedidos=[]) {
  const pessoas=xs=>new Set(xs.map(e=>e.visitante).filter(Boolean)).size;
  const pagos=pedidosCheckout(pedidos).filter(p=>p.status==='paid');
  return {visitas:a.visitantes+a.pedNovos,planos:a.funilPlanos,pixGerados:a.funilPixGerados,pixCopiados:a.funilPixCopiados,pagos:pessoas(pagos),pagosSemJornada:pessoas(pedidos.filter(p=>p.status==='paid'&&!pagos.includes(p)))};
}
export function funilBio(eventos, pedidos=[]) {
  const chave=e=>e.pagina_id+'|'+e.visitante;
  const pessoas=xs=>new Set(xs.map(e=>e.visitante).filter(Boolean)).size;
  const gerados=eventos.filter(e=>e.tipo==='checkout'&&String(e.alvo).startsWith('pix-gerado-'));
  const copiados=eventos.filter(e=>e.tipo==='checkout'&&String(e.alvo).startsWith('pix-copiado-'));
  const checkout=pedidosCheckout(pedidos);
  const pix=[...gerados,...copiados,...checkout];
  const planos=[...eventos.filter(e=>e.tipo==='checkout'&&!String(e.alvo).startsWith('pix-')),...pix];
  const jornada=new Set(pix.map(chave)),pagos=checkout.filter(p=>p.status==='paid'&&jornada.has(chave(p)));
  return {visitas:pessoas([...eventos,...planos]),planos:pessoas(planos),pixGerados:pessoas(pix),pixCopiados:pessoas(copiados),pagos:pessoas(pagos),pagosSemJornada:pessoas(pedidos.filter(p=>p.status==='paid'&&!pagos.includes(p)))};
}
