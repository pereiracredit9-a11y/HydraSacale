import test from 'node:test';
import assert from 'node:assert/strict';
import { urlEmbedInstagram, ativarEmbedReel } from '../public/js/instagram-embed.mjs';
import { mensagemHtml } from '../public/js/dm-view.mjs';

test('embed aceita somente links oficiais de publicações e remove parâmetros',()=>{
 assert.equal(urlEmbedInstagram('https://www.instagram.com/reel/ABC_12-/?igsh=x'),'https://www.instagram.com/reel/ABC_12-/embed/');
 for(const u of ['javascript:alert(1)','https://evil.test/reel/a/','https://instagram.com.evil.test/reel/a/','https://www.instagram.com/accounts/login/'])assert.equal(urlEmbedInstagram(u),null);
});
test('vídeo com proxy que falha tem alternativa oficial adiada',()=>{
 const html=mensagemHtml({id:'reel',anexos:[{tipo:'share',tipoMidia:'video',midiaUrl:'/api/direct-anexo?conversa=1',link:'https://instagram.com/reel/ABC/'}]}, {}, String);
 assert.match(html,/dm-reel-embed" hidden/);
 assert.match(html,/data-src="https:\/\/www.instagram.com\/reel\/ABC\/embed\//);
 assert.doesNotMatch(html,/<iframe src=/);
});
test('erro ativa prévia oficial e substitui a caixa do player indisponível',()=>{
 const iframe={dataset:{permalink:'https://instagram.com/reel/ABC/'},parentElement:{hidden:true}};let ativa=false;
 const elemento={closest:()=>({querySelector:()=>iframe,classList:{add:c=>{ativa=c==='usando-embed';}}})};
 assert.equal(ativarEmbedReel(elemento),true);assert.equal(iframe.parentElement.hidden,false);assert.equal(iframe.src,'https://www.instagram.com/reel/ABC/embed/');assert.equal(ativa,true);
});
