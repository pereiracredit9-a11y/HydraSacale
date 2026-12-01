// Transferência de integrações entre dois usuários da plataforma (só administrador).
// Token da integração, acesso do Instagram e histórico são cifrados junto com o dono,
// então tudo é decifrado e conferido antes da primeira gravação. Rodar de novo completa o que faltar.
import { cifrarSessaoMeta, decifrarSessaoMeta } from "./meta-session.mjs";

const falha = (m, status = 400) => Object.assign(new Error(m), { status });
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const SEM_TABELA = ["PGRST205", "42P01"];
const limpar = (v) => String(v || "").replace(/^@/, "").toLowerCase();
const ilegivel = (o) => falha(`Não consegui abrir os dados de ${o}. Nada foi movido.`, 409);

// Tabela de migração ainda não aplicada conta como vazia; qualquer outro erro interrompe.
async function opcional(m, query) {
  const r = await query;
  if (r.error && SEM_TABELA.includes(r.error.code)) return [];
  return m.banco(Promise.resolve(r));
}

export async function previaTransferencia(m, de) {
  if (!m.cloud || !m.db) throw falha("A transferência funciona só no site publicado.", 503);
  return (await m.listar(de)).map((i) => ({ id: i.id, nome: i.nome, provider: i.provider || "zernio", contas: i.contas.map((c) => ({ usuario: c.usuario, rede: c.rede })) }));
}

// Pedido do painel admin: recebe e-mails, devolve a prévia ou move o que foi marcado.
export async function rotaTransferencia(admin, m, b = {}) {
  const usuarios = await admin.listarAuth();
  const achar = (email, rotulo) => {
    const alvo = String(email || "").trim().toLowerCase();
    const u = alvo && usuarios.find((x) => String(x.email || "").toLowerCase() === alvo);
    if (!u) throw falha(`${rotulo}: não achei usuário com o e-mail ${alvo || "(vazio)"}.`, 404);
    return { id: u.id, email: u.email };
  };
  const de = achar(b.de, "Origem"), para = achar(b.para, "Destino");
  if (de.id === para.id) throw falha("Origem e destino precisam ser diferentes.");
  if (b.acao !== "mover") return { de: de.email, para: para.email, integracoes: await previaTransferencia(m, de.id) };
  return { ...(await transferirContas(m, { de: de.id, para: para.id, ids: b.ids })), de: de.email, para: para.email };
}

export async function transferirContas(m, { de, para, ids } = {}) {
  if (!m.cloud || !m.db) throw falha("A transferência funciona só no site publicado.", 503);
  if (!UUID.test(de || "") || !UUID.test(para || "")) throw falha("Informe a conta de origem e a de destino.");
  if (de === para) throw falha("Origem e destino precisam ser diferentes.");
  const escolhidas = [...new Set(Array.isArray(ids) ? ids : [])];
  if (!escolhidas.length || !escolhidas.every((id) => UUID.test(id))) throw falha("Escolha ao menos uma integração.");
  const db = m.db, donos = [de, para], seg = await m.segredo();

  const integracoes = await m.banco(db.from("estudio_integracoes").select("*").in("id", escolhidas).in("usuario_id", donos));
  if (integracoes.length !== escolhidas.length) throw falha("Integração não encontrada na conta de origem.", 404);
  const conexoes = m.official ? await m.banco(db.from("instagram_connections").select("*").in("usuario_id", donos)) : [];

  // 1) Preparação: nada é gravado aqui.
  const planoConexoes = new Map(), planoIntegracoes = [], planoContextos = [], apagarConexoes = [];
  for (const r of integracoes) {
    const nome = r.contas.map((a) => "@" + limpar(a.username)).join(", ") || r.nome;
    const ligadas = conexoes.filter((c) => r.contas.some((a) => a.officialConnectionId ? c.id === a.officialConnectionId : a.platform === "instagram" && (String(c.instagram_user_id) === String(a._id) || limpar(c.username) === limpar(a.username))));
    for (const c of ligadas.filter((c) => c.usuario_id === de && c.status !== "disconnected")) {
      const repetida = conexoes.find((d) => d.usuario_id === para && String(d.instagram_user_id) === String(c.instagram_user_id));
      if (repetida && repetida.status !== "disconnected") throw falha(`O destino já tem @${limpar(c.username)} conectada. Remova essa conta no destino e tente de novo. Nada foi movido.`, 409);
      if (repetida) apagarConexoes.push(repetida.id);
      let token_ciphertext = c.token_ciphertext;
      if (token_ciphertext) {
        const chave = m.official.settings.encryptionKey, aberto = decifrarSessaoMeta(token_ciphertext, chave);
        if (!aberto || aberto.owner !== de) throw ilegivel("@" + limpar(c.username));
        token_ciphertext = cifrarSessaoMeta({ ...aberto, owner: para }, chave);
      }
      planoConexoes.set(c.id, { usuario_id: para, token_ciphertext });
    }
    if (r.usuario_id === de) {
      const aberto = decifrarSessaoMeta(r.token_ciphertext, seg);
      if (!aberto || aberto.owner !== de || aberto.id !== r.id) throw ilegivel(nome);
      planoIntegracoes.push({ id: r.id, token_ciphertext: cifrarSessaoMeta({ ...aberto, owner: para }, seg) });
    }
    const oficial = ligadas.length > 0;
    for (const x of await m.banco(db.from("estudio_contextos").select("*").eq("usuario_id", de).eq("integracao_id", r.id))) {
      const estado = decifrarSessaoMeta(x.state_ciphertext, seg);
      if (!estado || estado.owner !== de || estado.integracao !== r.id || estado.conta !== x.conta_id) throw ilegivel(nome);
      const config = estado.config || {};
      // Mídia agendada continua na pasta do dono antigo; o provedor oficial precisa saber qual era.
      if (oficial) config.donosAnteriores = [...new Set([...(config.donosAnteriores || []), de])].filter((d) => d !== para);
      planoContextos.push({ integracao_id: r.id, conta_id: x.conta_id, revision: x.revision + 1, state_ciphertext: cifrarSessaoMeta({ ...estado, owner: para, config }, seg) });
    }
  }

  // 2) Gravação.
  const agora = new Date().toISOString();
  for (const id of apagarConexoes) await m.banco(db.from("instagram_connections").delete().eq("id", id).eq("usuario_id", para));
  for (const [id, dados] of planoConexoes) await m.banco(db.from("instagram_connections").update({ ...dados, updated_at: agora }).eq("id", id).eq("usuario_id", de));
  for (const { id, token_ciphertext } of planoIntegracoes) await m.banco(db.from("estudio_integracoes").update({ usuario_id: para, token_ciphertext }).eq("id", id).eq("usuario_id", de));
  for (const { integracao_id, conta_id, ...dados } of planoContextos) {
    // Um contexto vazio que o destino tenha criado no meio da transferência dá lugar ao histórico original.
    await m.banco(db.from("estudio_contextos").delete().eq("usuario_id", para).eq("integracao_id", integracao_id).eq("conta_id", conta_id));
    await m.banco(db.from("estudio_contextos").update({ ...dados, usuario_id: para, atualizado_em: agora }).eq("usuario_id", de).eq("integracao_id", integracao_id).eq("conta_id", conta_id));
  }
  for (const id of escolhidas) {
    await opcional(m, db.from("estudio_contexto_agenda").update({ usuario_id: para }).eq("usuario_id", de).eq("integracao_id", id));
    const paginas = await opcional(m, db.from("estudio_bio_paginas").select("id").eq("integracao_id", id));
    for (const p of paginas) {
      await opcional(m, db.from("estudio_bio_paginas").update({ usuario_id: para }).eq("id", p.id).eq("usuario_id", de));
      for (const tabela of ["estudio_bio_leads", "estudio_bio_eventos"]) await opcional(m, db.from(tabela).update({ usuario_id: para }).eq("pagina_id", p.id).eq("usuario_id", de));
    }
  }
  for (const chave of m.instancias.keys()) if (escolhidas.some((id) => chave.startsWith(de + "/" + id + "/"))) m.instancias.delete(chave);
  return { ok: true, movidas: escolhidas.length };
}
