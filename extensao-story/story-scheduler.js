// Durable local queue. Credentials are obtained only at the time of sending.
(() => {
  const PREFIX = "estudio-story-job-", locks = new Set(), MAX_DELAY = 5 * 60 * 1000;
  const keyOf = id => PREFIX + id;
  const save = job => chrome.storage.local.set({ [keyOf(job.id)]: job });
  const read = async id => (await chrome.storage.local.get(keyOf(id)))[keyOf(id)];
  const belongs = (job, owner) => job.ownerOrigin === owner.ownerOrigin && job.ownerKey === owner.ownerKey;
  const summary = ({ draft, ...job }) => job;
  function validateOwner(owner) {
    if (!owner.ownerKey || owner.ownerKey.length > 300 || !/^https?:\/\//.test(owner.ownerOrigin)) throw Error("Abra o agendamento pela sua conta no Estúdio.");
  }
  async function all() {
    const stored = await chrome.storage.local.get(null);
    return Object.entries(stored).filter(([key]) => key.startsWith(PREFIX)).map(([, job]) => job);
  }
  async function schedule(options) {
    validateOwner(options);
    const when = Number(options.when);
    if (!Number.isFinite(when) || when < Date.now() + 60000) throw Error("Escolha um horário pelo menos um minuto à frente.");
    const prepared = await EstudioStoryTransport.getPrepared(options.tabId, options.draftId);
    if (prepared.username.toLowerCase() !== String(options.expectedUsername || "").replace(/^@/, "").toLowerCase()) throw Error("A conta do rascunho mudou.");
    const repeatEveryMs=Number(options.repeatEveryMs)||0;
    if(repeatEveryMs && (repeatEveryMs<60*60*1000||repeatEveryMs>30*24*60*60*1000))throw Error('O intervalo de repetição é inválido.');
    const job = { id: crypto.randomUUID(), ownerOrigin: options.ownerOrigin, ownerKey: options.ownerKey, when, username: prepared.username, link: prepared.link, text: prepared.text, draft: prepared.draft,repeatEveryMs,campaignId:String(options.campaignId||'').slice(0,100),campaignName:String(options.campaignName||'').slice(0,100),createdAt: Date.now(), status: "scheduled" };
    await save(job);
    try {
      await chrome.alarms.create(keyOf(job.id), { when });
      if (!await chrome.alarms.get(keyOf(job.id))) throw Error("O Chrome não confirmou o alarme.");
      await EstudioStoryTransport.markScheduled(options.tabId, options.draftId);
    } catch (error) {
      await chrome.alarms.clear(keyOf(job.id)); await chrome.storage.local.remove(keyOf(job.id)); throw error;
    }
    return { ok: true, scheduled: true, published: false, job: summary(job), note: repeatEveryMs?"Story agendado para repetir a cada 23 horas neste Chrome. Mantenha o computador ligado, o Chrome aberto e a conta conectada.":"Story agendado neste Chrome. Mantenha o computador ligado, o Chrome aberto e a conta conectada." };
  }
  async function list(owner) {
    validateOwner(owner);
    return { ok: true, jobs: (await all()).filter(job => belongs(job, owner)).sort((a, b) => a.when - b.when).map(summary) };
  }
  async function cancel(id, owner) {
    validateOwner(owner);
    if (locks.has(id)) throw Error("O envio deste agendamento já está em andamento.");
    locks.add(id);
    try {
      const job = await read(id);
      if (!job || !belongs(job, owner)) throw Error("Agendamento não encontrado nesta conta.");
      if (!["scheduled", "late", "failed"].includes(job.status)) throw Error("Este agendamento já foi processado.");
      job.status = "cancelled"; delete job.draft; job.updatedAt = Date.now(); await save(job);
      await chrome.alarms.clear(keyOf(id));
      return { ok: true, cancelled: true, job: summary(job) };
    } finally { locks.delete(id); }
  }
  async function run(id) {
    if (locks.has(id)) return;
    locks.add(id);
    let job;
    try {
      job = await read(id);
      if (job?.status !== "scheduled") return;
      if (job.when > Date.now() + 1000) { await chrome.alarms.create(keyOf(id), { when: job.when }); return; }
      if (Date.now() - job.when > MAX_DELAY) {
        if(job.repeatEveryMs){while(job.when<Date.now()+60000)job.when+=job.repeatEveryMs;job.note='Um horário foi perdido com o Chrome fechado. Próximo envio mantido.';await save(job);await chrome.alarms.create(keyOf(id),{when:job.when});return;}
        job.status = "late"; job.note = "O horário passou enquanto o Chrome não pôde executar. Cancele e agende novamente."; await save(job); return;
      }
      job.status = "preparing"; job.updatedAt = Date.now(); await save(job);
      await EstudioStoryTransport.prepare("schedule", { draftId: id, expectedUsername: job.username, draft: job.draft });
      job.status = "sending"; job.updatedAt = Date.now(); await save(job);
      const result = await EstudioStoryTransport.publish("schedule", { draftId: id, expectedUsername: job.username });
      job.status = result.published ? "published" : result.uncertain ? "uncertain" : "failed";
      job.mediaId = result.mediaId || null; job.linkVerified = !!result.linkVerified;job.mentionVerified=result.mentionVerified??null; job.note = result.note; job.updatedAt = Date.now();
      if(result.published&&job.repeatEveryMs){
        job.lastPublishedAt=Date.now();job.lastMediaId=job.mediaId;job.when+=job.repeatEveryMs;job.status='scheduled';job.note='Story publicado. Próximo envio agendado.';
        await save(job);await chrome.alarms.create(keyOf(id),{when:job.when});
      }else{if(result.published)delete job.draft;await save(job);}
    } catch (error) {
      if (job) { job.status = job.status === "sending" ? "uncertain" : "failed"; job.note = error.message; job.updatedAt = Date.now(); await save(job); }
    } finally { locks.delete(id); }
  }
  async function recover() {
    for (const job of await all()) {
      if (job.status === "scheduled" && !await chrome.alarms.get(keyOf(job.id))) await chrome.alarms.create(keyOf(job.id), { when: Math.max(Date.now() + 1000, job.when) });
      else if (["preparing", "sending"].includes(job.status) && !locks.has(job.id)) {
        job.status = job.status === "sending" ? "uncertain" : "failed"; job.note = "O Chrome foi interrompido durante o envio. Confira o Instagram antes de repetir."; await save(job);
      }
    }
  }
  globalThis.EstudioStoryScheduler = { schedule, list, cancel, run, recover };
  if (chrome.alarms?.onAlarm) {
    chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name.startsWith(PREFIX)) run(alarm.name.slice(PREFIX.length)).catch(() => {}); });
    recover().catch(() => {});
  }
})();
