import test from "node:test";
import assert from "node:assert/strict";
import {vMachine} from "../public/js/machine-studio-view.mjs";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const workflows={"motion-clone":{nome:"Motion Clone",descricao:"a",precisa:["imagem","video"],resolucoes:["720p"],resolucaoPadrao:"720p",modeloPadrao:"x"},"motion-transfer":{nome:"Motion Transfer",descricao:"b",precisa:["imagem","video"],resolucoes:["720p"],resolucaoPadrao:"720p",modeloPadrao:"y"},"upscale":{nome:"Upscale V.2",descricao:"c",precisa:["video"],resolucoes:[],modeloPadrao:"z"}};
const linhas=h=>((h.match(/<svg class="ms-linhas"[\s\S]*?<\/svg>/)||[""])[0].match(/<path/g)||[]).length;
const tela=(ehAdmin,cfg,extra={})=>vMachine({loginUsuario:{id:"u"},integracaoId:"i",contaId:"c",ehAdmin,machine:{chave:"u/i/c",carregando:false,erro:"",jobs:{},arquivos:{},aberto:null,zoom:1,cfg:{configurado:false,modelos:{},workflows,...cfg},...extra}},esc);

test("Machine Studio: galeria mostra os 3 workflows para todos, com o desenho dos nós, e nada técnico para quem não é admin",()=>{
  const h=tela(false,{erro:"Aplique supabase/migracao-020-machine-studio.sql no Supabase para guardar a configuração do Machine Studio."});
  for(const n of ["Motion Clone","Motion Transfer","Upscale V.2"])assert.match(h,new RegExp(n.replace(".","\.")));
  assert.equal((h.match(/data-ms="abrir"[^>]*data-wf=/g)||[]).length,6);          // capa e botão de cada cartão abrem o workflow
  assert.match(h,/4 nós/);assert.match(h,/3 nós/);assert.match(h,/ms-mini-grafo/);
  assert.match(h,/Você já pode ver todos os workflows/);
  assert.doesNotMatch(h,/migracao-020|chave do fal|ms-config/);
});
test("Machine Studio: workflow aberto é uma tela em nós (entradas → processar → resultado) com Gerar travado até configurar",()=>{
  const h=tela(false,{},{aberto:"motion-clone"});
  assert.match(h,/ms-pagina-canvas/);assert.equal((h.match(/class="ms-no ms-no-in"/g)||[]).length,2);assert.match(h,/ms-no-proc/);assert.match(h,/ms-no-out/);
  assert.equal(linhas(h),3);                        // 2 entradas + 1 saída ligadas por linhas
  assert.equal((h.match(/data-ms-file=/g)||[]).length,2);assert.match(h,/data-ms-res="motion-clone"/);
  assert.match(h,/data-ms="rodar"[^>]*disabled/);assert.match(h,/Gerar \(em breve\)/);assert.match(h,/data-ms="voltar"/);assert.match(h,/data-ms="zoom"/);
  const up=tela(false,{},{aberto:"upscale"});
  assert.equal((up.match(/class="ms-no ms-no-in"/g)||[]).length,1);assert.equal(linhas(up),2);assert.doesNotMatch(up,/data-ms-res=/);
});
test("Machine Studio: administrador vê o aviso do SQL e a configuração; configurado libera o Gerar; resultado aparece com download",()=>{
  const a=tela(true,{erro:"Aplique supabase/migracao-020-machine-studio.sql no Supabase."});
  assert.match(a,/migracao-020-machine-studio\.sql/);assert.match(a,/ms-config/);
  const ok=tela(false,{configurado:true},{aberto:"motion-clone",jobs:{"motion-clone":{status:"COMPLETED",video:"https://exemplo.com/v.mp4"}}});
  assert.doesNotMatch(ok,/data-ms="rodar"[^>]*disabled/);assert.doesNotMatch(ok,/em breve/);assert.match(ok,/Baixar vídeo/);assert.match(ok,/src="https:\/\/exemplo\.com\/v\.mp4"/);
  assert.match(tela(false,{configurado:true},{aberto:"motion-clone",jobs:{"motion-clone":{status:"IN_PROGRESS"}}}),/Processando…/);
});
