// Bloco "Fila e cadência" da Nova publicação: ordem, repetição, cadência, tempo aleatório, aquecimento, público-alvo e pasta.
import { normalizarFila, LIMITE_FILA } from "./fila-plano.mjs";

export const PUBLICOS = [
  ["", "Nenhum (sem preferência)"], ["BR", "Brasil"], ["US", "Estados Unidos"], ["GB", "Reino Unido"], ["PT", "Portugal"], ["ES", "Espanha"],
  ["MX", "México"], ["AR", "Argentina"], ["FR", "França"], ["DE", "Alemanha"], ["IT", "Itália"],
];
const bandeira = (cod) => cod ? String.fromCodePoint(...[...cod].map((c) => 127397 + c.charCodeAt(0))) : "";
export const nomePublico = (cod) => PUBLICOS.find(([c]) => c === cod)?.[1] || "";

const chave = (id, rotulo, ajuda, marcado, extra = "", bloqueado = false) => `<label class="fila-chave"><span><b>${rotulo}</b><small>${ajuda}</small></span><span class="chave-liga"><input type="checkbox" id="${id}" data-np-fila="1" ${marcado ? "checked" : ""} ${bloqueado ? "disabled" : ""} ${extra} aria-label="${rotulo}"></span></label>`;
const numero = (id, rotulo, valor, min, max, bloqueado) => `<label class="fila-num" for="${id}"><span>${rotulo}</span><input type="number" id="${id}" data-np-fila="1" inputmode="numeric" min="${min}" max="${max}" step="1" value="${valor}" ${bloqueado ? "disabled" : ""}></label>`;

export function vFila(np, esc, bloqueado = false, pastas = []) {
  const f = normalizarFila(np.fila), agendando = np.modo === "agendar", temVideo = np.itens.some((i) => !i.enviado && i.tipoMidia === "video");
  const sel = (id, opcoes, atual) => `<select id="${id}" data-np-fila="1" ${bloqueado ? "disabled" : ""}>${opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(atual) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
  const ordem = `<div class="campo fila-bloco"><label for="npOrdem">Ordem de postagem</label>${sel("npOrdem", [["escolhida", "Como eu organizei (padrão)"], ["antigos", "Mais antigos primeiro"], ["recentes", "Mais recentes primeiro"], ["aleatoria", "Ordem aleatória"]], f.ordem)}
    <small class="ajuda">Define em que ordem os arquivos entram na fila. Subiu 400 vídeos e quer os mais novos primeiro? Escolha “Mais recentes primeiro”.</small>
    ${f.ordem === "aleatoria" ? `<button type="button" class="btn sm" data-acao="npSortear" ${bloqueado ? "disabled" : ""}>Sortear de novo</button>` : ""}</div>`;
  const repetir = `<div class="campo fila-bloco"><label for="npRepetir">Repetir a fila (loop)</label><div class="fila-linha">${sel("npRepetir", [[1, "Sem repetir"], [2, "2 voltas"], [3, "3 voltas"], [5, "5 voltas"]], f.repetir)}<button type="button" class="btn sm" data-acao="npRepetirFila" ${bloqueado || f.repetir < 2 || !np.itens.some((i) => !i.enviado) ? "disabled" : ""}>Repetir agora</button></div>
    <small class="ajuda">Acrescenta cópias dos mesmos arquivos ao fim da fila, respeitando o intervalo (até ${LIMITE_FILA} posts). Cada volta aparece na lista e dá para remover.</small></div>`;
  const cadencia = agendando ? `<div class="campo fila-bloco"><label for="npCadModo">Cadência</label>${sel("npCadModo", [["intervalo", "Intervalo fixo entre posts"], ["lote", "X posts a cada X horas"]], f.cadencia.modo)}
      ${f.cadencia.modo === "lote" ? `<div class="fila-duas">${numero("npCadQtd", "Posts por rodada", f.cadencia.quantidade, 1, 24, bloqueado)}${numero("npCadHoras", "A cada (horas)", f.cadencia.cadaHoras, 1, 72, bloqueado)}</div><small class="ajuda">${f.cadencia.quantidade} post${f.cadencia.quantidade === 1 ? "" : "s"} a cada ${f.cadencia.cadaHoras} h, espalhados dentro de cada rodada.</small>` : `<small class="ajuda">Usa o intervalo definido mais abaixo em “Intervalo entre as publicações”.</small>`}</div>
    ${chave("npAleat", "Tempo aleatório", "Sorteia os horários dentro de cada faixa, sem postar em fila certinha.", f.aleatorio.ativo, "", bloqueado)}
    ${f.aleatorio.ativo ? `<div class="fila-duas">${numero("npAleatMin", "Mínimo entre posts (min)", f.aleatorio.minMin, 1, 240, bloqueado)}<button type="button" class="btn sm" data-acao="npSortear" ${bloqueado ? "disabled" : ""}>Sortear de novo</button></div>` : ""}
    ${chave("npAquec", "Campanha de aquecimento", "Começa devagar: poucos vídeos bem espaçados antes da rotina normal.", f.aquecimento.ativo, "", bloqueado)}
    ${f.aquecimento.ativo ? `<div class="fila-duas">${numero("npAquecVideos", "Vídeos no aquecimento", f.aquecimento.videos, 1, 50, bloqueado)}${numero("npAquecHoras", "De (horas) em (horas)", f.aquecimento.cadaHoras, 1, 72, bloqueado)}</div><small class="ajuda">${f.aquecimento.videos} vídeos de ${f.aquecimento.cadaHoras} em ${f.aquecimento.cadaHoras} h; depois segue a cadência normal.</small>` : ""}` : `<p class="ajuda">Escolha “Agendar” para usar cadência, tempo aleatório e aquecimento.</p>`;
  const publico = `<div class="campo fila-bloco"><label for="npPublico">Público-alvo da publicação</label><div class="publico-seletor">${sel("npPublico", PUBLICOS.map(([c, n]) => [c, c ? `${bandeira(c)}  ${n}` : n]), np.publico || "")}</div>
    <small class="ajuda">Ajuda a conferir o idioma e o áudio. Quem decide a entrega é o Instagram; o Hydra Scale só avisa quando o conteúdo parece fora do público escolhido.</small></div>`;
  const pasta = `<div class="campo fila-bloco"><label for="npPasta">Modelo ou pasta</label><input id="npPasta" data-np-fila="1" list="npPastas" maxlength="60" value="${esc(np.pasta || "")}" placeholder="Ex.: Modelo Ana · Reels de novembro" ${bloqueado ? "disabled" : ""}><datalist id="npPastas">${pastas.map((p) => `<option value="${esc(p)}">`).join("")}</datalist>
    <small class="ajuda">Organiza os posts deste lote. Depois você filtra por pasta em Posts.</small></div>`;
  return `<section class="fila-secao" aria-label="Fila e cadência"><h3>Fila e cadência</h3>${ordem}${repetir}${cadencia}${publico}${pasta}</section>`;
}

// Lê os campos da fila do formulário para dentro de np.fila (devolve true se algo mudou).
export function lerFilaDoDom(np, doc = document) {
  const v = (id) => doc.getElementById(id), antes = JSON.stringify([np.fila, np.publico, np.pasta]);
  const atual = normalizarFila(np.fila);
  if (v("npOrdem")) atual.ordem = v("npOrdem").value;
  if (v("npRepetir")) atual.repetir = Number(v("npRepetir").value);
  if (v("npCadModo")) atual.cadencia.modo = v("npCadModo").value;
  if (v("npCadQtd")) atual.cadencia.quantidade = Number(v("npCadQtd").value);
  if (v("npCadHoras")) atual.cadencia.cadaHoras = Number(v("npCadHoras").value);
  if (v("npAleat")) atual.aleatorio.ativo = v("npAleat").checked;
  if (v("npAleatMin")) atual.aleatorio.minMin = Number(v("npAleatMin").value);
  if (v("npAquec")) atual.aquecimento.ativo = v("npAquec").checked;
  if (v("npAquecVideos")) atual.aquecimento.videos = Number(v("npAquecVideos").value);
  if (v("npAquecHoras")) atual.aquecimento.cadaHoras = Number(v("npAquecHoras").value);
  np.fila = normalizarFila({ ...atual, semente: np.fila?.semente });
  if (v("npPublico")) np.publico = v("npPublico").value;
  if (v("npPasta")) np.pasta = v("npPasta").value.trim().slice(0, 60);
  return antes !== JSON.stringify([np.fila, np.publico, np.pasta]);
}
