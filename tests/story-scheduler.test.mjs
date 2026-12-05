import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { webcrypto } from "node:crypto";
import { vStoryLink } from "../public/js/story-link.mjs";

const owner = { ownerOrigin: "https://seuestudio.vercel.app", ownerKey: "user/account" };
async function fixture({ failPrepare = false, failAlarm = false, saved = {}, alarms = new Map() } = {}) {
  let now = Date.now(), publications = 0, preparations = 0;
  class Clock extends Date { static now() { return now; } }
  const storage = { get: async key => key === null ? { ...saved } : { [key]: saved[key] }, set: async value => Object.assign(saved, value), remove: async key => { delete saved[key]; } };
  const chrome = { storage: { local: storage }, alarms: { create: async (name, op) => { if(failAlarm)throw Error("alarm unavailable");alarms.set(name, {name, scheduledTime:op.when}); }, get: async name => alarms.get(name), clear: async name => alarms.delete(name) } };
  const transport = { getPrepared: async () => ({ username: "ana", link: "https://example.com", text: "Ver mais", draft: { imageDataUrl: "data:image/jpeg;base64,dGVzdA==" } }), markScheduled: async () => {}, prepare: async () => { preparations++; if(failPrepare)throw Error("A conta conectada mudou");return{ok:true,prepared:true}; }, publish: async () => { publications++;return{ok:true,published:true,mediaId:"987_123",linkVerified:true}; } };
  const context = { chrome, EstudioStoryTransport: transport, Date: Clock, crypto: webcrypto };
  vm.runInNewContext(await readFile(new URL("../extensao-story/story-scheduler.js", import.meta.url), "utf8"), context);
  return { queue: context.EstudioStoryScheduler, saved, alarms, transport, now:()=>now, advance:ms=>{now+=ms;}, counts:()=>({publications,preparations}), options:()=>({...owner,tabId:11,draftId:"draft-1",expectedUsername:"ana",when:now+120000}) };
}
test("agendar cria alarme confirmado e não publica imediatamente",async()=>{
  const f=await fixture(),result=await f.queue.schedule(f.options());
  assert.equal(result.scheduled,true);assert.equal(result.published,false);assert.equal(result.job.draft,undefined);
  assert.equal(f.alarms.get("estudio-story-job-"+result.job.id).scheduledTime,result.job.when);
  assert.equal(f.counts().publications,0);
});
test("cancelamento remove alarme e imagem e impede publicação posterior",async()=>{
  const f=await fixture(),r=await f.queue.schedule(f.options());
  await f.queue.cancel(r.job.id,owner);f.advance(120000);await f.queue.run(r.job.id);
  assert.equal(f.alarms.size,0);assert.equal(f.counts().publications,0);
  assert.equal(f.saved["estudio-story-job-"+r.job.id].draft,undefined);
});
test("no horário prepara e publica uma vez, mantendo resultado após reinício",async()=>{
  const f=await fixture(),r=await f.queue.schedule(f.options());f.advance(120000);
  await Promise.all([f.queue.run(r.job.id),f.queue.run(r.job.id)]);
  assert.equal(f.counts().publications,1);assert.equal(f.saved["estudio-story-job-"+r.job.id].status,"published");
  const restart=await fixture({saved:f.saved});await restart.queue.recover();await restart.queue.run(r.job.id);
  assert.equal(restart.counts().publications,0);
});
test("recorrência publica e agenda o próximo envio 23 horas depois",async()=>{
  const f=await fixture(),r=await f.queue.schedule({...f.options(),repeatEveryMs:23*3600000,campaignId:'camp1',campaignName:'Oferta'});
  f.advance(120000);await f.queue.run(r.job.id);
  const job=f.saved['estudio-story-job-'+r.job.id];
  assert.equal(job.status,'scheduled');assert.equal(job.when,r.job.when+23*3600000);assert.ok(job.draft);assert.equal(job.campaignId,'camp1');
  await f.queue.run(r.job.id);assert.equal(f.counts().publications,1);
  f.advance(23*3600000);await f.queue.run(r.job.id);assert.equal(f.counts().publications,2);
});
test("recria alarme perdido e respeita isolamento entre contas",async()=>{
  const f=await fixture(),r=await f.queue.schedule(f.options());f.alarms.clear();await f.queue.recover();assert.equal(f.alarms.size,1);
  assert.equal((await f.queue.list({...owner,ownerKey:"outra"})).jobs.length,0);
  await assert.rejects(f.queue.cancel(r.job.id,{...owner,ownerKey:"outra"}),/não encontrado/);
});
test("troca de conta e horário perdido não publicam",async()=>{
  const f=await fixture({failPrepare:true}),r=await f.queue.schedule(f.options());f.advance(120000);await f.queue.run(r.job.id);
  assert.equal(f.counts().publications,0);assert.equal(f.saved["estudio-story-job-"+r.job.id].status,"failed");
  const late=await fixture(),l=await late.queue.schedule(late.options());late.advance(8*60000);await late.queue.run(l.job.id);
  assert.equal(late.counts().preparations,0);assert.equal(late.saved["estudio-story-job-"+l.job.id].status,"late");
});
test("envio interrompido não é repetido após reinício",async()=>{
  const f=await fixture(),r=await f.queue.schedule(f.options());f.saved["estudio-story-job-"+r.job.id].status="sending";
  await f.queue.recover();assert.equal(f.saved["estudio-story-job-"+r.job.id].status,"uncertain");await f.queue.run(r.job.id);assert.equal(f.counts().publications,0);
});
test("horário inválido e falha ao criar alarme não mostram sucesso",async()=>{
  const f=await fixture();await assert.rejects(f.queue.schedule({...f.options(),when:0}),/horário/);assert.equal(Object.keys(f.saved).length,0);
  const fail=await fixture({failAlarm:true});await assert.rejects(fail.queue.schedule(fail.options()),/alarm unavailable/);assert.equal(Object.keys(fail.saved).length,0);
});
test("a pessoa escolhe publicar agora ou confirmar data e hora",()=>{
  const d={aguardandoPublicacao:true,modoEnvio:"agendar",quando:new Date(Date.now()+3600000).toISOString(),textoBotao:"Ver mais",link:"https://example.com"};
  const html=vStoryLink({storyLink:d,estado:{}},String,{});
  assert.match(html,/id="stModoAgora"/);assert.match(html,/id="stModoAgendar"/);assert.match(html,/type="datetime-local"/);
  assert.match(html,/data-acao="storyAgendar"(?![^>]*disabled)/);assert.doesNotMatch(html,/data-acao="storyPublicar"/);
});
