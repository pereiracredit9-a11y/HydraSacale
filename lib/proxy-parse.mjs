// Parser e utilitários de proxy do Hydra Scale.
// Sem I/O e sem rede: só transformação de texto, para poder ser testado isolado.
// Regras do ANEXO_TECNICO_VEXA §3.1/§3.2/§3.3 e §8: parsear uma vez, guardar campos
// estruturados e nunca re-serializar a string original (senha com "@" se corrompia).
import { randomUUID } from "node:crypto";

// §3.2: sticky_minutes default 360.
export const STICKY_MINUTOS = 360;

// §3.1: sem esquema, estas portas são SOCKS5 (as demais caem em http).
const PORTAS_SOCKS5 = new Set([12000, 1080, 1085, 9050]);

// §3.1: "https" vira "http" porque o que importa é o túnel HTTP CONNECT.
const ESQUEMAS = new Map([
  ["socks5h", "socks5h"],
  ["socks5", "socks5"],
  ["http", "http"],
  ["https", "http"],
]);

// §8: refreshStickySession precisa cobrir todos estes prefixos.
// A ordem é prioridade (menor ganha). `lifetime-` é TTL do provedor, não id de sessão:
// em "user-session-abc123-lifetime-360" a sessão é "abc123" (proxy_manager.py:158-177).
const PREFIXOS_SESSAO = [
  { prefixo: "session-", prioridade: 0 },
  { prefixo: "_session.", prioridade: 1 },
  { prefixo: "_sid.", prioridade: 2 },
  { prefixo: "__cr.", prioridade: 3 },
  { prefixo: "ipbr.pro", prioridade: 4 },
  { prefixo: "smartproxy", prioridade: 5 },
  { prefixo: "lifetime-", prioridade: 6 },
];

const NOMES_PREFIXOS = PREFIXOS_SESSAO.map((item) => item.prefixo);

const PORTA_MAX = 65535;

// decodeURIComponent estoura em "%" solto ("100%", "%zz"). O parse não pode quebrar por isso.
function decodificar(valor) {
  try {
    return decodeURIComponent(valor);
  } catch {
    return valor;
  }
}

// §3.1: porta saneada por [^0-9] e validada em 1..65535.
function sanearPorta(valor) {
  const digitos = String(valor ?? "").replace(/[^0-9]/g, "");
  if (!digitos) {
    throw new Error(`Porta inválida: "${valor}". Informe um número entre 1 e ${PORTA_MAX}.`);
  }
  const porta = Number(digitos);
  if (!Number.isInteger(porta) || porta < 1 || porta > PORTA_MAX) {
    throw new Error(`Porta fora do intervalo: ${digitos}. Use um número entre 1 e ${PORTA_MAX}.`);
  }
  return porta;
}

// Guarda o host sem colchetes (inclusive IPv6): os colchetes são só de exibição/URL.
function validarHost(host) {
  const valor = String(host ?? "").trim();
  if (!valor) {
    throw new Error("Host ausente: informe host:porta, por exemplo 1.2.3.4:8080.");
  }
  if (valor.startsWith("[")) {
    if (!valor.endsWith("]")) {
      throw new Error(`IPv6 inválido: "${valor}". Use [endereço]:porta.`);
    }
    const interno = valor.slice(1, -1);
    if (!interno.includes(":") || !/^[0-9a-fA-F:.]+$/.test(interno)) {
      throw new Error(`IPv6 inválido: "${valor}". Use [endereço]:porta.`);
    }
    return interno;
  }
  if (valor.includes(":")) {
    throw new Error(`IPv6 precisa de colchetes: "${valor}". Use [endereço]:porta.`);
  }
  if (!/^[A-Za-z0-9._-]+$/.test(valor)) {
    throw new Error(`Host inválido: "${valor}".`);
  }
  return valor;
}

// Aceita o host já guardado (IPv6 sem colchetes) ou uma string com colchetes.
function formatarHost(host) {
  const valor = String(host ?? "").trim();
  if (valor.startsWith("[")) return `[${validarHost(valor)}]`;
  if (valor.includes(":")) {
    if (!/^[0-9a-fA-F:.]+$/.test(valor)) {
      throw new Error(`IPv6 inválido: "${valor}".`);
    }
    return `[${valor}]`;
  }
  return validarHost(valor);
}

function normalizarEsquema(nome) {
  const esquema = ESQUEMAS.get(String(nome ?? "").toLowerCase());
  if (!esquema) {
    throw new Error(`Esquema de proxy não suportado: "${nome}". Use socks5h, socks5, http ou https.`);
  }
  return esquema;
}

// Confirma que o lado direito do "@" é mesmo host:porta (regra do rsplit).
function ehHostPorta(texto) {
  if (texto.startsWith("[")) {
    const m = texto.match(/^\[([0-9a-fA-F:.]+)\]:([0-9]+)$/);
    if (!m) return false;
    const porta = Number(m[2]);
    return porta >= 1 && porta <= PORTA_MAX;
  }
  const m = texto.match(/^([A-Za-z0-9._-]+):([0-9]+)$/);
  if (!m) return false;
  const porta = Number(m[2]);
  return porta >= 1 && porta <= PORTA_MAX;
}

// rsplit no ÚLTIMO "@"; se o lado direito não for host:porta, o "@" é senha literal
// e o corte tenta o "@" anterior ("user:pa@ss@host:1080").
function separarCredencial(texto) {
  let pos = texto.lastIndexOf("@");
  while (pos > 0) {
    const direita = texto.slice(pos + 1);
    if (ehHostPorta(direita)) {
      return { credencial: texto.slice(0, pos), alvo: direita };
    }
    pos = texto.lastIndexOf("@", pos - 1);
  }
  return { credencial: null, alvo: texto };
}

// Divide o par host:porta, devolvendo o que sobra depois da porta (usuário/senha).
function dividirHostPorta(alvo) {
  if (alvo.startsWith("[")) {
    const m = alvo.match(/^\[([^\]]+)\]:(.*)$/);
    if (!m) {
      throw new Error(`IPv6 inválido: "${alvo}". Use [endereço]:porta.`);
    }
    const host = validarHost(`[${m[1]}]`);
    const partes = m[2].split(":");
    if (!partes[0]) {
      throw new Error(`Proxy sem porta: "${alvo}". Use [endereço]:porta.`);
    }
    return { host, portaBruta: partes[0], sobra: partes.slice(1) };
  }
  const partes = alvo.split(":");
  if (partes.length < 2) {
    throw new Error(`Proxy sem porta: "${alvo}". Use host:porta.`);
  }
  if (!partes[0]) {
    throw new Error(`IPv6 precisa de colchetes: "${alvo}". Use [endereço]:porta.`);
  }
  return { host: validarHost(partes[0]), portaBruta: partes[1], sobra: partes.slice(2) };
}

// URL canônica: esquema://usuário:senha@host:porta, credencial com encode e IPv6 entre colchetes.
export function proxyUrl(p) {
  const proxy = typeof p === "string" ? parseProxy(p) : p;
  if (!proxy || typeof proxy !== "object") {
    throw new Error("proxyUrl: informe um proxy estruturado ou uma string de proxy.");
  }
  const scheme = normalizarEsquema(proxy.scheme || "http");
  const host = formatarHost(proxy.host);
  const porta = sanearPorta(proxy.port);
  const usuario = String(proxy.username ?? "");
  const senha = String(proxy.password ?? "");
  const credencial = usuario || senha ? `${encodeURIComponent(usuario)}:${encodeURIComponent(senha)}@` : "";
  return `${scheme}://${credencial}${host}:${porta}`;
}

// Exibição sem segredo: host:porta e, quando há autenticação, só o cadeado.
export function mascararProxy(p) {
  const proxy = typeof p === "string" ? parseProxy(p) : p;
  if (!proxy || typeof proxy !== "object") {
    throw new Error("mascararProxy: informe um proxy estruturado ou uma string de proxy.");
  }
  const host = formatarHost(proxy.host);
  const porta = sanearPorta(proxy.port);
  const temAuth = typeof proxy.hasAuth === "boolean" ? proxy.hasAuth : Boolean(proxy.username || proxy.password);
  return `${host}:${porta}${temAuth ? " ••••" : ""}`;
}

export function parseProxy(entrada) {
  if (typeof entrada !== "string") {
    throw new Error("Proxy inválido: a entrada precisa ser texto.");
  }

  let resto = entrada.trim().replace(/^["'`]|["'`]$/g, "").trim();
  if (!resto) {
    throw new Error("Proxy vazio: informe algo como socks5://usuario:senha@host:porta.");
  }
  if (/\s/.test(resto)) {
    throw new Error(`Proxy inválido: a entrada tem espaço em branco ("${entrada.trim()}").`);
  }

  // Esquema explícito (§3.1). Só aqui aceitamos sufixo de path/query.
  let esquema = null;
  const comEsquema = resto.match(/^([A-Za-z][A-Za-z0-9+.-]*):\/\//);
  if (comEsquema) {
    esquema = normalizarEsquema(comEsquema[1]);
    resto = resto.slice(comEsquema[0].length);
    const corte = resto.search(/[/?#]/);
    if (corte >= 0) resto = resto.slice(0, corte);
    if (!resto) {
      throw new Error("Proxy inválido: faltou host:porta depois do esquema.");
    }
  }

  const { credencial, alvo } = separarCredencial(resto);
  const { host, portaBruta, sobra } = dividirHostPorta(alvo);

  let usuarioCru = null;
  let senhaCru = null;
  let temCredencial = false;

  if (credencial !== null) {
    temCredencial = true;
    const doisPontos = credencial.indexOf(":");
    if (doisPontos >= 0) {
      usuarioCru = credencial.slice(0, doisPontos);
      senhaCru = credencial.slice(doisPontos + 1);
    } else {
      usuarioCru = credencial;
    }
  } else if (sobra.length) {
    temCredencial = true;
    usuarioCru = sobra[0];
    senhaCru = sobra.length > 1 ? sobra.slice(1).join(":") : "";
  }

  const porta = sanearPorta(portaBruta);
  const scheme = esquema ?? (PORTAS_SOCKS5.has(porta) ? "socks5" : "http");

  const proxy = {
    scheme,
    host,
    port: porta,
    username: temCredencial ? decodificar(String(usuarioCru ?? "")) : "",
    password: temCredencial ? decodificar(String(senhaCru ?? "")) : "",
    hasAuth: temCredencial,
  };
  proxy.url = proxyUrl(proxy);
  return proxy;
}

export function parseLote(texto) {
  if (typeof texto !== "string") {
    throw new Error("parseLote: informe o texto com um proxy por linha.");
  }

  const proxies = [];
  const invalidas = [];
  const vistos = new Set();

  texto.split(/\r?\n/).forEach((original, indice) => {
    let linha = original.trim();
    if (!linha) return;
    if (linha.startsWith("#")) return;
    // comentário depois de espaço ("host:porta # nota"); "#" colado segue sendo senha literal
    const comentario = linha.search(/\s#/);
    if (comentario >= 0) linha = linha.slice(0, comentario).trim();
    if (!linha) return;

    let proxy;
    try {
      proxy = parseProxy(linha);
    } catch (erro) {
      invalidas.push({ linha: indice + 1, texto: original.trim(), motivo: erro.message });
      return;
    }

    const chave = `${proxy.host.toLowerCase()}:${proxy.port}:${proxy.username}`;
    if (vistos.has(chave)) return;
    vistos.add(chave);
    proxies.push(proxy);
  });

  return { proxies, invalidas };
}

export function novaSessaoSticky() {
  return randomUUID().replace(/-/g, "").slice(0, 8);
}

// Localiza o prefixo e os índices da sessão dentro do usuário (uso interno do trocarSessao).
function localizarSessao(usuario) {
  if (typeof usuario !== "string" || !usuario.trim()) {
    throw new Error("Usuário de proxy vazio: não há sessão sticky para trocar.");
  }

  const minusculo = usuario.toLowerCase();
  let achado = null;

  for (const { prefixo, prioridade } of PREFIXOS_SESSAO) {
    let de = 0;
    while (de <= minusculo.length) {
      const i = minusculo.indexOf(prefixo, de);
      if (i < 0) break;
      const fimPrefixo = i + prefixo.length;
      // aceita separador entre o prefixo e o id ("session-abc", "smartproxy.abc", "lifetime-360")
      const m = usuario.slice(fimPrefixo).match(/^[-._:]*([A-Za-z0-9]+)/);
      if (m) {
        const candidato = {
          prefixo,
          prioridade,
          inicio: fimPrefixo + m[0].length - m[1].length,
          fim: fimPrefixo + m[0].length,
          sessao: m[1],
        };
        // vence a prioridade menor; empate fica com o prefixo mais à direita
        if (
          !achado ||
          candidato.prioridade < achado.prioridade ||
          (candidato.prioridade === achado.prioridade && candidato.inicio >= achado.inicio)
        ) {
          achado = candidato;
        }
      }
      de = i + 1;
    }
  }

  if (!achado) {
    throw new Error(
      `Não reconheci sessão sticky em "${usuario}". Prefixos aceitos: ${NOMES_PREFIXOS.join(", ")}.`,
    );
  }
  return achado;
}

export function reconhecerPrefixoSessao(usuario) {
  const { prefixo, sessao } = localizarSessao(usuario);
  return { prefixo, sessao };
}

export function trocarSessao(usuario) {
  const { inicio, fim } = localizarSessao(usuario);
  return usuario.slice(0, inicio) + novaSessaoSticky() + usuario.slice(fim);
}
