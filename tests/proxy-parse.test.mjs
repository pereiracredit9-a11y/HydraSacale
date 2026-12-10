// Testes do parser de proxy (ANEXO_TECNICO_VEXA §3.1/§3.2/§3.3 e §8).
// Sem rede e sem I/O: só as funções puras de lib/proxy-parse.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import {
  parseProxy,
  proxyUrl,
  mascararProxy,
  parseLote,
  novaSessaoSticky,
  reconhecerPrefixoSessao,
  trocarSessao,
  STICKY_MINUTOS,
} from "../lib/proxy-parse.mjs";

test("§3.1 aceita os seis formatos de entrada", () => {
  const comEsquema = parseProxy("socks5h://user:pass@1.2.3.4:1080");
  assert.equal(comEsquema.scheme, "socks5h");
  assert.equal(comEsquema.host, "1.2.3.4");
  assert.equal(comEsquema.port, 1080);
  assert.equal(comEsquema.username, "user");
  assert.equal(comEsquema.password, "pass");
  assert.equal(comEsquema.hasAuth, true);
  assert.equal(comEsquema.url, "socks5h://user:pass@1.2.3.4:1080");

  const socks5 = parseProxy("socks5://1.2.3.4:9050");
  assert.equal(socks5.scheme, "socks5");
  assert.equal(socks5.hasAuth, false);
  assert.equal(socks5.username, "");
  assert.equal(socks5.password, "");

  // https vira http (§3.1)
  const https = parseProxy("https://u:p@proxy.exemplo.com:8443");
  assert.equal(https.scheme, "http");
  assert.equal(https.url, "http://u:p@proxy.exemplo.com:8443");

  const http = parseProxy("http://proxy.exemplo.com:8080");
  assert.equal(http.scheme, "http");
  assert.equal(http.hasAuth, false);

  const credencialAntes = parseProxy("user:pass@proxy.exemplo.com:9000");
  assert.equal(credencialAntes.scheme, "http");
  assert.equal(credencialAntes.username, "user");
  assert.equal(credencialAntes.password, "pass");

  const credencialDepois = parseProxy("proxy.exemplo.com:9000:user:pass");
  assert.equal(credencialDepois.host, "proxy.exemplo.com");
  assert.equal(credencialDepois.port, 9000);
  assert.equal(credencialDepois.username, "user");
  assert.equal(credencialDepois.password, "pass");
  assert.equal(credencialDepois.hasAuth, true);

  const soUsuario = parseProxy("proxy.exemplo.com:9000:user");
  assert.equal(soUsuario.username, "user");
  assert.equal(soUsuario.password, "");
  assert.equal(soUsuario.hasAuth, true);
  assert.equal(soUsuario.url, "http://user:@proxy.exemplo.com:9000");

  const semAuth = parseProxy("proxy.exemplo.com:9000");
  assert.equal(semAuth.username, "");
  assert.equal(semAuth.password, "");
  assert.equal(semAuth.hasAuth, false);
  assert.equal(semAuth.url, "http://proxy.exemplo.com:9000");
});

test("senha com @ não corrompe o parse nem a URL", () => {
  const p = parseProxy("user:p@ss@1.2.3.4:8080");
  assert.equal(p.username, "user");
  assert.equal(p.password, "p@ss");
  assert.equal(p.host, "1.2.3.4");
  assert.equal(p.port, 8080);
  // credencial vai com encode na URL canônica
  assert.equal(p.url, "http://user:p%40ss@1.2.3.4:8080");
  assert.ok(!p.url.includes("p@ss@"), p.url);

  const varios = parseProxy("user:a@b@c@proxy.exemplo.com:8080");
  assert.equal(varios.username, "user");
  assert.equal(varios.password, "a@b@c");
  assert.equal(varios.host, "proxy.exemplo.com");

  // "@" sem host:porta válido à direita: trata como senha literal
  const literal = parseProxy("proxy.exemplo.com:8080:user:pa@ss");
  assert.equal(literal.username, "user");
  assert.equal(literal.password, "pa@ss");
});

test("senha com : junta as partes restantes", () => {
  const depoisDaPorta = parseProxy("proxy.exemplo.com:8080:user:pa:ss:99");
  assert.equal(depoisDaPorta.username, "user");
  assert.equal(depoisDaPorta.password, "pa:ss:99");

  const antesDoHost = parseProxy("user:pa:ss@proxy.exemplo.com:8080");
  assert.equal(antesDoHost.username, "user");
  assert.equal(antesDoHost.password, "pa:ss");
  assert.equal(antesDoHost.url, "http://user:pa%3Ass@proxy.exemplo.com:8080");
});

test("IPv6 entre colchetes, com e sem credencial", () => {
  const simples = parseProxy("[::1]:1080");
  assert.equal(simples.host, "::1");
  assert.equal(simples.port, 1080);
  assert.equal(simples.scheme, "socks5");
  assert.equal(simples.url, "socks5://[::1]:1080");

  const comCredencial = parseProxy("user:pass@[2001:db8::1]:3128");
  assert.equal(comCredencial.host, "2001:db8::1");
  assert.equal(comCredencial.port, 3128);
  assert.equal(comCredencial.username, "user");
  assert.equal(comCredencial.password, "pass");
  assert.equal(comCredencial.url, "http://user:pass@[2001:db8::1]:3128");

  const credencialDepois = parseProxy("[2001:db8::1]:3128:user:pass");
  assert.equal(credencialDepois.host, "2001:db8::1");
  assert.equal(credencialDepois.username, "user");
  assert.equal(credencialDepois.password, "pass");

  const comEsquema = parseProxy("socks5h://[::1]:9050");
  assert.equal(comEsquema.scheme, "socks5h");
  assert.equal(comEsquema.host, "::1");

  assert.throws(() => parseProxy("::1:1080"), /colchetes/i);
});

test("percent-encoding decodifica credencial e tolera % inválido", () => {
  const p = parseProxy("socks5://us%40r:p%40ss%3A1@proxy.exemplo.com:1080");
  assert.equal(p.username, "us@r");
  assert.equal(p.password, "p@ss:1");
  assert.equal(p.url, "socks5://us%40r:p%40ss%3A1@proxy.exemplo.com:1080");

  const quebrado = parseProxy("socks5://user:100%@proxy.exemplo.com:1080");
  assert.equal(quebrado.password, "100%");

  const ruim = parseProxy("socks5://user:abc%zz@proxy.exemplo.com:1080");
  assert.equal(ruim.password, "abc%zz");

  // URL canônica volta ao mesmo credencial depois do decode
  assert.equal(parseProxy(p.url).password, "p@ss:1");
});

test("porta é saneada e validada", () => {
  assert.equal(parseProxy("proxy.exemplo.com:80a80").port, 8080);
  assert.throws(() => parseProxy("proxy.exemplo.com:0"), /Porta/);
  assert.throws(() => parseProxy("proxy.exemplo.com:70000"), /Porta/);
  assert.throws(() => parseProxy("proxy.exemplo.com:abc"), /Porta/);
  assert.throws(() => parseProxy("proxy.exemplo.com"), /porta/i);
  assert.throws(() => parseProxy(""), /vazio/i);
  assert.throws(() => parseProxy("socks4://proxy.exemplo.com:1080"), /não suportado/i);
});

test("sem esquema: porta sticky vira socks5, o resto vira http", () => {
  for (const porta of [12000, 1080, 1085, 9050]) {
    const p = parseProxy(`proxy.exemplo.com:${porta}`);
    assert.equal(p.scheme, "socks5", `porta ${porta}`);
  }
  assert.equal(parseProxy("proxy.exemplo.com:9191").scheme, "http");
  // com esquema explícito a porta não muda o esquema
  assert.equal(parseProxy("http://proxy.exemplo.com:1080").scheme, "http");
  assert.equal(parseProxy("socks5://proxy.exemplo.com:8080").scheme, "socks5");
});

test("proxyUrl monta a URL canônica e a partir de string", () => {
  const p = parseProxy("proxy.exemplo.com:8080:user:pa@ss");
  assert.equal(proxyUrl(p), "http://user:pa%40ss@proxy.exemplo.com:8080");
  assert.equal(proxyUrl("proxy.exemplo.com:8080"), "http://proxy.exemplo.com:8080");
  assert.equal(proxyUrl("socks5h://u:p@[::1]:9050"), "socks5h://u:p@[::1]:9050");
});

test("mascararProxy esconde o segredo", () => {
  const comAuth = mascararProxy(parseProxy("socks5://user:pass@1.2.3.4:1080"));
  assert.equal(comAuth, "1.2.3.4:1080 ••••");
  assert.ok(!comAuth.includes("pass"));

  const semAuth = mascararProxy(parseProxy("1.2.3.4:1080"));
  assert.equal(semAuth, "1.2.3.4:1080");

  const ipv6 = mascararProxy(parseProxy("user:pass@[::1]:1080"));
  assert.equal(ipv6, "[::1]:1080 ••••");
});

test("parseLote deduplica, ignora comentário e devolve inválidas", () => {
  const texto = [
    "# lote de teste",
    "socks5://user:pass@1.2.3.4:1080",
    "",
    "1.2.3.4:1080:user:outra-senha", // mesmo host+porta+usuario: duplicado
    "5.6.7.8:8000:user2:pass2",
    "5.6.7.8:8000:user3:pass3",
    "9.9.9.9:99999", // porta fora do intervalo
    "linha-sem-porta",
    "1.2.3.4:8080 # nota de rodapé",
  ].join("\r\n");

  const { proxies, invalidas } = parseLote(texto);
  assert.equal(proxies.length, 4);
  assert.deepEqual(
    proxies.map((p) => `${p.host}:${p.port}:${p.username}`),
    ["1.2.3.4:1080:user", "5.6.7.8:8000:user2", "5.6.7.8:8000:user3", "1.2.3.4:8080:"],
  );
  assert.equal(invalidas.length, 2);
  assert.equal(invalidas[0].linha, 7);
  assert.match(invalidas[0].motivo, /Porta/);
  assert.equal(invalidas[1].linha, 8);
  assert.match(invalidas[1].motivo, /porta/i);
  // comentário inline com espaço foi removido
  assert.equal(proxies[3].url, "http://1.2.3.4:8080");
});

test("parseLote preserva '#' colado na senha", () => {
  const { proxies, invalidas } = parseLote("1.2.3.4:8080:user:se#nha");
  assert.equal(invalidas.length, 0);
  assert.equal(proxies[0].password, "se#nha");
});

test("novaSessaoSticky gera 8 hex", () => {
  const s = novaSessaoSticky();
  assert.match(s, /^[0-9a-f]{8}$/);
  const varias = new Set(Array.from({ length: 50 }, () => novaSessaoSticky()));
  assert.ok(varias.size > 1);
  assert.equal(STICKY_MINUTOS, 360);
});

test("reconhece todos os prefixos de sessão do §8", () => {
  const casos = [
    ["cliente-session-abc123", "session-", "abc123"],
    ["cliente-ipbr.pro-abc123", "ipbr.pro", "abc123"],
    ["smartproxy.abc123", "smartproxy", "abc123"],
    ["cliente_session.abc123", "_session.", "abc123"],
    ["cliente_sid.abc123", "_sid.", "abc123"],
    ["cliente__cr.br123", "__cr.", "br123"],
    ["cliente-lifetime-360", "lifetime-", "360"],
  ];
  for (const [usuario, prefixo, sessao] of casos) {
    assert.deepEqual(reconhecerPrefixoSessao(usuario), { prefixo, sessao }, usuario);
  }
});

test("prefixo desconhecido falha alto, sem silenciar (§8)", () => {
  assert.throws(() => reconhecerPrefixoSessao("cliente-sem-prefixo"), /Não reconheci sessão sticky/);
  assert.throws(() => reconhecerPrefixoSessao(""), /vazio/i);
  assert.throws(() => trocarSessao("cliente-sem-prefixo"), /Não reconheci sessão sticky/);
});

test("trocarSessao mantém o formato e troca os 8 hex", () => {
  const novo = trocarSessao("cliente-session-abc12345");
  assert.match(novo, /^cliente-session-[0-9a-f]{8}$/);
  assert.notEqual(novo, "cliente-session-abc12345");
  assert.equal(reconhecerPrefixoSessao(novo).prefixo, "session-");

  const ipv6 = trocarSessao("cliente_sid.abc123");
  assert.match(ipv6, /^cliente_sid\.[0-9a-f]{8}$/);
});

test("lifetime- é TTL do provedor, não id de sessão", () => {
  // proxy_manager.py:158-177: user-session-<id>-lifetime-<min>
  assert.deepEqual(
    reconhecerPrefixoSessao("cliente-session-abc123-lifetime-360"),
    { prefixo: "session-", sessao: "abc123" },
  );

  const trocado = trocarSessao("cliente-session-abc123-lifetime-360");
  assert.match(trocado, /^cliente-session-[0-9a-f]{8}-lifetime-360$/);

  // sem sessão real, o lifetime continua reconhecido (e devolvido)
  assert.deepEqual(reconhecerPrefixoSessao("cliente-lifetime-360"), { prefixo: "lifetime-", sessao: "360" });
});

test("sintaxe FlashProxy/ProxyLite (__cr. + _session.) escolhe a sessão certa", () => {
  assert.deepEqual(
    reconhecerPrefixoSessao("cliente__cr.br_session.abc123"),
    { prefixo: "_session.", sessao: "abc123" },
  );
  assert.deepEqual(
    reconhecerPrefixoSessao("cliente__cr.br-session-abc123"),
    { prefixo: "session-", sessao: "abc123" },
  );
  assert.deepEqual(
    reconhecerPrefixoSessao("cliente__cr.br_sid.abc123"),
    { prefixo: "_sid.", sessao: "abc123" },
  );

  const trocado = trocarSessao("cliente__cr.br_session.abc123");
  assert.match(trocado, /^cliente__cr\.br_session\.[0-9a-f]{8}$/);
});
