import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {companionDesatualizado,compararVersao,vAvisoAtualizacao,BOTAO_DOURADO,urlNovaVersao} from '../public/js/companion-atualizar-aviso.mjs';
import {VERSAO_COMPANION} from '../public/js/story-editor.mjs';
import {versaoExtensaoStory,ARQUIVOS_EXTENSAO} from '../lib/story-extension.mjs';

test('painel: só avisa quem tem o Companion instalado e mais antigo',()=>{
 assert.equal(companionDesatualizado('',VERSAO_COMPANION),false);
 assert.equal(companionDesatualizado('1.0.0','1.1.0'),true);
 assert.equal(companionDesatualizado('1.1.0','1.1.0'),false);
 assert.equal(companionDesatualizado('1.2.0','1.1.0'),false);
 assert.equal(companionDesatualizado('lixo','1.1.0'),false);
 assert.equal(compararVersao('1.10.0','1.9.0'),1);
});

test('painel: faixa dourada com o botão e o link da versão nova, texto escapado',()=>{
 const html=vAvisoAtualizacao('1.0.0','1.1.0','1.1 <b>');
 assert.match(html,/class="hy-btn-dourado"/);assert.ok(html.includes(BOTAO_DOURADO));
 assert.ok(html.includes('href="'+urlNovaVersao('1.1.0')+'"'));assert.match(html,/1\.1 &lt;b&gt;/);
});

test('servidor e pacote: versão publicada e scripts do aviso dentro da extensão',async()=>{
 const v=await versaoExtensaoStory();assert.equal(v.versao,VERSAO_COMPANION);assert.equal(v.download,'/api/extensao-story/download?v='+v.versao);
 for(const f of ['atualizacao-check.js','atualizacao-aviso.js'])assert.ok(ARQUIVOS_EXTENSAO.includes(f),f);
 const m=JSON.parse(await readFile(new URL('../extensao-story/manifest.json',import.meta.url),'utf8'));
 const comAviso=m.content_scripts.filter(c=>c.js.includes('atualizacao-aviso.js')).flatMap(c=>c.matches);
 assert.ok(comAviso.includes('https://*.instagram.com/*'));assert.ok(comAviso.includes('https://web.telegram.org/*'));
 assert.ok(!comAviso.some(u=>u.includes('hydrascale')),'no painel quem avisa é o próprio painel');
 assert.match(await readFile(new URL('../extensao-story/background.js',import.meta.url),'utf8'),/importScripts\("atualizacao-check\.js"\)/);
});

async function extensao({remota,instalada='1.1.0'}){
 const dados={},alarmes=[],ouvintes={},badge=[];
 const chrome={runtime:{getManifest:()=>({version:instalada}),onStartup:{addListener:f=>ouvintes.startup=f},onInstalled:{addListener:f=>ouvintes.installed=f}},
  storage:{local:{set:async o=>Object.assign(dados,o),remove:async k=>{delete dados[k];}}},
  alarms:{get:async()=>undefined,create:(n,o)=>alarmes.push([n,o]),onAlarm:{addListener:f=>ouvintes.alarm=f}},
  action:{setBadgeText:async o=>badge.push(o.text),setBadgeBackgroundColor:async()=>{}}};
 const fetch=async url=>({ok:true,json:async()=>({versao:remota,rotulo:remota+' OFICIAL',url})});
 const ctx={chrome,fetch,globalThis:{}};ctx.globalThis=ctx;vm.createContext(ctx);
 vm.runInContext(await readFile(new URL('../extensao-story/atualizacao-check.js',import.meta.url),'utf8'),ctx);
 await new Promise(r=>setImmediate(r));
 return {ctx,dados,alarmes,badge};
}
test('extensão: versão nova no servidor grava o aviso e põe NOVO no ícone; mesma versão limpa',async()=>{
 const a=await extensao({remota:'1.2.0'});const nova=await a.ctx.EstudioAtualizacao.checar();
 assert.equal(nova.versao,'1.2.0');assert.equal(a.dados.companionAtualizacao.url,'https://www.hydrascale.com.br/api/extensao-story/download?v=1.2.0');
 assert.deepEqual(a.badge,['NOVO']);assert.equal(a.alarmes[0][1].periodInMinutes,30);
 const b=await extensao({remota:'1.1.0'});b.dados.companionAtualizacao={versao:'1.1.0'};
 assert.equal(await b.ctx.EstudioAtualizacao.checar(),null);assert.equal(b.dados.companionAtualizacao,undefined);assert.deepEqual(b.badge,['']);
});
