import test from 'node:test';
import assert from 'node:assert/strict';
import {validarRascunhoStory,contextoRascunhosStory,vSalvarRascunhoStory,vRascunhosStory,estadoRascunhosStory,criarRepositorioRascunhos} from '../public/js/story-drafts.mjs';
import {vStoryLink} from '../public/js/story-link.mjs';
const imagem=new Blob(['jpeg-fixture'],{type:'image/jpeg'});
const base=()=>({arquivo:imagem,rascunhoTitulo:'Minha campanha',link:'https://example.com',textoBotao:'Ver oferta',mencao:'@parceiro',mencaoX:25,mencaoY:35,stickerX:55,stickerY:70,tamanhoBotao:120,corBotao:'#ffffff'});
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
test('rascunho guarda original e ajustes, sem estado de publicação, conta autenticada ou credenciais',()=>{
  const input={...base(),senha:'nao-salvar',draftId:'upload-expira',instagramTabId:11,aguardandoPublicacao:true,publicacaoIndefinida:true,diagnostico:{sessionid:'nao-salvar'}};const d=validarRascunhoStory(input);assert.equal(d.arquivo,imagem);assert.equal(d.dados.mencao,'parceiro');assert.equal(d.dados.mencaoX,25);assert.equal(d.dados.stickerX,55);assert.doesNotMatch(JSON.stringify(d),/nao-salvar|upload-expira|instagramTabId|aguardandoPublicacao/);
});
test('rascunho de vídeo mantém campanha e repetição de 23 horas',()=>{
  const arquivo=new Blob(['mp4-fixture'],{type:'video/mp4'});
  const r=validarRascunhoStory({...base(),arquivo,campanhaId:'camp-1',campanhaNome:'Campanha teste',repetir23h:true});
  assert.equal(r.arquivo,arquivo);assert.equal(r.dados.campanhaId,'camp-1');assert.equal(r.dados.repetir23h,true);
});
test('permite completar link depois, mas recusa imagem inválida, nome longo e menção ou URL perigosas',()=>{
  assert.equal(validarRascunhoStory({...base(),link:''}).dados.link,'');assert.throws(()=>validarRascunhoStory({...base(),arquivo:new Blob(['x'],{type:'text/html'})}),/JPEG/);assert.throws(()=>validarRascunhoStory({...base(),link:'javascript:alert(1)'}),/HTTPS/);assert.throws(()=>validarRascunhoStory({...base(),link:'https://user:senha@example.com'}),/HTTPS/);assert.throws(()=>validarRascunhoStory({...base(),mencao:'<script>'}),/usuário/);assert.throws(()=>validarRascunhoStory({...base(),rascunhoTitulo:'x'.repeat(81)}),/80/);
});
test('rascunhos têm contexto próprio por usuário, integração e conta',()=>{
  const S={loginUsuario:{id:'u'},integracaoId:'i',contaId:'a'},owner=contextoRascunhosStory(S);estadoRascunhosStory(owner).lista=[{id:'teste',titulo:'Privado',link:'',atualizadoEm:Date.now()}];assert.match(vRascunhosStory(S,esc),/Privado/);assert.doesNotMatch(vRascunhosStory({...S,contaId:'b'},esc),/Privado/);assert.notEqual(owner,contextoRascunhosStory({...S,loginUsuario:{id:'outro'}}));
});
test('salvar não depende da extensão e a tela deixa claro o armazenamento local',()=>{
  const html=vStoryLink({storyLink:{...base(),extensaoInstalada:false},estado:{}},esc,{});assert.match(html,/data-story-draft-action="salvar"(?![^>]*disabled)/);assert.match(html,/neste navegador/);assert.doesNotMatch(vSalvarRascunhoStory({},esc),/data-story-draft-action="salvar"(?![^>]*disabled)/);assert.match(html,/stMencao/);
});
test('armazenamento indisponível retorna erro em vez de confirmar salvamento',async()=>{
  const repo=criarRepositorioRascunhos({indexedDB:null});await assert.rejects(repo.listar('u/i/a'),/armazenamento/);
});
