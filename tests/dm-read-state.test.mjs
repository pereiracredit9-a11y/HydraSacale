import test from 'node:test';
import assert from 'node:assert/strict';
import { previaConversa } from '../lib/inbox.mjs';
import { vCaixaDm } from '../public/js/dm-view.mjs';
import { marcarConversaLida, aplicarLeiturasDm } from '../public/js/dm-read-state.mjs';
import { Zernio } from '../lib/zernio.mjs';
import { Estudio } from '../lib/estudio.mjs';
import { cachedRead } from '../lib/zernio-cache.mjs';

const conversa = extras => ({ id:'conversa', accountId:'conta', rede:'instagram', participante:{nome:'Pessoa'}, ultima:'Olá', quando:'2026-11-13T12:00:00Z', naoLida:true, nNaoLidas:1, ultimaMinha:false, ...extras });
const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const html = (c, extras = {}) => vCaixaDm({ dms:{conversas:[c]}, ...extras }, esc, {id:'conta'});

test('ponto e negrito aparecem juntos apenas na recebida ainda não lida', () => {
  assert.match(html(conversa()), /dm-conversa nao-lida/);
  assert.match(html(conversa()), /class="dm-nao-lida"/);
  for (const c of [conversa({naoLida:false}), conversa({ultimaMinha:true})]) {
    assert.doesNotMatch(html(c), /dm-conversa nao-lida|class="dm-nao-lida"/);
  }
  const c = conversa();
  const aberta = html(c, {dmSel:{conversaId:c.id,accountId:c.accountId,conversa:c}, dmConv:{mensagens:[]}});
  assert.doesNotMatch(aberta, /dm-conversa nao-lida|class="dm-nao-lida"/);
});

test('leitura resiste a lista atrasada, sem esconder nova mensagem ou outra conta', () => {
  const S = {loginUsuario:{id:'dono-teste'},integracaoId:'integracao-teste'};
  marcarConversaLida(S, conversa());
  const mesma = conversa(); aplicarLeiturasDm(S,[mesma]); assert.equal(mesma.naoLida,false);
  const nova = conversa({quando:'2026-11-13T12:01:00Z'}); aplicarLeiturasDm(S,[nova]); assert.equal(nova.naoLida,true);
  const outra = conversa({accountId:'outra'}); aplicarLeiturasDm(S,[outra]); assert.equal(outra.naoLida,true);
  const outroDono = conversa(); aplicarLeiturasDm({...S,loginUsuario:{id:'outro'}},[outroDono]); assert.equal(outroDono.naoLida,true);
  const outraIntegracao = conversa(); aplicarLeiturasDm({...S,integracaoId:'outra'},[outraIntegracao]); assert.equal(outraIntegracao.naoLida,true);
});

test('leitura confirmada e mensagem própria vencem contador antigo do provedor', () => {
  for (const lastMessage of [{direction:'incoming',isRead:true}, {direction:'incoming',readAt:'2026-11-13'}, {direction:'outgoing'}]) {
    const c = previaConversa({lastMessage,unreadCount:7}); assert.equal(c.naoLida,false); assert.equal(c.nNaoLidas,0);
  }
  assert.equal(previaConversa({lastMessage:{direction:'incoming',isRead:false},unreadCount:2}).naoLida,true);
});

test('leitura usa POST separado, envia ID da conta e invalida apenas seu cache', async () => {
  const z = new Zernio('fixture-leitura'); let chamada, total=0, outro=0;
  await cachedRead(z.chave,'lista',60000,async()=>++total);
  await cachedRead('outro-token','lista',60000,async()=>++outro);
  z.req=async(...args)=>{chamada=args;return {dados:{success:true}};};
  await z.marcarConversaLida('conversa','conta');
  assert.equal(chamada[0],'POST'); assert.equal(chamada[1],'/v1/inbox/conversations/conversa/read');
  assert.deepEqual(chamada[2],{accountId:'conta'});
  await cachedRead(z.chave,'lista',60000,async()=>++total);
  await cachedRead('outro-token','lista',60000,async()=>++outro);
  assert.equal(total,2); assert.equal(outro,1);
});

test('histórico não marca leitura; ação de leitura valida a conta antes de alterar o provedor', async () => {
  const e = new Estudio({dados:'unused',conteudo:'unused'}); let leituras=0;
  e.config=async()=>({chave:'fixture',linha:'zernio',contas:[{_id:'conta',platform:'instagram',isActive:true}]});
  e.cliente=()=>({mensagensDaConversa:async()=>({mensagens:[]}),marcarConversaLida:async(id,conta)=>{assert.equal(id,'conversa');assert.equal(conta,'conta');leituras++;}});
  await e.directMensagens('conversa','conta','instagram'); assert.equal(leituras,0);
  await assert.rejects(e.directMarcarLida('conversa','outra'), /Conta não encontrada/); assert.equal(leituras,0);
  await e.directMarcarLida('conversa','conta'); assert.equal(leituras,1);
});
