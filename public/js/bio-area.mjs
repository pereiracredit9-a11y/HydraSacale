import {urlTelegram} from "./bio-telegram-links.mjs";
// Área de membros: login com o usuário e a senha gerados na compra e lista do conteúdo liberado pelo criador.
const slug=decodeURIComponent((location.pathname.split("/").filter(Boolean)[1]||"")),base="/api/bio-publica/"+encodeURIComponent(slug)+"/",chave="area-token/"+slug;
const byId=id=>document.getElementById(id);
const post=async(acao,corpo)=>{const r=await fetch(base+acao,{method:"POST",headers:{"Content-Type":"application/json","x-estudio":"1"},body:JSON.stringify(corpo)}),j=await r.json().catch(()=>({}));if(!r.ok){const e=Error(j.erro||"Não foi possível concluir.");e.status=r.status;throw e;}return j;};
const lerToken=()=>{try{return localStorage.getItem(chave)||"";}catch{return "";}};
const gravarToken=t=>{try{t?localStorage.setItem(chave,t):localStorage.removeItem(chave);}catch{}};
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};
function item(i){
  const c=el("article","area-item");c.append(el("h3","",i.titulo));
  if(i.tipo==="texto"){const p=el("p","area-texto",i.valor);c.append(p);}
  else if(i.tipo==="imagem"){const img=document.createElement("img");img.src=i.valor;img.alt=i.titulo;img.loading="lazy";img.referrerPolicy="no-referrer";c.append(img);}
  else if(i.tipo==="video"){const v=document.createElement("video");v.src=i.valor;v.controls=true;v.playsInline=true;v.preload="metadata";c.append(v);const a=el("a","area-link","Abrir em outra aba");a.href=i.valor;a.target="_blank";a.rel="noopener noreferrer";c.append(a);}
  else if(urlTelegram(i.valor)){const a=el("a","area-botao area-telegram","Entrar no grupo do Telegram");a.href=urlTelegram(i.valor);a.target="_blank";a.rel="noopener noreferrer";c.append(a);}
  else{const a=el("a","area-botao","Abrir");a.href=i.valor;a.target="_blank";a.rel="noopener noreferrer";c.append(a);}
  return c;
}
function mostrar(d){
  byId("areaLogin").hidden=true;const box=byId("areaConteudo");box.hidden=false;box.replaceChildren();
  const cab=el("header","area-cab");const t=el("div");t.append(el("small","",d.nome||"Área de membros"),el("h1","",d.titulo||"Conteúdo liberado"));const sair=el("button","area-sair","Sair");sair.type="button";sair.onclick=()=>{gravarToken("");location.reload();};cab.append(t,sair);
  box.append(cab);
  if(!d.itens.length)box.append(el("p","area-vazio","Ainda não há conteúdo publicado. Volte em breve: novos itens aparecem aqui."));
  const lista=el("div","area-lista");for(const i of d.itens)lista.append(item(i));box.append(lista);
}
async function carregar(){const token=lerToken();if(!token)return false;try{mostrar(await post("area",{token}));return true;}catch(e){if(e.status===401||e.status===403)gravarToken("");return false;}}
byId("areaForm").addEventListener("submit",async ev=>{
  ev.preventDefault();const erro=byId("areaErro"),btn=byId("areaEntrar");erro.textContent="";btn.disabled=true;
  try{const r=await post("area-login",{usuario:byId("areaUsuario").value,senha:byId("areaSenha").value});gravarToken(r.token);if(r.titulo)byId("areaTitulo").textContent=r.titulo;await carregar();}
  catch(e){erro.textContent=e.message;}finally{btn.disabled=false;}
});
carregar();
