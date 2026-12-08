import test from 'node:test';
import assert from 'node:assert/strict';
import { intervalo, dashboardConta } from '../lib/dashboard.mjs';
import { somarDashboard } from '../public/js/dashboard.mjs';

const agora = new Date('2026-12-01T15:00:00Z'); // 12:00 em São Paulo
const FUSO = 'America/Sao_Paulo';

test('períodos prontos e datas escolhidas, no fuso do perfil', () => {
  assert.deepEqual(intervalo({ periodo: '24h' }, FUSO, agora), { de: '2026-11-30', ate: '2026-12-01', desdeMs: agora.getTime() - 86400000 });
  assert.deepEqual(intervalo({ periodo: 'ontem' }, FUSO, agora), { de: '2026-11-30', ate: '2026-11-30' });
  assert.deepEqual(intervalo({ periodo: '7d' }, FUSO, agora), { de: '2026-11-25', ate: '2026-12-01' });
  assert.deepEqual(intervalo({ periodo: 'datas', de: '2026-11-01', ate: '2026-11-10' }, FUSO, agora), { de: '2026-11-01', ate: '2026-11-10' });
  for (const ruim of [{ de: '2026-11-10', ate: '2026-11-01' }, { de: '2026-12-02', ate: '2026-12-03' }, { de: '2026-01-01', ate: '2026-11-30' }, { de: 'x', ate: 'y' }]) assert.throws(() => intervalo({ periodo: 'datas', ...ruim }, FUSO, agora), /data|período/i);
});

const post = (id, quando, views) => ({ _id: id, content: 'Post ' + id, publishedAt: quando, status: 'published', analytics: { views, likes: 2, comments: 1 } });
const manager = (cli) => ({
  listar: async () => [{ id: 'i1', nome: 'Z', contas: [{ id: 'c1', rede: 'instagram', usuario: 'carol', ativa: true }] }],
  contexto: async () => ({ estudio: { config: async () => ({ fuso: FUSO, chave: 'k' }), cliente: () => cli } }),
});

test('conta só o que foi publicado no intervalo e recusa conta de outra pessoa', async () => {
  const cli = { numeros: async () => ({ posts: [post('hoje', '2026-12-01T13:00:00Z', 100), post('ontem', '2026-12-01T01:00:00Z', 40), post('velho', '2026-11-20T12:00:00Z', 999)] }), seguidores: async () => ({ currentFollowers: 321 }) };
  const r = await dashboardConta(manager(cli), 'u', null, { integracao: 'i1', conta: 'c1', periodo: 'ontem' }, agora);
  assert.deepEqual(r.posts.map((p) => p.id), ['ontem']); // 01:00Z ainda é dia 30 em São Paulo
  assert.equal(r.totais.views, 40); assert.equal(r.seguidores, 321); assert.equal(r.erro, null);
  await assert.rejects(dashboardConta(manager(cli), 'u', null, { integracao: 'i1', conta: 'outra', periodo: '7d' }, agora), /não pertence/);
});

test('falha do provedor vira aviso na conta, sem derrubar a tela', async () => {
  const cli = { numeros: async () => { throw Error('sem acesso'); }, seguidores: async () => null };
  const r = await dashboardConta(manager(cli), 'u', null, { integracao: 'i1', conta: 'c1', periodo: '7d' }, agora);
  assert.match(r.erro,/Confira a conexão/); assert.equal(r.totais.views, null);
});

test('a tela soma as contas sem contar como zero o que falhou', () => {
  const s = somarDashboard([{ totais: { posts: 2, views: 50, curtidas: 3, comentarios: 1 }, seguidores: 10, posts: [{ dia: '2026-11-30', views: 50 }] }, { erro: 'x', totais: { posts: null, views: null, curtidas: null, comentarios: null }, seguidores: null, posts: [] }]);
  assert.equal(s.views, 50); assert.equal(s.posts, 2); assert.equal(s.seguidores, 10); assert.equal(s.comErro, 1); assert.deepEqual(s.dias, [['2026-11-30', 50]]);
});

import {formatoMidia,erroDashboard} from '../lib/dashboard.mjs';
test('views zero são preservadas e impressões não se passam por views',async()=>{const cli={numeros:async()=>({posts:[{...post('sem-view','2026-12-01T13:00:00Z',0),analytics:{views:null,impressions:999,likes:2,comments:1}},{...post('zero','2026-12-01T13:00:00Z',0),mediaProductType:'REELS'}]}),seguidores:async()=>null};const r=await dashboardConta(manager(cli),'u',null,{integracao:'i1',conta:'c1'},agora);assert.equal(r.posts.find(p=>p.id==='sem-view').views,null);assert.equal(r.posts.find(p=>p.id==='zero').views,0);assert.equal(r.posts.find(p=>p.id==='zero').formato,'reel');assert.equal(r.totais.views,0);assert.equal(r.parcial,true);assert.equal(somarDashboard([{totais:{views:null},posts:[{views:null,dia:'2026-12-01'}]}]).views,null);});
test('formato é explícito; vídeo de feed não é classificado como Reel só pelo arquivo',()=>{assert.equal(formatoMidia({mediaType:'VIDEO',mediaProductType:'FEED'}),'post');assert.equal(formatoMidia({media_product_type:'REELS'}),'reel');assert.equal(formatoMidia({instagramPostDetails:{type:'reel'}}),'reel');assert.equal(formatoMidia({story:true}),'story');assert.deepEqual(intervalo({periodo:'hoje'},FUSO,agora),{de:'2026-12-01',ate:'2026-12-01'});});
test('Stories guardados continuam no histórico após expirarem, isolados pelo dono',async()=>{const data=new Map(),w={ler:async(t,k,d)=>structuredClone(data.get(t+'/'+k)||d),salvar:async(t,k,v)=>data.set(t+'/'+k,structuredClone(v))};let stories=[{id:'story1',timestamp:'2026-12-01T13:00:00Z',status:'expired',analytics:{views:77},media_type:'IMAGE'}];const cli={numeros:async()=>({posts:[]}),seguidores:async()=>null,storiesPublicados:async()=>stories},m=manager(cli);const r=await dashboardConta(m,'u',null,{integracao:'i1',conta:'c1'},agora,w);assert.equal(r.posts[0].formato,'story');assert.equal(r.totais.views,77);stories=[];assert.equal((await dashboardConta(m,'u',null,{integracao:'i1',conta:'c1'},agora,w)).posts.length,1);assert.equal((await dashboardConta(m,'outro',null,{integracao:'i1',conta:'c1'},agora,w)).posts.length,0);});
test('erros da Meta são traduzidos sem expor mensagens técnicas',()=>{assert.match(erroDashboard({status:429,message:'rate limit'}),/pausa/);assert.match(erroDashboard(Error('OAuth token 190 secret')),/Reconecte/);assert.match(erroDashboard(Error('permission denied')),/Autorize/);assert.doesNotMatch(erroDashboard(Error('internal raw provider detail secret')),/secret|provider/);});

import {seloContaDashboard} from '../public/js/dashboard.mjs';
test('selo distingue leitura indisponível de suspensão explícita',()=>{
  assert.equal(seloContaDashboard({erro:null}),null);
  assert.equal(seloContaDashboard({erro:'Reconecte esta conta para atualizar os dados.'}).titulo,'Sem leitura');
  assert.equal(seloContaDashboard({erro:'Reconecte esta conta para atualizar os dados.'}).confirmada,false);
  assert.equal(seloContaDashboard({erro:erroDashboard(Error('Instagram account suspended'))}).titulo,'Suspensa');
});

test('mesma publicação vinda de fontes diferentes conta uma vez só', async () => {
  // 2 publicações reais: um Reel e um Story. A Zernio devolve cada uma em mais de um formato de identificador.
  const posts = [
    { _id: 'z1', status: 'published', publishedAt: '2026-12-01T13:00:00Z', platformAnalytics: [{ accountId: 'c1', platformPostId: 'ig-reel', platformPostUrl: 'https://www.instagram.com/reel/AAA/' }], analytics: { views: 100 } },
    { _id: 'ext1', status: 'published', publishedAt: '2026-12-01T13:00:00Z', platformPostId: 'ig-reel', analytics: { views: 100 } },
    { _id: 'z2', status: 'published', publishedAt: '2026-12-01T14:00:00Z', platformPostUrl: 'https://www.instagram.com/stories/x/ig-story/', mediaProductType: 'STORY', analytics: { views: 40 } },
    { _id: 'ext2', status: 'published', publishedAt: '2026-12-01T14:00:00Z', permalink: 'https://www.instagram.com/stories/x/ig-story', analytics: { views: 40 } },
  ];
  const stories = [{ id: 'ig-story', timestamp: '2026-12-01T14:00:00Z', permalink: 'https://www.instagram.com/stories/x/ig-story/', analytics: { views: 40 } }];
  const data = new Map(), w = { ler: async (t, k, d) => structuredClone(data.get(t + '/' + k) || d), salvar: async (t, k, v) => data.set(t + '/' + k, structuredClone(v)) };
  const cli = { numeros: async () => ({ posts }), seguidores: async () => null, storiesPublicados: async () => stories };
  const r = await dashboardConta(manager(cli), 'u', null, { integracao: 'i1', conta: 'c1', periodo: 'hoje' }, agora, w);
  assert.equal(r.totais.posts, 2);
  assert.equal(r.totais.views, 140);
  // segunda leitura (story já no histórico) não pode somar de novo
  const r2 = await dashboardConta(manager(cli), 'u', null, { integracao: 'i1', conta: 'c1', periodo: 'hoje' }, agora, w);
  assert.equal(r2.totais.posts, 2);
});
