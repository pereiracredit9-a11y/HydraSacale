import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm,readFile} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {destinoRedirect,normalizarLinks,renderRedirect,criarRedirecionador,contadorCliques,salvarMidia} from "../lib/bio-redirect.mjs";
import {BioPriv} from "../lib/bio-priv.mjs";
import {Estudio} from "../lib/estudio.mjs";
import {pastas} from "../lib/util.mjs";
import {iniciarRedirect} from "../public/js/redir-public.mjs";
import {vRedirecionador} from "../public/js/bio-redirect-view.mjs";
import {idiomaDe,TEXTOS,IDIOMAS} from "../public/js/redir-idiomas.mjs";
import {slugDeNome,slugFeio,destinoTelegram} from "../public/js/redir-regras.mjs";
import {validarVideo,planoVideo,processarVideo} from "../public/js/redir-video.mjs";

const link=(extra={})=>({nome:"Telegram",slug:"telegram",destino:"https://t.me/meucanal",cloaker:{ativo:false},...extra});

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

test("página pública: verificação automática sem caixinha, selo 18+, noindex, texto escapado e sem rastreadores",()=>{
  const [l]=normalizarLinks([link({titulo:'<script>x</script>',frase:"Só para <maiores>",espera:7,cor:"#22cc88",destino:"https://t.me/meucanal?a=1&b=%22"})]);
  const html=renderRedirect({nome:"Perfil",usuario:"meuperfil",avatar:"https://example.com/a.jpg",link:l});
  assert.match(html,/data-espera="7"/);assert.match(html,/id="redirNumero"[^>]*>7</);
  assert.match(html,/id="redirStatus"[^>]*>Verificando…</);assert.match(html,/Aguarde 7 segundos… Já já você será redirecionado\./);
  assert.doesNotMatch(html,/checkbox|redirCaixa|Sou humano/);
  assert.match(html,/class="selo18"[^>]*>18\+</);assert.match(html,/--cor:#22cc88/);assert.match(html,/Só para &lt;maiores&gt;/);
  assert.match(html,/<a (?![^>]*\shidden)[^>]*id="redirManual"(?![^>]*\shidden)[^>]*>Não foi redirecionado\? Toque aqui<\/a>/,"botão manual sempre visível");
  for(const i of ["en","es","pt"])assert.match(html,new RegExp(`id="redirIdioma-${i}"`));
  assert.match(html,/name="robots" content="noindex/);assert.match(html,/prefers-reduced-motion/);
  assert.ok(!html.includes("<script>x"));assert.match(html,/&lt;script&gt;x/);
  assert.match(html,/href="https:\/\/t\.me\/meucanal\?a=1&amp;b=%22"/);
  assert.doesNotMatch(html,/recaptcha|cloudflare|google|gtag|facebook|<link /i);
  const scripts=[...html.matchAll(/<script\b[^>]*>/g)].map(m=>m[0]);
  assert.equal(scripts.length,1);assert.match(scripts[0],/src="\/js\/redir-public\.mjs\?v=\d+"/);
  const [sem]=normalizarLinks([link({maior18:false})]),h2=renderRedirect({nome:"P",avatar:"",link:sem});
  assert.doesNotMatch(h2,/class="selo18"/);
  const previa=renderRedirect({nome:"P",avatar:"",link:l},{previa:{idioma:"en",estado:"ok"}});
  assert.doesNotMatch(previa,/<script|<noscript/);assert.match(previa,/Verified ✓/);assert.match(previa,/data-estado="ok"/);assert.ok(!previa.includes('href="https://t.me'),"prévia não navega");
});

test("nome e @ da página não aparecem abaixo do título; só o texto que o dono preencher",()=>{
  const pagina={nome:"costacleidson02",usuario:"costacleidson002",avatar:"https://example.com/a.jpg"};
  // Link já salvo (sem o campo, e com a antiga opção do @ ligada) e link novo com o campo vazio.
  const antigo={...link({titulo:"ValdirSamuck +18"}),arroba:true};
  const [vazio]=normalizarLinks([link({titulo:"ValdirSamuck +18",assinatura:"   "})]);
  for(const l of [antigo,vazio])for(const html of [renderRedirect({...pagina,link:l}),renderRedirect({...pagina,link:l},{previa:{}})]){
    assert.match(html,/<h1>ValdirSamuck \+18<\/h1>/);assert.doesNotMatch(html,/costacleidson|class="quem"/);
  }
  const [com]=normalizarLinks([link({titulo:"ValdirSamuck +18",assinatura:"Valdir <3 · @valdir"})]);
  assert.equal(com.assinatura,"Valdir <3 · @valdir");
  const html=renderRedirect({...pagina,link:com});
  assert.match(html,/<p class="quem">Valdir &lt;3 · @valdir<\/p>/);assert.doesNotMatch(html,/costacleidson/);
  const dados=painelDe([]),editor=verPainel({contexto:"i/c",dados,form:{...com}});
  assert.match(editor,/Nome\/@ abaixo do título/);assert.match(editor,/data-redir-campo="assinatura" value="Valdir &lt;3 · @valdir"/);
  assert.match(editor,/class=&quot;quem&quot;&gt;Valdir/,"a prévia mostra o texto preenchido");
  assert.doesNotMatch(editor,/Mostrar o @/);
});

test("endereço curto vem do nome, nunca do destino",()=>{
  assert.equal(slugDeNome("ValdirSamuck+18"),"valdirsamuck-18");
  assert.ok(slugDeNome("um nome muito muito muito comprido para um link curto").length<=30);
  const [a]=normalizarLinks([link({nome:"ValdirSamuck+18",slug:"https://web.telegram.org/k/#@ValdirSamuck",destino:"https://web.telegram.org/k/#@ValdirSamuck"})]);
  assert.equal(a.slug,"valdirsamuck-18");
  assert.deepEqual(normalizarLinks([link({slug:""}),link({slug:""})]).map(x=>x.slug),["telegram","telegram-2"]);
  assert.equal(slugFeio("https-web-telegram-org-k-valdirsamuc"),true);assert.equal(slugFeio("telegram"),false);assert.equal(slugFeio("httpie"),false);
  assert.equal(normalizarLinks([link({slug:"https-web-telegram-org-k-valdirsamuc"})])[0].slug,"https-web-telegram-org-k-valdirsamuc","link já divulgado só muda se o dono pedir");
  assert.throws(()=>normalizarLinks([link({nome:"",slug:""})]),/nome/i);
});

test("Telegram Web vira t.me para abrir no aplicativo",()=>{
  for(const [de,para] of [["https://web.telegram.org/k/#@ValdirSamuck","https://t.me/ValdirSamuck"],["https://web.telegram.org/a/#@canal_vip","https://t.me/canal_vip"],["https://web.telegram.org/z/#@abcde","https://t.me/abcde"],["https://telegram.me/abcde","https://telegram.me/abcde"],["https://t.me/+AbC","https://t.me/+AbC"]]){
    assert.equal(destinoRedirect(de),para,de);assert.equal(destinoTelegram(de),para,de);
  }
  assert.throws(()=>destinoRedirect("https://web.telegram.org/k/#-100123456"),/convite/);
  assert.throws(()=>destinoRedirect("https://web.telegram.org/k/"),/convite/);
});

const DONO="11111111-1111-4111-8111-111111111111",H="a".repeat(32),VIDEO=`/r/_m/${DONO}/${H}.webm`,POSTER=`/r/_m/${DONO}/${H}.jpg`;
const MP4=Buffer.concat([Buffer.from([0,0,0,24]),Buffer.from("ftypmp42"),Buffer.alloc(40)]);
const WEBM=Buffer.concat([Buffer.from([0x1a,0x45,0xdf,0xa3]),Buffer.alloc(40)]);
const JPG=Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]),Buffer.alloc(40)]);

test("vídeo original: só mp4 ou webm de verdade; a saída é minúscula e curta",()=>{
  assert.equal(validarVideo({tipo:"video/mp4",bytes:5e6,inicio:MP4}),"");
  assert.equal(validarVideo({tipo:"video/webm",bytes:5e5,inicio:WEBM}),"");
  assert.match(validarVideo({tipo:"video/quicktime",bytes:100,inicio:MP4}),/MP4 ou WebM/);
  assert.match(validarVideo({tipo:"video/mp4",bytes:60e6,inicio:MP4}),/50 MB/);
  assert.match(validarVideo({tipo:"video/mp4",bytes:1e5,inicio:Buffer.from("<html>nada aqui")}),/não é um vídeo/);
  assert.deepEqual(planoVideo({largura:1080,altura:1920,duracao:30}),{largura:90,altura:160,segundos:4.5});
  assert.deepEqual(planoVideo({largura:1920,altura:1080,duracao:2}),{largura:160,altura:90,segundos:2});
  assert.deepEqual(planoVideo({largura:100,altura:120,duracao:Infinity}),{largura:100,altura:120,segundos:4.5});
});

function estudioDeVideo(tamanhos){
  const ouvir={},telas=[],gravacoes=[];
  const video={videoWidth:1080,videoHeight:1920,duration:30,addEventListener:(e,f)=>{ouvir[e]=f;},set src(v){queueMicrotask(()=>ouvir.loadeddata());},play:async()=>{},pause(){},load(){},removeAttribute(){}};
  const tela=()=>{const c={getContext:()=>({drawImage(){}}),toBlob:ok=>ok(new Blob([Buffer.alloc(8000)],{type:"image/jpeg"})),captureStream:()=>({getTracks:()=>[]})};telas.push(c);return c;};
  class Gravador{static isTypeSupported(t){return t.startsWith("video/webm");}constructor(f,o){gravacoes.push(o);}start(){}stop(){this.ondataavailable({data:new Blob([Buffer.alloc(tamanhos[gravacoes.length-1])])});this.onstop();}}
  const amb={document:{createElement:t=>t==="video"?video:tela()},MediaRecorder:Gravador,URL:{createObjectURL:()=>"blob:x",revokeObjectURL(){}},requestAnimationFrame(){},setTimeout:f=>queueMicrotask(f)};
  return{amb,telas,gravacoes};
}
const grande=()=>new File([MP4,Buffer.alloc(3e6)],"v.mp4",{type:"video/mp4"});

test("arquivo grande é reduzido a 160 px, sem áudio, com capa JPEG minúscula",async()=>{
  const e=estudioDeVideo([120_000]),r=await processarVideo(grande(),{ofuscar:true},e.amb);
  assert.equal(r.video.size,120_000);assert.equal(r.video.type,"video/webm");assert.equal(r.poster.type,"image/jpeg");assert.ok(r.poster.size<=10_000);
  assert.equal(e.telas[0].width,90);assert.equal(e.telas[0].height,160);assert.ok(e.gravacoes[0].videoBitsPerSecond>=150000&&e.gravacoes[0].videoBitsPerSecond<=250000);
  assert.equal(r.segundos,4.5);assert.equal(r.ofuscado,true);
});

test("saída acima do alvo é regravada mais leve; acima de 400 KB é recusada mostrando o tamanho",async()=>{
  const e=estudioDeVideo([300_000,200_000]);assert.equal((await processarVideo(grande(),{ofuscar:false},e.amb)).bytes,200_000);assert.equal(e.gravacoes.length,2);
  await assert.rejects(processarVideo(grande(),{ofuscar:true},estudioDeVideo([900_000,600_000]).amb),/586 KB.*400 KB/);
  await assert.rejects(processarVideo(grande(),{ofuscar:true},{...estudioDeVideo([1]).amb,MediaRecorder:undefined}),/não consegue reduzir/);
});

test("o servidor só guarda mídia válida e pequena, com nome pelo hash, e serve com cache imutável",async t=>{
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-redir-m-"));t.after(()=>rm(raiz,{recursive:true,force:true}));
  const manager={base:pastas(raiz),cloud:false},redir=criarRedirecionador(manager);
  const a=await salvarMidia(manager,DONO,"video/webm",WEBM),b=await salvarMidia(manager,DONO,"video/webm",WEBM);
  assert.equal(a.url,b.url);assert.match(a.url,new RegExp(`^/r/_m/${DONO}/[0-9a-f]{32}\\.webm$`));assert.equal(a.bytes,WEBM.length);
  for(const [tipo,bytes] of [["video/webm",Buffer.from("<html>")],["video/mp4",WEBM],["image/jpeg",MP4],["text/html",JPG],["video/webm",Buffer.concat([WEBM,Buffer.alloc(420*1024)])]])
    await assert.rejects(salvarMidia(manager,DONO,tipo,bytes),e=>e.status===400,tipo);
  const r=await pedir(redir,a.url);assert.equal(r.status,200);assert.equal(r.cabecalhos["Content-Type"],"video/webm");assert.equal(r.cabecalhos["Cache-Control"],"public, max-age=31536000, s-maxage=31536000, immutable");assert.equal(r.corpo.length,WEBM.length);
  const f=await pedir(redir,a.url,{cabecalhos:{range:"bytes=0-3"}});assert.equal(f.status,206);assert.equal(f.corpo.length,4);assert.equal(f.cabecalhos["Content-Range"],`bytes 0-3/${WEBM.length}`);
  assert.equal((await pedir(redir,`/r/_m/${DONO}/../segredo.webm`)).status,404);assert.equal((await pedir(redir,VIDEO)).status,404);
});

test("na nuvem a mídia sai do armazenamento uma vez e depois vem da cópia",async()=>{
  const guardados=new Map();let baixados=0;
  const db={storage:{getBucket:async()=>({error:null}),from:()=>({upload:async(n,b,o)=>{guardados.set(n,{b,o});return{error:null};},download:async n=>{baixados++;return guardados.has(n)?{data:new Blob([guardados.get(n).b]),error:null}:{data:null,error:{}};}})}};
  const manager={cloud:true,db,base:{dados:"x"}},redir=criarRedirecionador(manager),a=await salvarMidia(manager,DONO,"video/mp4",MP4);
  assert.equal([...guardados.values()][0].o.cacheControl,"31536000");
  await pedir(redir,a.url);await pedir(redir,a.url,{cabecalhos:{range:"bytes=4-11"}});assert.equal(baixados,1);
});

test("a página usa o vídeo leve ofuscado; sem vídeo válido e capa o link não salva",()=>{
  const ok={video:VIDEO,poster:POSTER,videoOfuscado:true,ofuscar:true};
  const [l]=normalizarLinks([link(ok)]);assert.equal(l.video,VIDEO);
  for(const ruim of [{...ok,video:"https://evil.com/v.mp4"},{...ok,video:"data:video/mp4;base64,AAAA"},{...ok,video:`/r/_m/${DONO}/../x.mp4`},{...ok,poster:"javascript:x"},{...ok,videoOfuscado:false},{...ok,poster:""}])
    assert.throws(()=>normalizarLinks([link(ruim)]),{status:400},JSON.stringify(ruim));
  const html=renderRedirect({nome:"P",avatar:"",link:l});
  for(const a of ["muted","autoplay","loop","playsinline",'preload="auto"',`poster="${POSTER}"`,`src="${VIDEO}"`])assert.match(html,new RegExp("<video[^>]*"+a),a);
  assert.match(html,/class="fundo ofuscado"/);assert.match(html,/blur\(22px\) brightness/);
  const [claro]=normalizarLinks([link({video:VIDEO,poster:POSTER,ofuscar:false})]);
  assert.match(renderRedirect({nome:"P",avatar:"",link:claro}),/class="fundo"/);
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

test("link publicado abre em /r/ com foto e nome do link (nunca o da página); ?url nunca vira destino",async t=>{
  const {bio,redir}=await montar(t);await bio.publicar();
  await bio.salvarRedirecionadores([link()]);redir.limpar();
  const r=await pedir(redir,"/r/perfil-teste/telegram");
  assert.equal(r.status,200);assert.match(r.corpo,/Telegram/);assert.doesNotMatch(r.corpo,/Perfil Teste/);assert.match(r.corpo,/\/bio-img\/perfil-teste\/avatar-[0-9a-f]{12}\.png/);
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

function navegador({linguas=["pt-BR"],guardado=null,textos}={}){
  const fila=[],nos={},idas=[],cliques=[],memoria=new Map(guardado?[["hydra-redir-idioma",guardado]]:[]);
  const no=id=>nos[id]||={id,hidden:false,textContent:"",attrs:{},dataset:{},listeners:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,f){this.listeners[k]=f;}};
  no("redir").dataset.espera="3";if(textos)no("redir").dataset.textos=JSON.stringify(textos);no("redirManual").href="https://t.me/meucanal";
  const doc={getElementById:no,documentElement:{}};
  iniciarRedirect({doc,janela:{navigator:{languages:linguas,language:linguas[0]},localStorage:{getItem:k=>memoria.get(k)??null,setItem:(k,v)=>memoria.set(k,v)},location:{pathname:"/r/p/telegram",replace:u=>idas.push(u)},setTimeout:(f,ms)=>fila.push({f,ms}),fetch:(u,o)=>{cliques.push({u,o});return Promise.resolve();}}});
  return{no,doc,fila,idas,cliques,memoria,rodar:()=>{const x=fila.shift();x.f();return x.ms;}};
}

test("navegador: verifica sozinho, mostra o check e redireciona uma única vez sem toque",()=>{
  const {no,rodar,idas,cliques,fila}=navegador();
  assert.equal(String(no("redirNumero").textContent),"3");assert.equal(no("redirStatus").textContent,"Verificando…");
  assert.equal(no("redirTexto").textContent,"Aguarde 3 segundos… Já já você será redirecionado.");
  rodar();assert.equal(String(no("redirNumero").textContent),"2");assert.match(no("redirTexto").textContent,/Aguarde 2 segundos/);assert.equal(cliques.length,0);rodar();rodar();
  assert.equal(no("redir").attrs["data-estado"],"ok");assert.equal(no("redirStatus").textContent,"Verificado ✓");assert.equal(idas.length,0);
  assert.equal(cliques.length,1);assert.equal(cliques[0].o.method,"POST");assert.equal(cliques[0].o.keepalive,true);assert.equal(cliques[0].o.headers["x-estudio"],"1");
  no("redirManual").listeners.click();assert.equal(cliques.length,1);
  assert.equal(rodar(),900);assert.deepEqual(idas,["https://t.me/meucanal"]);assert.equal(fila.length,0);
});

test("botão manual durante a contagem também conta o clique",()=>{
  const {no,cliques}=navegador();no("redirManual").listeners.click();assert.equal(cliques.length,1);
});

test("idioma automático: pt, europeus e o resto em inglês",()=>{
  assert.deepEqual(IDIOMAS,["en","es","pt"]);
  for(const [l,i] of [["pt-BR","pt"],["pt-PT","pt"],["es-ES","es"],["es-MX","es"],["fr","es"],["it-IT","es"],["de-DE","es"],["nl-NL","es"],["pl","es"],["en-US","en"],["en-GB","en"],["ja-JP","en"],["zh-CN","en"],["ar","en"],["",'en'],[undefined,"en"]])
    assert.equal(idiomaDe(l),i,String(l));
});

test("textos padrão nos três idiomas",()=>{
  const por=k=>[TEXTOS.pt[k],TEXTOS.en[k],TEXTOS.es[k]];
  assert.deepEqual(por("aguarde"),["Aguarde {n} segundos… Já já você será redirecionado.","Please wait {n} seconds… You will be redirected shortly.","Espera {n} segundos… En breve serás redirigido."]);
  assert.deepEqual(por("verificando"),["Verificando…","Verifying…","Verificando…"]);
  assert.deepEqual(por("verificado"),["Verificado ✓","Verified ✓","Verificado ✓"]);
  assert.deepEqual(por("botao"),["Não foi redirecionado? Toque aqui","Not redirected? Tap here","¿No fuiste redirigido? Toca aquí"]);
});

test("a página escolhe o idioma do aparelho, troca pela bandeira e lembra a escolha",()=>{
  const fr=navegador({linguas:["fr-FR"]});
  assert.equal(fr.no("redirManual").textContent,"¿No fuiste redirigido? Toca aquí");assert.equal(fr.doc.documentElement.lang,"es");
  assert.equal(fr.no("redirIdioma-es").attrs["aria-pressed"],"true");assert.equal(fr.memoria.size,0,"automático não grava escolha");
  fr.no("redirIdioma-en").listeners.click();
  assert.equal(fr.no("redirStatus").textContent,"Verifying…");assert.match(fr.no("redirTexto").textContent,/^Please wait 3 seconds/);
  assert.equal(fr.memoria.get("hydra-redir-idioma"),"en");
  assert.equal(navegador({linguas:["pt-BR"],guardado:"en"}).no("redirStatus").textContent,"Verifying…");
  assert.equal(navegador({linguas:["pt-BR"],guardado:"xx"}).no("redirStatus").textContent,"Verificando…");
});

test("o dono edita os textos por idioma; vazio volta ao padrão",()=>{
  const [l]=normalizarLinks([link({textos:{pt:{aguarde:"Só {n}s",verificando:"  ",extra:"x"},en:{botao:'<b>"Go"</b>'},fr:{botao:"non"}}})]);
  assert.deepEqual(l.textos,{pt:{aguarde:"Só {n}s"},en:{botao:'<b>"Go"</b>'}});
  assert.equal(normalizarLinks([link()])[0].textos,undefined);
  const html=renderRedirect({nome:"P",avatar:"",link:l});
  assert.match(html,/Só 5s/);assert.match(html,/Verificando…/);assert.ok(!html.includes("<b>"));
  const textos=JSON.parse(html.match(/data-textos="([^"]*)"/)[1].replace(/&quot;/g,'"').replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#39;/g,"'").replace(/&amp;/g,"&"));
  assert.equal(textos.en.botao,'<b>"Go"</b>');assert.equal(textos.es.botao,TEXTOS.es.botao);
  assert.equal(navegador({linguas:["en-US"],textos}).no("redirManual").textContent,'<b>"Go"</b>');
});

const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const painelDe=(links,extra={})=>({atual:"pg",paginas:[{id:"pg",nome:"Minha",slug:"minha"}],publicada:{slug:"minha"},nome:"Minha",usuario:"eu",avatar:"https://example.com/eu.jpg",links,...extra});
const verPainel=redir=>vRedirecionador({integracaoId:"i",contaId:"c",redir},esc);

test("painel mostra link completo, cliques, estados e texto escapado",()=>{
  const dados=painelDe(normalizarLinks([link({nome:"<b>x</b>",slug:"telegram"})]).map(l=>({...l,cliques:12})));
  const html=verPainel({contexto:"i/c",dados});
  assert.match(html,/https:\/\/www\.hydrascale\.com\.br\/r\/minha\/telegram/);assert.match(html,/12 cliques/);assert.ok(!html.includes("<b>x</b>"));
  assert.match(verPainel({contexto:"i/c",dados:{...dados,links:[]}}),/Nenhum link ainda/);
  assert.match(verPainel({contexto:"i/c",dados:{...dados,publicada:null}}),/Publique/);
  assert.match(verPainel({contexto:"i/c",dados:{...dados,links:dados.links.map(l=>({...l,cliques:null}))}}),/contagem indisponível/);
  assert.match(verPainel(null),/Carregando/);
  assert.match(verPainel({contexto:"i/c",erro:"falhou"}),/falhou/);
});

test("editor: blocos, prévia ao vivo com a mesma página, cor, 18+, foto e textos",()=>{
  const dados=painelDe([]),form={nome:"ValdirSamuck+18",slug:"",destino:"https://web.telegram.org/k/#@ValdirSamuck",titulo:"",frase:"",foto:"",espera:5,ativo:true,cor:"#ff2e74",maior18:true,arroba:true,ofuscar:true,textos:{en:{verificando:"Checking"}}};
  const html=verPainel({contexto:"i/c",dados,form});
  for(const bloco of ["Link","Aparência","Vídeo de fundo","Textos por idioma"])assert.match(html,new RegExp("<h3[^>]*>"+bloco+"</h3>|<summary[^>]*>"+bloco),bloco);
  assert.match(html,/<iframe[^>]*id="redirPrevia"[^>]*sandbox="allow-same-origin"/);assert.match(html,/Ver prévia/);
  assert.match(html,/srcdoc="&lt;!doctype html/);assert.match(html,/valdirsamuck-18/);assert.match(html,/https:\/\/www\.hydrascale\.com\.br\/r\/minha\/valdirsamuck-18/);
  assert.match(html,/data-redir-cor="#ff2e74"/);assert.match(html,/type="color"/);assert.match(html,/data-redir-solta="foto"/);assert.match(html,/data-redir-solta="video"/);
  for(const c of ["pt.aguarde","en.verificando","es.botao"])assert.ok(html.includes(`data-redir-texto="${c}"`),c);
  assert.match(html,/value="Checking"/);assert.match(html,/placeholder="Verificando…"/);
});

test("editor oferece trocar o endereço feio de um link já salvo",()=>{
  const dados=painelDe(normalizarLinks([link({nome:"ValdirSamuck+18",slug:"https-web-telegram-org-k-valdirsamuc"})]).map(l=>({...l,cliques:0})));
  assert.match(verPainel({contexto:"i/c",dados}),/data-redir-acao="trocarSlug"[^>]*>Trocar para \/valdirsamuck-18</);
});

test("servidor, vercel e painel estão ligados ao redirecionador",async()=>{
  const ler=f=>readFile(new URL("../"+f,import.meta.url),"utf8");
  const [servidor,vercel,app,html]=await Promise.all(["server.mjs","vercel.json","public/js/app.mjs","public/index.html"].map(ler));
  assert.match(servidor,/caminho\.startsWith\("\/r\/"\)/);assert.match(servidor,/seg\[1\]==="redirecionadores"/);
  // A query (?s=…) da verificação do cloaker precisa chegar ao redirecionador: url.pathname sozinho a perde.
  assert.match(servidor,/caminho:url\.pathname\+\(url\.search\|\|""\)/);
  assert.ok(JSON.parse(vercel).routes.some(r=>r.src==="/r/(.*)"&&r.dest==="/server.mjs"));
  assert.match(app,/\["redirecionador", "Redirecionador"\]/);assert.match(html,/css\/bio-redirect\.css/);
});

test("link /r/ usa código neutro da página (sem o @ do dono) e o endereço antigo continua abrindo",async t=>{
  const {bio,redir}=await montar(t);await bio.publicar();
  await bio.salvarRedirecionadores([link()]);redir.limpar();
  const {codigoRedir}=await import("../lib/bio-priv.mjs");const cfg=await bio.config(),codigo=codigoRedir(cfg.rascunho.id);
  assert.match(codigo,/^r[a-z0-9]{9}$/);assert.ok(!codigo.includes("perfil"));assert.equal(codigoRedir(cfg.rascunho.id),codigo);
  const novo=await pedir(redir,"/r/"+codigo+"/telegram");assert.equal(novo.status,200);assert.match(novo.corpo,/href="https:\/\/t\.me\/meucanal"/);
  assert.equal((await pedir(redir,"/r/perfil-teste/telegram")).status,200,"link antigo já divulgado não pode quebrar");
  assert.equal((await pedir(redir,"/r/rzzzzzzzzz/telegram")).status,404);
  const painel=await redir.painel(bio);assert.equal(painel.codigo,codigo);
  const html=verPainel({contexto:"i/c",dados:painel});
  assert.ok(html.includes("/r/"+codigo+"/telegram"),"painel mostra o link com o código");assert.ok(!html.includes("/r/perfil-teste/"),"painel não mostra o endereço com o @");
});

test("página publicada antes do código ganha o código ao abrir o painel",async t=>{
  const {bio,manager,redir}=await montar(t);await bio.publicar();await bio.salvarRedirecionadores([link()]);
  const arq=path.join(manager.base.dados,"bio-paginas.json"),linhas=JSON.parse(await readFile(arq,"utf8"));for(const l of linhas)delete l.config.codigoRedir;
  const {writeFile}=await import("node:fs/promises");await writeFile(arq,JSON.stringify(linhas));redir.limpar();
  const {codigoRedir}=await import("../lib/bio-priv.mjs");const codigo=codigoRedir((await bio.config()).rascunho.id);
  assert.equal((await pedir(redir,"/r/"+codigo+"/telegram")).status,404);
  await redir.painel(bio);redir.limpar();
  assert.equal((await pedir(redir,"/r/"+codigo+"/telegram")).status,200);
});
