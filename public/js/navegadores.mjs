// Navegadores anti-detect: Dolphin Anty e AdsPower na API local da máquina.
// A tela configura porta/token (o token nunca volta inteiro), testa a conexão,
// cria o perfil já com o proxy do pool e o fingerprint do aparelho, e abre/fecha.
import { seletor, instalarSeletores } from "./seletor.mjs?v=2";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const H = {
  carregando: true,
  erro: "",
  config: null,
  proxies: [],
  perfis: [],
  motorPerfis: "",
  ocupado: "",
  mensagem: "",
  api: null,
  raiz: null,
};

const MOTORES = [
  ["companion", "Companion", "Extensão no seu Chrome. Sem navegador externo."],
  ["dolphin", "Dolphin Anty", "API local em 127.0.0.1:3001 com token pessoal."],
  ["adspower", "AdsPower", "API local em 127.0.0.1:50325 com API Key."],
];

const RETENCAO = [
  ["keep", "Manter o perfil salvo", "Abre de novo quando quiser; reserva uma vaga no navegador."],
  ["close", "Apagar depois do lote", "Fecha e remove o perfil para liberar espaço."],
];

function aparelhos() {
  const lista = H.config?.aparelhos || {};
  return Object.entries(lista).map(([id, a]) => [id, a.rotulo, `${a.familia} · ${a.tela?.[0]}×${a.tela?.[1]} · hash fixo`]);
}

function selo(on, textoOk, textoOff) {
  return `<span class="selo ${on ? "selo-ok" : "selo-erro"}">${esc(on ? textoOk : textoOff)}</span>`;
}

function cartaoMotor() {
  const c = H.config || {};
  return `<section class="cartao">
    <div class="sem-topo"><div><span class="eyebrow">Motor da operação</span><h2>Onde a conta nasce</h2>
      <p class="ajuda">O Companion continua sendo o cérebro. Dolphin e AdsPower entram como o navegador que carrega o fingerprint, o proxy e a extensão.</p></div>
      ${selo(c.motor === "companion" || (c.motor === "dolphin" ? c.dolphin?.conectado : c.adspower?.conectado), "Pronto", "Sem conexão")}</div>
    <div class="chips-linha">${MOTORES.map(
      ([id, titulo, nota]) => `<button type="button" class="chip-opcao${c.motor === id ? " ativa" : ""}" data-acao="motor" data-valor="${id}" title="${esc(nota)}"><b>${esc(titulo)}</b><small>${esc(nota)}</small></button>`
    ).join("")}</div>
    <div class="campo"><span>Aparelho / fingerprint</span>${`<div class="chips-linha">${aparelhos()
      .map(([id, titulo, nota]) => `<button type="button" class="chip-opcao${c.aparelho === id ? " ativa" : ""}" data-acao="aparelho" data-valor="${id}"><b>${esc(titulo)}</b><small>${esc(nota)}</small></button>`)
      .join("")}</div>`}</div>
    <div class="grade-criador-2">
      <label class="campo campo-linha"><input type="checkbox" name="extensao"${c.extensao ? " checked" : ""} /><span>Injetar a extensão do Companion no perfil</span></label>
      <label class="campo campo-linha"><input type="checkbox" name="cloaker"${c.cloaker ? " checked" : ""} /><span>Cloaker ligado em todo perfil (WebRTC, canvas, fontes)</span></label>
    </div>
    <p class="ajuda">O hash de aparelho da extensão usa a mesma semente do perfil: iPhone 15 Pro, MacBook Pro ou Galaxy S24. Foto, vídeo e Story já saem com a etiqueta do mesmo aparelho.</p>
  </section>`;
}

function cartaoDolphin() {
  const d = H.config?.dolphin || {};
  const automacao = H.config?.motor === "dolphin";
  return `<section class="cartao navegador-caixa${automacao ? " ativa" : ""}">
    <div class="navegador-topo">
      <div><span class="eyebrow">Dolphin Anty · local</span><h3>API do seu computador</h3>
        <small class="ajuda">O token fica criptografado nesta máquina (AES-256-GCM) e nunca é enviado para fora.</small></div>
      ${selo(d.conectado, "Conectado", "Desconectado")}
    </div>
    <div class="grade-criador-2">
      <label class="campo"><span>Porta da API local</span><input name="dolphinPorta" type="number" min="1" max="65535" value="${Number(d.porta) || 3001}" /><small class="dica">Padrão 3001 · endereço http://127.0.0.1:${Number(d.porta) || 3001}</small></label>
      <label class="campo"><span>Token pessoal do Dolphin</span><input name="dolphinToken" type="password" autocomplete="off" placeholder="${d.temToken ? `já gravado (${esc(d.fim)})` : "Cole seu token do Dolphin aqui"}" /><small class="dica">${d.temToken ? "Deixe em branco para manter o token atual." : "Dolphin → Configurações → API."}</small></label>
    </div>
    <div class="linha-acoes">
      <button class="btn prim sm" data-acao="salvarDolphin">Salvar</button>
      <button class="btn fant sm" data-acao="testar" data-motor="dolphin"${H.ocupado === "dolphin" ? " disabled" : ""}>${H.ocupado === "dolphin" ? "Testando…" : "Testar conexão"}</button>
    </div>
  </section>`;
}

function cartaoAdsPower() {
  const a = H.config?.adspower || {};
  const automacao = H.config?.motor === "adspower";
  return `<section class="cartao navegador-caixa${automacao ? " ativa" : ""}">
    <div class="navegador-topo">
      <div><span class="eyebrow">AdsPower · local</span><h3>Local API</h3>
        <small class="ajuda">Só aceita endereço local. A API Key fica criptografada nesta máquina.</small></div>
      ${selo(a.conectado, "Conectado", "Desconectado")}
    </div>
    <div class="grade-criador-2">
      <label class="campo"><span>Endereço da Local API</span><input name="adsUrl" value="${esc(a.url || "http://127.0.0.1:50325")}" placeholder="http://127.0.0.1:50325" /><small class="dica">Padrão http://127.0.0.1:50325</small></label>
      <label class="campo"><span>API Key</span><input name="adsChave" type="password" autocomplete="off" placeholder="${a.temChave ? `já gravada (${esc(a.fim)})` : "Cole a API Key do AdsPower"}" /><small class="dica">${a.temChave ? "Deixe em branco para manter a chave atual." : "AdsPower → Configurações → API."}</small></label>
      <label class="campo"><span>Grupo dos perfis</span><input name="adsGrupo" value="${esc(a.grupo || "0")}" placeholder="0" /><small class="dica">0 = grupo padrão.</small></label>
      <div class="campo"><span>Depois de criar a conta</span>${seletor({
        nome: "adsRetencao",
        valor: a.retencao || "keep",
        opcoes: RETENCAO.map(([v, t, sub]) => ({ v, t, sub })),
      })}</div>
    </div>
    <div class="linha-acoes">
      <button class="btn prim sm" data-acao="salvarAds">Salvar</button>
      <button class="btn fant sm" data-acao="testar" data-motor="adspower"${H.ocupado === "adspower" ? " disabled" : ""}>${H.ocupado === "adspower" ? "Testando…" : "Testar conexão"}</button>
    </div>
  </section>`;
}

function cartaoPerfis() {
  const c = H.config || {};
  const motor = ["dolphin", "adspower"].includes(H.motorPerfis) ? H.motorPerfis : c.motor === "dolphin" || c.motor === "adspower" ? c.motor : "";
  if (!motor) {
    return `<section class="cartao">
      <div class="sem-topo"><div><span class="eyebrow">Perfis</span><h2>Criar e abrir perfis</h2></div></div>
      <p class="ajuda">Escolha Dolphin Anty ou AdsPower como motor para criar perfis com proxy e fingerprint. No Companion, a conta nasce na aba do seu Chrome.</p>
    </section>`;
  }
  const proxies = (H.proxies || []).filter((p) => p.status === "ativa");
  return `<section class="cartao">
    <div class="sem-topo"><div><span class="eyebrow">Perfis</span><h2>Perfil já com proxy e aparelho</h2>
      <p class="ajuda">Cada perfil nasce com o UA, a tela e o hash do aparelho escolhido e com a proxy do pool. Abrir devolve a porta de automação para o Companion.</p></div>
      <button class="btn fant sm" data-acao="listarPerfis" data-motor="${motor}">Atualizar lista</button></div>
    <div class="grade-criador-2">
      <label class="campo"><span>Nome do perfil</span><input name="perfilNome" maxlength="60" placeholder="Hydra · @conta" /></label>
      <div class="campo"><span>Proxy do pool</span>${seletor({
        nome: "perfilProxy",
        valor: "",
        vazio: "Sem proxy (só o fingerprint)",
        opcoes: proxies.map((p) => ({ v: p.id, t: p.nome, sub: p.endereco })),
      })}</div>
    </div>
    <div class="linha-acoes">
      <button class="btn prim sm" data-acao="criarPerfil" data-motor="${motor}"${H.ocupado === "criar" ? " disabled" : ""}>${H.ocupado === "criar" ? "Criando…" : "Criar perfil"}</button>
      <span class="ajuda">${esc(H.mensagem)}</span>
    </div>
    ${(H.perfis || []).length
      ? `<div class="perfis-lista">${H.perfis
          .map(
            (p) => `<div class="perfil-linha"><span class="perfil-nome">${esc(p.nome || p.id)}</span><code class="perfil-id">${esc(p.id)}</code>
              <span class="linha-acoes"><button class="btn sm" data-acao="abrirPerfil" data-motor="${motor}" data-id="${esc(p.id)}">Abrir</button>
              <button class="btn sm fant" data-acao="fecharPerfil" data-motor="${motor}" data-id="${esc(p.id)}">Fechar</button></span></div>`
          )
          .join("")}</div>`
      : `<p class="ajuda">Nenhum perfil carregado ainda. Clique em Atualizar lista ou crie o primeiro.</p>`}
  </section>`;
}

function cartaoFluxo() {
  return `<section class="cartao">
    <div class="sem-topo"><div><span class="eyebrow">Como o fluxo funciona</span><h2>Da proxy ao hash, tudo casado</h2></div></div>
    <ol class="navegador-passos">
      <li><b>Proxy</b> — a vaga é reservada no pool e vai junto com o perfil (HTTP ou SOCKS5, com usuário e senha).</li>
      <li><b>Fingerprint</b> — aparelho escolhido define UA, plataforma, tela e escala. O mesmo aparelho assina a foto e o vídeo no EXIF.</li>
      <li><b>Extensão</b> — o perfil recebe o Companion e o cloaker (WebRTC, canvas, fontes e timezone). Nada de vazar o Chrome real.</li>
      <li><b>Abertura</b> — abrir devolve o WebSocket e a porta de depuração. O Companion assume a aba e conduz o cadastro.</li>
      <li><b>Encerramento</b> — fechar o perfil libera a vaga. Com retenção <i>manter</i>, o perfil volta quando você quiser.</li>
    </ol>
  </section>`;
}

function conteudo() {
  if (H.carregando) return `<section class="cartao carregando"><p>Lendo a configuração dos navegadores…</p></section>`;
  if (H.erro) return `<section class="cartao vazio"><h3>Não consegui abrir os navegadores</h3><p>${esc(H.erro)}</p><button class="btn prim" data-acao="recarregar">Tentar de novo</button></section>`;
  return `${cartaoMotor()}${cartaoDolphin()}${cartaoAdsPower()}${cartaoPerfis()}${cartaoFluxo()}`;
}

export function vNavegadores() {
  return `<div class="navegador-tela" data-navegadores>
    <div class="sem-topo">
      <div><span class="eyebrow">Infraestrutura</span><h1>Navegadores anti-detect</h1>
        <p class="ajuda">Dolphin Anty e AdsPower entram como o navegador da operação: proxy, fingerprint de iPhone/MacBook/Android e extensão, tudo no mesmo perfil.</p></div>
      <a class="btn fant" href="#proxies">Abrir pool de proxies</a>
    </div>
    <div data-navegador-conteudo>${conteudo()}</div>
  </div>`;
}

async function carregar() {
  H.carregando = true;
  H.erro = "";
  pintar();
  try {
    const [cfg, pool] = await Promise.all([H.api("navegadores"), H.api("proxies")]);
    H.config = cfg.config;
    H.proxies = Array.isArray(pool?.proxies) ? pool.proxies : [];
  } catch (e) {
    H.erro = e.message;
  } finally {
    H.carregando = false;
    pintar();
  }
}

function pintar() {
  const alvo = document.querySelector("[data-navegador-conteudo]");
  if (alvo) alvo.innerHTML = conteudo();
}

function valor(nome) {
  return document.querySelector(`[data-navegadores] [name="${nome}"]`)?.value?.trim() ?? "";
}

async function salvar(corpo, texto) {
  const r = await H.api("navegadores", { metodo: "PUT", corpo });
  H.config = r.config;
  H.mensagem = texto;
  pintar();
}

export function montarNavegadores(S, aviso, api) {
  H.api = api;
  instalarSeletores();
  const raiz = document.querySelector("[data-navegadores]");
  if (raiz && raiz !== H.raiz) {
    H.raiz = raiz;
    raiz.addEventListener("click", async (evento) => {
      const botao = evento.target.closest("[data-acao]");
      if (!botao || !raiz.contains(botao)) return;
      const acao = botao.dataset.acao;
      try {
        if (acao === "recarregar") return await carregar();
        if (acao === "motor") {
          await salvar({ motor: botao.dataset.valor }, `Motor: ${botao.dataset.valor}.`);
          return;
        }
        if (acao === "aparelho") {
          await salvar({ aparelho: botao.dataset.valor }, `Aparelho: ${botao.dataset.valor}.`);
          return;
        }
        if (acao === "salvarDolphin") {
          await salvar({ dolphin: { porta: Number(valor("dolphinPorta")) || 3001, token: valor("dolphinToken") } }, "Dolphin salvo.");
          return;
        }
        if (acao === "salvarAds") {
          await salvar(
            { adspower: { url: valor("adsUrl"), chave: valor("adsChave"), grupo: valor("adsGrupo"), retencao: valor("adsRetencao") } },
            "AdsPower salvo."
          );
          return;
        }
        if (acao === "testar") {
          H.ocupado = botao.dataset.motor;
          pintar();
          try {
            const r = await api("navegadores/testar", { metodo: "POST", corpo: { motor: botao.dataset.motor } });
            H.mensagem = `${r.navegador || r.motor} conectado${r.versao ? ` · ${r.versao}` : ""}.`;
            aviso?.(H.mensagem);
          } finally {
            H.ocupado = "";
            await carregar();
          }
          return;
        }
        if (acao === "listarPerfis") {
          H.motorPerfis = botao.dataset.motor;
          H.ocupado = "lista";
          const r = await api(`navegadores/perfis?motor=${encodeURIComponent(H.motorPerfis)}`);
          H.perfis = r.perfis || [];
          H.ocupado = "";
          pintar();
          return;
        }
        if (acao === "criarPerfil") {
          H.ocupado = "criar";
          pintar();
          try {
            const proxyId = valor("perfilProxy");
            const r = await api("navegadores/perfil", {
              metodo: "POST",
              corpo: { motor: botao.dataset.motor, nome: valor("perfilNome"), aparelho: H.config?.aparelho, proxyId },
            });
            H.mensagem = `Perfil ${r.perfil?.id || ""} criado${r.proxy ? ` com proxy ${r.proxy}` : ""}.`;
            aviso?.(H.mensagem);
          } finally {
            H.ocupado = "";
            pintar();
          }
          return;
        }
        if (acao === "abrirPerfil") {
          const r = await api("navegadores/abrir", { metodo: "POST", corpo: { motor: botao.dataset.motor, id: botao.dataset.id } });
          H.mensagem = `Perfil aberto${r.porta ? ` na porta ${r.porta}` : ""}.`;
          aviso?.(H.mensagem);
          pintar();
          return;
        }
        if (acao === "fecharPerfil") {
          await api("navegadores/fechar", { metodo: "POST", corpo: { motor: botao.dataset.motor, id: botao.dataset.id } });
          H.mensagem = "Perfil fechado; vaga liberada.";
          pintar();
          return;
        }
      } catch (e) {
        H.ocupado = "";
        pintar();
        aviso?.(e.message);
      }
    });
    raiz.addEventListener("change", async (evento) => {
      const alvo = evento.target;
      if (!alvo?.name) return;
      try {
        if (alvo.name === "extensao" || alvo.name === "cloaker") {
          await salvar({ [alvo.name]: alvo.checked === true }, "Preferência salva.");
        }
      } catch (e) {
        aviso?.(e.message);
      }
    });
  }
  if (H.carregando && !H.config) carregar();
}
