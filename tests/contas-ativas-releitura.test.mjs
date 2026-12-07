import test from "node:test";
import assert from "node:assert/strict";
import {vContaAtiva} from "../public/js/account-switcher.mjs";
import {relerContasSozinho,INTERVALO_RELEITURA} from "../public/js/account-username-sync.mjs";
import {readFile} from "node:fs/promises";

const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const memoria=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};};

test("Trocar conta não mostra grupos de conexões sem conta ativa",()=>{
  const integracoes=[{id:"a",nome:"Instagram · API oficial",contas:[{id:"1",rede:"instagram",usuario:"vitorianovaes862",ativa:true,provider:"instagram"}]},
    ...Array.from({length:12},(_,i)=>({id:"x"+i,nome:"Instagram · API oficial",contas:[{id:"9"+i,rede:"instagram",usuario:"antiga"+i,ativa:false}]})),
    {id:"b",nome:"Zernio",contas:[{id:"2",rede:"instagram",usuario:"amandapires073",ativa:true}]}];
  const html=vContaAtiva({integracoes,integracaoId:"a",contaId:"1"},esc);
  assert.equal((html.match(/class="conta-grupo"/g)||[]).length,2);
  assert.ok(html.includes("@vitorianovaes862")&&html.includes("@amandapires073"));assert.ok(!html.includes("antiga"));
});

test("criar campanha usa só contas ativas (o servidor manda ativa:false nas desconectadas)",async()=>{
  const src=await readFile(new URL("../public/js/library-studio.mjs",import.meta.url),"utf8");
  assert.match(src,/c\.rede==='instagram'&&c\.ativa!==false&&c\.ativo!==false&&!c\.precisaReconectar/);
});

test("relê o @ sozinho no máximo a cada 6 h e redesenha só quando mudou",async()=>{
  const integracoes=[{contas:[{provider:"instagram",ativa:true}]}],guarda=memoria(),chamadas=[];let mudou=0,resposta={ok:true,atualizadas:1};
  const api=async(rota,o)=>{chamadas.push([rota,o?.metodo]);return resposta;};
  const t0=1_000_000_000;
  await relerContasSozinho({api,owner:"u",integracoes,guarda,agora:t0,aoMudar:async()=>{mudou++;}});
  assert.deepEqual(chamadas,[["instagram/sync","POST"]]);assert.equal(mudou,1);
  assert.equal(await relerContasSozinho({api,owner:"u",integracoes,guarda,agora:t0+60_000}),null);assert.equal(chamadas.length,1);
  resposta={ok:true,atualizadas:0};
  await relerContasSozinho({api,owner:"u",integracoes,guarda,agora:t0+INTERVALO_RELEITURA+1,aoMudar:async()=>{mudou++;}});
  assert.equal(chamadas.length,2);assert.equal(mudou,1);
});

test("sem conta da API oficial não chama nada; erro do Instagram não quebra o painel",async()=>{
  let n=0;const api=async()=>{n++;throw Error("caiu");};
  assert.equal(await relerContasSozinho({api,integracoes:[{contas:[{rede:"instagram",ativa:true}]}],guarda:memoria()}),null);assert.equal(n,0);
  assert.equal(await relerContasSozinho({api,integracoes:[{contas:[{provider:"instagram",ativa:true}]}],guarda:memoria()}),null);assert.equal(n,1);
});
