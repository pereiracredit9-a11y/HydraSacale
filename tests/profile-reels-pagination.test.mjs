import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../extensao-story/instagram-reels-page.js',import.meta.url),'utf8');
const media={pk:'99',code:'Reel_99',media_type:2,user:{pk:'77',username:'origem'},video_versions:[{url:'https://s.cdninstagram.com/r.mp4'}]};
const pagina=(edges,more)=>({data:{reelsConnection:{edges,page_info:{has_next_page:more}}}});
const extrator=()=>{const ctx={URL};vm.runInNewContext(code,ctx);return ctx.EstudioReelsExtrair;};
test('página terminal vazia só confirma o fim numa conexão que já entregou Reels do perfil',()=>{
 const extrair=extrator(),primeira=extrair(pagina([{node:media}],true),'origem','77');
 assert.equal(primeira.more,true);assert.equal(primeira.conexoes.length,1);
 const fim=extrair(pagina([],false),'origem','77',primeira.conexoes);assert.equal(fim.more,false);assert.equal(fim.fimConfirmado,true);assert.equal(fim.items.length,0);
 assert.equal(extrair(pagina([],false),'origem','77').more,null,'vazio desconhecido não prova fim');
 assert.equal(extrair(pagina([],true),'origem','77',primeira.conexoes).more,null,'vazio ainda paginado continua incompleto');
 assert.equal(extrair({data:{outros:{edges:[],page_info:{has_next_page:false}}}},'origem','77',primeira.conexoes).more,null);
});
test('resposta sem lista e página de outro dono não encerram a captura',()=>{
 const extrair=extrator(),conexoes=extrair({items:[media],more_available:true},'origem','77').conexoes;
 assert.equal(extrair({status:'ok',more_available:false},'origem','77',conexoes).more,null);
 assert.equal(extrair({items:[],more_available:false,user:{pk:'88',username:'outro'}},'origem','77',conexoes).more,null);
 const r=extrair({items:[],more_available:false},'origem','77',conexoes);assert.equal(r.more,false);assert.equal(r.fimConfirmado,true);
});
function observador(){
 let resposta;class XHR{open(){}send(){for(const t of ['load','loadend'])this.events?.[t]?.();}addEventListener(t,fn){this.events||={};this.events[t]=fn;}}
 const ctx={URL,URLSearchParams,location:{pathname:'/origem/reels/',search:'?__estudio_uid=77',href:'https://www.instagram.com/origem/reels/',origin:'https://www.instagram.com'},document:{documentElement:null},MutationObserver:class{observe(){}},XMLHttpRequest:XHR,fetch:async()=>({ok:true,clone:()=>({text:async()=>JSON.stringify(resposta)})})};ctx.window=ctx;vm.runInNewContext(code,ctx);
 return {ctx,async fetch(payload,url='/graphql/query'){resposta=payload;await ctx.fetch(url);await new Promise(r=>setImmediate(r));},xhr(payload,url='/graphql/query',tipo='json'){const x=new ctx.XMLHttpRequest();x.open('POST',url);x.status=200;x.responseType=tipo;x.response=payload;x.responseText=JSON.stringify(payload);x.send();},get state(){return ctx.__ESTUDIO_REELS_PAGE__;}};
}
test('observador fetch reconhece fim vazio e mantém todos os vídeos encontrados',async()=>{
 const o=observador();await o.fetch(pagina([{node:media}],true));assert.equal(o.state.items.length,1);assert.equal(o.state.more,true);
 await o.fetch(pagina([],false),'/api/v1/feed/user/77/');assert.equal(o.state.more,true,'outra origem de dados não encerra a conexão');
 await o.fetch(pagina([],false));assert.equal(o.state.more,false);assert.equal(o.state.items.length,1);assert.equal(o.state.items[0].pk,'99');assert.equal(o.state.pending,0);
});
test('observador XHR aceita JSON e texto, preserva lista e não confunde resposta malformada com conclusão',()=>{
 for(const tipo of ['json','text']){const o=observador();o.xhr(pagina([{node:media}],true),'/graphql/query',tipo);o.xhr({status:'ok'},'/graphql/query',tipo);assert.equal(o.state.more,true);o.xhr(pagina([],false),'/graphql/query',tipo);assert.equal(o.state.more,false);assert.equal(o.state.items.length,1);assert.equal(o.state.pending,0);}
});
