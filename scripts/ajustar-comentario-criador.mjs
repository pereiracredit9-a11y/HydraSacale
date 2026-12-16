// O travessão entre "1×" e "5×" fazia o auditor de codificação achar mojibake
// (ele tenta recuperar Latin-1 e "–" vira letra hebraica). Troca por "a".
import fs from "node:fs";

const arq = "C:/Users/devzxx/Documents/SEUESTUDIO-novo/public/css/criador.css";
const t = fs.readFileSync(arq, "utf8");
const antes = "/* Campo livre de janelas: fica ao lado dos atalhos 1×–5×. */";
const depois = "/* Campo livre de janelas: fica ao lado dos atalhos 1× a 5×. */";
if (!t.includes(antes)) { console.log("linha do comentário não encontrada"); process.exit(1); }
fs.writeFileSync(arq, t.replace(antes, depois), "utf8");
console.log("comentário ajustado");
