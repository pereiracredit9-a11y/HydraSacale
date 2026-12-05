import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm,readFile} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {destinoRedirect,normalizarLinks,renderRedirect,criarRedirecionador,contadorCliques} from "../lib/bio-redirect.mjs";
import {BioPriv} from "../lib/bio-priv.mjs";
import {Estudio} from "../lib/estudio.mjs";
import {pastas} from "../lib/util.mjs";
import {iniciarRedirect} from "../public/js/redir-public.mjs";
import {vRedirecionador} from "../public/js/bio-redirect-view.mjs";

const link=(extra={})=>({nome:"Telegram",slug:"telegram",destino:"https://t.me/meucanal",...extra});

test("destino aceita só https e tg, e rejeita o resto",()=>{
  assert.equal(destinoRedirect("https://t.me/meucanal"),"https://t.me/meucanal");
  assert.equal(destinoRedirect("  tg://resolve?domain=meucanal "),"tg://resolve?domain=meucanal");
  for(const ruim of ["","javascript:alert(1)","JavaScript:alert(1)","http://t.me/x","data:text/html,<b>","//evil.com","t.me/semprotocolo","https://usuario:senha@evil.com","https://t.me/a b","https://t.me/\njavascript:1","ftp://x.com","https://localhost","tg:","https://"+"a".repeat(2100)+".com"])
    assert.throws(()=>destinoRedirect(ruim),{status:400},ruim.slice(0,40));
});

test("links: slug normalizado e único, espera entre 3 e 15 com padrão 5",()=>{
  const [a]=normalizarLinks([link({slug:"",nome:"Meu Telegram VIP"})]);
  assert.equal(a.slug,"meu-telegram-vip");assert.equal(a.espera,5);assert.equal(a.ativo,true);assert.match(a.id,/^[a-z0-9-]{8,64}$/);
  assert.equal(normalizarLinks([link({espera:1})])[0].espera,3);
  assert.equal(normalizarLinks([link({espera:99})])[0].espera,15);
  assert.equal(normalizarLinks([link({espera:"8"})])[0].espera,8);
  assert.throws(()=>normalizarLinks([link(),link({destino:"https://t.me/outro"})]),/mesmo endereço/);
  assert.throws(()=>normalizarLinks([link({slug:"a"})]),/pelo menos 2/);
  assert.throws(()=>normalizarLinks(Array.from({length:21},(_,i)=>link({slug:"l"+i}))),/20/);
  assert.throws(()=>normalizarLinks([link({foto:"data:image/svg+xml;base64,AAAA"})]),{status:400});
  assert.throws(()=>normalizarLinks([link({foto:"data:image/jpeg;base64,"+"A".repeat(90000)})]),{status:400});
});

test("página pública: contagem, verificação própria, noindex, texto escapado e sem terceiros",()=>{
  const [l]=normalizarLinks([link({titulo:'<script>x</script>',espera:7,destino:"https://t.me/meucanal?a=1&b=%22"})]);
  const html=renderRedirect({nome:"Perfil",avatar:"https://example.com/a.jpg",link:l});
  assert.match(html,/data-espera="7"/);assert.match(html,/id="redirNumero"[^>]*>7</);
  assert.match(html,/Confirme que você é humano/);assert.match(html,/Se não abrir, toque aqui/);
  assert.match(html,/name="robots" content="noindex/);
  assert.ok(!html.includes("<script>x"));assert.match(html,/&lt;script&gt;x/);
  assert.match(html,/href="https:\/\/t\.me\/meucanal\?a=1&amp;b=%22"/);
  assert.doesNotMatch(html,/recaptcha|cloudflare|google|gtag|facebook/i);
  const scripts=[...html.matchAll(/<script\b[^>]*>/g)].map(m=>m[0]);
  assert.equal(scripts.length,1);assert.match(scripts[0],/src="\/js\/redir-public\.mjs\?v=\d+"/);
});

async function montar(t){
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-redir-"));t.after(()=>rm(raiz,{recursive:true,force:true}));
  const manager={base:pastas(raiz),cloud:false},e=new Estudio(pastas(raiz)),bio=new BioPriv(e,manager,"dono");
  const cfg=await bio.config();
  await bio.salvar({...cfg.rascunho,nome:"Perfil Teste",slug:"perfil-teste",saida:{ativa:false},brinde:{ativo:false},avatar:"data:image/png;base64,iVBORw0KGgo=",botoes:[{id:"oferta-1",titulo:"Oferta",tipo:"link",url:"https://example.com/x",ativo:true}]});
  let relogio=1_000_000;
  const redir=criarRedirecionador(manager,{agora:()=>relogio});
  return{raiz,manager,bio,redir,avancar:ms=>{relogio+=ms;}};
}
const pedir=(redir,caminho,{metodo="GET",ip="1.1.1.1",cabecalhos={"x-estudio":"1"}}={})=>redir.atender({metodo,caminho,cabecalhos,ip});

test("link publicado abre em /r/ com foto e nome da página; ?url nunca vira destino",async t=>{
  const {bio,redir}=await montar(t);await bio.publicar();
  await bio.salvarRedirecionadores([link()]);redir.limpar();
  const r=await pedir(redir,"/r/perfil-teste/telegram");
  assert.equal(r.status,200);assert.match(r.corpo,/Perfil Teste/);assert.match(r.corpo,/\/bio-img\/perfil-teste\/avatar-[0-9a-f]{12}\.png/);
  assert.match(r.corpo,/href="https:\/\/t\.me\/meucanal"/);
  assert.match(r.cabecalhos["X-Robots-Tag"],/noindex/);assert.match(r.cabecalhos["Content-Security-Policy"],/script-src 'self';/);
  assert.equal(r.cabecalhos["Referrer-Policy"],"no-referrer");
  for(const c of ["/r/perfil-teste/telegram?url=https://evil.com","/r/perfil-teste/https://evil.com","/r/perfil-teste/telegram/https://evil.com","/r/perfil-teste"]){
    const x=await pedir(redir,c);assert.ok(!String(x.corpo).includes("evil.com"),c);assert.equal(x.status,c.includes("?")?200:404,c);
  }
});

test("link desligado, inexistente ou página fora do ar mostram 404 amigável sem destino",async t=>{
  const {bio,redir}=await montar(t);await bio.publicar();
  await bio.salvarRedirecionadores([link({ativo:false})]);redir.limpar();
  for(const c of ["/r/perfil-teste/telegram","/r/perfil-teste/nao-existe","/r/outra-pagina/telegram"]){
    const r=await pedir(redir,c);assert.equal(r.status,404,c);assert.match(r.corpo,/não está disponível/);assert.ok(!r.corpo.includes("t.me/meucanal"));
  }
  assert.equal((await pedir(redir,"/r/perfil-teste/telegram",{metodo:"POST"})).status,404);
  await bio.salvarRedirecionadores([link()]);await bio.despublicar();redir.limpar();
  assert.equal((await pedir(redir,"/r/perfil-teste/telegram")).status,404);
});

test("clique conta no servidor, limita repetição e exige o cabeçalho próprio",async t=>{
  const {bio,redir,avancar}=await montar(t);await bio.publicar();
  await bio.salvarRedirecionadores([link()]);redir.limpar();
  const clicar=o=>pedir(redir,"/r/perfil-teste/telegram",{metodo:"POST",...o});
  const total=async()=>(await redir.painel(bio)).links[0].cliques;
  assert.equal(await total(),0);
  await pedir(redir,"/r/perfil-teste/telegram");assert.equal(await total(),0,"só abrir não conta");
  assert.equal((await clicar({cabecalhos:{}})).status,403);assert.equal(await total(),0);
  assert.equal((await clicar()).status,204);assert.equal(await total(),1);
  await clicar();await clicar();assert.equal(await total(),1,"mesmo aparelho em seguida não infla");
  await clicar({ip:"2.2.2.2"});assert.equal(await total(),2);
  avancar(61_000);await clicar();assert.equal(await total(),3);
  assert.equal((await pedir(redir,"/r/perfil-teste/telegram",{metodo:"DELETE"})).status,405);
});

test("cliques simultâneos não se perdem",async t=>{
  const {bio,redir}=await montar(t);await bio.publicar();await bio.salvarRedirecionadores([link()]);redir.limpar();
  await Promise.all(Array.from({length:8},(_,i)=>pedir(redir,"/r/perfil-teste/telegram",{metodo:"POST",ip:"10.0.0."+i})));
  assert.equal((await redir.painel(bio)).links[0].cliques,8);
});

test("salvar o editor e republicar preservam os links; a bio pública não os expõe; duplicar não copia",async t=>{
  const {manager,bio}=await montar(t);await bio.publicar();
  await bio.salvarRedirecionadores([link({destino:"https://t.me/segredo"})]);
  const cfg=await bio.config();await bio.salvar({...cfg.rascunho,nome:"Novo nome",redirecionadores:[]});await bio.publicar();
  assert.equal((await bio.config()).redirecionadores[0].destino,"https://t.me/segredo");
  const publica=await BioPriv.publicada(manager,"perfil-teste");assert.equal(publica.nome,"Novo nome");assert.equal(publica.redirecionadores,undefined);
  const linhas=JSON.parse(await readFile(path.join(manager.base.dados,"bio-paginas.json"),"utf8"));assert.equal(linhas[0].config.redirecionadores.length,1);
  const copia=await bio.criar({duplicarDe:cfg.rascunho.id});assert.equal(copia.redirecionadores,undefined);
});

test("antes de publicar o painel guarda os links e a publicação os coloca no ar",async t=>{
  const {bio,redir}=await montar(t);
  await bio.salvarRedirecionadores([link()]);
  const p=await redir.painel(bio);assert.equal(p.publicada,null);assert.equal(p.links.length,1);assert.equal(p.paginas.length,1);
  await bio.publicar();redir.limpar();
  assert.equal((await pedir(redir,"/r/perfil-teste/telegram")).status,200);
});

test("contador na nuvem confere o valor anterior antes de gravar e não quebra sem a tabela",async()=>{
  const linhas=new Map();let colisoes=1;
  const db={from:()=>{const f={};let op="select",dados;const q={
    select(){return q;},eq(k,v){f[k]=v;return q;},in(k,v){f.lista=v;return q;},
    insert(d){op="insert";dados=d;return q;},update(d){op="update";dados=d;return q;},
    maybeSingle(){return Promise.resolve({data:linhas.has(f.chave)?{valor:linhas.get(f.chave)}:null,error:null});},
    then(ok,falha){let r;if(op==="insert"){linhas.set(dados.chave,dados.valor);r={error:null};}
      else if(op==="update"){const atual=linhas.get(f.chave);if(colisoes-->0){linhas.set(f.chave,{n:atual.n+1});r={data:[],error:null};}else if(String(atual.n)!==f["valor->>n"])r={data:[],error:null};else{linhas.set(f.chave,dados.valor);r={data:[{chave:f.chave}],error:null};}}
      else r={data:f.lista.filter(k=>linhas.has(k)).map(k=>({chave:k,valor:linhas.get(k)})),error:null};
      return Promise.resolve(r).then(ok,falha);}};return q;}};
  const c=contadorCliques({cloud:true,db,base:{dados:"x"}});
  await c.somar("p","l");await c.somar("p","l");
  assert.deepEqual(await c.ler("p",["l","outro"]),{l:3,outro:0});
  const quebrado=contadorCliques({cloud:true,base:{dados:"x"},db:{from(){throw Error("sem tabela");}}});
  assert.equal(await quebrado.somar("p","l"),false);assert.equal(await quebrado.ler("p",["l"]),null);
});

test("na nuvem a consulta pública não baixa a configuração inteira e relê a foto só quando a página muda",async()=>{
  const selecoes=[];
  const db={from:()=>{let s="";const q={select(v){s=v;selecoes.push(v);return q;},eq(){return q;},maybeSingle:async()=>s.includes("avatar")?{data:{avatar:"https://example.com/a.jpg"},error:null}:{data:{id:"pg-1",atualizado_em:"t1",nome:"N",redirecionadores:normalizarLinks([link()])},error:null}};return q;}};
  let relogio=0;const redir=criarRedirecionador({cloud:true,db,base:{dados:"x"}},{agora:()=>relogio});
  assert.equal((await pedir(redir,"/r/perfil-teste/telegram")).status,200);
  relogio+=120_000;await pedir(redir,"/r/perfil-teste/telegram");
  assert.ok(selecoes.every(s=>s!=="*"&&!/(^|,)\s*config(,|$)/.test(s)));
  assert.equal(selecoes.filter(s=>s.includes("avatar")).length,1);
});

test("navegador: conta regressiva, cartão, check e location.replace uma única vez",()=>{
  const fila=[],nos={};
  const no=id=>nos[id]||={id,hidden:id!=="redirEspera",textContent:"",attrs:{},dataset:{},listeners:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,f){this.listeners[k]=f;}};
  no("redir").dataset.espera="3";no("redirManual").href="https://t.me/meucanal";
  const idas=[],cliques=[];
  iniciarRedirect({doc:{getElementById:no},janela:{location:{pathname:"/r/p/telegram",replace:u=>idas.push(u)},setTimeout:(f,ms)=>fila.push({f,ms}),fetch:(u,o)=>{cliques.push({u,o});return Promise.resolve();}}});
  const rodar=()=>{const x=fila.shift();x.f();return x.ms;};
  assert.equal(String(no("redirNumero").textContent),"3");
  rodar();assert.equal(String(no("redirNumero").textContent),"2");rodar();rodar();
  assert.equal(no("redirEspera").hidden,true);assert.equal(no("redirCartao").hidden,false);assert.equal(idas.length,0);
  no("redirCaixa").listeners.click();no("redirCaixa").listeners.click();
  assert.equal(cliques.length,1);assert.equal(cliques[0].o.method,"POST");assert.equal(cliques[0].o.keepalive,true);assert.equal(cliques[0].o.headers["x-estudio"],"1");
  assert.equal(no("redirCaixa").attrs["aria-checked"],"true");
  assert.equal(rodar(),800);assert.deepEqual(idas,["https://t.me/meucanal"]);assert.equal(no("redirManual").hidden,false);assert.equal(fila.length,0);
});

test("painel mostra link curto, cliques, estados e texto escapado",()=>{
  const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const base={integracaoId:"i",contaId:"c"};
  const dados={atual:"pg",paginas:[{id:"pg",nome:"Minha",slug:"minha"}],publicada:{slug:"minha"},nome:"Minha",avatar:"",links:normalizarLinks([link({nome:"<b>x</b>"})]).map(l=>({...l,cliques:12}))};
  const ver=redir=>vRedirecionador({...base,redir},esc);
  const html=ver({contexto:"i/c",dados});
  assert.match(html,/\/r\/minha\/telegram/);assert.match(html,/12 cliques/);assert.ok(!html.includes("<b>x</b>"));
  assert.match(ver({contexto:"i/c",dados:{...dados,links:[]}}),/Nenhum link ainda/);
  assert.match(ver({contexto:"i/c",dados:{...dados,publicada:null}}),/Publique/);
  assert.match(ver({contexto:"i/c",dados:{...dados,links:dados.links.map(l=>({...l,cliques:null}))}}),/contagem indisponível/);
  assert.match(ver(null),/Carregando/);
  assert.match(ver({contexto:"i/c",erro:"falhou"}),/falhou/);
});

test("servidor, vercel e painel estão ligados ao redirecionador",async()=>{
  const ler=f=>readFile(new URL("../"+f,import.meta.url),"utf8");
  const [servidor,vercel,app,html]=await Promise.all(["server.mjs","vercel.json","public/js/app.mjs","public/index.html"].map(ler));
  assert.match(servidor,/caminho\.startsWith\("\/r\/"\)/);assert.match(servidor,/seg\[1\]==="redirecionadores"/);
  assert.ok(JSON.parse(vercel).routes.some(r=>r.src==="/r/(.*)"&&r.dest==="/server.mjs"));
  assert.match(app,/\["redirecionador", "Redirecionador"\]/);assert.match(html,/css\/bio-redirect\.css/);
});
