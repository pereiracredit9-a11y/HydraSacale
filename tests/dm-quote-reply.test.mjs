import test from 'node:test';
import assert from 'node:assert/strict';
import { textoResposta } from '../lib/dm-actions.mjs';
import { mensagemDe } from '../lib/inbox.mjs';
import { mensagemHtml, urlConversaInstagram } from '../public/js/dm-view.mjs';
import { Estudio } from '../lib/estudio.mjs';

const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

test('a legacy quote selection never adds an attachment label or quoted text to a send', async () => {
  assert.equal(textoResposta('  Teste de resposta  ', { texto: 'Mensagem de áudio/anexo' }), 'Teste de resposta');
  assert.equal(textoResposta('', { texto: 'A quote must not create a message' }), '');
  const account = { _id: 'account', platform: 'instagram', isActive: true };
  const e = new Estudio({ dados: 'unused', conteudo: 'unused' });
  e.config = async () => ({ chave: 'fixture', linha: 'zernio', contas: [account] });
  let sent;
  e.cliente = () => ({ responderDirect: async (...args) => { sent = args; return { messageId: 'sent' }; } });
  const result = await e.responderDirect('conversation', 'account', 'Teste de resposta', null, { id: 'original', texto: 'Mensagem de áudio/anexo' });
  assert.equal(sent[2], 'Teste de resposta');
  assert.equal(result.texto, 'Teste de resposta');
  assert.equal(sent[4].replyTo, undefined);
});

test('a shared Reel opens an internal card and never treats the social page as MP4', () => {
  const m = mensagemDe({ id: 'message', attachments: [{ type: 'video', url: 'https://www.instagram.com/reel/EXAMPLE/', previewUrl: 'https://cdn.example/preview.jpg' }] });
  assert.equal(m.anexos[0].tipo, 'share');
  assert.equal(m.anexos[0].capa, 'https://cdn.example/preview.jpg');
  const html = mensagemHtml(m, { dmSel: { rede: 'instagram', conversa: { url: 'https://www.instagram.com/direct/t/fixture/' } } }, esc);
  assert.match(html, /dm-compartilhado/);
  assert.match(html, /data-acao="dmAbrirAnexo"/);
  assert.match(html, /dmResponderMensagem/);
  assert.doesNotMatch(html, /<video|target="_blank"/);
});

test('real video attachments keep an internal player with an in-app unavailable state', () => {
  const m = mensagemDe({ id: 'video', attachments: [{ type: 'video', url: 'https://cdn.example/video.mp4' }] });
  assert.equal(m.anexos[0].tipo, 'video');
  const html = mensagemHtml(m, { dmSel: { rede: 'instagram', conversa: {} } }, esc);
  assert.match(html, /<video/);
  assert.match(html, /dm-video-falha/);
  assert.doesNotMatch(html, /target="_blank"/);
  assert.equal(urlConversaInstagram({ dmSel: { conversa: { url: 'javascript:alert(1)' } } }), 'https://www.instagram.com/direct/inbox/');
});
