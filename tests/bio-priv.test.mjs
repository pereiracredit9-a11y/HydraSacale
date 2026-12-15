import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm,readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import {BioPriv,validarBio,validarPublicacaoBio} from "../lib/bio-priv.mjs";
import {Estudio} from "../lib/estudio.mjs";
import {pastas} from "../lib/util.mjs";
import {renderBio} from "../public/js/bio-template.mjs";
import {crcPix,gerarPix} from "../public/js/pix-code.mjs";
const pix={chave:"123e4567-e89b-12d3-a456-426614174000",nome:"Conta demonstracao",cidade:"Sao Paulo"};
const config=()=>({nome:"Minha página",usuario:"perfil_teste",slug:"perfil-teste",descricao:"Meus conteúdos",cor:"#ec6e9b",botoes:[{id:"oferta-1",titulo:"Conteúdo exclusivo",tipo:"link",url:"https://example.com/checkout",ativo:true},{id:"pix-1",titulo:"Meu Pix",tipo:"pix",centavos:1990,ativo:true}],pix});
test("bio inicial usa modelo escuro com três planos e foto da conta Instagram selecionada",async t=>{
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-bio-modelo-"));t.after(()=>rm(raiz,{recursive:true,force:true}));
  const e=new Estudio(pastas(raiz)),cfg=await e.config();
  await e.gravarConfig({...cfg,chave:"sk_fixture_nao_real_123456789",contas:[{_id:"minha-conta",platform:"instagram",username:"meu_perfil"}]});e.scopeContext={accountId:"minha-conta"};
  let consultas=0;e.cliente=()=>({contas:async()=>{consultas++;return[{_id:"outra",platform:"instagram",profilePicture:"https://example.com/outra.jpg"},{_id:"minha-conta",platform:"instagram",username:"meu_perfil",displayName:"Meu perfil",profilePicture:"https://example.com/minha.jpg"}];}});
  const b=new BioPriv(e,{base:pastas(raiz),cloud:false},"dono"),c=await b.config();
  assert.equal(c.rascunho.cor,"#7464ec");assert.equal(c.rascunho.avatar,"https://example.com/minha.jpg");assert.equal(c.rascunho.nome,"Meu perfil");
  assert.deepEqual(c.rascunho.botoes.map(b=>b.titulo),["1 mês","3 meses","6 meses","Pack de fotos","Ligação de vídeo · 15 min"]);assert.ok(c.rascunho.botoes.filter(b=>b.grupo!=="extra").every(b=>b.rotulo==="Assinar agora"));
  await b.salvar({...c.rascunho,avatar:"https://example.com/foto-personalizada.jpg"});const antes=consultas;
  assert.equal((await b.config()).rascunho.avatar,"https://example.com/foto-personalizada.jpg");assert.equal(consultas,antes);
});
test("Pix produz BR Code com valor em centavos, recebedor e CRC verificável",()=>{
  assert.equal(crcPix("123456789"),"29B1");const code=gerarPix({...pix,centavos:1990});assert.equal(code.slice(-4),crcPix(code.slice(0,-4)));
  const campos={};for(let i=0;i<code.length;){const id=code.slice(i,i+2),n=Number(code.slice(i+2,i+4));campos[id]=code.slice(i+4,i+4+n);i+=4+n;}
  assert.equal(campos[54],"19.90");assert.equal(campos[53],"986");assert.equal(campos[58],"BR");assert.match(campos[26],/br.gov.bcb.pix/);assert.ok(campos[26].includes(pix.chave));
  for(const args of [{...pix,centavos:0},{...pix,centavos:1.5},{...pix,centavos:100,chave:"javascript:alert(1)"},{...pix,centavos:100,nome:""}])assert.throws(()=>gerarPix(args));
});
test("validação e renderização recusam URLs perigosas e não executam o texto da página",()=>{
  for(const url of ["javascript:alert(1)","http://example.com","https://senha:oculta@example.com"])assert.throws(()=>validarBio({...config(),botoes:[{url}]}));
  const c=validarBio({...config(),nome:'<img src=x onerror=alert(1)>',descricao:'</script><script>alert(1)</script>',token:"segredo"});assert.equal(c.token,undefined);
  const html=renderBio(c);assert.ok(!html.includes('<img src=x'));assert.ok(!html.includes('</script><script>alert(1)'));assert.match(html,/&lt;img/);
  assert.throws(()=>validarPublicacaoBio(validarBio({...config(),pix:{}})),/chave Pix/);
});
test("biblioteca QR gera um SVG do código Pix sem serviços externos",async()=>{
  const ctx={};vm.runInNewContext(await readFile(new URL("../public/vendor/qrcode-generator-1.4.4.js",import.meta.url),"utf8"),ctx);
  const qr=ctx.qrcode(0,"M");qr.addData(gerarPix({...pix,centavos:1990}));qr.make();const svg=qr.createSvgTag({scalable:true});assert.match(svg,/<svg/);assert.match(svg,/<path/);assert.ok(qr.getModuleCount()>21);
});
test("rascunhos não alteram página pública, slugs são únicos e contas mantêm páginas separadas",async t=>{
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-bio-"));t.after(()=>rm(raiz,{recursive:true,force:true}));
  const manager={base:pastas(raiz),cloud:false},e=new Estudio(pastas(path.join(raiz,"a"))),outro=new Estudio(pastas(path.join(raiz,"b")));
  const a=new BioPriv(e,manager,"dono-a"),b=new BioPriv(outro,manager,"dono-b");await a.salvar(config());assert.equal(await BioPriv.publicada(manager,"perfil-teste"),null);
  await a.publicar();assert.equal((await BioPriv.publicada(manager,"perfil-teste")).nome,"Minha página");
  await a.salvar({...config(),nome:"Novo rascunho"});assert.equal((await BioPriv.publicada(manager,"perfil-teste")).nome,"Minha página");
  await b.salvar(config());await assert.rejects(b.publicar(),/em uso/);assert.equal((await a.config()).rascunho.nome,"Novo rascunho");
  await a.publicar();assert.equal((await BioPriv.publicada(manager,"perfil-teste")).nome,"Novo rascunho");await a.despublicar();assert.equal(await BioPriv.publicada(manager,"perfil-teste"),null);
});
test("rotas de Hydra Priv salvam, publicam, exibem Pix e retiram a página do ar",async t=>{
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-bio-http-"));process.env.ESTUDIO_PASTA=raiz;process.env.ESTUDIO_DEV_HOT="1";process.env.ESTUDIO_SEM_SUPABASE="1";
  const {iniciar}=await import("../server.mjs");const {srv,porta}=await iniciar(0),base=`http://127.0.0.1:${porta}`;
  t.after(async()=>{srv.closeAllConnections();await new Promise(r=>srv.close(r));await rm(raiz,{recursive:true,force:true});delete process.env.ESTUDIO_PASTA;delete process.env.ESTUDIO_SEM_SUPABASE;});
  let r=await fetch(base+"/api/bio-priv",{method:"PUT",headers:{"x-estudio":"1"},body:JSON.stringify(config())});assert.equal(r.status,200,await r.text());
  const {request}=await import("node:http");
  // O fetch do Node força Sec-Fetch-Mode: cors; o http cru manda os cabeçalhos do navegador como estão.
  const navegar=(caminho,cabecalhos={})=>new Promise((ok,falha)=>{const u=new URL(base+caminho),q=request({hostname:u.hostname,port:u.port,path:u.pathname+u.search,method:"GET",headers:cabecalhos},res=>{let b="";res.setEncoding("utf8");res.on("data",d=>b+=d);res.on("end",()=>ok({status:res.statusCode,headers:res.headers,corpo:b}));});q.on("error",falha);q.end();});
  r=await navegar("/bio/perfil-teste");assert.equal(r.status,404);
  r=await fetch(base+"/api/bio-priv/publicar",{method:"POST",headers:{"x-estudio":"1"}});assert.equal(r.status,200,await r.text());
  // Página pública protegida: navegador real vê a verificação, não o HTML; o cookie assinado libera.
  const navegador={"user-agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36","accept-language":"pt-BR,pt;q=0.9,en;q=0.8",accept:"text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8","accept-encoding":"gzip, deflate, br","sec-ch-ua":'"Chromium";v="124", "Google Chrome";v="124"',"sec-fetch-mode":"navigate","sec-fetch-dest":"document"};
  r=await navegar("/bio/perfil-teste",navegador);assert.equal(r.status,200);assert.match(r.corpo,/\/bio\/_v\/perfil-teste/);
  const sinais=Buffer.from(JSON.stringify({w:0,l:2,p:5,h:8,m:900})).toString("base64url");
  r=await navegar("/bio/_v/perfil-teste?s="+sinais,navegador);assert.equal(r.status,204);
  const cookie=String(r.headers["set-cookie"]||"").split(";")[0];assert.match(cookie,/^hdb=/);
  r=await navegar("/bio/perfil-teste",{...navegador,cookie});assert.equal(r.status,200);assert.match(r.headers["content-security-policy"],/object-src 'none'/);assert.match(r.corpo,/data-bio-pix="pix-1"/);
  r=await navegar("/bio/perfil-teste",{"user-agent":"facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)"});assert.equal(r.status,200);assert.doesNotMatch(r.corpo,/data-bio-pix/);assert.match(r.corpo,/Conteúdo em atualização/);
  // Prévia confirmada: UA da Meta + faixa da Meta recebe o cartão (og:title/imagem), nunca o conteúdo.
  r=await navegar("/bio/perfil-teste",{"user-agent":"facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)","x-forwarded-for":"57.141.12.4"});assert.equal(r.status,200);assert.match(r.corpo,/property="og:title"/);assert.doesNotMatch(r.corpo,/data-bio-pix/);
  r=await fetch(base+"/api/bio-priv/despublicar",{method:"POST",headers:{"x-estudio":"1"}});assert.equal(r.status,200);assert.equal((await navegar("/bio/perfil-teste")).status,404);
});
test("bio: várias páginas por conta, cada uma com seu endereço, e a antiga continua funcionando",async t=>{
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-bio-varias-"));t.after(()=>rm(raiz,{recursive:true,force:true}));
  const e=new Estudio(pastas(raiz)),manager={base:pastas(raiz),cloud:false},b=new BioPriv(e,manager,"dono");
  const primeira=await b.config();await b.salvar({...primeira.rascunho,nome:"Primeira",slug:"minha-bio",pix});
  const segunda=await b.criar();assert.notEqual(segunda.rascunho.id,primeira.rascunho.id);assert.match(segunda.rascunho.slug,/-2$/);
  const copia=await b.criar({duplicarDe:primeira.rascunho.id});assert.notEqual(copia.rascunho.id,primeira.rascunho.id);assert.equal(copia.rascunho.nome,"Primeira");assert.equal(copia.publicada,null);
  assert.equal((await b.lista()).length,3);
  const outra=new BioPriv(e,manager,"dono",segunda.rascunho.id);await outra.salvar({...segunda.rascunho,nome:"Segunda"});
  assert.equal((await new BioPriv(e,manager,"dono",primeira.rascunho.id).config()).rascunho.nome,"Primeira");
  assert.equal((await outra.config()).rascunho.nome,"Segunda");
  await outra.remover(segunda.rascunho.id);assert.equal((await b.lista()).length,2);
  const raiz2=await mkdtemp(path.join(os.tmpdir(),"estudio-bio-unica-"));t.after(()=>rm(raiz2,{recursive:true,force:true}));const sozinho=new BioPriv(new Estudio(pastas(raiz2)),{base:pastas(raiz2),cloud:false},"dono");const unica=await sozinho.config();await assert.rejects(()=>sozinho.remover(unica.rascunho.id),/ao menos uma/);
});
test("bio: tela de entrada aceita 5, 10 ou 15 segundos e aparece só quando ligada",async()=>{
  const {vEntrada}=await import("../public/js/bio-entrada-view.mjs");
  const base={nome:"Ana",slug:"ana-bio",usuario:"ana",botoes:[]};
  assert.equal(validarBio(base).entrada.ativa,false);assert.equal(validarBio(base).entrada.segundos,5);
  assert.equal(validarBio({...base,entrada:{ativa:true,segundos:10}}).entrada.segundos,10);assert.equal(validarBio({...base,entrada:{ativa:true,segundos:7}}).entrada.segundos,5);assert.equal(validarBio({...base,entrada:{ativa:true,segundos:"15"}}).entrada.segundos,15);
  assert.equal(vEntrada(validarBio(base)),"");
  const c=validarBio({...base,entrada:{ativa:true,segundos:15,titulo:"<b>Oi</b>",pular:true}}),html=vEntrada(c);
  assert.ok(html.includes("--dur:15s"));assert.ok(!html.includes("<b>Oi</b>"));assert.ok(html.includes("data-bio-entrada-pular"));assert.ok(!/ hidden>/.test(html));
  assert.ok(/ hidden>/.test(vEntrada(c,{preview:true})));assert.ok(!vEntrada(validarBio({...base,entrada:{ativa:true}})).includes("data-bio-entrada-pular"));
});
test("bio: na nuvem o rascunho fica na conta da pessoa, sem depender de rede conectada",async t=>{
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-bio-nuvem-"));t.after(()=>rm(raiz,{recursive:true,force:true}));
  const linhas=new Map();
  const db={from:tabela=>({select:()=>({eq:(_,id)=>({maybeSingle:async()=>({data:linhas.get(tabela+id)||null,error:null})})}),upsert:async(row)=>{linhas.set(tabela+row.usuario_id,{dados:row.dados});return{error:null};}})};
  const manager={base:pastas(raiz),cloud:true,db};
  const e=new Estudio(pastas(raiz)),b=new BioPriv(e,manager,"pessoa-1");
  const c=await b.config();await b.salvar({...c.rascunho,nome:"Sem conta conectada"});
  const outroProcesso=new BioPriv(new Estudio(pastas(path.join(raiz,"outro"))),manager,"pessoa-1");
  assert.equal((await outroProcesso.config()).rascunho.nome,"Sem conta conectada");
  await outroProcesso.criar();assert.equal((await b.lista()).length,2);
  assert.equal((await new BioPriv(e,manager,"pessoa-2").config()).rascunho.nome!=="Sem conta conectada",true);
});
test("bio: pedidos ao mesmo tempo não apagam páginas umas das outras",async t=>{
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-bio-corrida-"));t.after(()=>rm(raiz,{recursive:true,force:true}));
  const manager={base:pastas(raiz),cloud:false},novo=()=>new BioPriv(new Estudio(pastas(raiz)),manager,"dono");
  // vários pedidos chegam juntos, inclusive antes de existir qualquer rascunho
  const iniciais=await Promise.all([novo().config(),novo().config(),novo().lista(),novo().config()]);
  assert.equal(new Set(iniciais.filter(x=>x.rascunho).map(x=>x.rascunho.id)).size,1);
  const criadas=await Promise.all([novo().criar(),novo().criar(),novo().criar()]);
  assert.equal(new Set(criadas.map(p=>p.rascunho.slug)).size,3);
  const lista=await novo().lista();assert.equal(lista.length,4);
  await Promise.all(lista.map((p,i)=>new BioPriv(new Estudio(pastas(raiz)),manager,"dono",p.id).config().then(c=>new BioPriv(new Estudio(pastas(raiz)),manager,"dono",p.id).salvar({...c.rascunho,nome:"Página "+i}))));
  const depois=await novo().lista();assert.equal(depois.length,4);assert.deepEqual(depois.map(p=>p.nome).sort(),["Página 0","Página 1","Página 2","Página 3"]);
});
test("bio: na nuvem, se o rascunho sumiu, as páginas publicadas voltam; sem a migração e sem conta o erro é claro",async t=>{
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-bio-recupera-"));t.after(()=>rm(raiz,{recursive:true,force:true}));
  const publicadas=[{config:{id:"11111111-1111-4111-8111-111111111111",slug:"minha-bio",nome:"Primeira",usuario:"a",botoes:[]},slug:"minha-bio",ativa:true,atualizado_em:"2026-11-20T00:00:00Z"},{config:{id:"22222222-2222-4222-8222-222222222222",slug:"outra-bio",nome:"Segunda",usuario:"a",botoes:[]},slug:"outra-bio",ativa:false,atualizado_em:"2026-11-21T00:00:00Z"}];
  const db={from:tabela=>({select:()=>({eq:()=>(tabela==="estudio_bio_rascunhos"?{maybeSingle:async()=>({data:null,error:null})}:{order:async()=>({data:publicadas,error:null})})})})};
  const b=new BioPriv(new Estudio(pastas(raiz)),{base:pastas(raiz),cloud:true,db},"pessoa");
  const lista=await b.lista();assert.deepEqual(lista.map(p=>[p.slug,p.publicada]),[["minha-bio",true],["outra-bio",false]]);
  const semTabela={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:{code:"42P01"}})})})})};
  await assert.rejects(()=>new BioPriv(new Estudio(pastas(raiz)),{base:pastas(raiz),cloud:true,db:semTabela},"pessoa").lista(),/migração 019/);
});
test("bio: a chave de marca troca o topo entre hydra e privacy",()=>{
  const base={nome:"Ana",slug:"ana-bio",usuario:"ana",botoes:[]};
  assert.equal(validarBio(base).marca,"hydra");assert.equal(validarBio({...base,marca:"privacy"}).marca,"privacy");assert.equal(validarBio({...base,marca:"<x>"}).marca,"hydra");
  const hydra=renderBio(validarBio(base)),priv=renderBio(validarBio({...base,marca:"privacy"}));
  assert.ok(hydra.includes('bio-marca-palavra">hydra')&&hydra.includes("Hydra Priv · Hydra Scale")&&!hydra.includes('bio-marca-palavra">privacy'));
  assert.ok(priv.includes('bio-marca-palavra">privacy')&&priv.includes("Conteúdo privado")&&!priv.includes('bio-marca-palavra">hydra')&&priv.includes("<title>Ana · Privacy</title>"));
});

test("tema da página: escuro é o padrão, claro é escolha da pessoa e o valor é sempre normalizado", async () => {
  const {renderBio} = await import("../public/js/bio-template.mjs");
  const base = {nome:"Ana",usuario:"ana",slug:"ana",cor:"#f68d3d",botoes:[{id:"m",titulo:"1",tipo:"pix",centavos:1990,ativo:true}],pagamento:{provedor:"nxgate"}};
  const escuro = renderBio(base), claro = renderBio({...base,tema:"claro"}), lixo = renderBio({...base,tema:"<script>"});
  assert.match(escuro, /--bio-fundo:#000000;--bio-texto:#f5f5f5/);assert.match(escuro, /--bio-cartao:#121212;color-scheme:dark/);
  assert.match(claro, /--bio-fundo:#f6f5f3;--bio-texto:#17171c/);assert.match(claro, /--bio-cartao:#ffffff;color-scheme:light/);
  assert.doesNotMatch(lixo, /<script>/);assert.match(lixo, /color-scheme:dark/);                      // valor estranho cai no escuro
  assert.match(renderBio({...base,tema:"claro",fundo:"#000000",texto:"#f5f5f5"}), /--bio-fundo:#f6f5f3/); // fundo antigo salvo não manda mais
  assert.equal(validarBio({...base,tema:"claro",avatar:"",botoes:[]}).tema, "claro");
  assert.equal(validarBio({...base,tema:"neon",botoes:[]}).tema, "escuro");
  assert.equal(validarBio({...base,botoes:[]}).tema, "escuro");
});

test("proteção do conteúdo: ligada por padrão na página publicada, nunca na prévia/teste, e desligável pelo dono", async () => {
  const {renderBio} = await import("../public/js/bio-template.mjs");
  const {bloqueiaTecla,devtoolsPeloTamanho} = await import("../public/js/bio-protecao.mjs");
  const base = {nome:"Ana",usuario:"ana",slug:"ana",botoes:[{id:"m",titulo:"1",tipo:"pix",centavos:1990,ativo:true}],pagamento:{provedor:"nxgate"}};
  assert.match(renderBio(base), /bio-protecao\.mjs/);
  assert.doesNotMatch(renderBio({...base,protecao:false}), /bio-protecao\.mjs/);
  assert.doesNotMatch(renderBio(base,{preview:true}), /bio-protecao\.mjs/);
  assert.doesNotMatch(renderBio(base,{teste:true}), /bio-protecao\.mjs/);
  assert.equal(validarBio({...base,botoes:[]}).protecao, true);assert.equal(validarBio({...base,protecao:false,botoes:[]}).protecao, false);
  const t = (key,o={}) => bloqueiaTecla({key,...o});
  assert.ok(t("F12"));assert.ok(t("I",{ctrlKey:true,shiftKey:true}));assert.ok(t("j",{ctrlKey:true,shiftKey:true}));assert.ok(t("u",{ctrlKey:true}));assert.ok(t("s",{ctrlKey:true}));assert.ok(t("i",{metaKey:true,altKey:true}));
  assert.ok(!t("c",{ctrlKey:true}) && !t("v",{ctrlKey:true}) && !t("a"));                 // copiar/colar o Pix e digitar continuam livres
  assert.equal(devtoolsPeloTamanho, undefined);   // medir a janela bloqueava visitante com zoom ou barra lateral
});

test("proteção: zoom/barra lateral não cobrem a página; ferramentas pausando no debugger cobrem", async () => {
  const {iniciarProtecao} = await import("../public/js/bio-protecao.mjs");
  const montar = relogio => {
    const avisos = [];
    const doc = {documentElement:{dataset:{},classList:{add(){},remove(){}}},body:{append:a=>avisos.push(a)},addEventListener(){},removeEventListener(){},querySelectorAll:()=>[],createElement:()=>({style:{},setAttribute(){},remove(){}})};
    // zoom 150% em tela de 1600x900: o tamanho interno encolhe, o externo não
    const win = {outerWidth:1600,innerWidth:1066,outerHeight:900,innerHeight:530,matchMedia:()=>({matches:true}),performance:{now:relogio},MutationObserver:class{observe(){}disconnect(){}},setInterval:()=>1,clearInterval(){}};
    iniciarProtecao(doc, win)(); return avisos;
  };
  assert.equal(montar(() => 0).length, 0);
  let agora = 0; assert.equal(montar(() => (agora += 500)).length, 1);
});

test("renderBio também roda na prévia do navegador, onde process não existe", () => {
  // O editor importa bio-template.mjs no navegador; ler process.env direto derrubava a tela Hydra Priv.
  const alvo = new URL("../public/js/bio-template.mjs", import.meta.url).href;
  const script = `delete globalThis.process; const {renderBio}=await import(${JSON.stringify(alvo)}); const html=renderBio({nome:"Teste",slug:"teste",botoes:[]}); if(!html.startsWith("<!doctype html>")) throw new Error("renderBio não gerou a página");`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});

test("editor: foto, capa e fundo aceitam arquivos de até 50 MB", async () => {
  const editor = await readFile(new URL("../public/js/bio-editor.mjs", import.meta.url), "utf8");
  assert.match(editor, /file\.size>50\*1024\*1024\)throw Error\("Envie JPG, PNG ou WebP de até 50 MB\."\)/);
});

test("css público: oferta rola dentro do cartão, esconde o Gerar após o Pix e a página usa coluna larga no computador", async () => {
  const css = await readFile(new URL("../public/css/bio-public.css", import.meta.url), "utf8");
  assert.match(css, /#bioOferta\{overflow-x:hidden;overflow-y:auto;max-height:92dvh/);                       // antes: overflow:visible vazava
  assert.match(css, /#bioOferta:has\(#bioOfertaPagamento:not\(\[hidden\]\)\) #bioGerarOferta\{display:none\}/);
  assert.match(css, /@media\(min-width:900px\)\{\s*\.bio-pagina\{max-width:680px/);
  const ed = await readFile(new URL("../public/css/bio-editor.css", import.meta.url), "utf8");
  assert.match(ed, /@media\(min-width:1101px\)\{\s*\.bio-studio-workspace\{grid-template-columns:minmax\(460px,1\.4fr\) minmax\(330px,\.6fr\)/);
});

test("cloaker do Criador cria o destino no redirecionador e publica sozinho", async (t) => {
  const raiz = await mkdtemp(path.join(os.tmpdir(), "estudio-bio-cloaker-"));
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const e = new Estudio(pastas(raiz)), manager = { base: pastas(raiz), cloud: false };
  const b = new BioPriv(e, manager, "dono");
  await b.salvar(config());

  // Página nunca publicada e destino fora do redirecionador: o lote não pode parar.
  const primeiro = await linkCloakado({ bio: b, origem: "https://painel.exemplo.com/", destino: "https://t.me/meu_bot?start=1" });
  assert.equal(primeiro.criado, true);
  assert.match(primeiro.url, /^https:\/\/painel\.exemplo\.com\/r\/r[0-9a-z]{1,12}\/[a-z0-9-]+$/);
  assert.equal(primeiro.link.cloaker, true);

  const cfg = await b.config();
  assert.equal(cfg.redirecionadores.length, 1);
  assert.equal(cfg.redirecionadores[0].destino, "https://t.me/meu_bot?start=1");
  assert.equal(cfg.redirecionadores[0].cloaker.ativo, true, "criado já com o cloaker ligado");
  assert.ok(cfg.publicada, "a página foi publicada para o link abrir");

  // Repetir o mesmo destino reaproveita o link, sem duplicar e sem republicar.
  const denovo = await linkCloakado({ bio: b, origem: "https://painel.exemplo.com", destino: "https://t.me/meu_bot?start=1/#topo" });
  assert.equal(denovo.criado, undefined);
  assert.equal(denovo.url, primeiro.url);
  assert.equal((await b.config()).redirecionadores.length, 1);

  // Outro destino entra ao lado do primeiro.
  await linkCloakado({ bio: b, origem: "https://painel.exemplo.com", destino: "https://example.com/checkout" });
  assert.equal((await b.config()).redirecionadores.length, 2);

  // Destino inválido continua recusado com mensagem clara.
  await assert.rejects(() => linkCloakado({ bio: b, origem: "https://painel.exemplo.com", destino: "javascript:alert(1)" }), /https:\/\/|tg:\/\//);
});import {linkCloakado} from '../lib/cloaker-link.mjs';

test("sem a bio pronta, o cloaker publica só o redirecionador e segue o lote", async (t) => {
  const raiz = await mkdtemp(path.join(os.tmpdir(), "estudio-bio-so-redir-"));
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const e = new Estudio(pastas(raiz)), manager = { base: pastas(raiz), cloud: false };
  const b = new BioPriv(e, manager, "dono");
  const antes = await b.config();
  assert.equal(antes.publicada, null);
  await assert.rejects(() => b.publicar(), /Pix/, "a bio pronta ainda não passa (falta a chave Pix)");

  const r = await linkCloakado({ bio: b, origem: "https://painel.exemplo.com", destino: "https://t.me/meu_bot?start=9" });
  assert.equal(r.criado, true);
  const depois = await b.config();
  assert.ok(depois.publicada, "publicou sem exigir a bio pronta");
  assert.deepEqual(depois.rascunho.botoes.map(x => x.id), antes.rascunho.botoes.map(x => x.id), "o rascunho do dono não foi trocado");

  const pagina = await BioPriv.redirecionadoresPublicos(manager, r.url.split("/r/")[1].split("/")[0]);
  assert.ok(pagina, "o /r/ responde pela página publicada");
  assert.equal(pagina.links[0].destino, "https://t.me/meu_bot?start=9");
});