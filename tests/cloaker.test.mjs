import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync} from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  classificar, criarToken, tokenValido, lerCookies, paginaSegura, paginaVerificacao,
  normalizarCloaker, redeDoIp, COOKIE, sinaisDeEntrada, cookieTokenBio, COOKIE_BIO,
  previaSocial, paginaPreviaSocial,
} from "../lib/cloaker.mjs";
import { normalizarLinks } from "../lib/bio-redirect-links.mjs";
import { criarRedirecionador } from "../lib/bio-redirect.mjs";
import { BioPriv } from "../lib/bio-priv.mjs";
import { vRedirecionador } from "../public/js/bio-redirect-view.mjs";

const CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const INSTAGRAM_APP = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36 Instagram 320.0.0.42.101 Android (34/14; 480dpi; 1344x2992; Google; Pixel 8; husky; en_US; 54671234567)";
const FACEBOOK_BOT = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";
const IG_PREVIEW = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 320.0.0.42.101 (like FacebookExternalHit/1.1)";

// O que um Chrome de verdade manda ao abrir uma página. É o mínimo que o cloaker
// passou a exigir: UA sozinho qualquer robô copia.
const CAB_CHROME = {
  "user-agent": CHROME,
  "accept-language": "pt-BR,pt;q=0.9,en;q=0.8",
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "accept-encoding": "gzip, deflate, br, zstd",
  "sec-ch-ua": '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
  "sec-ch-ua-mobile": "?1",
  "sec-fetch-mode": "navigate",
  "sec-fetch-dest": "document",
  "x-forwarded-proto": "https",
};
// Navegador interno do Instagram: Chrome sem client hints, como o app entrega.
const CAB_INSTAGRAM_APP = { ...CAB_CHROME, "user-agent": INSTAGRAM_APP };
delete CAB_INSTAGRAM_APP["sec-ch-ua"];

// Sinais que o JavaScript da verificação mede: sem webdriver, 2 idiomas, 5 plugins,
// 8 núcleos e 900ms na página.
const sinaisOk = () => Buffer.from(JSON.stringify({ w: 0, l: 2, p: 5, h: 8, m: 900 })).toString("base64url");

test("robôs de verdade são identificados; o navegador do Instagram não é", () => {
  assert.equal(classificar({ ua: FACEBOOK_BOT }).bot, true);
  assert.equal(classificar({ ua: FACEBOOK_BOT }).rede, "meta");
  assert.equal(classificar({ ua: IG_PREVIEW }).bot, true, "prévia do Instagram traz 'like FacebookExternalHit'");
  assert.equal(classificar({ ua: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" }).bot, true);
  assert.equal(classificar({ ua: "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)" }).bot, true);
  assert.equal(classificar({ ua: "curl/8.4.0" }).bot, true);
  assert.equal(classificar({ ua: "" }).bot, true);
  assert.equal(classificar({ ua: INSTAGRAM_APP, cabecalhos: CAB_INSTAGRAM_APP }).bot, false, "navegador interno do Instagram é gente");
  assert.equal(classificar({ ua: CHROME, cabecalhos: CAB_CHROME }).bot, false);
  // UA de Chrome copiado sem os cabeçalhos que o navegador sempre manda.
  assert.equal(classificar({ ua: CHROME, cabecalhos: { "user-agent": CHROME } }).bot, true, "UA copiado não basta");
  assert.equal(classificar({ ua: CHROME, cabecalhos: { ...CAB_CHROME, accept: "*/*" } }).bot, true, "Accept de biblioteca");
  assert.equal(classificar({ ua: CHROME, cabecalhos: { ...CAB_CHROME, "accept-encoding": "" } }).bot, true, "sem compressão");
  assert.equal(classificar({ ua: CHROME, cabecalhos: { ...CAB_CHROME, "sec-ch-ua": "" } }).bot, true, "Chrome https sem client hints");
  assert.equal(classificar({ ua: CHROME, cabecalhos: { ...CAB_CHROME, "sec-fetch-mode": "cors" } }).bot, true, "pré-busca por fetch");
  assert.equal(classificar({ ua: CHROME, cabecalhos: CAB_CHROME, metodo: "POST" }).bot, true, "método de robô");
});


test("faixas de rastreio batem por IP mesmo com user-agent de navegador", () => {
  assert.equal(redeDoIp("57.141.12.4"), "meta");
  assert.equal(redeDoIp("66.249.66.1"), "google");
  assert.equal(redeDoIp("40.77.167.30"), "bing");
  assert.equal(redeDoIp("189.34.10.7"), null);
  const r = classificar({ ua: CHROME, ip: "57.141.12.4", cabecalhos: CAB_CHROME });
  assert.equal(r.bot, true);
  assert.match(r.motivo, /meta/);
});

test("token assinado vale só para o link e dentro do prazo", () => {
  const agora = 1_700_000_000_000, token = criarToken("pagina", "link", { agora });
  assert.equal(tokenValido("pagina", "link", token, { agora }), true);
  assert.equal(tokenValido("pagina", "outro", token, { agora }), false);
  assert.equal(tokenValido("outra", "link", token, { agora }), false);
  assert.equal(tokenValido("pagina", "link", token, { agora: agora + 31 * 60_000 }), false);
  const [exp, assinatura] = token.split(".");
  assert.equal(tokenValido("pagina", "link", `${exp}.${assinatura.slice(0, -2)}xx`, { agora }), false);
  assert.deepEqual(lerCookies({ cookie: `a=1; ${COOKIE}=${encodeURIComponent(token)}; b=2` })[COOKIE], token);
});

test("página neutra não mostra o destino; verificação não mostra oferta", () => {
  const segura = paginaSegura({ marca: "Loja", titulo: "Em manutenção", texto: "Volte depois." });
  assert.match(segura, /Em manutenção/);
  assert.match(segura, /Volte depois/);
  assert.match(segura, /noindex/);
  assert.doesNotMatch(segura, /t\.me|telegram|https:\/\//i);
  const verificacao = paginaVerificacao({ pagina: "pagina", link: "link" });
  assert.match(verificacao, /\/r\/_c\/pagina\/link/);
  assert.doesNotMatch(verificacao, /t\.me|https:\/\//i);
});

test("o link guarda o cloaker e nasce protegido mesmo sem configuração", () => {
  const [l] = normalizarLinks([{ nome: "Oferta", destino: "https://t.me/canal", slug: "oferta", cloaker: { ativo: true, titulo: "  Site em manutenção ", texto: "Volte logo", marca: "Loja" } }]);
  assert.equal(l.cloaker.ativo, true);
  assert.equal(l.cloaker.titulo, "Site em manutenção");
  assert.equal(l.cloaker.marca, "Loja");
  // Desligar é escolha explícita do dono; ausência de configuração não abre o link.
  assert.equal(normalizarCloaker({ ativo: false }).ativo, false);
  const [sem] = normalizarLinks([{ nome: "Simples", destino: "https://t.me/canal", slug: "simples" }]);
  assert.equal(sem.cloaker.ativo, true, "todo link novo nasce com cloaker ligado");
});

function ambiente(links) {
  const dados = mkdtempSync(path.join(os.tmpdir(), "cloaker-"));
  const pagina = { id: "pg", em: "2026-01-01T00:00:00.000Z", nome: "Página", usuario: "dono", links };
  const original = { publicos: BioPriv.redirecionadoresPublicos, avatar: BioPriv.avatarPublico };
  BioPriv.redirecionadoresPublicos = async () => pagina;
  BioPriv.avatarPublico = async () => "";
  const bio = {
    config: async () => ({ rascunho: { id: "pg", nome: "Página", usuario: "dono", avatar: "" }, redirecionadores: links, publicada: { slug: "pagina" } }),
    lista: async () => [],
    espelharRedirecionadores: async () => {},
  };
  return { dados, links, redirector: criarRedirecionador({ cloud: false, base: { dados } }, { ttl: 0 }), bio, restaurar() { BioPriv.redirecionadoresPublicos = original.publicos; BioPriv.avatarPublico = original.avatar; } };
}

test("com cloaker: robô vê página neutra, navegador vê verificação e só o cookie libera o destino", async (t) => {
  const [link] = normalizarLinks([{ nome: "Oferta", destino: "https://t.me/canal", slug: "oferta", cloaker: { ativo: true, titulo: "Em manutenção", texto: "Volte em instantes." } }]);
  const env = ambiente([link]);
  t.after(() => env.restaurar());
  const r = env.redirector;

  const bot = await r.atender({ metodo: "GET", caminho: "/r/pagina/oferta", cabecalhos: { "user-agent": FACEBOOK_BOT }, ip: "57.141.12.4" });
  assert.equal(bot.status, 200);
  assert.match(bot.corpo, /Em manutenção/);
  assert.doesNotMatch(bot.corpo, /t\.me\/canal/);
  assert.equal(bot.cabecalhos["Cache-Control"], "private, no-store");

  const humano = await r.atender({ metodo: "GET", caminho: "/r/pagina/oferta", cabecalhos: CAB_CHROME, ip: "189.34.10.7" });
  assert.equal(humano.status, 200);
  assert.match(humano.corpo, /\/r\/_c\/pagina\/oferta/);
  assert.doesNotMatch(humano.corpo, /t\.me\/canal/);

  // Sem os sinais medidos pelo JS não sai cookie nenhum.
  const semSinais = await r.atender({ metodo: "GET", caminho: "/r/_c/pagina/oferta", cabecalhos: CAB_CHROME, ip: "189.34.10.7" });
  assert.equal(semSinais.status, 204);
  assert.equal(semSinais.cabecalhos["Set-Cookie"], undefined, "verificação sem sinais não assina");

  const verificacao = await r.atender({ metodo: "GET", caminho: `/r/_c/pagina/oferta?s=${sinaisOk()}`, cabecalhos: CAB_CHROME, ip: "189.34.10.7" });
  assert.equal(verificacao.status, 204);
  const cookie = String(verificacao.cabecalhos["Set-Cookie"] || "");
  assert.match(cookie, new RegExp("^" + COOKIE + "="));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Path=\/r\/pagina\/oferta/);
  const token = decodeURIComponent(cookie.split(";")[0].split("=")[1]);
  assert.equal(token.split(".").length, 3, "token carrega validade, resumo dos sinais e assinatura");

  const real = await r.atender({ metodo: "GET", caminho: "/r/pagina/oferta", cabecalhos: { ...CAB_CHROME, cookie: `${COOKIE}=${token}` }, ip: "189.34.10.7" });
  assert.equal(real.status, 200);
  assert.match(real.corpo, /t\.me\/canal/);

  // O mesmo cookie em outro IP (outra rede /24) não vale.
  const outroIp = await r.atender({ metodo: "GET", caminho: "/r/pagina/oferta", cabecalhos: { ...CAB_CHROME, cookie: `${COOKIE}=${token}` }, ip: "201.17.99.5" });
  assert.equal(outroIp.status, 200);
  assert.doesNotMatch(outroIp.corpo, /t\.me\/canal/);
  assert.match(outroIp.corpo, /\/r\/_c\/pagina\/oferta/);

  // Robô que finge sinais de navegador (webdriver ligado) também não recebe cookie.
  const roboComSinais = await r.atender({ metodo: "GET", caminho: `/r/_c/pagina/oferta?s=${Buffer.from(JSON.stringify({ w: 1, l: 2, p: 5, h: 8, m: 900 })).toString("base64url")}`, cabecalhos: CAB_CHROME, ip: "189.34.10.7" });
  assert.equal(roboComSinais.cabecalhos["Set-Cookie"], undefined, "webdriver ligado não assina");

  // O fetch() da própria página de verificação manda cabeçalhos de subrecurso
  // (mode same-origin, dest empty). Esse pedido também precisa assinar o cookie.
  const doFetch = await r.atender({
    metodo: "GET",
    caminho: `/r/_c/pagina/oferta?s=${sinaisOk()}`,
    cabecalhos: { ...CAB_CHROME, "sec-fetch-mode": "same-origin", "sec-fetch-dest": "empty" },
    ip: "189.34.10.1",
  });
  assert.match(String(doFetch.cabecalhos["Set-Cookie"] || ""), new RegExp("^" + COOKIE + "="), "fetch da verificação assina igual");
  const doFetchToken = decodeURIComponent(String(doFetch.cabecalhos["Set-Cookie"]).split(";")[0].split("=")[1]);
  const mesmoBloco = await r.atender({ metodo: "GET", caminho: "/r/pagina/oferta", cabecalhos: { ...CAB_CHROME, cookie: `${COOKIE}=${doFetchToken}` }, ip: "189.34.10.2" });
  assert.match(mesmoBloco.corpo, /t\.me\/canal/, "IP que só muda o último octeto continua valendo");

  const painel = await r.painel(env.bio);
  const salvo = painel.links[0];
  assert.equal(salvo.cloaker.ativo, true, "a configuração do cloaker volta no painel");
  assert.equal(salvo.cloaker.titulo, "Em manutenção");
  const estat = painel.links[0].cloakerStats;
  assert.ok(estat.robos >= 1);
  assert.ok(estat.humanos >= 2);
  assert.match(estat.ultimoRobo.ua, /facebookexternalhit/);
});

test("sem cloaker (desligado pelo dono) o link abre direto, e o endpoint de verificação não assina", async (t) => {
  const [link] = normalizarLinks([{ nome: "Direto", destino: "https://t.me/direto", slug: "direto", cloaker: { ativo: false } }]);
  const env = ambiente([link]);
  t.after(() => env.restaurar());
  const r = env.redirector;
  const direto = await r.atender({ metodo: "GET", caminho: "/r/pagina/direto", cabecalhos: { "user-agent": FACEBOOK_BOT }, ip: "57.141.12.4" });
  assert.equal(direto.status, 200);
  assert.match(direto.corpo, /t\.me\/direto/);
  assert.equal((await r.atender({ metodo: "GET", caminho: "/r/_c/pagina/direto", cabecalhos: {}, ip: "1.2.3.4" })).status, 404);
});

test("o editor do painel mostra o cloaker, a página neutra e o teste de user-agent", () => {
  const S = {
    integracaoId: "i1", contaId: "c1", aba: "redirecionador",
    redir: {
      contexto: "i1/c1",
      dados: { atual: "pg", codigo: "rabcdef123", nome: "Página", avatar: "", publicada: { slug: "pagina" }, paginas: [], links: [] },
      form: { nome: "Oferta", slug: "oferta", destino: "https://t.me/canal", titulo: "", frase: "", foto: "", espera: 5, ativo: true, cor: "#ffffff", maior18: true, assinatura: "", ofuscar: true, video: "", poster: "", videoOfuscado: false, cloakerAtivo: true, cloakerTitulo: "Em manutenção", cloakerTexto: "", cloakerMarca: "", cloakerTesteUa: "", cloakerTeste: null },
      previa: { idioma: "pt", estado: "verificando" },
    },
  };
  const html = vRedirecionador(S, (v) => String(v ?? ""));
  assert.match(html, /data-redir-chave="cloakerAtivo"[^>]*checked/);
  assert.match(html, /data-redir-campo="cloakerTitulo"/);
  assert.match(html, /data-redir-campo="cloakerTexto"/);
  assert.match(html, /data-redir-campo="cloakerMarca"/);
  assert.match(html, /data-redir-acao="testarCloaker"/);
  assert.match(html, /data-redir-acao="exemploRobo"/);
});

test("link do redirecionador apontando para ele mesmo não vira loop", async (t) => {
  const [link] = normalizarLinks([{ nome: "Loop", destino: "https://hydrascale.com.br/r/pagina/loop", slug: "loop", cloaker: { ativo: true } }]);
  const env = ambiente([link]);
  t.after(() => env.restaurar());
  const v = await env.redirector.atender({ metodo: "GET", caminho: `/r/_c/pagina/loop?s=${sinaisOk()}`, cabecalhos: CAB_CHROME, ip: "189.34.10.7" });
  const token = decodeURIComponent(String(v.cabecalhos["Set-Cookie"]).split(";")[0].split("=")[1]);
  const real = await env.redirector.atender({ metodo: "GET", caminho: "/r/pagina/loop", cabecalhos: { ...CAB_CHROME, cookie: `${COOKIE}=${token}` }, ip: "189.34.10.7" });
  assert.equal(real.status, 404, "não redireciona para o próprio link");
  assert.doesNotMatch(real.corpo, /r\/pagina\/loop/, "a página não devolve o endereço em loop");
});

test("link novo, sem configuração salva, já nasce com a página neutra para robô", async (t) => {
  const [link] = normalizarLinks([{ nome: "Padrão", destino: "https://t.me/padrao", slug: "padrao" }]);
  assert.equal(link.cloaker.ativo, true);
  const env = ambiente([link]);
  t.after(() => env.restaurar());
  const robo = await env.redirector.atender({ metodo: "GET", caminho: "/r/pagina/padrao", cabecalhos: { "user-agent": FACEBOOK_BOT }, ip: "57.141.12.4" });
  assert.equal(robo.status, 200);
  assert.doesNotMatch(robo.corpo, /t\.me\/padrao/);
  assert.match(robo.corpo, /Conteúdo em atualização/);
});

test("rastreadores de IA e automação são tratados como robô", () => {
  for (const ua of [
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.1; +https://openai.com/gptbot)",
    "Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
    "Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
    "Mozilla/5.0 (compatible; CCBot/2.0; +https://commoncrawl.org/faq/)",
    "Mozilla/5.0 (compatible; Amazonbot/0.1; +https://developer.amazon.com/support/amazonbot)",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/124.0.0.0 Safari/537.36",
    "python-httpx/0.27.0",
  ]) assert.equal(classificar({ ua }).bot, true, ua);
  assert.match(classificar({ ua: "Mozilla/5.0 (compatible; GPTBot/1.1)" }).motivo, /GPTBot/i);
});

test("sinais medidos: webdriver, navegador automatizado e gráfico de software não assinam", () => {
  const s = (extra) => Buffer.from(JSON.stringify({ w: 0, l: 2, p: 5, h: 8, m: 900, ...extra })).toString("base64url");
  assert.equal(sinaisDeEntrada(s({}), { ua: CHROME }).valido, true, "medição mínima continua valendo");
  assert.equal(sinaisDeEntrada(s({ w: 1 }), { ua: CHROME }).valido, false);
  assert.equal(sinaisDeEntrada(s({ a: 1 }), { ua: CHROME }).valido, false, "global de automação");
  assert.equal(sinaisDeEntrada(s({ gl: "software" }), { ua: CHROME }).valido, false, "WebGL de software");
  assert.equal(sinaisDeEntrada(s({ sw: 120 }), { ua: CHROME }).valido, false, "tela impossível");
  assert.equal(sinaisDeEntrada(s({ tz: 2000 }), { ua: CHROME }).valido, false, "fuso impossível");
  assert.equal(sinaisDeEntrada(s({ b: 0 }), { ua: CHROME }).valido, false, "Chrome de desktop sem marcas");
  assert.equal(sinaisDeEntrada(s({ b: 0 }), { ua: INSTAGRAM_APP }).valido, true, "app interno do Instagram não expõe marcas");
});

test("página neutra carrega a armadilha invisível de raspagem", () => {
  const html = paginaSegura({});
  assert.match(html, /href="\/bio\/_t"/);
  assert.match(html, /class="tp"/);
  assert.match(html, /aria-hidden="true"/);
});

test("página pública tem cookie próprio preso ao endereço da bio", () => {
  const c = cookieTokenBio("minha-bio", { token: "a.b.c" });
  assert.match(c, new RegExp("^" + COOKIE_BIO + "="));
  assert.match(c, /Path=\/bio\/minha-bio/);
  assert.match(c, /HttpOnly/);
  const v = paginaVerificacao({ pagina: "minha-bio", link: "bio", alvo: "/bio/_v/minha-bio" });
  assert.match(v, /\/bio\/_v\/minha-bio/);
  assert.doesNotMatch(v, /t\.me/);
});

test("prévia de compartilhamento só para rede social confirmada, e só o cartão", () => {
  assert.equal(previaSocial(FACEBOOK_BOT, "57.141.12.4").social, true);
  assert.equal(previaSocial(FACEBOOK_BOT, "189.34.10.7").social, false, "UA da Meta fora da faixa não ganha cartão");
  assert.equal(previaSocial(IG_PREVIEW, "57.141.4.4").social, true);
  assert.equal(previaSocial(INSTAGRAM_APP, "189.34.10.7").social, false, "navegador interno do Instagram é gente");
  assert.equal(previaSocial("Mozilla/5.0 (compatible; Twitterbot/1.0)", "189.34.10.7").social, true);
  assert.equal(previaSocial("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "66.249.66.1").social, false, "buscador não recebe cartão");
  const html = paginaPreviaSocial({ titulo: "Ana · Hydra Priv", descricao: "Conteúdo exclusivo", imagem: "https://x/bio-img/a/avatar-1.png", url: "https://x/bio/a" });
  assert.match(html, /property="og:title" content="Ana · Hydra Priv"/);
  assert.match(html, /og:image/);
  assert.doesNotMatch(html, /data-bio-pix|<script|href=/);
});