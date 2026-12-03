import test from 'node:test';
import assert from 'node:assert/strict';
import {criarRascunhoImportado,finalizarImportacao} from '../lib/profile-import.mjs';
import {montarPlano,executarPlano} from '../public/js/profile-batch.mjs';
test('mídia pronta sem agendamento é retomada, agenda de verdade e não publica duas vezes',async()=>{
 let item,uploads=0,tentativas=0,agendados=0,leituras=0;
 const e={config:async()=>({}),itens:{listar:async()=>item?[item]:[],criar:async()=>({id:'item',status:'rascunho',midias:[]}),ler:async()=>item,salvar:async v=>{item=v;}}};
 const api=async(path,o)=>{if(path==='importacao-perfil/rascunho')return criarRascunhoImportado(e,o.corpo);if(path.includes('/midia?')){uploads++;item.midias.push({arquivo:'a.jpg',tipo:'image',bytes:1});return {ok:true};}if(path.endsWith('/finalizar'))return finalizarImportacao(e,'item',o.corpo);if(path==='itens/item/agendar'){tentativas++;if(tentativas===1)throw Object.assign(Error('Falha temporária na agenda'),{status:400});agendados++;item.status='agendado';item.quando=o.corpo.quando;return {ok:true};}throw Error(path);};
 const origem={perfil:{usuario:'campanha_fixa'},posts:[{id:'p-ocorrencia-0',tipo:'post',selecionado:true,legenda:'Teste',midias:['a.jpg']}],abrir:async()=>{leituras++;return new File(['x'],'a.jpg',{type:'image/jpeg'});}},conta={integracao:'i',conta:'c',usuario:'destino',rede:'instagram'},plano=()=>montarPlano([origem],[conta],{0:['i/c']},{modo:'agendar',inicio:'2026-12-20T23:17',intervalo:60}).map(x=>({...x,config:{uploadDireto:false}}));
 const primeiro=await executarPlano(plano(),api);assert.match(primeiro[0],/Falha temporária/);assert.equal(item.status,'rascunho');assert.equal(item.importacao.completo,true);
 const segundo=await executarPlano(plano(),api);assert.match(segundo[0],/programado/);assert.equal(item.status,'agendado');assert.equal(agendados,1);assert.equal(uploads,1);assert.equal(leituras,1);
 await executarPlano(plano(),api);assert.equal(agendados,1);assert.equal(tentativas,2);assert.equal(uploads,1);
});
