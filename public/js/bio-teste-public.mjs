// Modo de teste: a página abre num ambiente separado, sem cobrança real. O Pix é simulado e quem testa aprova o pagamento com um botão.
export const brl=c=>(c/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export function simularPedido(d,{plano,oferta=false,bumps=[]}){
  let base=0,titulo="Compra de teste";
  const p=oferta?(d.botoes||[]).find(b=>b.id===d.saida?.botaoId)||(d.botoes||[])[0]:(d.botoes||[]).find(b=>b.id===plano);
  if(p){base=p.centavos||0;titulo=p.titulo;}
  const original=base;if(oferta&&d.saida?.desconto)base=Math.max(100,Math.round(base*(100-d.saida.desconto)/100));
  const extras=oferta?[]:bumps.map(id=>(d.bumps||[]).find(b=>b.id===id)).filter(Boolean);
  for(const e of extras){base+=e.centavos;titulo+=" + "+e.titulo;}
  const id="teste-"+crypto.randomUUID().slice(0,8);
  return{pedido:id,acesso:"teste",codigo:"PIX-DE-TESTE-"+(base/100).toFixed(2)+"-NAO-PAGAR-"+id,centavos:base,original,titulo,ambiente:"teste",status:"waiting"};
}
export function botaoAprovar(container,aoAprovar){
  if(!container)return;container.querySelector(".bio-teste-aprovar")?.remove();
  const b=document.createElement("button");b.type="button";b.className="bio-form-enviar bio-teste-aprovar";b.textContent="Aprovar pagamento de teste";
  b.onclick=()=>{b.disabled=true;b.textContent="Pagamento de teste aprovado ✓";aoAprovar();};container.append(b);
}
export function faixaTeste(d){
  if(!d.teste||document.getElementById("bioTesteFaixa"))return;
  const f=document.createElement("div");f.id="bioTesteFaixa";f.className="bio-teste-faixa";f.setAttribute("role","note");
  const t=document.createElement("span");t.textContent="MODO DE TESTE · nenhum pagamento real é feito";
  const r=document.createElement("button");r.type="button";r.textContent="Recomeçar teste";
  r.onclick=()=>{try{for(const k of Object.keys(sessionStorage))if(k.startsWith("bio-"))sessionStorage.removeItem(k);}catch{}location.reload();};
  f.append(t,r);document.body.prepend(f);
}
