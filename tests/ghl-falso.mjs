// GoHighLevel de mentira (Social Planner) pros testes e pro teste de tela da linha GHL.
// Imita o que a conta real mostrou: "publicar agora" volta sem id, a lista não mostra o post original
// de um agendado (só a CÓPIA que nasce na hora de publicar, com parentPostId), estatísticas de 7 dias.
import http from "node:http";

export const TOKEN_OK = "pit-11111111-2222-3333-4444-555555555555";
export const TOKEN_RUIM = "pit-00000000-0000-0000-0000-000000000000";
export const TOKEN_SEM_ESCOPO = "pit-99999999-8888-7777-6666-555555555555";
export const LOC = "LocTeste1234567890ab";
export const USUARIO = "UsuarioAdmin12345678";
export const IG = `ig01_${LOC}_17841400000000001`;
export const TT = `tt01_${LOC}_000kmTesteTikTok_business`;
export const FB = `fb01_${LOC}_1000000000001`;

export function ghlFalso() {
  const chamadas = [];
  const posts = {};
  const estado = { ttVencido: false };
  let n = 0;
  const srv = http.createServer(async (req, res) => {
    const partes = [];
    for await (const p of req) partes.push(p);
    const bruto = Buffer.concat(partes);
    const tipo = String(req.headers["content-type"] || "");
    let corpo = null;
    try { corpo = bruto.length && tipo.includes("json") ? JSON.parse(bruto) : null; } catch {}
    const u = new URL(req.url, "http://x");
    chamadas.push({ metodo: req.method, caminho: u.pathname, busca: u.search, corpo, bytes: bruto.length, tipo, auth: req.headers.authorization, versao: req.headers.version, bruto: tipo.includes("multipart") ? bruto.toString("latin1").slice(0, 600) : null });
    const json = (s, d) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(d)); };
    const auth = req.headers.authorization || "";
    if (req.headers.version !== "2021-07-28") return json(400, { statusCode: 400, message: "Version header is required" });
    if (auth === `Bearer ${TOKEN_RUIM}` || ![TOKEN_OK, TOKEN_SEM_ESCOPO].some((t) => auth === `Bearer ${t}`)) return json(401, { statusCode: 401, message: "Invalid Private Integration token" });
    const semEscopo = auth === `Bearer ${TOKEN_SEM_ESCOPO}`;
    const sp = u.pathname.match(/^\/social-media-posting\/([^/]+)(\/.*)$/);
    if (sp && sp[1] !== LOC) return json(403, { statusCode: 403, message: "The token does not have access to this location" });
    const agora = Date.now();

    if (u.pathname === `/locations/${LOC}`) return json(200, { location: { id: LOC, name: "Clínica Teste", timezone: "America/Sao_Paulo" } });
    if (u.pathname.startsWith("/locations/")) return json(403, { statusCode: 403, message: "The token does not have access to this location" });
    if (u.pathname === "/users/") {
      if (semEscopo) return json(403, { statusCode: 403, message: "The token is not authorized for this scope." });
      return json(200, { users: [
        { id: "UsuarioOutro12345678", name: "Atendente", roles: { type: "account", role: "user" } },
        { id: USUARIO, name: "Dona da Clínica", roles: { type: "account", role: "admin" } },
      ] });
    }
    if (u.pathname === "/medias/upload-file" && req.method === "POST") {
      if (!tipo.includes("multipart/form-data")) return json(422, { message: "file is required" });
      const nome = (bruto.toString("latin1").match(/name="file"; filename="([^"]+)"/) || [])[1];
      if (!nome) return json(422, { message: "file is required" });
      return json(200, { fileId: `arq${++n}`, url: `https://storage.ghl.test/midia/${n}-${encodeURIComponent(nome)}` });
    }
    if (u.pathname === "/social-media-posting/statistics" && req.method === "POST") {
      const serie = [120, 340, 210, 500, 90, 430, 260];
      return json(200, { results: {
        dayRange: ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon"], grouping: "daily",
        totals: { posts: 4, likes: 150, followers: 9, impressions: 1950, comments: 20 },
        postPerformance: { posts: { instagram: [0, 1, 0, 2, 0, 1, 0] }, impressions: serie, likes: [10, 30, 20, 40, 5, 30, 15], comments: [1, 4, 2, 6, 1, 4, 2] },
        breakdowns: {
          posts: { total: 4, totalChange: "100.00", platforms: { instagram: { value: 4, change: "100.00" } } },
          impressions: { total: 1950, totalChange: "30.00", platforms: { instagram: { value: 1950, change: "30.00" } } },
          reach: { total: 1300, totalChange: "-35.00", platforms: { instagram: { value: 1300, change: "-35.00" } } },
          engagement: { instagram: { likes: 150, comments: 20, shares: 30, change: "25.00" } },
        },
        platformTotals: { followers: { instagram: { total: 9, series: [1, 2, 0, 3, 0, 2, 1] } } },
        demographics: {},
      } });
    }
    if (!sp) return json(404, { message: "rota falsa não existe" });
    const resto = sp[2];

    if (resto === "/accounts" && req.method === "GET") {
      if (semEscopo) return json(403, { statusCode: 403, message: "The token is not authorized for this scope." });
      const exp = new Date(agora + 50 * 864e5).toISOString();
      return json(200, { results: { accounts: [
        { id: IG, profileId: "perfilIg0000000001", platform: "instagram", type: "profile", name: "Clínica Teste", meta: { username: "clinica.teste", missingScopes: [] }, isExpired: false, expire: exp, active: true },
        { id: TT, profileId: "perfilTt0000000001", platform: "tiktok", type: "business", name: "clinica.tt", meta: {}, isExpired: estado.ttVencido, expire: exp, active: true },
        { id: FB, profileId: "perfilFb0000000001", platform: "facebook", type: "page", name: "Clínica Teste", meta: {}, isExpired: false, expire: exp, active: true },
      ], groups: [] } });
    }
    if (resto === "/posts" && req.method === "POST") {
      const falta = ["type", "accountIds", "userId"].filter((k) => !corpo?.[k] || (Array.isArray(corpo[k]) && !corpo[k].length));
      if (falta.length) return json(422, { statusCode: 422, message: falta.map((k) => `${k} should not be empty`) });
      if (String(corpo.summary || "").includes("#recusar")) return json(422, { statusCode: 422, message: "TikTok: video duration is too short" });
      const id = `post${String(++n).padStart(6, "0")}`;
      if (corpo.scheduleDate) {
        // agendado: o original fica "scheduled" e não aparece na lista
        posts[id] = { _id: id, ...corpo, status: "scheduled", createdAt: new Date(agora).toISOString(), pai: true };
        return json(201, { success: true, statusCode: 201, message: "Created Post", results: { post: { _id: id, status: "scheduled" } } });
      }
      // publicar agora: sai na hora, mas a resposta vem sem o id (igual à conta real)
      posts[id] = { _id: id, ...corpo, status: "published", createdAt: new Date(agora).toISOString(), publishedAt: new Date(agora).toISOString(), parentPostId: `grupo${id}`, previewLink: `https://www.instagram.com/p/AGORA${id}/` };
      return json(201, { success: true, statusCode: 201, message: "Created Post", results: { post: {} } });
    }
    if (resto === "/posts/list" && req.method === "POST") {
      const de = Date.parse(corpo?.fromDate), ate = Date.parse(corpo?.toDate);
      const lista = Object.values(posts).filter((p) => !p.pai).filter((p) => { const t = Date.parse(p.createdAt); return t >= de && t <= ate; })
        .filter((p) => corpo?.type === "published" ? p.status === "published" : true);
      return json(201, { success: true, results: { posts: lista.slice(0, Number(corpo?.limit) || 10).map(({ pai, ...p }) => p), count: lista.length } });
    }
    const mp = resto.match(/^\/posts\/([^/]+)$/);
    if (mp) {
      const p = posts[mp[1]];
      if (!p) return json(404, { statusCode: 404, message: "Post not found" });
      if (req.method === "GET") { const { pai, ...x } = p; return json(200, { success: true, results: { post: x } }); }
      if (req.method === "PUT") { Object.assign(p, corpo); return json(200, { success: true, results: { post: { _id: p._id, status: p.status } } }); }
      if (req.method === "DELETE") { delete posts[mp[1]]; return json(200, { success: true, message: "Deleted" }); }
    }
    return json(404, { message: "rota falsa não existe" });
  });

  // Faz o agendado "sair": a hora passa e o GHL cria a cópia publicada (ou com erro).
  function publicar(paiId, { falha = null } = {}) {
    const pai = posts[paiId];
    const quando = new Date(Date.now() - 5 * 60e3).toISOString();
    pai.scheduleDate = quando;
    const id = `copia${String(++n).padStart(6, "0")}`;
    posts[id] = { _id: id, parentPostId: paiId, accountIds: pai.accountIds, summary: pai.summary, media: pai.media, type: pai.instagramPostDetails?.type === "reel" ? "reel" : "post",
      status: falha ? "failed" : "published", error: falha || "", createdAt: quando, scheduleDate: quando, publishedAt: falha ? null : quando,
      previewLink: falha ? undefined : `https://www.instagram.com/reel/COPIA${id}/`, insights: { like: 12, comment: 3, share: 2 } };
    return id;
  }
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r({ srv, chamadas, posts, estado, publicar, base: `http://127.0.0.1:${srv.address().port}` })));
}
