// Tela de obrigado: depois do pagamento confirmado, mostra o que a pessoa recebe (bot, grupo VIP ou área de membros).
const byId=id=>document.getElementById(id);
export function iniciarEntregavel(d){
  const cfg=d.entregavel;if(!cfg||cfg.tipo==="nenhum"||d.preview)return;
  const dlg=byId("bioObrigado");if(!dlg)return;
  const base="/api/bio-publica/"+encodeURIComponent(d.slug)+"/";
  let ativo=false,timer=null;
  const post=async(acao,corpo)=>{const r=await fetch(base+acao,{method:"POST",headers:{"Content-Type":"application/json","x-estudio":"1"},body:JSON.stringify(corpo)}),j=await r.json();if(!r.ok)throw Error(j.erro||"Não foi possível carregar a sua entrega.");return j;};
  const corpo=byId("bioObrigadoCorpo"),status=byId("bioObrigadoStatus");
  function limpar(){corpo.replaceChildren();status.textContent="";}
  function botao(rotulo,href,primario=true){const a=document.createElement("a");a.className=primario?"bio-form-enviar":"bio-anonimo";a.textContent=rotulo;a.href=href;a.rel="noopener noreferrer";return a;}
  function linhaCopia(rotulo,valor){const l=document.createElement("div");l.className="bio-cred";const s=document.createElement("small");s.textContent=rotulo;const c=document.createElement("code");c.textContent=valor;const b=document.createElement("button");b.type="button";b.className="bio-cred-copiar";b.textContent="Copiar";b.onclick=async()=>{try{await navigator.clipboard.writeText(valor);b.textContent="Copiado ✓";setTimeout(()=>b.textContent="Copiar",1800);}catch{}};l.append(s,c,b);return l;}
  async function mostrar(detalhe){
    if(ativo||!detalhe?.pedido)return;ativo=true;limpar();status.textContent="Preparando a sua entrega…";if(!dlg.open)dlg.showModal();
    try{
      const r=await post("entrega",{pedido:detalhe.pedido,acesso:detalhe.acesso});limpar();
      if(r.tipo==="area"){
        const aviso=document.createElement("p");aviso.className="bio-cred-aviso";aviso.textContent="Guarde estes dados. Eles liberam a sua área de membros.";
        corpo.append(aviso,linhaCopia("Usuário",r.usuario),linhaCopia("Senha",r.senha),botao("Entrar na área de membros",r.url));
      }else if(r.tipo==="telegram"){
        corpo.append(botao(r.rotulo||"Abrir o Telegram",r.url));
        const nota=document.createElement("p");nota.className="bio-cred-aviso";let n=6;nota.textContent="Abrindo o Telegram em "+n+"s…";corpo.append(nota);
        const parar=document.createElement("button");parar.type="button";parar.className="bio-anonimo";parar.textContent="Cancelar redirecionamento";corpo.append(parar);
        timer=setInterval(()=>{n--;if(n<=0){clearInterval(timer);location.href=r.url;return;}nota.textContent="Abrindo o Telegram em "+n+"s…";},1000);
        parar.onclick=()=>{clearInterval(timer);nota.remove();parar.remove();};
        if(r.unico){const u=document.createElement("small");u.textContent="Este convite é só seu: vale para uma pessoa.";corpo.append(u);}
      }
    }catch(e){limpar();status.textContent=e.message;ativo=false;const t=document.createElement("button");t.type="button";t.className="bio-form-enviar";t.textContent="Tentar de novo";t.onclick=()=>mostrar(detalhe);corpo.append(t);}
  }
  dlg.addEventListener("close",()=>{clearInterval(timer);});
  document.addEventListener("bio-pago",e=>{if(e.detail?.origem==="pos")return;setTimeout(()=>mostrar(e.detail),800);});
}
