import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { Estudio } from "../lib/estudio.mjs";
import { Zernio } from "../lib/zernio.mjs";
import { transmitirMidia } from "../lib/stream-midia.mjs";
import { participanteDe, numeroDisponivel } from "../lib/inbox.mjs";
import { vPublicacao } from "../public/js/publication-view.mjs";

const accountId = "6aef734a55cc9d9fa3456444";
const conta = { _id: accountId, platform: "instagram", username: "marca", isActive: true };
function motor(cli) {
  const e = new Estudio({ dados: "unused", conteudo: "unused" });
  e.config = async () => ({ chave: "fixture", linha: "zernio", contas: [conta] });
  e.cliente = () => cli;
  e.itens.listar = async () => [{ id: "local", titulo: "Não está na conta", zernio: {} }];
  return e;
}
async function servidor(t, handler) {
  const srv = http.createServer(handler);
  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  return `http://127.0.0.1:${srv.address().port}`;
}

test("DM usa ID da conta do provedor na lista, histórico e resposta; rejeita username", async () => {
  const chamadas = [];
  const e = motor({
    conversas: async (op) => { chamadas.push(op); return { conversas: [{ id: "721010464376417", participant: { name: "Ana", profilePictureUrl: "https://cdn.example/avatar.jpg" } }] }; },
    mensagensDaConversa: async (id, op) => { chamadas.push(op); return { mensagens: [{ id: "2", message: "Resposta", direction: "outgoing", timestamp: "2026-11-07T12:01:00Z" }, { id: "1", message: "Olá", direction: "incoming", timestamp: "2026-11-07T12:00:00Z" }] }; },
    responderDirect: async (...args) => chamadas.push(args),
  });
  const lista = await e.directConversas();
  assert.equal(lista.conversas[0].accountId, accountId);
  assert.equal(lista.conversas[0].participante.foto, "https://cdn.example/avatar.jpg");
  const historico = await e.directMensagens(lista.conversas[0].id, accountId, "instagram");
  assert.deepEqual(historico.mensagens.map((m) => m.id), ["1", "2"]);
  assert.equal(historico.mensagens[1].meu, true);
  await e.responderDirect(lista.conversas[0].id, accountId, "Teste local");
  assert.equal(chamadas.at(-1)[1], accountId);
  const total = chamadas.length;
  await assert.rejects(e.directMensagens("123", "marca", "instagram"), /Conta não encontrada/);
  await assert.rejects(e.responderDirect("123", "outra-conta", "Teste"), /Conta não encontrada/);
  assert.equal(chamadas.length, total);
});

test("feed contém somente posts do endpoint da conta e distingue métricas ausentes de zero", async () => {
  const e = motor({
    postsPublicados: async (op) => { assert.equal(op.accountId, accountId); return { posts: [{ id: "123", mediaType: "VIDEO", message: "Real", likeCount: 0, permalink: "https://instagram.com/reel/real" }] }; },
    numeros: async (op) => { assert.equal(op.accountId, accountId); return { posts: [{ platformPostId: "123", analytics: { views: 98 } }] }; },
  });
  const f = await e.feedPublicado();
  assert.deepEqual(f.posts.map((p) => p.id), ["123"]);
  assert.equal(f.posts[0].accountId, accountId);
  assert.equal(f.posts[0].tipoMidia, "video");
  assert.equal(f.posts[0].n.curtidas, 0);
  assert.equal(f.posts[0].n.views, 98);
  assert.equal(f.posts[0].n.salvos, null);
  assert.equal(numeroDisponivel(undefined, null), null);
  assert.equal(participanteDe({ participantProfilePicture: "https://cdn.example/a.jpg" }).foto, "https://cdn.example/a.jpg");
});

test("feed inclui fotos e carrosséis paginados e ignora o historico de publicações externas sem duplicar", async () => {
  const chamadas = [];
  const e = motor({
    postsPublicados: async (op) => {
      chamadas.push(op.pagina || 1);
      return op.pagina === 2
        ? { temMais: false, posts: [{ id:"c1", mediaType:"CAROUSEL_ALBUM", message:"Carrossel", mediaItems:[{type:"IMAGE",url:"https://cdn.example/1.jpg"},{type:"IMAGE",url:"https://cdn.example/2.jpg"}] }] }
        : { temMais: true, posts: [{ id:"f1", mediaType:"IMAGE", message:"Foto", mediaUrl:"https://cdn.example/foto.jpg" }] };
    },
    sincronizarPublicacoes: async () => ({ posts:[{ platformPostId:"v1", mediaType:"VIDEO", content:"Reel sincronizado", thumbnailUrl:"https://cdn.example/capa.jpg", publishedAt:"2026-11-07T10:00:00Z" }, { platformPostId:"f1", content:"Foto duplicada" }] }),
    numeros: async () => ({ posts:[] }),
  });
  const f = await e.feedPublicado();
  assert.deepEqual(chamadas,[1,2]);
  assert.equal(f.posts.length,2);
  assert.equal(f.posts.find(p=>p.id==="c1").tipo,"carrossel");
  assert.equal(f.posts.find(p=>p.id==="c1").midias.length,2);
  assert.equal(f.posts.find(p=>p.id==="f1").tipo,"foto");
  assert.equal(f.posts.find(p=>p.id==="v1"), undefined, "historical sync must not restore posts absent from the live account");
});

test("cliente pede últimas mensagens e usa attachmentUrl no envio", async (t) => {
  let corpo;
  const base = await servidor(t, async (req, res) => {
    const u = new URL(req.url, "http://fixture");
    assert.equal(u.pathname, "/v1/inbox/conversations/123/messages");
    if (req.method === "GET") {
      assert.equal(u.searchParams.get("accountId"), accountId);
      assert.equal(u.searchParams.get("sortOrder"), "desc");
      res.end(JSON.stringify({ data: [{ id: "1", message: "Texto" }], pagination: { nextCursor: "pagina2" } }));
    } else {
      const partes = []; for await (const p of req) partes.push(p);
      corpo = JSON.parse(Buffer.concat(partes).toString());
      res.end('{"success":true}');
    }
  });
  const z = new Zernio("fixture", base);
  const m = await z.mensagensDaConversa("123", { accountId });
  assert.equal(m.cursor, "pagina2");
  assert.equal(m.mensagens.length, 1);
  await z.responderDirect("123", accountId, "Olá", "https://cdn.example/imagem.jpg");
  assert.deepEqual(corpo, { accountId, message: "Olá", attachmentUrl: "https://cdn.example/imagem.jpg", attachmentType: "image" });
});

test("proxy transmite bytes de vídeo e preserva Range/206 para reprodução e busca", async (t) => {
  const origem = await servidor(t, (req, res) => {
    assert.equal(req.headers.range, "bytes=2-5");
    res.writeHead(206, { "Content-Type": "video/mp4", "Content-Length": "4", "Content-Range": "bytes 2-5/10", "Accept-Ranges": "bytes" });
    res.end(Buffer.from([2, 3, 4, 5]));
  });
  const proxy = await servidor(t, (req, res) => transmitirMidia(req, res, origem, { validarUrl: (u) => new URL(u) })); // servidor local de teste: pula a checagem anti-SSRF
  const r = await fetch(proxy, { headers: { Range: "bytes=2-5" } });
  assert.equal(r.status, 206);
  assert.equal(r.headers.get("content-range"), "bytes 2-5/10");
  assert.equal(r.headers.get("content-type"), "video/mp4");
  assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [2, 3, 4, 5]);
});

test("nova publicação bloqueia conta desconectada e permite lote pronto sem repetir enviados", () => {
  const np = { modo: "agora", redes: { instagram: true }, itens: [{ nome: "foto.jpg", tipoMidia: "imagem", urlLocal: "blob:fixture", legenda: "" }], legendaUnica: "", espacamento: { valor: 30, unidade: "minutos" } };
  const contas = [{ id: accountId, rede: "instagram", usuario: "marca", ativa: true }];
  const esc = (s) => String(s ?? "");
  assert.match(vPublicacao(np, [], esc), /data-acao="npPublicar" disabled/);
  assert.doesNotMatch(vPublicacao(np, contas, esc), /data-acao="npPublicar" disabled/);
  np.itens[0].enviado = true;
  assert.match(vPublicacao(np, contas, esc), /data-acao="npPublicar" disabled/);
  np.itens[0].enviado = false; np.modo = "agendar";
  assert.match(vPublicacao(np, contas, esc), /data-acao="npPublicar" disabled/);
});

test("envio de DM não repete POST automaticamente após resposta 500", async (t) => {
  let chamadas = 0;
  const base = await servidor(t, (req, res) => { chamadas++; res.writeHead(500); res.end('{"error":"incerto"}'); });
  const z = new Zernio("fixture", base);
  await assert.rejects(z.responderDirect("123", accountId, "Não repetir"));
  assert.equal(chamadas, 1);
});
