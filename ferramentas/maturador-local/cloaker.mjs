// Cloaker do auxiliar local: impressão digital e saída por proxy sem depender
// da extensão. Cada conta ganha um perfil estável (mesmo e-mail, mesmo perfil) e
// o Chrome abre dentro dele: user-agent, tela, idioma, fuso, WebGL, canvas e WebRTC.
import { createHash } from "node:crypto";

const UA_WIN = (v) => `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Safari/537.36`;
const UA_MAC = (v) => `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Safari/537.36`;
const UA_ANDROID = (v, modelo, ver) => `Mozilla/5.0 (Linux; Android ${ver}; ${modelo}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Mobile Safari/537.36`;
const UA_IOS = (v, ver) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${ver.replace(".", "_")} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/${v}.0.0.0 Mobile/15E148 Safari/604.1`;

// As chaves são as mesmas do seletor "aparelho" do Criador (ios, macbook, android).
// Cada aparelho carrega o sistema inteiro: UA, plataforma, versão do sistema, modelo,
// núcleos e memória. Um Android com placa de vídeo de PC ou um Windows anunciando
// "macOS" é justamente o que denuncia o perfil — por isso a coerência fica aqui.
const APARELHOS = [
  { chave: "macbook", sistema: "Windows", plataforma: "Win32", tela: [1920, 1080], dpr: 1, movel: false, toque: 0, ua: UA_WIN, versao: "10.0.0", modelo: "", arquitetura: "x86", nucleos: [8, 12, 16], memoria: [8, 16] },
  { chave: "macbook", sistema: "Windows", plataforma: "Win32", tela: [1536, 864], dpr: 1.25, movel: false, toque: 0, ua: UA_WIN, versao: "15.0.0", modelo: "", arquitetura: "x86", nucleos: [8, 12], memoria: [8, 16] },
  { chave: "macbook", sistema: "macOS", plataforma: "MacIntel", tela: [1728, 1117], dpr: 2, movel: false, toque: 0, ua: UA_MAC, versao: "15.7.0", modelo: "", arquitetura: "arm", nucleos: [8, 10, 12], memoria: [8, 16] },
  { chave: "android", sistema: "Android", plataforma: "Linux armv8l", tela: [412, 915], dpr: 2.625, movel: true, toque: 5, ua: (v) => UA_ANDROID(v, "SM-S921B", "14"), versao: "14.0.0", modelo: "SM-S921B", arquitetura: "", nucleos: [8], memoria: [8] },
  { chave: "android", sistema: "Android", plataforma: "Linux armv8l", tela: [393, 873], dpr: 2.75, movel: true, toque: 5, ua: (v) => UA_ANDROID(v, "Pixel 8", "15"), versao: "15.0.0", modelo: "Pixel 8", arquitetura: "", nucleos: [8], memoria: [8] },
  { chave: "ios", sistema: "iOS", plataforma: "iPhone", tela: [390, 844], dpr: 3, movel: true, toque: 5, ua: (v) => UA_IOS(v, "17.5"), versao: "17.5.0", modelo: "iPhone", arquitetura: "", nucleos: [4, 6], memoria: [4] },
  { chave: "ios", sistema: "iOS", plataforma: "iPhone", tela: [430, 932], dpr: 3, movel: true, toque: 5, ua: (v) => UA_IOS(v, "18.1"), versao: "18.1.0", modelo: "iPhone", arquitetura: "", nucleos: [4, 6], memoria: [4] },
];

const FUSOS = ["America/Sao_Paulo", "America/Fortaleza", "America/Bahia", "America/Recife", "America/Manaus"];
const IDIOMAS = [["pt-BR", "pt"], ["pt-BR", "pt", "en-US", "en"], ["pt-BR", "pt", "es-ES", "es"]];
// Placa de vídeo por sistema. Android/iOS nunca anunciam Direct3D; Mac anuncia Metal.
const PLACAS = {
  Windows: [
    ["Google Inc. (NVIDIA)", "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)"],
    ["Google Inc. (Intel)", "ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11 vs_5_0 ps_5_0, D3D11)"],
    ["Google Inc. (AMD)", "ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)"],
  ],
  macOS: [
    ["Google Inc. (Apple)", "ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)"],
    ["Google Inc. (Apple)", "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)"],
    ["Google Inc. (Intel)", "ANGLE (Intel, Intel(R) Iris(TM) Plus Graphics OpenGL Engine, OpenGL 4.1)"],
  ],
  Android: [
    ["Qualcomm", "ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)"],
    ["ARM", "ANGLE (ARM, Mali-G715, OpenGL ES 3.2)"],
  ],
  iOS: [["Apple Inc.", "Apple GPU"]],
};

// Fluxo determinístico de bytes: mesmo e-mail, mesma sequência, sempre. Não usa
// Math.random — o perfil precisa ser idêntico ao retomar a sessão amanhã.
function fluxoDeBytes(chave) {
  let bloco = createHash("sha256").update("cloaker|" + String(chave || "conta")).digest();
  let i = 0;
  return () => {
    if (i >= bloco.length) {
      bloco = createHash("sha256").update(bloco).digest();
      i = 0;
    }
    return bloco[i++];
  };
}

// Chave da conta: o mesmo e-mail/número gera sempre o mesmo perfil, mesmo que o
// trabalho mude de id entre um lote e outro.
export function chaveDaConta(valor) {
  const texto = String(valor ?? "").trim().toLowerCase();
  if (!texto) return "conta";
  const digitos = texto.replace(/\D/g, "");
  if (/^55\d{10,11}$/.test(digitos)) return "sms:" + digitos;
  return texto;
}

export function perfilDaConta(chave, { dispositivo = "auto", versao = "139", fuso = "" } = {}) {
  const bytes = fluxoDeBytes(chaveDaConta(chave));
  const lista = dispositivo && dispositivo !== "auto" ? APARELHOS.filter((a) => a.chave === dispositivo) : [];
  const aparelho = (lista.length ? lista : APARELHOS)[bytes() % (lista.length || APARELHOS.length)];
  const [largura, altura] = aparelho.tela;
  const idiomas = IDIOMAS[bytes() % IDIOMAS.length];
  const placas = PLACAS[aparelho.sistema] || PLACAS.Windows;
  const [vendor, renderer] = placas[bytes() % placas.length];
  const nucleos = aparelho.nucleos[bytes() % aparelho.nucleos.length];
  const memoria = aparelho.memoria[bytes() % aparelho.memoria.length];
  // iOS roda WebKit: não existe userAgentData nem deviceMemory. O script apaga os dois.
  const uaData = aparelho.sistema === "iOS"
    ? null
    : {
        brands: [
          { brand: "Chromium", version: versao },
          { brand: "Google Chrome", version: versao },
          { brand: "Not-A.Brand", version: "99" },
        ],
        fullVersionList: [
          { brand: "Chromium", version: `${versao}.0.0.0` },
          { brand: "Google Chrome", version: `${versao}.0.0.0` },
          { brand: "Not-A.Brand", version: "99.0.0.0" },
        ],
        platform: aparelho.sistema,
        platformVersion: aparelho.versao,
        architecture: aparelho.movel ? "" : aparelho.arquitetura,
        model: aparelho.modelo,
        mobile: aparelho.movel,
        bitness: aparelho.movel ? "" : "64",
        wow64: false,
      };
  const fusoEscolhido = /^[A-Za-z]+\/[A-Za-z_+-]+$/.test(String(fuso || "")) ? fuso : FUSOS[bytes() % FUSOS.length];
  // Accept-Language de verdade, com peso: "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7".
  const acceptLanguage = idiomas.map((l, i) => (i === 0 ? l : `${l};q=0.${10 - i}`)).join(",");
  return {
    chave: aparelho.chave,
    sistema: aparelho.sistema,
    userAgent: aparelho.ua(versao),
    plataforma: aparelho.plataforma,
    navegador: { marca: "Chromium", versao: `${versao}.0.0.0`, motor: "Blink" },
    uaMetadata: uaData,
    tela: { largura, altura, dpr: aparelho.dpr, movel: aparelho.movel, toque: aparelho.toque },
    fuso: fusoEscolhido,
    idiomas,
    idioma: idiomas[0],
    acceptLanguage,
    nucleos,
    memoria,
    webgl: { vendor, renderer },
    semente: createHash("sha256").update("semente|" + chaveDaConta(chave)).digest().readUInt32BE(0),
    webrtc: "relay",
  };
}

// Script injetado antes de qualquer página carregar. Fica no mundo da página, é
// o que o site enxerga; o Chrome em si continua intocado.
export function scriptCloaker(perfil) {
  const p = JSON.stringify({
    ua: perfil.userAgent,
    sistema: perfil.sistema || "",
    plataforma: perfil.plataforma,
    idiomas: perfil.idiomas,
    nucleos: perfil.nucleos,
    memoria: perfil.memoria,
    webgl: perfil.webgl,
    semente: perfil.semente,
    webrtc: perfil.webrtc,
    uaMetadata: perfil.uaMetadata,
    tela: perfil.tela,
  });
  return `(() => {
  const P = ${p};
  const def = (alvo, chave, valor) => { try { Object.defineProperty(alvo, chave, { get: () => valor, configurable: true }); } catch {} };
  const apagar = (alvo, chave) => { try { delete alvo[chave]; } catch {} };
  try { delete Object.getPrototypeOf(navigator).webdriver; } catch {}
  def(Navigator.prototype, "webdriver", undefined);
  def(Navigator.prototype, "hardwareConcurrency", P.nucleos);
  def(Navigator.prototype, "languages", Object.freeze(P.idiomas.slice()));
  def(Navigator.prototype, "language", P.idiomas[0]);
  def(Navigator.prototype, "platform", P.plataforma);
  def(Navigator.prototype, "vendor", "Google Inc.");
  // iPhone roda WebKit: sem userAgentData e sem deviceMemory. Manter os dois
  // (o Chrome real deste computador tem) é a inconsistência mais fácil de ver.
  if (P.sistema === "iOS") {
    apagar(Navigator.prototype, "userAgentData");
    apagar(Navigator.prototype, "deviceMemory");
    apagar(Navigator.prototype, "connection");
  } else {
    def(Navigator.prototype, "deviceMemory", P.memoria);
  }
  // Tela e toque do aparelho do perfil (o mesmo do resto da impressão digital).
  if (P.tela) {
    def(Navigator.prototype, "maxTouchPoints", P.tela.toque || 0);
    def(window, "devicePixelRatio", P.tela.dpr);
    def(window, "outerWidth", P.tela.largura);
    def(window, "outerHeight", P.tela.altura);
    const dims = { width: P.tela.largura, height: P.tela.altura, availWidth: P.tela.largura, availHeight: P.tela.altura - (P.tela.movel ? 24 : 40), colorDepth: 24, pixelDepth: 24 };
    try { for (const k of Object.keys(dims)) def(Screen.prototype, k, dims[k]); } catch {}
  }
  if (P.uaMetadata && navigator.userAgentData) {
    try { def(NavigatorUAData.prototype, "brands", P.uaMetadata.brands); def(NavigatorUAData.prototype, "mobile", P.uaMetadata.mobile); def(NavigatorUAData.prototype, "platform", P.uaMetadata.platform); } catch {}
    try { navigator.userAgentData.getHighEntropyValues = async () => ({ ...P.uaMetadata, uaFullVersion: P.uaMetadata.brands[0].version + ".0.0.0" }); } catch {}
  }
  // Rede do aparelho: móvel anuncia 4g, PC 4g. Valor fixo por perfil para não
  // piscar entre duas leituras da mesma conta.
  if (P.sistema !== "iOS") {
    const rede = { effectiveType: "4g", rtt: 50, downlink: 10, saveData: false, onchange: null };
    try { Object.defineProperty(Navigator.prototype, "connection", { get: () => rede, configurable: true }); } catch {}
  }
  // Canvas: variação de 1 bit nos pixels, estável para a mesma conta.
  try {
    const origem = CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData = function (...args) {
      const dados = origem.apply(this, args);
      for (let i = 0; i < dados.data.length; i += 997) dados.data[i] = Math.max(0, Math.min(255, dados.data[i] + (((P.semente + i) % 3) - 1)));
      return dados;
    };
  } catch {}
  // WebGL: placa e fabricante combinam com o resto do perfil.
  try {
    const trocar = (proto) => {
      const origem = proto.getParameter;
      proto.getParameter = function (param) {
        if (param === 37445) return P.webgl.vendor;
        if (param === 37446) return P.webgl.renderer;
        return origem.call(this, param);
      };
    };
    if (globalThis.WebGLRenderingContext) trocar(WebGLRenderingContext.prototype);
    if (globalThis.WebGL2RenderingContext) trocar(WebGL2RenderingContext.prototype);
  } catch {}
  // Áudio: ruído mínimo para o fingerprint do AudioContext.
  try {
    const origem = AnalyserNode.prototype.getFloatFrequencyData;
    AnalyserNode.prototype.getFloatFrequencyData = function (arr) {
      origem.call(this, arr);
      for (let i = 0; i < arr.length; i += 31) arr[i] += ((P.semente + i) % 5) / 1000;
    };
  } catch {}
  // WebRTC: sem vazar o IP real. "relay" só sai por TURN; sem rota, a chamada falha.
  try {
    const Nativo = globalThis.RTCPeerConnection;
    if (Nativo) {
      const Cloak = function (config, ...resto) {
        return new Nativo({ ...(config || {}), iceTransportPolicy: P.webrtc === "relay" ? "relay" : (config && config.iceTransportPolicy) || "relay" }, ...resto);
      };
      Cloak.prototype = Nativo.prototype;
      Object.setPrototypeOf(Cloak, Nativo);
      globalThis.RTCPeerConnection = Cloak;
      for (const nome of ["webkitRTCPeerConnection", "mozRTCPeerConnection"]) {
        if (globalThis[nome]) globalThis[nome] = Cloak;
      }
    }
  } catch {}
  try { Object.defineProperty(window, "rtcPeerConnection", { get: () => undefined, configurable: true }); } catch {}
})();`;
}

// Proxy da conta: aceita host:porta, usuário:senha@host:porta, host:porta:usuário:senha
// e as URLs com http://, https://, socks4:// ou socks5://.
export function proxyDaConta(valor) {
  const bruto = String(valor || "").trim();
  if (!bruto) return null;
  const comEsquema = /^[a-z0-9]+:\/\//i.test(bruto);
  let url;
  if (comEsquema) {
    try { url = new URL(bruto); } catch { return null; }
  } else {
    const partes = bruto.split("@");
    let auth = "";
    let host = bruto;
    if (partes.length === 2) { auth = partes[0]; host = partes[1]; }
    else if (partes.length > 2) return null;
    let usuario = "";
    let senha = "";
    if (auth) [usuario, senha] = auth.split(/:(.*)/s);
    const pedacos = host.split(":");
    if (!pedacos[0] || !/^\d+$/.test(pedacos[1] || "")) return null;
    if (pedacos.length === 4 && !auth) { usuario = pedacos[2]; senha = pedacos[3]; }
    const porta = Number(pedacos[1]);
    if (!Number.isInteger(porta) || porta < 1 || porta > 65535) return null;
    url = new URL(`http://${encodeURIComponent(usuario) || ""}${senha ? ":" + encodeURIComponent(senha) : ""}${usuario ? "@" : ""}${pedacos[0]}:${porta}`);
  }
  const esquema = /^(https|socks4|socks5|http):$/i.test(url.protocol) ? url.protocol.slice(0, -1).toLowerCase() : "http";
  const porta = Number(url.port || (esquema === "https" ? 443 : esquema.startsWith("socks") ? 1080 : 3128));
  if (!url.hostname || !Number.isInteger(porta)) return null;
  return {
    server: `${esquema}://${url.hostname}:${porta}`,
    host: url.hostname,
    porta,
    username: decodeURIComponent(url.username || ""),
    password: decodeURIComponent(url.password || ""),
  };
}
