import test from "node:test";
import assert from "node:assert/strict";
import {vMachine,enquadrar} from "../public/js/machine-studio-view.mjs";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const workflows={"motion-clone":{nome:"Motion Clone",descricao:"a",precisa:["imagem","video"],resolucoes:["720p"],resolucaoPadrao:"720p",modeloPadrao:"x"},"motion-transfer":{nome:"Motion Transfer",descricao:"b",precisa:["imagem","video"],resolucoes:["720p"],resolucaoPadrao:"720p",modeloPadrao:"y"},"imagem-para-video":{nome:"Foto em vídeo",descricao:"d",precisa:["imagem"],prompt:"obrigatorio",duracoes:["5","10"],duracaoPadrao:"5",resolucoes:[],modeloPadrao:"k"},"upscale":{nome:"Upscale V.2",descricao:"c",precisa:["video"],resolucoes:[],modeloPadrao:"z"}};
const linhas=h=>((h.match(/<svg class="msc-linhas"[\s\S]*?<\/svg>/)||[""])[0].match(/<path/g)||[]).length;
const tela=(ehAdmin,cfg,extra={})=>vMachine({loginUsuario:{id:"u"},integracaoId:"i",contaId:"c",ehAdmin,machine:{chave:"u/i/c",carregando:false,erro:"",jobs:{},arquivos:{},aberto:null,vista:{x:0,y:0,z:1},cfg:{configurado:false,modelos:{},workflows,...cfg},...extra}},esc);

test("Machine Studio: galeria mostra os workflows para todos, com o bonequinho da área, e nada técnico para quem não é admin",()=>{
  const h=tela(false,{erro:"Aplique supabase/migracao-020-machine-studio.sql no Supabase para guardar a configuração do Machine Studio."});
  for(const n of ["Motion Clone","Motion Transfer","Upscale V.2"])assert.match(h,new RegExp(n.replace(".","\.")));
  assert.equal((h.match(/data-ms="abrir"[^>]*data-wf=/g)||[]).length,8);          // capa e botão de cada cartão abrem o workflow
  assert.equal((h.match(/class="ms-card ms-card2"/g)||[]).length,4);assert.match(h,/ms-fluxo-mini/);assert.match(h,/Movimento/);assert.match(h,/Melhorar/);
  assert.match(h,/data-mono-area="clonador,84"/);assert.match(h,/data-mono-area="machine,84"/);   // Mono Bot vestido: clone e ferramenta
  assert.match(h,/Você já pode ver todos os workflows/);
  assert.doesNotMatch(h,/migracao-020|chave do fal|ms-config/);
});
test("Machine Studio: workflow aberto é um canvas da plataforma: nós numerados, portas, ligações, arrastar e zoom",()=>{
  const h=tela(false,{},{aberto:"motion-clone"});
  assert.match(h,/data-ms-vista/);assert.match(h,/data-ms-mundo/);assert.match(h,/data-ms="zoom"/);
  assert.equal((h.match(/class="msc-no /g)||[]).length,4);assert.equal(linhas(h),3);   // foto + vídeo → IA → resultado
  assert.match(h,/#1[\s\S]*#2[\s\S]*#3[\s\S]*#4/);assert.match(h,/msc-porta/);
  assert.match(h,/data-ms-workflow/);assert.match(h,/data-ms-res="motion-clone"/);
  assert.match(h,/data-ms="rodar"[^>]*disabled/);assert.match(h,/Gerar \(em breve\)/);assert.match(h,/data-ms="voltar"/);assert.match(h,/--wf:#c026d3/);
  assert.match(h,/src="\/machine-media\/motion-clone\/personagem\.png"/);assert.match(h,/Exemplo de resultado/);assert.doesNotMatch(h,/Adicionar foto/);
  assert.match(tela(false,{},{aberto:"motion-transfer"}),/Adicionar foto[\s\S]*Adicionar vídeo/);
  const up=tela(false,{},{aberto:"upscale"});
  assert.equal((up.match(/class="msc-no /g)||[]).length,3);assert.equal(linhas(up),2);assert.match(up,/Adicionar vídeo/);
  const foto=tela(false,{},{aberto:"imagem-para-video"});assert.match(foto,/data-ms-prompt="imagem-para-video"/);assert.match(foto,/data-ms-dur="imagem-para-video"/);
  assert.doesNotMatch(h,/data-ms="cfg"|ms-gaveta|ms-dock|ms-rail/);                    // nada de botão sem função nem configuração na tela da turma
});
test("Machine Studio: o nó de processamento mostra o que roda por trás (modelo, prompt e o pedido exato)",()=>{
  const h=tela(false,{},{aberto:"motion-clone",iaAberto:true});
  assert.match(h,/data-ms="ver-ia"/);assert.match(h,/O que roda por trás/);assert.match(h,/<code>x<\/code>/);
  assert.match(h,/Este modelo não usa texto/);assert.match(h,/&quot;image_url&quot;[\s\S]*&quot;video_url&quot;[\s\S]*&quot;resolution&quot;: &quot;720p&quot;/);
  const foto=tela(false,{},{aberto:"imagem-para-video",iaAberto:true,prompt:{"imagem-para-video":"Ela sorri e acena"}});
  assert.match(foto,/<pre>Ela sorri e acena<\/pre>/);assert.match(foto,/&quot;duration&quot;: &quot;5&quot;/);
  assert.doesNotMatch(tela(false,{},{aberto:"motion-clone"}),/O que roda por trás<\/b>/);
});
test("Machine Studio: configurado libera o Gerar; resultado aparece com download; configuração só no painel de Administração",()=>{
  const ok=tela(false,{configurado:true},{aberto:"motion-clone",jobs:{"motion-clone":{status:"COMPLETED",video:"https://exemplo.com/v.mp4"}}});
  assert.doesNotMatch(ok,/data-ms="rodar"[^>]*disabled/);assert.doesNotMatch(ok,/em breve/);assert.match(ok,/Baixar/);assert.match(ok,/src="https:\/\/exemplo\.com\/v\.mp4"/);
  const gerando=tela(false,{configurado:true},{aberto:"motion-clone",jobs:{"motion-clone":{status:"IN_PROGRESS"}}});
  assert.match(gerando,/Gerando o vídeo…/);assert.match(gerando,/data-ms="rodar"[^>]*disabled>[\s\S]*?Gerando…/);assert.match(gerando,/class="ativa"/);
  const admin=tela(true,{});assert.doesNotMatch(admin,/ms-config|Chave da API do fal/);assert.match(admin,/href="#admin"/);
});
test("Machine Studio: mídia enviada aparece inteira no nó, com nome e dimensões; enquadrar cabe tudo na tela",()=>{
  const h=tela(false,{configurado:true},{aberto:"motion-transfer",arquivos:{"motion-transfer":{imagem:"data:x",nomeImagem:"foto.png",imagemPreview:"data:image/png;base64,AAAA",dim:"2304 × 4096",video:"x",nomeVideo:"mov.mp4",videoUrl:"blob:abc",tam:"12,3 MB"}}});
  assert.match(h,/src="data:image\/png;base64,AAAA"/);assert.match(h,/2304 × 4096/);assert.match(h,/src="blob:abc"/);assert.match(h,/12,3 MB/);
  const v=enquadrar({w:1200,h:1080},{w:1200,h:700});assert.ok(v.z<1&&v.z>=0.3);assert.ok(v.x>=0&&v.y>=0);
});
