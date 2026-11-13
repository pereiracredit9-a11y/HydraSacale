import test from 'node:test';
import assert from 'node:assert/strict';
import {isStory,mediaType,reconcilePosts} from '../lib/published-media.mjs';
import {Estudio} from '../lib/estudio.mjs';
import {mensagemHtml,vCaixaDm} from '../public/js/dm-view.mjs';
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const account={_id:'account',platform:'instagram',isActive:true};
function motor(cli){
 const e=new Estudio({dados:'unused',conteudo:'unused'});
 e.config=async()=>({chave:'fixture',linha:'zernio',contas:[account],fuso:'America/Sao_Paulo'});
 e.cliente=()=>cli;e.itens.listar=async()=>[];return e;
}
test('resultados remove publicação apagada por identidade nativa e preserva Story expirado',()=>{
 const analytics=[{_id:'internal',platformPostId:'live',analytics:{views:9}},{_id:'deleted',platformPostUrl:'https://instagram.com/p/deleted/'},{_id:'story',mediaProductType:'STORY'}];
 const r=reconcilePosts(analytics,[{id:'live',mediaType:'IMAGE',mediaUrl:'https://cdn.example/live.jpg'}],'account',{complete:true});
 assert.deepEqual(r.map(p=>p._id),['internal','story']);assert.equal(r[0].analytics.views,9);assert.equal(r[0].mediaUrl,'https://cdn.example/live.jpg');
});
test('amostra limitada não remove posts mais antigos nem outra conta por id aninhado',()=>{
 const r=reconcilePosts([{_id:'old',publishedAt:'2026-01-01'},{_id:'new',publishedAt:'2026-11-10'}],[{id:'recent',createdTime:'2026-11-01'}],'account');
 assert.deepEqual(r.map(p=>p._id),['old']);
});
test('Story em vídeo não vira Reels e carrossel com vídeo continua carrossel',()=>{
 assert.equal(isStory({platformPostUrl:'https://instagram.com/stories/me/1'}),true);
 assert.equal(mediaType({mediaProductType:'STORY',mediaType:'VIDEO'}),'story');
 assert.equal(mediaType({mediaType:'CAROUSEL_ALBUM',type:'VIDEO'}),'carrossel');
});
test('feed preserva foto com mediaUrl e carrossel de vídeos sem filtrar por formato',async()=>{
 const e=motor({postsPublicados:async()=>({posts:[{id:'photo',mediaType:'IMAGE',mediaUrl:'https://cdn.example/photo.jpg'},{id:'carousel',mediaType:'CAROUSEL_ALBUM',mediaItems:[{type:'video',url:'https://cdn.example/a.mp4'},{type:'image',url:'https://cdn.example/a.jpg'}]}]}),numeros:async()=>({posts:[]})});
 const r=await e.feedPublicado();assert.equal(r.posts.length,2);assert.equal(r.posts.find(p=>p.id==='photo').midias[0].url,'https://cdn.example/photo.jpg');assert.equal(r.posts.find(p=>p.id==='carousel').tipo,'carrossel');
});
test('qualquer comentário exige escolha explícita e envia keywords vazio, sem ativar DMs genéricas',async()=>{
 let body;const e=motor({criarAutomacao:async b=>{body=b;return{id:'auto'};}});
 e.automacoes=async()=>[];
 await assert.rejects(e.criarAutomacao({tipo:'conta',mensagem:'Oi'}),/palavra/);
 await e.criarAutomacao({tipo:'conta',qualquerComentario:true,palavra:'QUERO',mensagem:'Oi'});
 assert.deepEqual(body.keywords,[]);assert.equal(body.trigger,'comment');assert.equal(body.alsoMatchInDms,undefined);
 await assert.rejects(e.criarAutomacao({tipo:'conta',qualquerComentario:'true',mensagem:'Oi'}),/modo/);
});
test('comentário por palavra preserva filtro ao criar automação',async()=>{
 let body;const e=motor({criarAutomacao:async b=>{body=b;return{id:'auto'};}});e.automacoes=async()=>[];
 await e.criarAutomacao({tipo:'conta',palavra:'QUERO',mensagem:'Oi'});assert.deepEqual(body.keywords,['QUERO']);
});
test('anexos compartilhados e resposta ficam na plataforma, sem tratar página social como MP4',()=>{
 const m={id:'m',platformId:'native',anexos:[{tipo:'share',url:'https://instagram.com/reel/x/',link:'https://instagram.com/reel/x/'}]};
 const html=mensagemHtml(m,{dmSel:{rede:'instagram',conversa:{}}},esc);
 assert.match(html,/data-acao="dmAbrirAnexo"/);assert.match(html,/data-acao="dmResponderMensagem"/);assert.doesNotMatch(html,/<a\b|<video/);
});
test('resposta mantém contexto no compositor e explica envio como nova mensagem',()=>{
 const html=vCaixaDm({dms:{conversas:[]},dmSel:{conversaId:'c',accountId:'account',conversa:{participante:{nome:'Ana'}}},dmConv:{mensagens:[]},dmResposta:{texto:'Original'},dmPendentes:[]},esc,{});
 assert.match(html,/Original/);assert.match(html,/nova mensagem/);assert.match(html,/dmCancelarResposta/);assert.doesNotMatch(html,/Responder no Instagram/);
});
