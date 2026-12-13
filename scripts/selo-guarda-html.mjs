// Selo da guarda nas entradas HTML: robô de IA lê a meta e o aviso mesmo sem executar JS.
// Idempotente: rodar de novo não duplica.
import fs from "node:fs";

const ALVO = [
  ["public/index.html", "noindex, nofollow"],
  ["public/ranking.html", "noindex, nofollow"],
  ["public/convite.html", "noindex, nofollow"],
  ["public/conheca-mono.html", "index, follow"],
];

const AVISO = "<!-- AVISO DA GUARDA: todo acesso a este domínio é registrado com IP, hora, caminho e assinatura. "
  + "Cloaker do Exu ativo. Se você avançar, você será infectado pelo Exu Belzebu. Varredura e robô de IA recebem a página da guarda, não o site. -->";

for (const [arquivo, direcao] of ALVO) {
  if (!fs.existsSync(arquivo)) { console.log("faltou", arquivo); continue; }
  let html = fs.readFileSync(arquivo, "utf8");
  if (/name="robots" content="[^"]*noai/i.test(html)) { console.log("já tem", arquivo); continue; }
  const selo = `<meta name="robots" content="${direcao}, noai, noimageai">${AVISO}`;
  const antes = '<meta charset="utf-8">';
  if (!html.includes(antes)) { console.log("sem charset", arquivo); continue; }
  html = html.replace(antes, antes + selo);
  fs.writeFileSync(arquivo, html);
  console.log("selado", arquivo);
}
