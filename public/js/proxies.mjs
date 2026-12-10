// Pool de proxies do painel: cadastro, importação em lote, teste de alcance,
// rotação de sessão e queima. O servidor devolve o endereço mascarado — a senha
// do proxy nunca chega ao navegador depois de salva.
import { seletor, instalarSeletores } from "./seletor.mjs?v=1";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const H = {
  carregando: true,
  erro: "",
  proxies: [],
  resumo: { total: 0, ativas: 0, queimadas: 0, rotativas: 0, capacidade: 0 },
  roteamento: { modo: "proxy", usarProxyCriacao: true, rotearGraphApi: true, fallbackPool: true },
  form: null,
  mensagem: "",
  ocupado: "",
  instalado: false,
  api: null,
};

const ROTULO_STATUS = { ativa: "Ativa", queimada: "Queimada", standby: "Reserva" };
const ROTULO_TIPO = { estatica: "Estática", rotativa: "Rotativa" };

function latencia(ms) {
  return Number.isFinite(ms) ? `${ms} ms` : "sem teste";
}

function cartaoFormulario() {
  const f = H.form;
  if (!f) return "";
  const novo = !f.id;
  return `<section class="cartao" data-form-proxy>
    <div class="sem-topo"><div><span class="eyebrow">${novo ? "Nova proxy" : "Editar proxy"}</span><h2>${novo ? "Adicionar ao pool" : esc(f.nome || "Proxy")}</h2></div></div>
    <div class="grade-proxy">
      <label class="campo"><span>Nome</span><input name="nome" maxlength="40" value="${esc(f.nome || "")}" placeholder="4G principal" /></label>
      <label class="campo"><span>Servidor</span><input name="proxy" autocomplete="off" value="${esc(f.proxy || "")}" placeholder="host:porta:usuario:senha" /></label>
      <div class="campo"><span>Tipo</span>${seletor({
        nome: "tipo",
        valor: f.tipo || "estatica",
        opcoes: [
          { v: "estatica", t: "Estática", sub: "IP fixo, boa para cadastro e publicação" },
          { v: "rotativa", t: "Rotativa", sub: "Troca a sessão quando você pedir" },
        ],
      })}</div>
      <label class="campo"><span>País</span><input name="pais" maxlength="30" value="${esc(f.pais || "")}" placeholder="Brasil" /></label>
      <label class="campo"><span>Contas por proxy</span><input name="maxContas" type="number" min="1" max="50" value="${Number(f.maxContas) || 5}" /></label>
      <label class="campo campo-linha"><input name="primario" type="checkbox"${f.primario ? " checked" : ""} /><span>Usar como proxy principal do pool</span></label>
    </div>
    <p class="ajuda">Aceita <code>host:porta</code>, <code>host:porta:usuario:senha</code>, <code>usuario:senha@host:porta</code> e IPv6 entre colchetes.</p>
    <div class="linha-acoes">
      <button class="btn prim" data-acao="salvarProxy">${novo ? "Adicionar proxy" : "Salvar alterações"}</button>
      <button class="btn fant" data-acao="fecharForm">Cancelar</button>
    </div>
  </section>`;
}

function cartaoProxy(p) {
  const status = ROTULO_STATUS[p.status] || p.status;
  const ocupado = H.ocupado === p.id;
  return `<article class="cartao proxy-item" data-id="${esc(p.id)}">
    <div class="proxy-topo">
      <div>
        <h3>${esc(p.nome)}${p.primario ? ' <span class="tag-p">principal</span>' : ""}</h3>
        <p class="ajuda mono">${esc(p.endereco)} · ${esc(p.esquema)}</p>
      </div>
      <span class="selo selo-${p.status === "queimada" ? "erro" : "ok"}">${esc(status)}</span>
    </div>
    <dl class="proxy-dados">
      <div><dt>Tipo</dt><dd>${esc(ROTULO_TIPO[p.tipo] || p.tipo)}</dd></div>
      <div><dt>País</dt><dd>${esc(p.pais || "—")}</dd></div>
      <div><dt>Latência</dt><dd>${esc(latencia(p.latenciaMs))}</dd></div>
      <div><dt>Capacidade</dt><dd>${Number(p.maxContas) || 0} contas</dd></div>
      <div><dt>Credencial</dt><dd>${p.temCredencial ? "com usuário e senha" : "sem autenticação"}</dd></div>
    </dl>
    ${p.status === "queimada" && p.queimadaMotivo ? `<p class="aviso-proxy">${esc(p.queimadaMotivo)}</p>` : ""}
    <div class="linha-acoes">
      <button class="btn sm" data-acao="testar" data-id="${esc(p.id)}"${ocupado ? " disabled" : ""}>${ocupado ? "Testando…" : "Testar"}</button>
      ${p.tipo === "rotativa" ? `<button class="btn sm" data-acao="rotacionar" data-id="${esc(p.id)}">Nova sessão</button>` : ""}
      <button class="btn sm" data-acao="editar" data-id="${esc(p.id)}">Editar</button>
      ${p.status === "queimada" ? "" : `<button class="btn sm perigo" data-acao="queimar" data-id="${esc(p.id)}">Queimar</button>`}
      <button class="btn sm perigo" data-acao="remover" data-id="${esc(p.id)}">Remover</button>
    </div>
  </article>`;
}

function conteudo() {
  if (H.carregando) return `<section class="cartao carregando"><p>Lendo o pool de proxies…</p></section>`;
  if (H.erro) return `<section class="cartao vazio"><h3>Não consegui ler o pool</h3><p>${esc(H.erro)}</p><button class="btn prim" data-acao="recarregar">Tentar de novo</button></section>`;

  const r = H.resumo || {};
  const rot = H.roteamento || {};
  const total = (H.proxies || []).length;
  return `
  <div class="proxy-resumo">
    <div class="cartao mini"><span class="eyebrow">No pool</span><b>${Number(r.total) || 0}</b><small>proxies cadastradas</small></div>
    <div class="cartao mini"><span class="eyebrow">Ativas</span><b>${Number(r.ativas) || 0}</b><small>respondendo ao teste</small></div>
    <div class="cartao mini"><span class="eyebrow">Capacidade</span><b>${Number(r.capacidade) || 0}</b><small>contas distribuíveis</small></div>
    <div class="cartao mini"><span class="eyebrow">Queimadas</span><b>${Number(r.queimadas) || 0}</b><small>fora de uso</small></div>
  </div>

  <section class="cartao">
    <div class="sem-topo"><div><span class="eyebrow">Roteamento</span><h2>Como a operação usa o pool</h2></div></div>
    <div class="grade-proxy">
      <div class="campo"><span>Modo</span>${seletor({
        nome: "modo",
        valor: rot.modo || "proxy",
        opcoes: [
          { v: "proxy", t: "Sair pelo proxy", sub: "Recomendado: cadastro e publicação no mesmo IP" },
          { v: "direto", t: "Conexão direta", sub: "Só para teste, expõe o IP do servidor" },
        ],
      })}</div>
    </div>
    <label class="campo campo-linha"><input name="usarProxyCriacao" type="checkbox"${rot.usarProxyCriacao ? " checked" : ""} /><span>Manter o proxy de criação de cada conta</span></label>
    <label class="campo campo-linha"><input name="rotearGraphApi" type="checkbox"${rot.rotearGraphApi ? " checked" : ""} /><span>Rotear também a Graph API oficial pelo proxy</span></label>
    <label class="campo campo-linha"><input name="fallbackPool" type="checkbox"${rot.fallbackPool ? " checked" : ""} /><span>Cair no pool quando a conta não tiver proxy próprio</span></label>
    <div class="linha-acoes"><button class="btn prim" data-acao="salvarRoteamento">Salvar roteamento</button></div>
  </section>

  <section class="cartao">
    <div class="sem-topo"><div><span class="eyebrow">Importar em lote</span><h2>Uma proxy por linha</h2></div>
      <button class="btn fant" data-acao="abrirForm">+ Nova proxy</button></div>
    <textarea name="lote" rows="5" class="mono" placeholder="user:senha@191.0.0.1:8000&#10;191.0.0.2:1080:user:senha"></textarea>
    <div class="linha-acoes">
      <button class="btn prim" data-acao="importar">Importar linhas</button>
      <button class="btn fant" data-acao="limparQueimadas">Limpar queimadas</button>
      <span class="ajuda" data-importar-aviso>${esc(H.mensagem || "")}</span>
    </div>
  </section>

  ${cartaoFormulario()}

  <section class="proxy-lista">
    <div class="sem-topo"><div><span class="eyebrow">Pool</span><h2>${total} prox${total === 1 ? "y" : "ies"}</h2></div></div>
    ${total
      ? H.proxies.map(cartaoProxy).join("")
      : `<section class="cartao vazio"><h3>Nenhuma proxy no pool</h3><p>Cadastre uma acima para a criação e a publicação saírem pelo mesmo IP.</p><button class="btn prim" data-acao="abrirForm">Adicionar a primeira</button></section>`}
  </section>`;
}

export function vProxies() {
  return `<div class="proxy-tela" data-proxies>
    <div class="sem-topo">
      <div><span class="eyebrow">Infraestrutura</span><h1>Proxies</h1>
        <p class="ajuda">Pool de saída da operação: cadastro, teste de alcance, rotação de sessão e queima.</p></div>
      <button class="btn prim" data-acao="abrirForm">+ Nova proxy</button>
    </div>
    <div data-proxy-conteudo>${conteudo()}</div>
  </div>`;
}

async function carregar() {
  H.carregando = true;
  H.erro = "";
  pintar();
  try {
    const r = await H.api("proxies");
    H.proxies = Array.isArray(r?.proxies) ? r.proxies : [];
    H.resumo = r?.resumo || H.resumo;
    H.roteamento = r?.roteamento || H.roteamento;
  } catch (e) {
    H.erro = e.message;
  } finally {
    H.carregando = false;
    pintar();
  }
}

function pintar() {
  const alvo = document.querySelector("[data-proxy-conteudo]");
  if (alvo) alvo.innerHTML = conteudo();
}

function lerForm() {
  const raiz = document.querySelector("[data-form-proxy]");
  if (!raiz) return null;
  const valor = (nome) => raiz.querySelector(`[name="${nome}"]`)?.value?.trim() ?? "";
  const marcado = (nome) => raiz.querySelector(`[name="${nome}"]`)?.checked === true;
  return {
    id: H.form?.id || "",
    nome: valor("nome"),
    proxy: valor("proxy"),
    tipo: valor("tipo") || "estatica",
    pais: valor("pais"),
    maxContas: Number(valor("maxContas")) || 5,
    primario: marcado("primario"),
  };
}

function corpoRoteamento() {
  const raiz = document.querySelector("[data-proxies]");
  const valor = (nome) => raiz?.querySelector(`[name="${nome}"]`);
  return {
    modo: valor("modo")?.value || "proxy",
    usarProxyCriacao: valor("usarProxyCriacao")?.checked === true,
    rotearGraphApi: valor("rotearGraphApi")?.checked === true,
    fallbackPool: valor("fallbackPool")?.checked === true,
  };
}

export function montarProxies(S, aviso, api) {
  H.api = api;
  instalarSeletores();
  // O render recria a tela inteira: cada raiz nova ganha o seu ouvinte.
  const raiz = document.querySelector("[data-proxies]");
  if (raiz && raiz !== H.raiz) {
    H.raiz = raiz;
    raiz.addEventListener("click", async (evento) => {
      const botao = evento.target.closest("[data-acao]");
      if (!botao || !raiz.contains(botao)) return;
      const acao = botao.dataset.acao;
      const id = botao.dataset.id || "";
      try {
        if (acao === "abrirForm") {
          H.form = { nome: "", proxy: "", tipo: "estatica", pais: "", maxContas: 5, primario: false };
          pintar();
          raiz.querySelector('[data-form-proxy] [name="nome"]')?.focus();
          return;
        }
        if (acao === "fecharForm") { H.form = null; pintar(); return; }
        if (acao === "recarregar") { await carregar(); return; }
        if (acao === "salvarProxy") {
          const corpo = lerForm();
          if (!corpo) return;
          if (corpo.id) await api(`proxies/${encodeURIComponent(corpo.id)}`, { metodo: "PUT", corpo });
          else await api("proxies", { metodo: "POST", corpo });
          H.form = null;
          H.mensagem = "Proxy salva no pool.";
          aviso?.(H.mensagem);
          await carregar();
          return;
        }
        if (acao === "editar") {
          const p = H.proxies.find((x) => x.id === id);
          if (!p) return;
          H.form = { id: p.id, nome: p.nome, proxy: "", tipo: p.tipo, pais: p.pais, maxContas: p.maxContas, primario: p.primario };
          pintar();
          return;
        }
        if (acao === "remover") {
          if (!confirm("Remover esta proxy do pool?")) return;
          await api(`proxies/${encodeURIComponent(id)}`, { metodo: "DELETE" });
          await carregar();
          return;
        }
        if (acao === "queimar") {
          const motivo = prompt("Por que esta proxy está saindo do pool?", "Falhou no teste de alcance.");
          if (motivo === null) return;
          await api(`proxies/${encodeURIComponent(id)}/queimar`, { metodo: "POST", corpo: { motivo } });
          await carregar();
          return;
        }
        if (acao === "rotacionar") {
          await api(`proxies/${encodeURIComponent(id)}/rotacionar`, { metodo: "POST" });
          await carregar();
          return;
        }
        if (acao === "testar") {
          H.ocupado = id;
          pintar();
          const r = await api(`proxies/${encodeURIComponent(id)}/testar`, { metodo: "POST" });
          H.ocupado = "";
          aviso?.(r?.ok ? `Proxy respondeu em ${r.latenciaMs} ms.` : `Proxy não respondeu: ${r?.erro || "sem detalhe"}`);
          await carregar();
          return;
        }
        if (acao === "importar") {
          const texto = raiz.querySelector('[name="lote"]')?.value || "";
          const r = await api("proxies/importar", { metodo: "POST", corpo: { texto } });
          H.mensagem = `${r.adicionadas} adicionada(s), ${r.repetidas} repetida(s), ${r.invalidas?.length || 0} inválida(s).`;
          if (r.invalidas?.length) H.mensagem += ` Primeira: ${r.invalidas[0].motivo}`;
          aviso?.(H.mensagem);
          await carregar();
          return;
        }
        if (acao === "limparQueimadas") {
          const r = await api("proxies/limpar-queimadas", { metodo: "POST" });
          aviso?.(`${r.removidas} proxy(s) queimada(s) removida(s).`);
          await carregar();
          return;
        }
        if (acao === "salvarRoteamento") {
          H.roteamento = await api("proxies/roteamento", { metodo: "PUT", corpo: corpoRoteamento() });
          aviso?.("Roteamento salvo.");
          await carregar();
          return;
        }
      } catch (e) {
        aviso?.(e.message);
      }
    });
  }
  if (H.carregando && !H.proxies.length) carregar();
}
