import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage??={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
const {situacaoApiOficial}=await import('../public/js/cofre.mjs');

const status={authenticated:true,connections:[{username:'Ana',status:'connected'},{username:'bia',status:'reconnect_required'}]};
test('Cofre: mostra quem está conectado na API oficial do Instagram e quem não está',()=>{
 assert.equal(situacaoApiOficial({usuario:'ana',rede:'Instagram'},status),'ok');
 assert.equal(situacaoApiOficial({usuario:'@bia'},status),'reconectar');
 assert.equal(situacaoApiOficial({usuario:'carla',rede:'Instagram'},status),'nao');
 assert.equal(situacaoApiOficial({usuario:'ana',rede:'TikTok'},status),'','outras redes não ganham selo');
});
test('Cofre: sem resposta do servidor não afirma que a conta está desconectada',()=>{
 assert.equal(situacaoApiOficial({usuario:'ana'},null),'verificando');
 assert.equal(situacaoApiOficial({usuario:'ana'},{configured:false,error:'falhou'}),'');
 assert.equal(situacaoApiOficial({usuario:'ana'},{authenticated:false,connections:[]}),'');
});
