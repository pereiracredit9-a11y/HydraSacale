// Link cloakado do Story: em vez de mandar o destino cru para o Instagram, o Story
// aponta para o redirecionador da Hydra Priv (/r/<página>/<link>). O destino continua
// saindo do que o dono salvou — nada vem da URL — e o clique passa a ser contado.
//
// Não cria link sozinho: se o destino não estiver salvo no redirecionador, devolve um
// erro claro em vez de publicar um Story com link morto.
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

export async function linkCloakado({ bio, origem, destino }) {
  const alvo = normal(destino);
  if (!alvo) throw falha("Informe o link do Story antes de usar o cloaker.", 400);
  const sala = await bio.config();
  const links = Array.isArray(sala?.redirecionadores) ? sala.redirecionadores : [];
  if (!links.length) {
    throw falha("O redirecionador está vazio. Salve esse destino na aba Redirecionador para poder usar o cloaker.");
  }
  const link = links.find((l) => l.ativo !== false && normal(l.destino) === alvo);
  if (!link) {
    throw falha("Esse link não está no redirecionador. Salve o destino na aba Redirecionador ou desligue o cloaker do Story.");
  }
  if (!sala.publicada) {
    throw falha("Publique a página do redirecionador antes de usar o cloaker no Story.");
  }
  const base = String(origem || "").replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(base)) throw falha("Não consegui montar o endereço do redirecionador.", 503);
  return {
    url: `${base}/r/${codigoRedir(sala.rascunho.id)}/${link.slug}`,
    link: { id: link.id, slug: link.slug, cloaker: link.cloaker?.ativo === true },
  };
}
