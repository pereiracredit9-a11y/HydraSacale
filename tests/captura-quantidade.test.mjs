import test from 'node:test';import assert from 'node:assert/strict';
import {criarCacheCaptura} from '../extensao-story/profile-capture-cache.mjs';

const post=(id,reel=false,data=0)=>({id:String(id),codigo:'c'+id,legenda:'',data:data||Number(id),tipo:'post',reel,midias:[{url:'u'+id,tipo:reel?'video':'image'}]});
const perfil={id:'1',usuario:'ana'};
const cache=(pedir,extra={})=>criarCacheCaptura({pedir,ator:()=>'1',esperar:async()=>{},agora:()=>1,...extra});

test('busca continua página a página até a quantidade pedida (total, não por aba)',async()=>{
  const chamadas=[];
  const pedir=async d=>{chamadas.push(d.section+':'+d.cursor);if(d.section==='feed'){const n=d.cursor?20:10;const base=d.cursor?1:100;return {posts:Array.from({length:n},(_,i)=>post(base+i)),more:true,cursor:d.cursor?'p3':'p2'};}return {posts:[post(900,true)],more:false,cursor:''};};
  const r=await cache(pedir).listar(perfil,{limite:25,tipo:'ambos'});
  assert.ok(r.posts.length>=25);assert.equal(r.limitada,true);
  assert.ok(!chamadas.some(c=>c.startsWith('reels')),'não precisa abrir os Reels se o feed já deu a quantidade');
});

test('falha momentânea (ex.: próxima página de Reels) é repetida antes de desistir',async()=>{
  let falhas=2;const avisos=[];
  const pedir=async d=>{if(d.section==='reels'&&falhas-->0)throw Error('O Instagram não confirmou a próxima página de Reels.');return d.section==='feed'?{posts:[post(1)],more:false,cursor:''}:{posts:[post(2,true)],more:false,cursor:''};};
  const r=await cache(pedir,{progresso:t=>avisos.push(t)}).listar(perfil,{});
  assert.equal(r.posts.length,2);assert.deepEqual(r.avisos,[]);assert.ok(avisos.some(t=>/tentando de novo/.test(t)));
});

test('depois de 3 repetições seguidas o erro aparece e a lista encontrada é preservada',async()=>{
  const pedir=async d=>{if(d.section==='reels')throw Error('Falha fixa');return {posts:[post(1)],more:false,cursor:''};};
  const r=await cache(pedir).listar(perfil,{});
  assert.equal(r.posts.length,1);assert.ok(r.avisos.some(a=>/Falha fixa/.test(a)));
});