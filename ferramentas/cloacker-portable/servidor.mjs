// Ponte do Cloacker — roda na máquina da pessoa e atende o site do Estúdio.
// A pessoa deixa esta janela aberta e usa a aba Cloacker normalmente no site:
// o navegador manda o arquivo para cá (127.0.0.1), o FFmpeg do pacote processa
// e o download volta pelo navegador. Nada sobe para a nuvem.
//
// Também serve a interface própria em http://127.0.0.1:8790 para quem quiser
// usar sem o site.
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
const VERSAO = "1.0.0";
const PORTA_PADRAO = Number(process.env.PORTA) || 8790;

process.env.ESTUDIO_PASTA = process.env.ESTUDIO_PASTA || RAIZ;
process.env.CLOACKER_CREDITOS = process.env.CLOACKER_CREDITOS || "100000";

const cloacker = new Cloacker(path.join(RAIZ, "dados"));

// Só o Estúdio (e a própria página local) pode falar com esta ponte.
function origemPermitida(origem) {
  if (!origem) return true; // mesma página / cliente local sem Origin
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origem)
    || /^https:\/\/([a-z0-9-]+\.)?hydrascale\.(com\.br|vercel\.app)$/.test(origem);
}

function cabecalhosCors(req) {
  const origem = req.headers.origin;
  const base = {
    "Cache-Control": "no-store",
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, x-estudio",
    "Access-Control-Max-Age": "600",
  };
  if (origem && origemPermitida(origem)) {
    base["Access-Control-Allow-Origin"] = origem;
    base["Access-Control-Allow-Credentials"] = "false";
    // Chrome exige isso para um site público chamar 127.0.0.1 (Private Network Access).
    base["Access-Control-Allow-Private-Network"] = "true";
  }
  return base;
}

function responder(res, status, dados, req) {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, { ...cabecalhosCors(req), "Content-Type": "application/json; charset=utf-8" });
  res.end(corpo);
}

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

async function servirArquivo(req, res, arquivo) {
  let st;
  try { st = await fs.stat(arquivo); } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Arquivo não encontrado.");
  }
  res.writeHead(200, { "Content-Type": mimeDe(arquivo), "Content-Length": st.size, "Cache-Control": "no-cache", ...cabecalhosCors(req) });
  createReadStream(arquivo).pipe(res);
}

async function tratar(req, res) {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  const seg = url.pathname.split("/").filter(Boolean);
  const m = req.method || "GET";

  if (m === "OPTIONS") {
    res.writeHead(204, cabecalhosCors(req));
    return res.end();
  }

  if (seg[0] === "api" && seg[1] === "cloacker") {
    if (!origemPermitida(req.headers.origin)) {
      return responder(res, 403, { erro: "Origem não autorizada." }, req);
    }
    try {
      // conferência usada pela aba do site para saber se a ponte está no ar
      if (m === "GET" && seg[2] === "ponte") return responder(res, 200, { ok: true, versao: VERSAO, maquina: process.platform }, req);
      if (m === "GET" && seg[2] === "painel") return responder(res, 200, await cloacker.painel(DONO), req);
      if (m === "POST" && seg[2] === "arquivo") return responder(res, 200, await cloacker.criarArquivo(DONO, req, { nome: url.searchParams.get("nome") || "arquivo" }), req);
      if (m === "POST" && seg[2] === "jobs") {
        const corpo = JSON.parse((await lerCorpo(req, 512 * 1024)).toString("utf8") || "{}");
        return responder(res, 200, await cloacker.criarJob(DONO, corpo), req);
      }
      if (m === "GET" && seg[2] === "jobs" && seg[3]) return responder(res, 200, await cloacker.status(DONO, seg[3]), req);
      if (m === "GET" && seg[2] === "download" && seg[3]) {
        const alvo = await cloacker.arquivoSaida(DONO, seg[3]);
        const st = await fs.stat(alvo.arquivo);
        res.writeHead(200, {
          ...cabecalhosCors(req),
          "Content-Type": alvo.mime, "Content-Length": st.size,
          "Content-Disposition": `attachment; filename="${encodeURIComponent(alvo.nome)}"`,
          "Access-Control-Expose-Headers": "Content-Disposition",
        });
        return createReadStream(alvo.arquivo).pipe(res);
      }
      if (m === "DELETE" && seg[2] === "jobs" && seg[3]) return responder(res, 200, await cloacker.excluir(DONO, seg[3]), req);
      return responder(res, 404, { erro: "Rota não encontrada." }, req);
    } catch (e) {
      console.error("[cloacker]", e.message);
      return responder(res, e.status || 500, { erro: e.status ? e.message : "Não foi possível concluir. Veja a janela do Cloacker.", codigo: e.codigo || "CLOACKER" }, req);
    }
  }

  if (seg.length === 0) return servirArquivo(req, res, path.join(PUBLICO, "index.html"));
  const alvo = path.join(PUBLICO, ...seg.map((s) => s.replace(/\.\./g, "")));
  return servirArquivo(req, res, alvo);
}

function abrirNavegador(endereco) {
  const comando = process.platform === "win32" ? ["cmd", ["/c", "start", "", endereco]]
    : process.platform === "darwin" ? ["open", [endereco]]
    : ["xdg-open", [endereco]];
  try { spawn(comando[0], comando[1], { detached: true, stdio: "ignore" }).unref(); } catch {}
}

let porta = PORTA_PADRAO;
let servidor;

function subir() {
  servidor = http.createServer((req, res) => {
    tratar(req, res).catch((e) => {
      console.error(e);
      if (!res.headersSent) responder(res, 500, { erro: "Falha interna." }, req);
    });
  });
  servidor.on("error", (e) => {
    if (e.code === "EADDRINUSE" && porta < PORTA_PADRAO + 8) {
      console.log(`Porta ${porta} ocupada, tentando ${porta + 1}…`);
      porta += 1;
      subir();
      return;
    }
    console.error("Não foi possível abrir a porta:", e.message);
    process.exit(1);
  });
  servidor.listen(porta, "127.0.0.1", () => {
    const endereco = `http://127.0.0.1:${porta}`;
    console.log("");
    console.log("  Cloacker conectado.");
    console.log("  Deixe esta janela aberta e use a aba Cloacker no site.");
    console.log("  Uso direto: " + endereco);
    if (porta !== PORTA_PADRAO) console.log("  Atenção: a aba do site procura a porta " + PORTA_PADRAO + ".");
    console.log("");
    if (process.env.CLOACKER_SEM_NAVEGADOR !== "1") abrirNavegador(endereco);
  });
}

subir();
