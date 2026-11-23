// A animação e o fechamento automático são CSS (funcionam mesmo sem JS). Aqui: contagem, "entrar agora" e uma vez por visita.
export function iniciarEntrada(d){
  const el=document.getElementById('bioEntrada');if(!el||!d.entrada?.ativa)return;
  const s=Math.max(1,Number(d.entrada.segundos)||5),n=document.getElementById('bioEntradaN'),html=document.documentElement;let timer=null;
  function fechar(){clearInterval(timer);html.classList.remove('bio-entrada-aberta');el.classList.add('saindo');setTimeout(()=>{el.hidden=true;el.classList.remove('saindo','rodando');},450);}
  function iniciar(){
    clearInterval(timer);el.hidden=false;el.classList.remove('rodando','saindo');void el.offsetWidth;el.classList.add('rodando');html.classList.add('bio-entrada-aberta');
    let r=s;n.textContent=r;timer=setInterval(()=>{r--;n.textContent=Math.max(0,r);if(r<=0)fechar();},1000);
  }
  el.querySelector('[data-bio-entrada-pular]')?.addEventListener('click',fechar);
  if(d.preview){window.bioEntradaTestar=iniciar;return;}
  const chave='bio-entrada/'+d.slug;let visto=false;try{visto=sessionStorage.getItem(chave)==='1';sessionStorage.setItem(chave,'1');}catch{}
  if(visto){el.hidden=true;return;}
  iniciar();
}
