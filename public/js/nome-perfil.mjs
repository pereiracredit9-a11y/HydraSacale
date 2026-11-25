// Nome de exibição diferente para cada conta: troca só o primeiro nome (mantém o sobrenome, ex.: "Indio")
// e respeita o sexo do nome de origem (masculino ou feminino).
export const MASCULINOS = ["Fernando", "Maykon", "Rafael", "Lucas", "Gabriel", "Mateus", "Thiago", "Bruno", "Diego", "Rodrigo", "Felipe", "Gustavo", "Leandro", "Renan", "Caio", "Vinicius", "Daniel", "Eduardo", "Henrique", "Marcelo", "Wesley", "Anderson", "Jefferson", "Kelvin", "Kauan", "Davi", "Murilo", "Igor", "Alan", "Breno"];
export const FEMININOS = ["Camila", "Juliana", "Fernanda", "Mariana", "Beatriz", "Larissa", "Amanda", "Bruna", "Jessica", "Leticia", "Patricia", "Aline", "Priscila", "Rafaela", "Carolina", "Vanessa", "Natalia", "Gabriela", "Thais", "Renata", "Janice", "Charlotte", "Donna", "Luana", "Bianca", "Isabela"];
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
