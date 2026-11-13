
import test from "node:test";
import assert from "node:assert/strict";
import {detectarCompanion} from "../public/js/story-editor.mjs";
function browser(responder){
 const listeners=new Set();const win={location:{origin:"https://seuestudio.vercel.app"},addEventListener:(name,f)=>listeners.add(f),removeEventListener:(name,f)=>listeners.delete(f),postMessage:(data,origin)=>responder?.(data,origin,win,ev=>{for(const f of listeners)f(ev);})};
 return {win,doc:{documentElement:{dataset:{}}},listeners};
}
test("Companion instalado antes da página é reconhecido pelo marcador compartilhado",async()=>{
 const b=browser();b.doc.documentElement.dataset.estudioCompanion="2.0.0";
 assert.deepEqual(await detectarCompanion(b),{instalada:true,versao:"2.0.0"});assert.equal(b.listeners.size,0);
});
test("detecção aguarda o PONG assíncrono antes de dizer que não está instalado",async()=>{
 const b=browser((data,origin,win,emit)=>{assert.equal(data.tipo,"ESTUDIO_COMPANION_PING");setTimeout(()=>emit({source:win,origin,data:{tipo:"ESTUDIO_COMPANION_PONG",versao:"2.0.0"}}),15);});
 assert.deepEqual(await detectarCompanion({...b,tempo:100}),{instalada:true,versao:"2.0.0"});assert.equal(b.listeners.size,0);
});
test("PONG de outra origem ou janela é ignorado e não afirma versão desatualizada",async()=>{
 const b=browser((data,origin,win,emit)=>{emit({source:win,origin:"https://externo.example",data:{tipo:"ESTUDIO_COMPANION_PONG",versao:"2.0.0"}});emit({source:{},origin,data:{tipo:"ESTUDIO_COMPANION_PONG",versao:"2.0.0"}});});
 assert.deepEqual(await detectarCompanion({...b,tempo:5}),{instalada:false,versao:null});assert.equal(b.listeners.size,0);
});
test("versão antiga real é preservada para orientar atualização somente quando detectada",async()=>{
 const b=browser();b.doc.documentElement.dataset.estudioCompanion="1.3.1";
 assert.equal((await detectarCompanion(b)).versao,"1.3.1");
});
