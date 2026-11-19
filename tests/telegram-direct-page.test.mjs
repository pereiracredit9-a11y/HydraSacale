import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../extensao-story/telegram-direct-page.js',import.meta.url),'utf8'),legendaCode=readFileSync(new URL('../extensao-story/telegram-legenda.js',import.meta.url),'utf8');
function montar({bot=false,protegido=false,ttl=false,semResposta=false,canSend=true,imagem=false,peerErrado=false,texto='Legenda antiga',entidades=[],comLegenda=false}={}){
  const calls=[],origem={_:'channel',id:11,title:'Acervo autorizado',access_hash:'origem',pFlags:{noforwards:protegido}},destino={_:'chat',id:22,title:'Meu grupo',pFlags:{}};
  if(bot)Object.assign(origem,{_:'user',id:11,title:undefined,first_name:'Meu bot',pFlags:{bot:true},access_hash:'bot-hash'});
  const file={_ :imagem?'photo':'document',id:'arquivo-original',access_hash:'referencia',file_reference:new Uint8Array([1]),mime_type:'video/mp4'};
  const media=imagem?{_:'messageMediaPhoto',photo:file}:{_:'messageMediaDocument',document:file,ttl_seconds:ttl?3:undefined};
  const msg={_:'message',id:1,peer_id:bot?{_:'peerUser',user_id:peerErrado?99:11}:{_:'peerChannel',channel_id:peerErrado?99:11},media,message:texto,entities:entidades,pFlags:{}};
  const m={apiManager:{getAccountNumber:async()=>1,invokeApi:async(method,d,opts)=>{
    calls.push({method,d,opts});
    if(method==='users.getUsers')return[origem];
    if(method==='messages.getMessages')return{messages:[msg]};
    if(method==='channels.getChannels')return{chats:[origem]};
    if(method==='channels.getMessages')return{messages:[msg]};
    if(method==='messages.search')return{count:1,messages:[msg]};
    if(method==='messages.sendMedia')return semResposta?{updates:[]}:{updates:[{_:'updateMessageID',random_id:d.random_id,id:90},{_:'updateNewMessage',message:{_:'message',id:90,peer_id:{_:'peerChat',chat_id:22},media,message:d.message,pFlags:{out:true}}}]};
    throw Error('Método inesperado '+method);
  }},appPeersManager:{},appMessagesManager:{canSendToPeer:async()=>canSend},apiUpdatesManager:{processUpdateMessage:async()=>{}}};
  const ctx=vm.createContext({URL,location:{pathname:'/k/',search:''},document:{querySelectorAll:()=>[]},rootScope:{myId:100,managers:m},apiManagerProxy:{mirrors:{peers:{'-11':origem,'-22':destino}}}});if(comLegenda)vm.runInContext(legendaCode,ctx);vm.runInContext(code,ctx);
  return{calls,ctx,msg,executar:(acao,d={})=>ctx.EstudioTelegramDireto.executar(acao,d)};
}
const plano={origem:'-11',destino:'-22',filtro:'video',mid:'1',legenda:'Minha legenda',randomId:'1234567'};

test('bot aparece como origem e suas mídias são copiadas para o grupo com legenda',async()=>{
  const h=montar({bot:true});const list=await h.executar('conectar');
  assert.equal(list.grupos.find(g=>g.id==='11').tipo,'bot');
  const page=await h.executar('pagina',{origem:'11',filtro:'video'});assert.equal(page.ok,true);assert.equal(page.itens.length,1);
  const r=await h.executar('enviar',{...plano,origem:'11'});assert.equal(r.ok,true);
  assert.equal(h.calls.find(c=>c.method==='messages.search').d.peer._,'inputPeerUser');
  assert.equal(h.calls.find(c=>c.method==='messages.sendMedia').d.message,'Minha legenda');
  const bad=montar({bot:true,peerErrado:true});assert.equal((await bad.executar('enviar',{...plano,origem:'11'})).ok,false);
  assert.equal(h.calls.filter(c=>c.method==='messages.sendMedia').length,1);
  assert.equal((await h.executar('enviar',{...plano,origem:'-22',destino:'11'})).ok,false);
});
test('envia o vídeo como mensagem própria, com legenda, sem encaminhar ou baixar arquivos',async()=>{
  const h=montar();const r=await h.executar('enviar',plano);assert.equal(r.ok,true);assert.equal(r.id,90);
  const envio=h.calls.find(c=>c.method==='messages.sendMedia');assert.equal(envio.d.media._,'inputMediaDocument');assert.equal(envio.d.media.id.id,'arquivo-original');assert.equal(envio.d.message,'Minha legenda');assert.equal(envio.d.peer.chat_id,22);
  assert.equal(h.calls.filter(c=>c.method==='messages.sendMedia').length,1);assert.ok(h.calls.every(c=>!c.method.includes('forward')));assert.equal(envio.opts.rawError,true);assert.equal(envio.opts.noRetry,true);
});
test('sem legenda não reutiliza o texto original; imagem também é uma mídia nova',async()=>{
  const h=montar({imagem:true});const r=await h.executar('enviar',{...plano,filtro:'imagem',legenda:''});assert.equal(r.ok,true);
  const envio=h.calls.find(c=>c.method==='messages.sendMedia');assert.equal(envio.d.message,'');assert.equal(envio.d.media._,'inputMediaPhoto');
});
test('conteúdo protegido, temporário e mensagem de outra origem não são publicados',async()=>{
  for(const config of [{protegido:true},{ttl:true},{peerErrado:true},{canSend:false}]){
    const h=montar(config);const r=await h.executar('enviar',plano);assert.equal(r.ok,false);assert.ok(!h.calls.some(c=>c.method==='messages.sendMedia'));
  }
});
test('resposta sem confirmação não anuncia envio concluído',async()=>{
  const h=montar({semResposta:true});const r=await h.executar('enviar',plano);assert.equal(r.ok,false);assert.match(r.erro,/confirmado/);assert.equal(h.calls.filter(c=>c.method==='messages.sendMedia').length,1);
});
test('contagem e paginação usam o filtro correto sem abrir o grupo',async()=>{
  const h=montar();const r=await h.executar('pagina',{origem:'-11',filtro:'video',offset:0});assert.equal(r.ok,true);assert.equal(r.total,1);assert.equal(r.itens[0].id,'1');assert.equal(r.offset,1);
  assert.equal(h.calls.find(c=>c.method==='messages.search').d.filter._,'inputMessagesFilterVideo');
});
test('troca de conta impede publicação com contexto antigo',async()=>{
  const h=montar();const primeiro=await h.executar('conectar');h.ctx.rootScope.myId=200;
  const r=await h.executar('enviar',{...plano,contexto:primeiro.contexto});assert.equal(r.ok,false);assert.match(r.erro,/conta/);assert.equal(h.calls.length,0);
});
test('copia a legenda original e remove só o que foi escolhido (contatos, valores, menções)',async()=>{
  const original='🔥 Vídeo exclusivo da Ana\n📲 Chama no WhatsApp: (11) 99999-8888\n💰 Valor: R$ 30,00\nInsta: @ana.gata\nhttps://t.me/+abcd123';
  const h=montar({texto:original,comLegenda:true});
  let r=await h.executar('enviar',{...plano,legenda:'',legendaModo:'original',limpar:{mencoes:true,links:true,telefones:true,emails:true,valores:true}});assert.equal(r.ok,true);
  assert.equal(h.calls.find(c=>c.method==='messages.sendMedia').d.message,'🔥 Vídeo exclusivo da Ana');
  const h2=montar({texto:original,comLegenda:true});
  r=await h2.executar('enviar',{...plano,legenda:'Siga nosso canal',legendaModo:'original',limpar:{mencoes:true}});assert.equal(r.ok,true);
  const msg=h2.calls.find(c=>c.method==='messages.sendMedia').d.message;
  assert.ok(msg.startsWith('🔥 Vídeo exclusivo da Ana'));assert.ok(msg.includes('(11) 99999-8888'));assert.ok(msg.includes('R$ 30,00'));assert.ok(!msg.includes('@ana'));assert.ok(msg.endsWith('Siga nosso canal'));
});
test('modo legenda original sem o módulo de limpeza avisa para atualizar a extensão em vez de enviar sem limpar',async()=>{
  const h=montar({texto:'Fale comigo @contato'});const r=await h.executar('enviar',{...plano,legendaModo:'original',limpar:{mencoes:true}});
  assert.equal(r.ok,false);assert.match(r.erro,/Atualize a extensão/);assert.ok(!h.calls.some(c=>c.method==='messages.sendMedia'));
});
test('menção por nome e link escondido atrás de uma palavra também saem',async()=>{
  const texto='Título bonito\nFale com a Ana agora\nClique aqui para comprar';
  const entidades=[{_:'messageEntityMentionName',offset:25,length:3,user_id:1},{_:'messageEntityTextUrl',offset:42,length:4,url:'https://wa.me/5511999998888'}];
  const h=montar({texto,entidades,comLegenda:true});const r=await h.executar('enviar',{...plano,legenda:'',legendaModo:'original',limpar:{mencoes:true,links:true}});assert.equal(r.ok,true);
  const msg=h.calls.find(c=>c.method==='messages.sendMedia').d.message;assert.equal(msg,'Título bonito');
});

function montarAlbum({ confirmaTudo = true, restrito = false, rejeitaAlbum = false, videoPrimeiro = false } = {}) {
  const calls = [], origem = { _: 'channel', id: 11, title: 'Origem', access_hash: 'o', pFlags: {} }, destino = { _: 'chat', id: 22, title: 'Meu grupo', pFlags: {} };
  const foto = { _: 'photo', id: 'foto-1', access_hash: 'a', file_reference: new Uint8Array([1]) }, video = { _: 'document', id: 'video-1', access_hash: 'b', file_reference: new Uint8Array([2]), mime_type: 'video/mp4' };
  const mFoto = { _: 'message', id: videoPrimeiro ? 11 : 10, grouped_id: '777', peer_id: { _: 'peerChannel', channel_id: 11 }, media: { _: 'messageMediaPhoto', photo: foto }, message: '🎬 Eu Sou o Rei do Capital\nChama no WhatsApp (11) 99999-8888\nR$ 20', entities: [], pFlags: {} };
  const mVideo = { _: 'message', id: videoPrimeiro ? 10 : 11, grouped_id: '777', peer_id: { _: 'peerChannel', channel_id: 11 }, media: { _: 'messageMediaDocument', document: video, ttl_seconds: restrito ? 5 : undefined }, message: '', pFlags: {} };
  const outra = { _: 'message', id: 12, peer_id: { _: 'peerChannel', channel_id: 11 }, media: { _: 'messageMediaPhoto', photo: { _: 'photo', id: 'outra', access_hash: 'c', file_reference: new Uint8Array([3]) } }, message: 'solta', pFlags: {} };
  const todas = [mFoto, mVideo, outra];
  const m = { apiManager: { getAccountNumber: async () => 1, invokeApi: async (method, d, opts) => {
    calls.push({ method, d, opts });
    if (method === 'channels.getChannels') return { chats: [origem] };
    if (method === 'channels.getMessages') { const pedidos = new Set(d.id.map((x) => x.id)); return { messages: todas.filter((x) => pedidos.has(x.id)) }; }
    if (method === 'messages.search') return { count: 3, messages: todas };
    if (method === 'messages.sendMedia') {
      const nid = 200 + calls.length;
      return { updates: [{ _: 'updateMessageID', random_id: d.random_id, id: nid }, { _: 'updateNewMessage', message: { _: 'message', id: nid, peer_id: { _: 'peerChat', chat_id: 22 }, media: d.media._ === 'inputMediaPhoto' ? { _: 'messageMediaPhoto', photo: { _: 'photo', id: d.media.id.id } } : { _: 'messageMediaDocument', document: { _: 'document', id: d.media.id.id, mime_type: 'video/mp4' } }, message: d.message, pFlags: { out: true } } }] };
    }
    if (method === 'messages.sendMultiMedia') {
      if (rejeitaAlbum) throw Object.assign(Error('recusado'), { type: 'MEDIA_INVALID' });
      const novas = d.multi_media.map((x, i) => ({ _: 'message', id: 100 + i, peer_id: { _: 'peerChat', chat_id: 22 }, grouped_id: '999', media: x.media._ === 'inputMediaPhoto' ? { _: 'messageMediaPhoto', photo: { _: 'photo', id: x.media.id.id } } : { _: 'messageMediaDocument', document: { _: 'document', id: x.media.id.id, mime_type: 'video/mp4' } }, message: x.message, pFlags: { out: true } }));
      const lista = confirmaTudo ? novas : novas.slice(0, 1);
      return { updates: [...d.multi_media.map((x, i) => ({ _: 'updateMessageID', random_id: x.random_id, id: 100 + i })), ...lista.map((message) => ({ _: 'updateNewMessage', message }))] };
    }
    throw Error('Método inesperado ' + method);
  } }, appPeersManager: {}, appMessagesManager: { canSendToPeer: async () => true }, apiUpdatesManager: { processUpdateMessage: async () => {} } };
  const ctx = vm.createContext({ URL, location: { pathname: '/k/', search: '' }, document: { querySelectorAll: () => [] }, rootScope: { myId: 100, managers: m }, apiManagerProxy: { mirrors: { peers: { '-11': origem, '-22': destino } } } });
  vm.runInContext(legendaCode, ctx); vm.runInContext(code, ctx);
  return { calls, executar: (acao, d = {}) => ctx.EstudioTelegramDireto.executar(acao, d) };
}
const planoAlbum = { origem: '-11', destino: '-22', filtro: 'ambos', mid: '11', legenda: '', legendaModo: 'original', limpar: { mencoes: true, links: true, telefones: true, valores: true }, randomIds: Array.from({ length: 10 }, (_, i) => String(1000 + i)) };
test('a listagem informa o álbum de cada mídia', async () => {
  const h = montarAlbum(); const r = await h.executar('pagina', { origem: '-11', filtro: 'ambos', offset: 0 });
  assert.deepEqual(r.itens.map((i) => [i.id, i.grupo || null]), [['10', '777'], ['11', '777'], ['12', null]]);
});
test('álbum com foto e vídeo vai junto, como álbum novo, com uma legenda só (a original limpa)', async () => {
  const h = montarAlbum(); const r = await h.executar('enviarGrupo', planoAlbum); assert.equal(r.ok, true); assert.deepEqual(Array.from(r.ids), ['10', '11']); assert.equal(r.n, 2);
  const envios = h.calls.filter((c) => c.method === 'messages.sendMultiMedia'); assert.equal(envios.length, 1); assert.ok(!h.calls.some((c) => c.method === 'messages.sendMedia' || c.method.includes('forward')));
  const mm = envios[0].d.multi_media; assert.equal(mm.length, 2); assert.equal(mm[0].media._, 'inputMediaPhoto'); assert.equal(mm[1].media._, 'inputMediaDocument');
  assert.equal(mm[0].message, '🎬 Eu Sou o Rei do Capital'); assert.equal(mm[1].message, ''); assert.equal(mm[0]._, 'inputSingleMedia');
  assert.equal(new Set(mm.map((x) => x.random_id)).size, 2);
});
test('álbum parcialmente confirmado, restrito ou sem identificadores suficientes não é anunciado como enviado', async () => {
  let r = await montarAlbum({ confirmaTudo: false }).executar('enviarGrupo', planoAlbum); assert.equal(r.ok, false); assert.match(r.erro, /álbum não pôde ser confirmado/);
  r = await montarAlbum({ restrito: true }).executar('enviarGrupo', planoAlbum); assert.equal(r.ok, false); assert.match(r.erro, /restrição/);
  r = await montarAlbum().executar('enviarGrupo', { ...planoAlbum, randomIds: ['1'] }); assert.equal(r.ok, false); assert.match(r.erro, /insuficientes/);
});
test('mídia solta continua indo sozinha mesmo no mesmo histórico do álbum', async () => {
  const h = montarAlbum();
  const r = await h.executar('enviarGrupo', { ...planoAlbum, mid: '12', legendaModo: 'fixa', legenda: 'Texto', limpar: {} });
  assert.equal(r.ok, true); assert.deepEqual(Array.from(r.ids), ['12']); assert.equal(h.calls.find((c) => c.method === 'messages.sendMultiMedia').d.multi_media.length, 1);
});
test('no álbum a imagem vem primeiro e o vídeo embaixo, mesmo que na origem o vídeo viesse antes', async () => {
  const h = montarAlbum({ videoPrimeiro: true }); const r = await h.executar('enviarGrupo', { ...planoAlbum, mid: '10' }); assert.equal(r.ok, true);
  const mm = h.calls.find((c) => c.method === 'messages.sendMultiMedia').d.multi_media;
  assert.deepEqual(Array.from(mm.map((x) => x.media._)), ['inputMediaPhoto', 'inputMediaDocument']); assert.equal(mm[0].message, '🎬 Eu Sou o Rei do Capital'); assert.equal(mm[1].message, '');
});
test('se o Telegram recusar o álbum, manda uma a uma: imagem primeiro, vídeo embaixo, legenda só na primeira', async () => {
  const h = montarAlbum({ rejeitaAlbum: true, videoPrimeiro: true }); const r = await h.executar('enviarGrupo', { ...planoAlbum, mid: '10' });
  assert.equal(r.ok, true); assert.equal(r.umaAUma, true); assert.equal(r.n, 2);
  const envios = h.calls.filter((c) => c.method === 'messages.sendMedia'); assert.equal(envios.length, 2);
  assert.deepEqual(Array.from(envios.map((c) => c.d.media._)), ['inputMediaPhoto', 'inputMediaDocument']); assert.equal(envios[0].d.message, '🎬 Eu Sou o Rei do Capital'); assert.equal(envios[1].d.message, '');
  assert.ok(!h.calls.some((c) => c.method.includes('forward')));
});
test('erro desconhecido ao enviar o álbum NÃO cai no plano B (evita duplicar mídia já publicada)', async () => {
  const h = montarAlbum({ confirmaTudo: false }); const r = await h.executar('enviarGrupo', planoAlbum);
  assert.equal(r.ok, false); assert.equal(h.calls.filter((c) => c.method === 'messages.sendMedia').length, 0);
});
test('legendas de exemplo: lê só o texto das mídias da origem (nada é enviado) para a prévia da limpeza', async () => {
  const h = montarAlbum(); const r = await h.executar('legendas', { origem: '-11', mids: ['10', '11', '12', 'x', '-5'] });
  assert.equal(r.ok, true); assert.deepEqual(Array.from(r.itens.map((i) => i.id)), ['10', '12']); assert.match(r.itens[0].texto, /Eu Sou o Rei do Capital/); assert.ok(Array.isArray(r.itens[0].entidades));
  assert.ok(!h.calls.some((c) => c.method.startsWith('messages.send'))); assert.equal((await montarAlbum().executar('legendas', { origem: '-11', mids: [] })).ok, false);
});
