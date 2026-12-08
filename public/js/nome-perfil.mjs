// Nome de exibição diferente para cada conta: troca só o primeiro nome (mantém o sobrenome, ex.: "Indio")
// e respeita o sexo do nome de origem (masculino ou feminino).
export const MASCULINOS = ["Fernando", "Maykon", "Rafael", "Lucas", "Gabriel", "Mateus", "Thiago", "Bruno", "Diego", "Rodrigo", "Felipe", "Gustavo", "Leandro", "Renan", "Caio", "Vinicius", "Daniel", "Eduardo", "Henrique", "Marcelo", "Wesley", "Anderson", "Jefferson", "Kelvin", "Kauan", "Davi", "Murilo", "Igor", "Alan", "Breno",
  "Jorge", "Marcos", "Jonas", "Pedro", "Joao", "Paulo", "Andre", "Ricardo", "Fabio", "Leonardo", "Samuel", "Vitor", "Arthur", "Heitor", "Otavio", "Julio", "Sergio", "Roberto", "Miguel", "Enzo"];
export const FEMININOS = ["Camila", "Juliana", "Fernanda", "Mariana", "Beatriz", "Larissa", "Amanda", "Bruna", "Jessica", "Leticia", "Patricia", "Aline", "Priscila", "Rafaela", "Carolina", "Vanessa", "Natalia", "Gabriela", "Thais", "Renata", "Janice", "Charlotte", "Donna", "Luana", "Bianca", "Isabela",
  "Ana", "Julia", "Laura", "Sofia", "Helena", "Alice", "Manuela", "Giovana", "Raquel", "Tatiane", "Daniela", "Simone", "Monique", "Debora", "Yasmin", "Lorena", "Valentina", "Clara", "Marina", "Paula", "Sabrina", "Vitoria", "Livia", "Elisa"];
const sem = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const EXCECOES_M = new Set(["luca", "joshua", "mica", "jonata", "elias", "nicolas", "lucas", "tomas"]);

export function sexoDoNome(primeiro) {
  const n = sem(primeiro);
  if (FEMININOS.some((x) => sem(x) === n)) return "f";
  if (MASCULINOS.some((x) => sem(x) === n)) return "m";
  return n.endsWith("a") && !EXCECOES_M.has(n) ? "f" : "m";
}

// Separa "Kauan Indio" / "KauanIndio" em primeiro nome e resto. Sem espaço nem maiúscula no meio, procura um nome conhecido no começo.
export function separarNome(nome) {
  const t = String(nome || "").replace(/\s+/g, " ").trim();
  if (!t) return { primeiro: "", resto: "" };
  const i = t.indexOf(" ");
  if (i > 0) return { primeiro: t.slice(0, i), resto: t.slice(i + 1) };
  const m = t.match(/^(\p{Lu}\p{Ll}+)(\p{Lu}.*)$/u);
  if (m) return { primeiro: m[1], resto: m[2] };
  const baixo = sem(t), achado = [...MASCULINOS, ...FEMININOS].filter((x) => baixo.startsWith(sem(x)) && baixo.length > x.length).sort((a, b) => b.length - a.length)[0];
  return achado ? { primeiro: t.slice(0, achado.length), resto: t.slice(achado.length) } : { primeiro: t, resto: "" };
}

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// `usados` é um Set do lote: garante que duas contas não recebam o mesmo nome. `chave` identifica a conta de destino.
export function nomeDiferente(nomeOrigem, chave, usados = new Set()) {
  const { primeiro, resto } = separarNome(nomeOrigem);
  if (!primeiro) return "";
  const lista = (sexoDoNome(primeiro) === "f" ? FEMININOS : MASCULINOS).filter((x) => sem(x) !== sem(primeiro));
  const inicio = hash(sem(nomeOrigem) + "|" + chave) % lista.length;
  for (let k = 0; k < lista.length; k++) {
    const escolhido = lista[(inicio + k) % lista.length], final = resto ? escolhido + " " + resto : escolhido;
    if (!usados.has(sem(final))) { usados.add(sem(final)); return final; }
  }
  const n = usados.size + 1, base = lista[inicio], final = resto ? base + " " + resto : base;   // lista esgotada: acrescenta um número discreto
  usados.add(sem(final + n)); return final + " " + n;
}

export const LIMITE_BIO = 150;
const SEPARADOR = /^\s*(?:[-–—_=*~#.•]\s*){3,}$/;                        // linha só com ---, ===, ***, ...
const NUMERACAO = /^\s*(?:(?:bio|varia[cç][aã]o|op[cç][aã]o)\s*\d{1,3}\s*[:.)\-–—]?|\d{1,3}\s*[.)\-–—:]|\(\d{1,3}\))\s*/i;   // "1.", "2)", "(3)", "Bio 4:"

// Recebe tudo o que a pessoa colou e devolve a lista de bios limpa, sem repetidas.
// Blocos separados por linha em branco ou por "---" viram uma bio cada (a bio pode ter várias linhas).
// Sem esses separadores: se as linhas forem numeradas, cada número abre uma bio; senão, cada linha é uma bio.
export function organizarBios(texto) {
  const linhas = String(texto || "").replace(/\r\n?/g, "\n").split("\n");
  const temBloco = linhas.some((l, i) => (SEPARADOR.test(l) || (!l.trim() && i > 0)) && linhas.slice(0, i).some((x) => x.trim()) && linhas.slice(i + 1).some((x) => x.trim()));
  const numeradas = linhas.filter((l) => NUMERACAO.test(l) && l.replace(NUMERACAO, "").trim());
  let blocos = [];
  if (temBloco) {
    let atual = [];
    for (const l of linhas) { if (!l.trim() || SEPARADOR.test(l)) { if (atual.length) blocos.push(atual); atual = []; } else atual.push(l); }
    if (atual.length) blocos.push(atual);
  } else if (numeradas.length >= 2) {
    for (const l of linhas) { if (!l.trim()) continue; if (NUMERACAO.test(l) || !blocos.length) blocos.push([l]); else blocos.at(-1).push(l); }
  } else blocos = linhas.filter((l) => l.trim()).map((l) => [l]);
  const vistas = new Set(), bios = [];
  for (const b of blocos) {
    const bio = b.map((l, i) => (i === 0 ? l.replace(NUMERACAO, "") : l).replace(/[ \t]+/g, " ").trim()).filter(Boolean).join("\n").trim().replace(/^["“”']+|["“”']+$/g, "").trim();
    if (!bio || vistas.has(sem(bio))) continue;
    vistas.add(sem(bio)); bios.push(bio);
  }
  return bios;
}

// Nome e bio de cada conta, na ordem das contas. Mesmo resultado sempre para a mesma lista (prévia = execução).
// Bio repetida ganha um enfeite próprio de cada conta: duas contas com o mesmo texto de bio é um dos
// sinais mais fáceis de ligar um perfil no outro.
const ENFEITES_BIO = ["✨", "🔥", "💰", "🎯", "🚀", "💥", "📌", "👑"];
export function variacoesPorConta(contas, { nome = "", bio = "", variarNome = false, variarBio = false, bios = [] } = {}) {
  const usados = new Set(), vistas = new Set(), lista = variarBio ? bios.filter(Boolean) : [];
  return contas.map((conta, i) => {
    let texto = lista.length ? lista[i % lista.length] : bio, repetida = false, unica = true;
    if (texto && variarBio && vistas.has(sem(texto))) {
      repetida = true;
      for (let n = 0; n < ENFEITES_BIO.length; n++) {
        const enfeite = ENFEITES_BIO[(i + n) % ENFEITES_BIO.length];
        let tentativa = "";
        if ((enfeite + " " + texto).length <= LIMITE_BIO) tentativa = enfeite + " " + texto;
        else if ((texto + " " + enfeite).length <= LIMITE_BIO) tentativa = texto + " " + enfeite;
        if (tentativa && !vistas.has(sem(tentativa)) && sem(tentativa) !== sem(texto)) { texto = tentativa; unica = true; break; }
        unica = false;
      }
    }
    if (texto) vistas.add(sem(texto));
    return {
      conta,
      nome: variarNome && nome ? nomeDiferente(nome, conta, usados) : nome,
      bio: texto,
      bioNumero: lista.length ? (i % lista.length) + 1 : 0,
      bioRepetida: repetida,
      bioUnica: unica,
    };
  });
}
