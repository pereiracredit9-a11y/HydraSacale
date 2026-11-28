// Um pedido com "%" malformado no caminho (ex.: /midia/%E0%A4%A) ou com Host inválido derrubava o
// servidor local inteiro (URIError fora do try, sem handler). Qualquer site aberto no navegador
// conseguia isso com um <img src="http://127.0.0.1:4747/%E0">. Agora vira 400 e o servidor segue no ar.
import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { iniciar } from "../server.mjs";

const cru = (porta, linhas) => new Promise((ok) => {
  const s = net.connect(porta, "127.0.0.1", () => s.write(linhas.join("\r\n") + "\r\n\r\n"));
  let dados = ""; s.on("data", (c) => { dados += c; }); s.on("close", () => ok(dados)); s.on("error", () => ok(dados)); s.setTimeout(5000, () => s.destroy());
});

test("caminho com % malformado ou Host inválido responde 400 sem derrubar o servidor", async (t) => {
  const { srv, porta } = await iniciar(0);
  t.after(() => new Promise((resolve) => srv.close(resolve)));
  for (const caminho of ["/midia/%E0%A4%A", "/%", "/api/%zz"]) {
    const r = await cru(porta, [`GET ${caminho} HTTP/1.1`, "Host: 127.0.0.1", "Connection: close"]);
    assert.match(r, /^HTTP\/1\.1 400 /, caminho);
  }
  const r = await cru(porta, ["GET /midia/a/b.jpg HTTP/1.1", "Host: a b", "Connection: close"]);
  assert.match(r, /^HTTP\/1\.1 400 /);
  const vivo = await fetch(`http://127.0.0.1:${porta}/api/status`);
  assert.ok([200, 503].includes(vivo.status));
});
