// Cloacker portátil — roda na máquina da pessoa, sem conta, sem internet.
// Reusa o mesmo motor do Estúdio (lib/cloacker.mjs) e o mesmo FFmpeg do pacote.
import http from "node:http";
import path from "node:path";
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { Cloacker } from "./lib/cloacker.mjs";
import { mimeDe } from "./lib/util.mjs";

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUBLICO = path.join(RAIZ, "public");
const DONO = "local";

process.env.ESTUDIO_PASTA = process.env.ESTUDIO_PASTA || RAIZ;
process.env.CLOACKER_CREDITOS = process.env.CLOACKER_CREDITOS || "99999";

const cloacker = new Cloacker(path.join(RAIZ, "dados"));

const json = (res, status, dados) => {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" });
  res.end(corpo);
};

async function lerCorpo(req, limite = 400 * 1024 * 1024) {
  const partes = [];
  let total = 0;
  for await (const p of req) {
    total += p.length;
    if (total > limite) throw Object.assign(Error("Arquivo acima de 400 MB."), { status: 413 });
    partes.push(p);
  }
  return Buffer.concat(partes);
}

async function servirArquivo(res, arquivo) {
  try {
    const st = await fs.stat(arquivo);
    res.writeHead(200, { "Content-Type": mimeDe(arquivo), "Content-Length": st.size, "Cache-Control": "no-cache" });
    createReadStream(arquivo).pipe(res);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Arquivo não encontrado.");
  }
}

async function tratar(req, res) {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  const seg = url.pathname.split("/").filter(Boolean);
  const m = req.method || "GET";

  if (seg[0] === "api" && seg[1] === "cloacker") {
    try {
      if (m === "GET" && seg[2] === "painel") return json(res, 200, await cloacker.painel(DONO));
      if (m === "POST" && seg[2] === "arquivo") return json(res, 200, await cloacker.criarArquivo(DONO, req, { nome: url.searchParams.get("nome") || "arquivo" }));
      if (m === "POST" && seg[2] === "jobs") {
        const corpo = JSON.parse((await lerCorpo(req, 512 * 1024)).toString("utf8") || "{}");
        return json(res, 200, await cloacker.criarJob(DONO, corpo));
      }
      if (m === "GET" && seg[2] === "jobs" && seg[3]) return json(res, 200, await cloacker.status(DONO, seg[3]));
      if (m === "GET" && seg[2] === "download" && seg[3]) {
        const alvo = await cloacker.arquivoSaida(DONO, seg[3]);
        const st = await fs.stat(alvo.arquivo);
        res.writeHead(200, {
          "Content-Type": alvo.mime, "Content-Length": st.size,
          "Content-Disposition": `attachment; filename="${encodeURIComponent(alvo.nome)}"`,
          "Cache-Control": "no-store",
        });
        return createReadStream(alvo.arquivo).pipe(res);
      }
      if (m === "DELETE" && seg[2] === "jobs" && seg[3]) return json(res, 200, await cloacker.excluir(DONO, seg[3]));
      return json(res, 404, { erro: "Rota não encontrada." });
    } catch (e) {
      return json(res, e.status || 500, { erro: e.status ? e.message : "Não foi possível concluir. Veja o console para detalhes.", codigo: e.codigo || "CLOACKER" });
    }
  }

  if (seg.length === 0) return servirArquivo(res, path.join(PUBLICO, "index.html"));
  const alvo = path.join(PUBLICO, ...seg.map((s) => s.replace(/\.\./g, "")));
  return servirArquivo(res, alvo);
}

function abrirNavegador(endereco) {
  const comando = process.platform === "win32" ? ["cmd", ["/c", "start", "", endereco]]
    : process.platform === "darwin" ? ["open", [endereco]]
    : ["xdg-open", [endereco]];
  try { spawn(comando[0], comando[1], { detached: true, stdio: "ignore" }).unref(); } catch {}
}

const inicio = Number(process.env.PORTA) || 8790;
let porta = inicio;
let servidor;

function subir() {
  servidor = http.createServer((req, res) => {
    tratar(req, res).catch((e) => {
      console.error(e);
      if (!res.headersSent) json(res, 500, { erro: "Falha interna." });
    });
  });
  servidor.on("error", (e) => {
    if (e.code === "EADDRINUSE" && porta < inicio + 8) { porta += 1; subir(); return; }
    console.error("Não foi possível abrir a porta:", e.message);
    process.exit(1);
  });
  servidor.listen(porta, "127.0.0.1", () => {
    const endereco = `http://127.0.0.1:${porta}`;
    console.log("");
    console.log("  Cloacker aberto em " + endereco);
    console.log("  Deixe esta janela aberta enquanto usa. Feche para encerrar.");
    console.log("");
    if (process.env.CLOACKER_SEM_NAVEGADOR !== "1") abrirNavegador(endereco);
  });
}

subir();
