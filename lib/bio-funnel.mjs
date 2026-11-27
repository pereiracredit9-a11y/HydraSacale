// O servidor confirma a abertura de checkout; a cópia é uma ação opcional.
export function funilBio(eventos, pedidos=[]) {
  const chave=e=>e.pagina_id+'|'+e.visitante;
  const pessoas=xs=>new Set(xs.map(e=>e.visitante).filter(Boolean)).size;
  const gerados=eventos.filter(e=>e.tipo==='checkout'&&String(e.alvo).startsWith('pix-gerado-'));
  const copiados=eventos.filter(e=>e.tipo==='checkout'&&String(e.alvo).startsWith('pix-copiado-'));
  const checkout=pedidos.filter(p=>p.pagina_id&&p.visitante&&!['error','creating'].includes(p.status)&&p.ambiente!=='teste'&&p.plano_id!=='mimo');
  const pix=[...gerados,...copiados,...checkout];
  const planos=[...eventos.filter(e=>e.tipo==='checkout'&&!String(e.alvo).startsWith('pix-')),...pix];
  const jornada=new Set(pix.map(chave)),pagos=checkout.filter(p=>p.status==='paid'&&jornada.has(chave(p)));
  return {visitas:pessoas([...eventos,...planos]),planos:pessoas(planos),pixGerados:pessoas(pix),pixCopiados:pessoas(copiados),pagos:pessoas(pagos),pagosSemJornada:pessoas(pedidos.filter(p=>p.status==='paid'&&!pagos.includes(p)))};
}
