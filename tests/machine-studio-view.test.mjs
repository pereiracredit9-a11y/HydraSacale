import test from "node:test";
import assert from "node:assert/strict";
import {vMachine} from "../public/js/machine-studio-view.mjs";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const workflows={"motion-clone":{nome:"Motion Clone",descricao:"a",precisa:["imagem","video"],resolucoes:["720p"],resolucaoPadrao:"720p",modeloPadrao:"x"},"motion-transfer":{nome:"Motion Transfer",descricao:"b",precisa:["imagem","video"],resolucoes:["720p"],resolucaoPadrao:"720p",modeloPadrao:"y"},"upscale":{nome:"Upscale V.2",descricao:"c",precisa:["video"],resolucoes:[],modeloPadrao:"z"}};
const linhas=h=>((h.match(/<svg class="ms-linhas"[\s\S]*?<\/svg>/)||[""])[0].match(/<path/g)||[]).length;
const tela=(ehAdmin,cfg,extra={})=>vMachine({loginUsuario:{id:"u"},integracaoId:"i",contaId:"c",ehAdmin,machine:{chave:"u/i/c",carregando:false,erro:"",jobs:{},arquivos:{},aberto:null,vista:{x:0,y:0,z:1},cfg:{configurado:false,modelos:{},workflows,...cfg},...extra}},esc);

test("Machine Studio: galeria mostra os 3 workflows para todos, com o desenho dos nós, e nada técnico para quem não é admin",()=>{
  const h=tela(false,{erro:"Aplique supabase/migracao-020-machine-studio.sql no Supabase para guardar a configuração do Machine Studio."});
  for(const n of ["Motion Clone","Motion Transfer","Upscale V.2"])assert.match(h,new RegExp(n.replace(".","\.")));
  assert.equal((h.match(/data-ms="abrir"[^>]*data-wf=/g)||[]).length,6);          // capa e botão de cada cartão abrem o workflow
  assert.equal((h.match(/class="ms-card ms-card2"/g)||[]).length,3);assert.match(h,/ms-fluxo-mini/);assert.match(h,/Movimento/);assert.match(h,/Melhorar/);
  assert.doesNotMatch(h,/Wan 3.0|data-ms-wan/);
  assert.match(h,/Você já pode ver todos os workflows/);
  assert.doesNotMatch(h,/migracao-020|chave do fal|ms-config/);
});
test("Machine Studio: workflow aberto mantém as entradas e o resultado no canvas",()=>{
  const h=tela(false,{},{aberto:"motion-clone"});
  assert.match(h,/ms-pagina-canvas/);assert.match(h,/ms-flow-studio/);assert.equal((h.match(/class="ms-flow-node ms-flow-input/g)||[]).length,2);assert.match(h,/ms-flow-output/);
  assert.match(h,/ms-flow-board/);assert.match(h,/ms-flow-process/);assert.equal((h.match(/class="ms-flow-connector"/g)||[]).length,2);
  assert.equal((h.match(/data-ms-file=/g)||[]).length,2);
  assert.match(h,/data-ms-workflow/);assert.match(h,/data-ms-res="motion-clone"/);
  assert.doesNotMatch(tela(false,{},{aberto:"motion-clone",opcoesAberto:true}),/class="ms-gaveta ms-opcoes"|data-ms="compartilhar"|class="ms-passos"/);
  assert.match(h,/data-ms="rodar"[^>]*disabled/);assert.match(h,/Gerar \(em breve\)/);assert.match(h,/data-ms="voltar"/);
  assert.doesNotMatch(h,/data-ms-vista|ms-minimapa|data-ms="zoom"/);assert.match(h,/--wf:#c026d3/);   // sem pan/zoom: página comum com a cor do workflow
  assert.match(h,/src="\/machine-media\/motion-clone\/personagem\.png"/);assert.match(h,/Exemplo de resultado/);assert.doesNotMatch(h,/Adicionar foto/);
  assert.match(tela(false,{},{aberto:"motion-transfer"}),/Adicionar foto[\s\S]*Adicionar vídeo/);
  const up=tela(false,{},{aberto:"upscale"});
  assert.equal((up.match(/class="ms-flow-node ms-flow-input/g)||[]).length,1);assert.match(up,/Adicionar vídeo/);assert.doesNotMatch(tela(false,{},{aberto:"upscale",opcoesAberto:true}),/data-ms-res=/);
});
test("Machine Studio: administrador vê o aviso do SQL e a configuração; configurado libera o Gerar; resultado aparece com download",()=>{
  const a=tela(true,{erro:"Aplique supabase/migracao-020-machine-studio.sql no Supabase."});
  assert.match(a,/migracao-020-machine-studio\.sql/);assert.match(a,/ms-config/);
  const ok=tela(false,{configurado:true},{aberto:"motion-clone",jobs:{"motion-clone":{status:"COMPLETED",video:"https://exemplo.com/v.mp4"}}});
  assert.doesNotMatch(ok,/data-ms="rodar"[^>]*disabled/);assert.doesNotMatch(ok,/em breve/);assert.match(ok,/Baixar vídeo/);assert.match(ok,/src="https:\/\/exemplo\.com\/v\.mp4"/);
  const gerando=tela(false,{configurado:true},{aberto:"motion-clone",jobs:{"motion-clone":{status:"IN_PROGRESS"}},opcoesAberto:true});
  assert.match(gerando,/class="ms-dica">Gerando o vídeo…/);assert.match(gerando,/data-ms="rodar"[^>]*disabled>[\s\S]*?Gerando…/);
});

test("Machine Studio: mídia enviada vira o nó (imagem grande com legenda e dimensões) e o admin abre a configuração numa gaveta",()=>{
  const h=tela(true,{configurado:true},{aberto:"motion-transfer",arquivos:{"motion-transfer":{imagem:"data:x",nomeImagem:"foto.png",imagemPreview:"data:image/png;base64,AAAA",dim:"2304 × 4096",video:"x",nomeVideo:"mov.mp4",videoUrl:"blob:abc",tam:"12,3 MB"}},cfgAberto:true});
  assert.match(h,/src="data:image\/png;base64,AAAA"/);assert.match(h,/2304 × 4096/);assert.match(h,/src="blob:abc"/);assert.match(h,/12,3 MB/);
  assert.match(h,/ms-gaveta/);assert.match(h,/data-ms="cfg"/);assert.doesNotMatch(h,/Solte a imagem aqui/);
  assert.doesNotMatch(tela(false,{configurado:true},{aberto:"motion-transfer"}),/ms-gaveta|data-ms="cfg"/);      // quem não é admin não vê a engrenagem
});
