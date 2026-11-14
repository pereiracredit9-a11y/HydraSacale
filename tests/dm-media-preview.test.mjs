import test from 'node:test';
import assert from 'node:assert/strict';
import { mensagemDe } from '../lib/inbox.mjs';
import { mensagemHtml } from '../public/js/dm-view.mjs';
import { Estudio } from '../lib/estudio.mjs';
const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
test('Story usa mídia direta e mantém aviso compacto quando só existe um permalink', () => {
  const imagem=mensagemDe({id:'1',text:'Olá',storyReply:{storyId:'story',storyUrl:'https://cdn.example/story.jpg'}});
  assert.match(mensagemHtml(imagem,{},esc), /img class="dm-previa-imagem"[^>]*story.jpg/);
  const video=mensagemDe({id:'2',storyReply:{storyUrl:'https://cdn.example/story.mp4'}});
  assert.match(mensagemHtml(video,{},esc), /video class="dm-previa-video"/);
  const sem=mensagemDe({id:'3',text:'Olá',storyReply:{storyUrl:'https://www.instagram.com/stories/perfil/123/'}});
  assert.equal(sem.storyMidia,null);
  assert.match(mensagemHtml(sem,{},esc), /dm-story-ausente/);
  assert.doesNotMatch(mensagemHtml(sem,{},esc), /src="https:\/\/www.instagram.com/);
});
test('Reel usa vídeo direto e a miniatura fornecida sem carregar uma página como vídeo', () => {
  const m=mensagemDe({id:'reel',attachments:[{type:'share',url:'https://www.instagram.com/reel/teste/',payload:{media_url:'https://cdn.example/reel.mp4',image_url:'https://cdn.example/capa.jpg'}}]});
  const html=mensagemHtml(m,{},esc);
  assert.match(html,/video class="dm-previa-video"[^>]*poster="https:\/\/cdn.example\/capa.jpg"[^>]*src="https:\/\/cdn.example\/reel.mp4"/);
  assert.doesNotMatch(html,/<video[^>]*\ssrc="https:\/\/www.instagram.com/);
});
test('histórico recupera Story da própria conta e URL renovável do Reel sem bloquear texto', async () => {
  const e=new Estudio({dados:'unused',conteudo:'unused'});
  e.config=async()=>({chave:'fixture',linha:'zernio',contas:[{_id:'conta',platform:'instagram',isActive:true}]});
  e.cliente=()=>({mensagensDaConversa:async()=>({mensagens:[{id:'1',text:'Resposta',storyReply:{storyId:'story'}},{id:'2',attachments:[{type:'share',url:'https://instagram.com/reel/teste/'}]}]}),storiesPublicados:async id=>{assert.equal(id,'conta');return [{id:'story',mediaUrl:'https://cdn.example/story.mp4',mediaType:'VIDEO'}];}});
  const r=await e.directMensagens('conversa','conta','instagram');
  assert.equal(r.mensagens[0].storyMidia,'https://cdn.example/story.mp4');
  assert.equal(r.mensagens[0].storyTipo,'video');
  assert.match(r.mensagens[1].anexos[0].midiaUrl,/^\/api\/direct-anexo\?/);
});
test('reações ficam junto ao balão, fora da barra de ações', () => {
  const html=mensagemHtml({id:'1',texto:'Mensagem',meu:true,reacoes:[{emoji:'😂',minha:false}]},{},esc);
  const grupo=html.indexOf('class="dm-balao-grupo"'), reacoes=html.indexOf('class="dm-reacoes"'), rodape=html.indexOf('class="dm-msg-rodape"');
  assert.ok(grupo<reacoes && reacoes<rodape);
});
