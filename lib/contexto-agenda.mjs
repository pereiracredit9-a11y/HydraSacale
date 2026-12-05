// Índice leve de cada workspace, para os crons não abrirem contas sem nada a fazer.
// Só datas e flags (nada de conteúdo, legenda, token ou cliente) vão para estudio_contexto_agenda.
import { createHash } from "node:crypto";

const FUSO_PADRAO = "America/Sao_Paulo";

function deslocamento(t, fuso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: fuso, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(t / 60000) * 60000;
}

// "2026-11-27T20:30" no fuso informado → epoch ms (UTC). null se a data for inválida.
export function localParaUtc(local, fuso = FUSO_PADRAO) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(local || ""));
  if (!m) return null;
  const alvo = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let z = fuso; try { new Intl.DateTimeFormat("en-US", { timeZone: z }); } catch { z = FUSO_PADRAO; }
  let t = alvo; for (let i = 0; i < 2; i++) t = alvo - deslocamento(t, z);
  return t;
}

// Próximo momento em que a fila oficial do Instagram tem algo a fazer (ISO) ou null.
// Valores estáveis (data agendada ou de criação, nunca "agora"), para o índice não mudar a cada gravação.
export function proximoOficial(officialState) {
  let menor = null;
  for (const p of Object.values(officialState?.posts || {})) {
    if (!p || !["scheduled", "publishing"].includes(p.status)) continue;
    const criado = Date.parse(p.createdAt || "") || 0;
    let t = p.body?.publishNow ? criado : localParaUtc(p.body?.scheduledFor, p.body?.timezone || FUSO_PADRAO);
    if (t === null) t = criado; // sem data legível: trata como vencido (melhor conferir do que esquecer)
    if (menor === null || t < menor) menor = t;
  }
  return menor === null ? null : new Date(menor).toISOString();
}

// Conta com algo para o cron de alertas acompanhar. Na dúvida, true.
export function temPendencia(estado) {
  if (!estado || typeof estado !== "object") return true;
  if ((estado.itens || []).some((i) => ["agendado", "publicando", "parcial"].includes(i?.status))) return true;
  if ((estado.extras?.["notificacoes.json"]?.entregas || []).length) return true;
  if ((estado.config?.maturador?.fluxos || []).some((f) => f?.execucao?.modo === "automatico" && ["ativo", "preparando-dia"].includes(f.status))) return true;
  return proximoOficial(estado.config?.officialState) !== null;
}

// Impressão do estado para saber se algo mudou. "ultimaVerificacao" só marca a hora da consulta
// de alertas (exibida na tela): sozinha não justifica regravar o workspace.
export function impressaoEstado(estado) {
  return createHash("sha256").update(JSON.stringify(estado, (k, v) => (k === "ultimaVerificacao" ? undefined : v))).digest("hex");
}

// Post de campanha que sumiu da fila (voltou para "pronto" com o aviso de apagado) com "Forçar postagem nos perfis
// que falharam" ligado: o cron precisa abrir a conta logo (11 min depois do horário) para recuperá-lo, sem esperar o próximo post.
export function proximoPerdido(estado, agora = Date.now()) {
  if (!estado?.config?.forcarFalhas) return null;
  const fuso = estado.config.fuso || FUSO_PADRAO;
  let menor = null;
  for (const i of estado.itens || []) {
    if (i?.status !== "pronto" || !i.importacao?.fonte || !/foi apagado/i.test(i.erro || "")) continue;
    const t = localParaUtc(i.quando, fuso);
    if (t === null || t < agora - 24 * 3600000) continue;
    if (menor === null || t + 11 * 60000 < menor) menor = t + 11 * 60000;
  }
  return menor;
}

// "Repor horário perdido": a conta precisa ser aberta 10 min depois do horário para conferir o perfil e tentar de novo.
// Sem isso, numa campanha de 1 por hora ela só era aberta na hora do post seguinte, quando a reposição precisa esperar.
const proximoRepor = (estado) => (estado?.config?.compensarPerdidos && Number.isFinite(estado.config.reporProximo) ? estado.config.reporProximo : null);

export function linhaAgenda(ctx, estado) {
  const oficial = !!ctx.officialConnectionId;
  let proximo = oficial ? proximoOficial(estado?.config?.officialState) : null;
  const perdido = oficial ? proximoPerdido(estado) : null;
  if (perdido !== null && (proximo === null || perdido < Date.parse(proximo))) proximo = new Date(perdido).toISOString();
  const repor = oficial ? proximoRepor(estado) : null;
  if (repor !== null && (proximo === null || repor < Date.parse(proximo))) proximo = new Date(repor).toISOString();
  return { oficial, proximo_oficial: proximo, pendente: temPendencia(estado) || perdido !== null || repor !== null };
}
export const chaveAgenda = (l) => JSON.stringify([l.oficial, l.proximo_oficial, l.pendente]);
