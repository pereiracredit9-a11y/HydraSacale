import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { webcrypto } from "node:crypto";

async function fixture({ username = "ana", failPublish = false, linkFromFeed = false,mentionFound=true,mentionReturned=true,failDm=false,storyMissing=false,feedFails=false,highlightFalhas=0,highlightSemId=false } = {}) {
  const values = {}, calls = [], rules = [];
  const storage = { get: async key => key===null?{...values}:({ [key]: values[key] }), set: async data => Object.assign(values, data), remove:async key=>{delete values[key];} };
  const chrome = { runtime: { id: "extension-test" }, cookies: { get: async ({ name }) => ({ value: { sessionid: "123:test-only", ds_user_id: "123", csrftoken: "test-only" }[name] }) }, storage: { local: storage, session: storage }, declarativeNetRequest: { updateSessionRules: async data => rules.push(data) } };
  const json = data => ({ ok: true, status: 200, json: async () => data });
  async function fetcher(url, options) {
    if (url.startsWith("data:")) return { blob: async () => new Blob(["test-media"], { type: url.startsWith('data:video/')?'video/mp4':'image/jpeg' }) };
    calls.push({ url, options });
    if(url.includes('/direct_v2/threads/broadcast/text/')){if(failDm)throw Error('request outcome unknown');return json({status:'ok',payload:{item_id:'dm1',thread_id:'thread1'}});}
    if(url.includes('highlights/create_reel/')){
      if(highlightFalhas>0){highlightFalhas--;throw Error('Instagram (500): tente de novo');}
      return highlightSemId?json({status:'ok'}):json({status:'ok',reel:{id:'hl-1'}});
    }
    if(url.includes('highlights_tray/'))return json({status:'ok',tray:highlightSemId?[{id:'hl-9',title:'VIP'}]:[]});
    if (url.includes("current_user")) return json({ status: "ok", user: { pk: "123", username } });
    if(url.includes('/usernameinfo/'))return json({status:'ok',user:mentionFound?{pk:'456',username:'parceiro'}:{pk:'999',username:'outro'}});
    if (url.includes("validate_reel_url")) return json({ status: "ok", is_valid: true });
    if (url.includes("rupload_igphoto")) return json({ status: "ok", upload_id: JSON.parse(options.headers["X-Instagram-Rupload-Params"]).upload_id });
    if (url.includes("rupload_igvideo")) return json({ status: "ok", upload_id: JSON.parse(options.headers["X-Instagram-Rupload-Params"]).upload_id });
    if (url.includes("configure_to_story")) {
      if (failPublish) throw Error("connection lost after request");
      return json({ status: "ok", media: { id: "987_123",reel_mentions:mentionReturned?[{user_id:'456'}]:[], tap_models: linkFromFeed?[]:[{ type: "story_link", url: "https://example.com/offer" }] } });
    }
    if (url.includes("/info/")) return json({ status: "ok", items: [{ id: "987_123",reel_mentions:mentionReturned?[{user:{pk:'456'}}]:[], story_link_stickers: linkFromFeed?[]:[{ story_link: { url: "https://example.com/offer" } }] }] });
    if (url.includes("/story/")&&feedFails) throw Error("network down");
    if (url.includes("/story/")&&storyMissing) return json({status:"ok",reel:{items:[{id:"other_123"}]}});
    if (url.includes("/story/")) return json({status:"ok",reel:{items:[{id:"other_123",story_link_stickers:[{story_link:{url:"https://wrong.example"}}]},{id:"987_123",story_link_stickers:[{story_link:{url:"https://example.com/offer"}}]}]}});
    throw Error("Unexpected network request");
  }
  const ctx = { chrome, fetch: fetcher, crypto: webcrypto, URL, URLSearchParams, AbortSignal, Blob, btoa, console, setTimeout: fn => fn() };
  vm.runInNewContext(await readFile(new URL("../extensao-story/story-transport.js", import.meta.url), "utf8"), ctx);
  return { transport: ctx.EstudioStoryTransport, values, calls, rules };
}
const draft = () => ({ draftId: "draft-1", expectedUsername: "ana", draft: { imageDataUrl: "data:image/jpeg;base64,dGVzdA==", link: "https://example.com/offer", buttonText: "Ver oferta", geometry: { x: .5, y: .7, width: .3, height: .07 } } });

test("preparação autentica conta, valida link e carrega imagem sem publicar", async () => {
  const f = await fixture(), result = await f.transport.prepare(11, draft());
  assert.equal(result.prepared, true); assert.equal(result.published, false);
  assert.equal(f.calls.length, 3); assert.ok(!f.calls.some(c => c.url.includes("configure_to_story")));
  assert.ok(f.calls.every(c => new URL(c.url).hostname === "i.instagram.com"));
  assert.ok(!JSON.stringify(f.values).includes("test-only"));
  assert.deepEqual(Array.from(f.rules[0].addRules[0].condition.initiatorDomains), ["extension-test"]);
});
test("vídeo MP4 usa upload de vídeo e publica sticker de link",async()=>{
  const f=await fixture(),msg=draft();Object.assign(msg.draft,{imageDataUrl:'data:video/mp4;base64,dGVzdA==',mediaType:'video/mp4',width:1080,height:1920,duration:20,coverDataUrl:'data:image/jpeg;base64,Y2FwYQ=='});
  await f.transport.prepare(11,msg);const result=await f.transport.publish(11,msg);
  assert.equal(result.published,true);
  assert.equal(f.calls.filter(c=>c.url.includes('/rupload_igvideo/')).length,2);
  const capa=f.calls.filter(c=>c.url.includes('/rupload_igphoto/'));
  assert.equal(capa.length,1,'capa do vídeo enviada');
  const video=f.calls.find(c=>c.url.includes('/rupload_igvideo/'));
  assert.equal(JSON.parse(capa[0].options.headers['X-Instagram-Rupload-Params']).upload_id,JSON.parse(video.options.headers['X-Instagram-Rupload-Params']).upload_id,'capa usa o mesmo upload_id do vídeo');
  const configure=f.calls.find(c=>c.url.includes('configure_to_story'));
  assert.match(configure.url,/video=1/);
  const body=JSON.parse(configure.options.body.get('signed_body').slice('SIGNATURE.'.length));
  assert.equal(body.original_media_type,'video');assert.equal(JSON.parse(body.tap_models)[0].url,msg.draft.link);
});
test("vídeo sem capa não chega a enviar o Story",async()=>{
  const f=await fixture(),msg=draft();Object.assign(msg.draft,{imageDataUrl:'data:video/mp4;base64,dGVzdA==',mediaType:'video/mp4',width:1080,height:1920,duration:20});
  await assert.rejects(f.transport.prepare(11,msg),/capa do vídeo/);
  assert.ok(!f.calls.some(c=>c.url.includes('configure_to_story')));
});
test("Instagram aceita mas o Story não aparece na conta: não diz que publicou",async()=>{
  const f=await fixture({storyMissing:true});await f.transport.prepare(11,draft());
  const r=await f.transport.publish(11,draft());
  assert.equal(r.published,false);assert.equal(r.naoApareceu,true);assert.equal(r.uncertain,false);
  assert.match(r.note,/não apareceu/);
  assert.equal(f.calls.filter(c=>c.url.includes('/story/')).length,5,'confere a lista várias vezes antes de desistir');
  assert.equal(f.values.storyUltimoEnvio.apareceu,false);
  assert.ok(!JSON.stringify(f.values.storyUltimoEnvio).includes('test-only'));
});
test("sem conseguir ler a lista de Stories fica incerto, não publicado",async()=>{
  const f=await fixture({feedFails:true});await f.transport.prepare(11,draft());
  const r=await f.transport.publish(11,draft());
  assert.equal(r.published,false);assert.equal(r.uncertain,true);
});
test("mudança de conta bloqueia antes de carregar imagem", async () => {
  const f = await fixture({ username: "outra" }); await assert.rejects(f.transport.prepare(11, draft()), /conta conectada mudou/);
  assert.equal(f.calls.length, 1);
});
test("área clicável inválida ou link com credenciais não geram requests", async () => {
  const f = await fixture(); const d = draft(); d.draft.geometry.x = 0;
  await assert.rejects(f.transport.prepare(11, d), /inteiro dentro/);
  d.draft.geometry.x = .5; d.draft.link = "https://user:secret@example.com";
  await assert.rejects(f.transport.prepare(11, d), /HTTPS válido/); assert.equal(f.calls.length, 0);
});
test("publicação envia metadata clicável, confere leitura e impede repetição", async () => {
  const f = await fixture(); await f.transport.prepare(11, draft());
  const result = await f.transport.publish(11, draft()); assert.equal(result.published, true); assert.equal(result.linkVerified, true);
  const request = f.calls.find(c => c.url.includes("configure_to_story"));
  const data = JSON.parse(request.options.body.get("signed_body").slice("SIGNATURE.".length));
  const sticker = JSON.parse(data.tap_models)[0];
  assert.equal(sticker.type, "story_link"); assert.equal(sticker.url, draft().draft.link); assert.equal(sticker.link_title, "Ver oferta");
  await assert.rejects(f.transport.publish(11, draft()), /Prepare e confira/);
  assert.equal(f.calls.filter(c => c.url.includes("configure_to_story")).length, 1);
});
test("queda de conexão após envio fica incerta e não repete publicação", async () => {
  const f = await fixture({ failPublish: true }); await f.transport.prepare(11, draft());
  assert.equal((await f.transport.publish(11, draft())).uncertain, true);
  await assert.rejects(f.transport.publish(11, draft()), /Prepare e confira/);
  assert.equal(f.calls.filter(c => c.url.includes("configure_to_story")).length, 1);
});
test("duas solicitações simultâneas não duplicam o envio", async () => {
  const f = await fixture(); await f.transport.prepare(11, draft());
  const result = await Promise.allSettled([f.transport.publish(11, draft()), f.transport.publish(11, draft())]);
  assert.equal(result.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(f.calls.filter(c => c.url.includes("configure_to_story")).length, 1);
});
test("confere o link na lista de Stories pelo identificador exato da mídia",async()=>{
  const f=await fixture({linkFromFeed:true});await f.transport.prepare(11,draft());
  const result=await f.transport.publish(11,draft());assert.equal(result.linkVerified,true);
  assert.equal(f.calls.filter(c=>c.url.includes("/story/")).length,1);
});
test("imagem de agendamento é local, só sai de rascunho preparado e é removida ao consumir",async()=>{
  const f=await fixture();await f.transport.prepare(11,draft());
  const saved=await f.transport.getPrepared(11,"draft-1");assert.equal(saved.draft.imageDataUrl,draft().draft.imageDataUrl);
  await f.transport.markScheduled(11,"draft-1");await assert.rejects(f.transport.getPrepared(11,"draft-1"),/Prepare e confira/);
  assert.ok(!JSON.stringify(f.values).includes("data:image/jpeg"));
});
test('envia menção nativa junto com o link e confere o identificador do perfil publicado',async()=>{
  const f=await fixture(),d=draft();d.draft.mention={username:'parceiro',x:.5,y:.4,width:.3,height:.06};const p=await f.transport.prepare(11,d);assert.equal(p.mentionUsername,'parceiro');const stored=await f.transport.getPrepared(11,d.draftId);assert.equal(stored.draft.mention.username,'parceiro');const r=await f.transport.publish(11,d);assert.equal(r.mentionVerified,true);const call=f.calls.find(c=>c.url.includes('configure_to_story'));const payload=JSON.parse(call.options.body.get('signed_body').slice('SIGNATURE.'.length));assert.equal(JSON.parse(payload.reel_mentions)[0].user_id,'456');assert.equal(JSON.parse(payload.tap_models).length,2);assert.equal(JSON.parse(payload.tap_models)[0].type,'story_link');
});
test('perfil da menção não identificado ou geometria inválida impedem o upload',async()=>{
  const f=await fixture({mentionFound:false}),d=draft();d.draft.mention={username:'parceiro',x:.5,y:.4,width:.3,height:.06};await assert.rejects(f.transport.prepare(11,d),/perfil da menção/);assert.ok(!f.calls.some(c=>c.url.includes('rupload')));d.draft.mention.x=0;const n=f.calls.length;await assert.rejects(f.transport.prepare(11,d),/inteira/);assert.equal(f.calls.length,n);
});
test('menção ausente na leitura não mostra confirmação e não repete publicação',async()=>{
  const leitura=await fixture();assert.equal(leitura.transport.mentionInMedia({tap_models:[{type:'story_link',user_id:'456'}]},{userId:'456'}),false);
  const f=await fixture({mentionReturned:false}),d=draft();d.draft.mention={username:'parceiro',x:.5,y:.4,width:.3,height:.06};await f.transport.prepare(11,d);const r=await f.transport.publish(11,d);assert.equal(r.published,true);assert.equal(r.mentionVerified,false);assert.match(r.note,/ainda não foi confirmada/);await assert.rejects(f.transport.publish(11,d));assert.equal(f.calls.filter(c=>c.url.includes('configure_to_story')).length,1);
});
test('mensagem de teste é enviada só ao próprio ID autenticado e não repete a mesma operação',async()=>{
  const f=await fixture();const r=await f.transport.selfMessage('op-1','ana','Meu teste');assert.equal(r.ok,true);const post=f.calls.find(c=>c.url.includes('broadcast/text'));assert.deepEqual(JSON.parse(post.options.body.get('recipient_users')),[['123']]);await f.transport.selfMessage('op-1','ana','Meu teste');assert.equal(f.calls.filter(c=>c.url.includes('broadcast/text')).length,1);
});
test('DM sem confirmação fica bloqueada para reenvio e outra conta não recebe mensagem',async()=>{
  const f=await fixture({failDm:true});assert.equal((await f.transport.selfMessage('op-2','ana','Meu teste')).uncertain,true);await f.transport.selfMessage('op-2','ana','Meu teste');assert.equal(f.calls.filter(c=>c.url.includes('broadcast/text')).length,1);const outra=await fixture({username:'outra'});await assert.rejects(outra.transport.selfMessage('op-3','ana','Meu teste'),/conta conectada mudou/);assert.ok(!outra.calls.some(c=>c.url.includes('broadcast/text')));
});
test('conta sem sticker de link publica o Story sem o botão e confirma o destaque',async()=>{
  const f=await fixture(),d=draft();
  Object.assign(d.draft,{semLink:true,link:'',buttonText:'',geometry:null,highlight:'VIP'});
  const p=await f.transport.prepare(11,d);
  assert.equal(p.linkValidated,false,'não valida um link que não vai sair');
  assert.ok(!f.calls.some(c=>c.url.includes('validate_reel_url')));
  const r=await f.transport.publish(11,d);
  assert.equal(r.published,true);
  assert.equal(r.semLink,true);
  assert.equal(r.linkVerified,null);
  assert.match(r.note,/sem o botão/);
  const call=f.calls.find(c=>c.url.includes('configure_to_story'));
  const body=JSON.parse(call.options.body.get('signed_body').slice('SIGNATURE.'.length));
  assert.equal(body.story_sticker_ids,undefined,'sem sticker de link no envio');
  assert.equal(body.tap_models,undefined);
  assert.equal(r.destaque.ok,true);
});
test('destaque que falha é repetido e confirmado sem criar duplicado',async()=>{
  const f=await fixture({highlightFalhas:2}),d=draft();
  d.draft.highlight='VIP';
  await f.transport.prepare(11,d);
  const r=await f.transport.publish(11,d);
  assert.equal(r.destaque.ok,true);
  assert.equal(r.destaque.tentativas,3);
  assert.equal(f.calls.filter(c=>c.url.includes('highlights/create_reel/')).length,3);

  const semId=await fixture({highlightSemId:true});
  await semId.transport.prepare(11,d);
  const achado=await semId.transport.publish(11,d);
  assert.equal(achado.destaque.ok,true);
  assert.equal(achado.destaque.verificado,true);
  assert.equal(semId.calls.filter(c=>c.url.includes('highlights/create_reel/')).length,1,'não repete o pedido que já criou');
});
