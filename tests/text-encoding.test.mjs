import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {corrigirMojibake,decodificarFonte,arquivosFonte,auditar} from '../ferramentas/corrigir-codificacao.mjs';

test('recupera acentos, símbolos e emojis corrompidos uma ou várias vezes',()=>{
  const original='Integrações · Aparência · Configurações · ação · vídeos · Você já pode ✓ → 💙';
  const decoder=new TextDecoder('windows-1252');let corrompido=original;
  for(let i=0;i<3;i++){corrompido=decoder.decode(Buffer.from(corrompido,'utf8'));assert.equal(corrigirMojibake(corrompido),original);}
});
test('preserva texto correto, maiúsculas portuguesas, nomes e caracteres de outros idiomas',()=>{
  const original='CONEXÃO · AÇÃO · São João · Ângela · 日本語 · Україна · € · — · 😊';
  assert.equal(corrigirMojibake(original),original);
});
test('recupera trecho Latin-1 sem danificar o restante de um arquivo UTF-8 misto',()=>{
  const texto=Buffer.concat([Buffer.from('Você já enviou 💙. ', 'utf8'),Buffer.from('Uma ação rápida.', 'latin1')]);
  assert.equal(decodificarFonte(texto),'Você já enviou 💙. Uma ação rápida.');
});
test('fontes entregues ao aplicativo são UTF-8 válido, sem caracteres perdidos ou mojibake recuperável',async()=>{
  const decoder=new TextDecoder('utf-8',{fatal:true});const problemas=[];
  for(const nome of await arquivosFonte()){
    const bytes=await readFile(new URL('../'+nome.replaceAll('\\','/'),import.meta.url));
    try{const texto=decoder.decode(bytes);if(texto.includes('\uFFFD'))problemas.push(nome+': caractere perdido');}catch{problemas.push(nome+': UTF-8 inválido');}
  }
  assert.deepEqual(problemas,[]);assert.deepEqual(await auditar(),[]);
});
