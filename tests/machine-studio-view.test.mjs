import test from "node:test";
import assert from "node:assert/strict";
import {vMachine} from "../public/js/machine-studio-view.mjs";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const workflows={"motion-clone":{nome:"Motion Clone",descricao:"a",precisa:["imagem","video"],resolucoes:["720p"],resolucaoPadrao:"720p",modeloPadrao:"x"},"motion-transfer":{nome:"Motion Transfer",descricao:"b",precisa:["imagem","video"],resolucoes:["720p"],resolucaoPadrao:"720p",modeloPadrao:"y"},"upscale":{nome:"Upscale V.2",descricao:"c",precisa:["video"],resolucoes:[],modeloPadrao:"z"}};
const tela=(ehAdmin,cfg)=>vMachine({loginUsuario:{id:"u"},integracaoId:"i",contaId:"c",ehAdmin,machine:{chave:"u/i/c",carregando:false,erro:"",jobs:{},arquivos:{},cfg:{configurado:false,modelos:{},workflows,...cfg}}},esc);

test("Machine Studio sem configuração: todo mundo vê os 3 workflows, só a geração fica travada",()=>{
  const h=tela(false,{erro:"Aplique supabase/migracao-020-machine-studio.sql no Supabase para guardar a configuração do Machine Studio."});
  for(const n of ["Motion Clone","Motion Transfer","Upscale V.2"])assert.match(h,new RegExp(n.replace(".","\.")));
  assert.equal((h.match(/data-ms="rodar"[^>]*disabled/g)||[]).length,3);assert.match(h,/Gerar \(em breve\)/);
  assert.match(h,/Você já pode ver todos os workflows/);
  assert.doesNotMatch(h,/migracao-020|chave do fal|ms-config/);       // nada técnico para quem não é administrador
  assert.equal((h.match(/data-ms-file=/g)||[]).length,5);              // dá para escolher os arquivos e conferir a tela
});
test("Machine Studio: o administrador vê o aviso do SQL e a configuração; configurado libera o Gerar",()=>{
  const a=tela(true,{erro:"Aplique supabase/migracao-020-machine-studio.sql no Supabase."});
  assert.match(a,/migracao-020-machine-studio\.sql/);assert.match(a,/ms-config/);
  const ok=tela(false,{configurado:true});
  assert.equal((ok.match(/data-ms="rodar"[^>]*disabled/g)||[]).length,0);assert.doesNotMatch(ok,/em breve/);
});
