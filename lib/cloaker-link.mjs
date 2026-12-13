// Link cloakado do Story: em vez de mandar o destino cru para o Instagram, o Story
// aponta para o redirecionador da Hydra Priv (/r/<página>/<link>). O destino continua
// saindo do que o dono salvou — nada vem da URL — e o clique passa a ser contado.
//
// Automatico: se o destino ainda não estiver no redirecionador, o link é criado na hora
// com o cloaker ligado (e a página é publicada se preciso). O lote do Criador não para
// por causa disso. `automatico: false` mantém o comportamento antigo de recusar.
import { codigoRedir } from "./bio-priv.mjs";

const normal = (u) =>
  String(u || "")
    .trim()
    .replace(/#.*$/, "")
    .replace(/\/+$/, "")
    .toLowerCase();

function falha(mensagem, status = 409) {
  return Object.assign(new Error(mensagem), { status });
}

// Link que já é do redirecionador (ex.: /r/r1abc.../oferta): cloaker em cima dele só criaria
// uma volta — o visitante ficaria preso em "Verificando o acesso…".
function jaEhRedirecionador(destino, origem) {
  try {
    const u = new URL(String(destino || "")), base = new URL(String(origem || "https://hydrascale.com.br"));
    if (!/^\/r\/[a-z0-9-]{3,60}\/[a-z0-9-]{2,40}\/?$/i.test(u.pathname)) return false;
    const produtos = /(^|\.)(hydrascale\.com\.br|hydrascale\.vercel\.app|hydra-sacale\.vercel\.app|escallehot\.vercel\.app)$/i;
    return u.host === base.host || produtos.test(u.hostname);
  } catch { return false; }
}

export async function linkCloakado({ bio, origem, destino, automatico = true }) {
  const alvo = normal(destino);
  if (!alvo) throw falha("Informe o link do Story antes de usar o cloaker.", 400);
  if (jaEhRedirecionador(destino, origem)) {
    const caminho = new URL(destino).pathname.split("/").filter(Boolean);
    return { url: String(destino).trim(), link: { id: "", slug: caminho[2] || "", cloaker: true }, jaEra: true };
  }
  let sala = await bio.config();
  const guardados = Array.isArray(sala?.redirecionadores) ? sala.redirecionadores : [];
  let link = guardados.find((l) => l.ativo !== false && normal(l.destino) === alvo);
  let criado = false;

  if (!link) {
    if (!automatico || typeof bio.garantirLinkRedirecionador !== "function") {
      throw falha("Esse link não está no redirecionador. Salve o destino na aba Redirecionador ou desligue o cloaker do Story.");
    }
    const r = await bio.garantirLinkRedirecionador(destino);
    link = r?.link;
    criado = r?.criado === true;
    if (!link) throw falha("Não consegui salvar o link no redirecionador.", 502);
    sala = await bio.config();
  }

  if (!sala.publicada) {
    // A página precisa existir em /r/ para o link cloakado abrir. Tenta publicar a bio
    // pronta; se ela ainda não estiver válida (Pix, botão), publica só o redirecionador.
    let erro = null;
    for (const metodo of ["publicar", "publicarSoRedirecionador"]) {
      if (typeof bio[metodo] !== "function") continue;
      try { await bio[metodo](); } catch (e) { erro = erro || e; }
      sala = await bio.config();
      if (sala.publicada) { erro = null; break; }
    }
    if (!sala.publicada) {
      throw falha(erro ? `Não consegui publicar a página do redirecionador: ${erro.message}` : "Publique a página do redirecionador antes de usar o cloaker no Story.", erro?.status || 409);
    }
  }

  // O link precisa cair sempre na versão nova do app. Se o painel estiver aberto no
  // endereço antigo (www), o link sairia apontando para a versão velha — trocamos pelo
  // host canônico da área privada.
  let base = String(origem || "").replace(/\/+$/, "");
  try {
    const u = new URL(base);
    if (/^www\.hydrascale\.com\.br$/i.test(u.hostname)) base = "https://hydrapriv.hydrascale.com.br";
  } catch { /* base inválida cai na validação abaixo */ }
  if (!/^https?:\/\//i.test(base)) throw falha("Não consegui montar o endereço do redirecionador.", 503);
  return {
    url: `${base}/r/${codigoRedir(sala.rascunho.id)}/${link.slug}`,
    link: { id: link.id, slug: link.slug, cloaker: link.cloaker?.ativo === true },
    ...(criado ? { criado: true } : {}),
  };
}
