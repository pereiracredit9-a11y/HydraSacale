// Temp.tf lives in the licensed worker: no inbox HTML or attachments reach the page.
(() => {
  const BASE = 'https://temp.tf/api', RATE = 'temp-tf-rate', TTL = 86400000;
  const ADDRESS = /^[a-z0-9.+_-]+@(?:gmail|outlook|hotmail)\.com$/;
  const key = owner => 'temp-tf:' + owner;
  let queue = Promise.resolve();
  const store = () => chrome.storage.session;
  const fail = (message, extras = {}) => Object.assign(Error(message), extras);
  async function records(owner) {
    const all = (await store().get(key(owner)))[key(owner)] || {};
    return Object.fromEntries(Object.entries(all).filter(([, r]) => Date.now() - r.created < TTL));
  }
  async function save(owner, all) { await store().set({[key(owner)]: all}); }
  async function conferir(owner, email) {
    const record = (await records(owner))[email];
    if (!record) throw fail('Este e-mail Temp.tf não pertence a esta sessão. Gere outro no Maturador.');
    return record;
  }
  function request(route, body) {
    const op = queue.catch(() => {}).then(async () => {
      const next = Number((await store().get(RATE))[RATE] || 0);
      if (Date.now() < next) throw fail('Temp.tf: aguarde alguns segundos antes de tentar novamente.', {aguardarAte: next});
      // At most 40 requests/minute in this worker, shared by all accounts.
      await store().set({[RATE]: Date.now() + 1500});
      let response;
      try {
        response = await fetch(BASE + route, {
          method: body ? 'POST' : 'GET', credentials: 'omit', redirect: 'error',
          ...(body ? {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {}),
          signal: AbortSignal.timeout(15000),
        });
      } catch { throw fail('Não consegui acessar o Temp.tf. Tente novamente em instantes.'); }
      if (response.status === 429) {
        const h = response.headers.get('Retry-After');
        const until = /^\d+$/.test(h || '') ? Date.now() + Number(h) * 1000 : Date.parse(h || '');
        const aguardarAte = Math.max(Date.now() + 1500, Number.isFinite(until) ? until : Date.now() + 60000);
        await store().set({[RATE]: aguardarAte});
        throw fail('Temp.tf atingiu o limite de consultas. Aguardando o prazo informado pelo serviço.', {aguardarAte});
      }
      if (!response.ok) throw fail(response.status === 403 || response.status === 404
        ? 'Temp.tf não reconhece mais este endereço. Gere outro antes de iniciar.'
        : 'Temp.tf indisponível no momento. Tente novamente mais tarde.');
      try { return await response.json(); } catch { throw fail('Temp.tf retornou uma resposta inválida.'); }
    });
    queue = op;
    return op;
  }
  async function gerar(owner, provider = 'gmail') {
    if (!['gmail', 'outlook', 'hotmail'].includes(provider)) throw fail('Escolha Gmail, Outlook ou Hotmail.');
    await store().setAccessLevel({accessLevel: 'TRUSTED_CONTEXTS'});
    const data = await request('/account?plus=1' + (provider === 'gmail' ? '&dot=1' : '') + '&providers=' + provider);
    const email = String(data.email || '').trim().toLowerCase();
    if (!ADDRESS.test(email) || !email.endsWith('@' + provider + '.com')) throw fail('Temp.tf não retornou um endereço válido do provedor escolhido.');
    const all = await records(owner);
    // Reissuing the same address must not erase the date or used-message checkpoint.
    all[email] ||= {created: Date.now()};
    const entries = Object.entries(all);
    if (entries.length > 100) delete all[entries[0][0]];
    await save(owner, all);
    return {email};
  }
  function extrair(data, since, used) {
    return (Array.isArray(data?.data) ? data.data : []).map(m => {
      const sender = String(m.from || '').match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)?.[0];
      const date = Date.parse(m.date || '');
      if (!sender || !/@(?:[a-z0-9-]+\.)*instagram\.com$/i.test(sender) || !Number.isFinite(date) || date < since || date > Date.now() + 300000) return null;
      const plain = (String(m.subject || '') + ' ' + String(m.body || '').slice(0, 200000))
        .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ');
      const codes = [...new Set(plain.match(/\b\d{6}\b/g) || [])];
      if (codes.length !== 1 || used.includes(codes[0])) return null;
      return {codigo: codes[0], date};
    }).filter(Boolean).sort((a, b) => b.date - a.date)[0] || null;
  }
  async function codigo(owner, email, since, used = []) {
    const record = await conferir(owner, email);
    const desde = Math.max(record.created, Number(since) || record.created) - 2000;
    try {
      if (Date.now() - (record.checked || 0) >= 12000) {
        const data = await request('/check', {email});
        record.checked = Date.now();
        record.candidate = extrair(data, desde, used);
        const all = await records(owner); all[email] = record; await save(owner, all);
      }
      const candidate = record.candidate;
      if (candidate && candidate.date >= desde && !used.includes(candidate.codigo)) return {codigo: candidate.codigo, nota: 'Código do Temp.tf recebido.'};
      return {esperar: true, nota: 'Aguardando o código neste e-mail Temp.tf.'};
    } catch (e) {
      if (e.aguardarAte) return {esperar: true, nota: e.message};
      throw e;
    }
  }
  globalThis.EstudioTempEmail = {gerar, conferir, codigo};
})();
