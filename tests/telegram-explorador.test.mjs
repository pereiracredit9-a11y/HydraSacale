import test from 'node:test';
import assert from 'node:assert/strict';
import '../extensao-story/telegram-explorador.js';
import {converter} from '../public/js/telegram-importar.mjs';
import {converterFunil} from '../public/js/telegram-clonar.mjs';

const {bot,acoes,chave}=globalThis.EstudioTelegramExplorador;

test('identificação exige nome e sinal de bot',()=>{
 assert.deepEqual(bot({nome:'Loja',usuario:'@LojaBot'}),{nome:'Loja',usuario:'LojaBot',confirmado:true});
 assert.equal(bot({nome:'Canal',usuario:'@canal'}).confirmado,false);
 assert.equal(bot({nome:'Atendimento',descricao:'bot'}).confirmado,true);
});

test('cada botão cria um caminho independente com destino externo preservado',()=>{
 const raiz=acoes([{id:'m1',texto:'Escolha',botoes:[{texto:'Plano A'},{texto:'Plano B'},{texto:'Pagar',url:'https://checkout.exemplo/a'}]}]);
 assert.equal(raiz.length,3);
 assert.notEqual(chave(raiz[0].caminho),chave(raiz[1].caminho));
 assert.equal(raiz[2].url,'https://checkout.exemplo/a');
 const filhos=acoes([{id:'m2',texto:'Oferta extra',botoes:[{texto:'Aceito'},{texto:'Não quero'}]}],raiz[0].caminho);
 assert.equal(filhos[0].caminho.length,2);
 assert.notEqual(chave(filhos[0].caminho),chave(filhos[1].caminho));
});

test('importação mantém as escolhas como ramos separados no canvas',()=>{
 const menu=[{mensagem:'Escolha seu acesso',indice:0,texto:'Plano A'},{mensagem:'Escolha seu acesso',indice:1,texto:'Plano B'}];
 const cap={ramos:[
  {caminho:[menu[0]],respostas:[{texto:'Oferta A',botoes:[{texto:'Aceitar'},{texto:'Recusar'}]}]},
  {caminho:[menu[1]],respostas:[{texto:'Oferta B'}]},
  {caminho:[menu[0],{mensagem:'Oferta A',indice:0,texto:'Aceitar'}],respostas:[{texto:'Obrigado'}]},
  {caminho:[menu[0],{mensagem:'Oferta A',indice:1,texto:'Recusar'}],respostas:[{texto:'Desconto disponível'}]},
 ]};
 const {config}=converter(cap);assert.equal(config.versao,3);
 const menus=config.grafo.nos.filter(n=>n.tipo==='botoes');assert.equal(menus.length,2);
 assert.equal(config.grafo.arestas.filter(a=>a.de===menus[1].id).length,2);
 assert.ok(config.grafo.nos.some(n=>n.texto==='Desconto disponível'));
});

test('importação guarda a abertura e links externos do bot',()=>{
 const escolha={mensagem:'Escolha seu acesso',indice:0,texto:'Ver ofertas'};
 const cap={raiz:[{texto:'Bem-vinda ao bot'},{texto:'Escolha seu acesso',botoes:[{texto:'Ver ofertas'},{texto:'Site oficial',url:'https://example.com/checkout'}]}],ramos:[{caminho:[escolha],estado:'coletado',respostas:[{texto:'Oferta de hoje'}]}]};
 const {config}=converter(cap),{nos,arestas}=config.grafo;
 const abertura=nos.find(n=>n.texto==='Bem-vinda ao bot'),menu=nos.find(n=>n.tipo==='botoes');
 assert.ok(abertura);assert.equal(menu.botoes[1].url,'https://example.com/checkout');
 assert.ok(arestas.some(a=>a.de==='inicio'&&a.para===abertura.id));
 assert.ok(arestas.some(a=>a.de===abertura.id&&a.para===menu.id));
});

test('ZIP ramificado importa arquivo de mídia no caminho correto',()=>{
 const caminho=[{mensagem:'Escolha',indice:0,texto:'Ver vídeo'}];
 const meta={modo:'fiel',bot:{nome:'Meu Bot',usuario:'MeuBot'},raiz:[{id:'m1',texto:'Escolha',botoes:[{texto:'Ver vídeo'}]}],ramos:[{caminho,respostas:[{id:'m2',midia:'video',texto:'Prévia'}]}],passos:[{id:'m2',tipo:'bot',tipoMidia:'video',arquivos:['midias/video.mp4']}]} ;
 const r=converterFunil(meta,{urls:new Map([['midias/video.mp4','https://example.com/video.mp4']])});
 assert.equal(r.config.identidade.usuario,'MeuBot');
 assert.equal(r.config.grafo.nos.find(n=>n.tipo==='midia').midia.url,'https://example.com/video.mp4');
 assert.equal(r.resumo.midiasSemArquivo,0);
});
