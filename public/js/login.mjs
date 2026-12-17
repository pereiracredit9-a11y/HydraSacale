// Tela de login/cadastro do estúdio (Supabase Auth) e o gate que cobre o app quando não logado.
// Modo local (sem Supabase): o gate libera tudo, igual a antes.
import { vLogoAnimada, repetirLogo } from "./brand-logo.mjs";
import { montarCenaVisualLogin, pulsarCenaLogin } from "./login-visual.mjs?v=1";
const S = { estado: null, modo: typeof location !== "undefined" && new URLSearchParams(location.search).get("cadastro") === "1" ? "fechado" : "entrar", carregando: false, erro: "", aviso: "", manterConectado: true };

export async function lerEstadoLogin() {
  try {
    const r = await fetch("/api/auth/estado", { headers: { "x-estudio": "1" } });
    S.estado = await r.json();
  } catch {
    S.estado = { supabase: false, logado: false, usuario: null };
  }
  return S.estado;
}

function esc(t) { return String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

function painelFechado() {
  return `
    <div class="login-card login-card-fechado">
      <section class="login-form-lado login-fechado" role="alert">
        <span class="login-eyebrow">ORGANIZAÇÃO FECHADA</span>
        <h1 class="login-logo">Acesso somente<br>por convite.</h1>
        <p class="login-sub"><b>Não aceitamos login nem criação de conta de qualquer pessoa.</b> O Hydra Scale é uma organização fechada: só entra quem recebeu um convite individual de um administrador.</p>
        <ul class="login-fechado-lista">
          <li>Já tem convite? Abra o link que recebeu e crie a sua senha.</li>
          <li>Já tem conta? Volte e entre com seu e-mail e senha.</li>
          <li>Não foi convidado? Não há como solicitar acesso por aqui.</li>
        </ul>
        <button class="login-btn" type="button" id="loginTroca">Voltar para entrar</button>
        <p class="login-legal"><a href="/termos.html" target="_blank" rel="noopener">Termos</a> · <a href="/privacidade.html" target="_blank" rel="noopener">Privacidade</a> · <a href="/denuncias.html" target="_blank" rel="noopener">Denúncias</a></p>
      </section>
    </div>`;
}

function formulario() {
  if (S.modo === "fechado") return painelFechado();
  const entrar = true;
  return `
    <div class="login-card">
      <aside class="login-visual">
        <span class="login-cena-dica" aria-hidden="true"><i></i>mova o cursor · toque para pulsar</span>
        <div class="login-brand"><img src="/img/estudio-192.png?v=hydra-1" alt=""><div>Hydra Scale<span>SEU ESPAÇO CRIATIVO</span></div></div>
        <div class="login-visual-corpo">
          <div class="login-mascote">${vLogoAnimada()}<button class="logo-replay" type="button" data-logo-replay aria-label="Repetir animação da logo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/></svg>Rever animação</button></div>
          <p class="login-visual-frase">Você cria.<br><b>Hydra Scale cuida.</b></p>
          <p class="login-visual-descricao">Das ideias às conversas, um espaço para dar vida ao seu conteúdo.</p>
        </div>
        <div class="login-visual-pe"><span>CRIAR. PUBLICAR. CONECTAR.</span><span>Instagram · TikTok · YouTube</span></div>
      </aside>
      <section class="login-form-lado">
        <button class="login-mobile-brand" type="button" data-logo-replay aria-label="Rever animação da logo">${vLogoAnimada(true)}<span>Hydra Scale</span></button>
        <span class="login-eyebrow">${entrar ? "BOM TER VOCÊ POR AQUI" : "SUAS IDEIAS COMEÇAM AQUI"}</span>
        <h1 class="login-logo">${entrar ? "Vamos criar<br>algo incrível?" : "Seu próximo<br>capítulo começa aqui."}</h1>
        <p class="login-sub">${entrar ? "Entre na sua conta e faça acontecer." : "Crie sua conta e dê espaço às suas ideias."}</p>
        <form id="loginForm" autocomplete="on">
          ${entrar ? "" : `
          <div class="login-campo">
            <label for="lgNome">Seu nome</label>
            <input type="text" id="lgNome" placeholder="Como quer ser chamado?" autocomplete="name">
          </div>
          <div class="login-campo">
            <label for="lgInstagram">Seu @ do Instagram</label>
            <input type="text" id="lgInstagram" placeholder="@seuperfil" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="40">
            <small style="opacity:.7;font-size:11px">Usamos para liberar a API oficial do Instagram na sua conta.</small>
          </div>`}
          <div class="login-campo">
            <label for="lgEmail">Email</label>
            <input type="email" id="lgEmail" placeholder="voce@email.com" autocomplete="email" required>
          </div>
          <div class="login-campo">
            <label for="lgSenha">Senha</label>
            <div class="login-senha">
              <input type="password" id="lgSenha" placeholder="${entrar ? "Sua senha" : "Mínimo 6 caracteres"}" autocomplete="${entrar ? "current-password" : "new-password"}" required minlength="6">
              <button type="button" class="login-ver" data-acao="verSenha" aria-label="Mostrar senha">👁</button>
            </div>
          </div>
          ${entrar ? "" : `<label style="display:flex;align-items:flex-start;gap:8px;margin:12px 0;font-size:13px;line-height:1.5"><input type="checkbox" id="lgTermos" style="margin-top:3px"> <span>Li e aceito os <a href="/termos.html" target="_blank" rel="noopener">Termos de Uso</a> e a <a href="/privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a>.</span></label>${S.estado?.turnstile ? `<div id="lgCaptcha" style="margin:8px 0 12px"></div>` : ""}`}
          ${entrar ? `<label style="display:flex;align-items:center;gap:8px;margin:12px 0"><input type="checkbox" id="lgManter" ${S.manterConectado ? "checked" : ""}> Manter conectado neste dispositivo</label>` : ""}
          ${S.erro ? `<div class="login-erro" role="alert">${esc(S.erro)}</div>` : ""}
          ${S.aviso ? `<div class="login-aviso" role="status">${esc(S.aviso)}</div>` : ""}
          <button class="login-btn" type="submit" ${S.carregando ? "disabled" : ""}>${S.carregando ? "Um instante…" : entrar ? "Entrar" : "Criar conta"}</button>
        </form>
        ${S.estado?.metaLogin ? `<div class="login-ou"><span>ou</span></div><button type="button" class="login-meta" id="loginMeta" ${S.carregando ? "disabled" : ""}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 15c0-4 2-8 4-8 3 0 5 10 8 10 2 0 3-3 3-5s-1-5-3-5c-3 0-5 8-8 8-1 0-2-1-2-2"/></svg> Continuar com Meta</button>` : ""}
        <p class="login-troca">Não tem conta? <button type="button" id="loginTroca">Saiba como entrar</button></p>
        <div class="login-assinatura"><span></span> Um espaço seu. Do seu jeito.<span></span></div>
        <p style="text-align:center;font-size:12px;margin:10px 0 0;opacity:.75"><a href="/termos.html" target="_blank" rel="noopener">Termos de Uso</a> · <a href="/privacidade.html" target="_blank" rel="noopener">Privacidade</a> · <a href="/denuncias.html" target="_blank" rel="noopener">Denúncias</a></p>
      </section>
    </div>`;
}

export function vLogin() {
  if (S.estado?.precisaConfigurar) {
    const faltando = S.estado.faltando || [];
    return `<div class="login-fundo"><div class="login-centro"><section class="login-config" role="alert"><div class="login-visual-logo"><img src="/img/estudio-192.png?v=hydra-1" alt=""></div><span class="rotulo">CONFIGURAÇÃO DO ESTÚDIO</span><h1>Falta configurar o acesso</h1><p>O projeto está publicado, mas faltam variáveis obrigatórias do Supabase no Vercel. Adicione-as em <b>Settings → Environment Variables</b> e faça um novo deploy:</p><ul>${faltando.map((nome) => `<li><code>${esc(nome)}</code></li>`).join("")}</ul><p>Use os valores do seu próprio projeto Supabase. Não publique chaves secretas no GitHub nem em variáveis com prefixo <code>NEXT_PUBLIC_</code>.</p></section></div></div>`;
  }
  if (!S.estado?.supabase) return ""; // sem Supabase: sem gate
  if (S.estado?.logado) return "";
  return `<div class="login-fundo"><div class="login-centro">${formulario()}</div></div>`;
}

export function montarLogin(recarregar) {
  if (!S.estado?.supabase || S.estado?.logado) return;
  const $l = (s, el = document) => el.querySelector(s); // o $ do app.mjs não chega aqui
  const form = $l("#loginForm");
  if (typeof montarCenaVisualLogin === "function") { try { montarCenaVisualLogin(); } catch { /* cena decorativa opcional */ } }
  const pulsar = (x, y, forca) => { if (typeof pulsarCenaLogin === "function") { try { pulsarCenaLogin(x, y, forca); } catch { /* cena decorativa opcional */ } } };
  document.querySelectorAll("[data-logo-replay]").forEach(button => button.addEventListener("click", () => repetirLogo(button.closest(".login-mascote, .login-mobile-brand")?.querySelector(".logo-motion"))));
  document.querySelectorAll?.("#loginForm input").forEach?.((campo) => {
    if (typeof campo?.addEventListener !== "function") return;
    const id = campo.id || "";
    const eSenha = id === "lgSenha";
    campo.addEventListener("input", () => pulsar(eSenha ? 0.34 + Math.random() * 0.32 : 0.24 + Math.random() * 0.52, eSenha ? 0.64 : 0.4 + Math.random() * 0.24, eSenha ? 0.55 : 0.42));
    if (!eSenha) campo.addEventListener("keydown", (ev) => { if (ev.key === "Enter") pulsar(0.5, 0.58, 0.9); });
  });
  const senha = $l("#lgSenha");
  senha?.addEventListener("focus", () => $l(".login-fundo")?.classList.add("senha-focada"));
  senha?.addEventListener("blur", () => $l(".login-fundo")?.classList.remove("senha-focada"));
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      pulsar(0.5, 0.58, 1.35);
      S.carregando = true; S.erro = ""; S.aviso = "";
      const email = $l("#lgEmail")?.value || "";
      const senha = $l("#lgSenha")?.value || "";
      const nome = $l("#lgNome")?.value || "";
      S.manterConectado = $l("#lgManter")?.checked === true;
      atualizarLogin(recarregar);
      try {
        if (S.modo === "entrar") {
          const r = await fetch("/api/auth/entrar", { method: "POST", headers: { "x-estudio": "1", "Content-Type": "application/json" }, body: JSON.stringify({ email, senha, manterConectado: S.manterConectado }) });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.erro || "Não consegui entrar.");
          S.estado = { supabase: true, logado: true, usuario: { email: d.email } };
          recarregar();
        } else {
          if (!$l("#lgTermos")?.checked) throw new Error("Aceite os Termos de Uso e a Política de Privacidade para criar a conta.");
          const captcha = S.estado?.turnstile ? (window.turnstile?.getResponse?.(captchaId) || "") : "";
          if (S.estado?.turnstile && !captcha) throw new Error("Confirme que você não é um robô.");
          const r = await fetch("/api/auth/cadastrar", { method: "POST", headers: { "x-estudio": "1", "Content-Type": "application/json" }, body: JSON.stringify({ email, senha, nome, instagram: $l("#lgInstagram")?.value || "", termos: true, turnstile: captcha }) });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.erro || "Não consegui criar a conta.");
          S.modo = "entrar";
          S.estado = { supabase: true, logado: false, usuario: null };
          S.aviso = d.aprovacao === "pendente"
            ? "Conta criada! Ela está aguardando a aprovação do administrador. Assim que for liberada, é só entrar."
            : d.precisaConfirmar
            ? "Conta criada. A confirmação de email ainda está habilitada no serviço de cadastro."
            : "Conta criada com sucesso! Entre com seu email e senha.";
          const url = new URL(location.href);
          url.searchParams.delete("cadastro");
          history.replaceState(null, "", url.pathname + url.search + url.hash);
        }
      } catch (err) {
        S.erro = err.message; try { window.turnstile?.reset?.(captchaId); } catch { /* sem captcha */ }
      } finally {
        S.carregando = false;
        atualizarLogin(recarregar);
      }
    });
  }
  if (S.modo === "cadastrar" && S.estado?.turnstile && $l("#lgCaptcha")) carregarCaptcha(S.estado.turnstile);
  $l("#loginMeta")?.addEventListener("click", async () => {
    S.erro = ""; S.carregando = true; atualizarLogin(recarregar);
    try {
      const r = await fetch("/api/auth/meta", { headers: { "x-estudio": "1" } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.url) throw new Error(d.erro || "Não consegui abrir o login com Meta.");
      location.assign(d.url);
    } catch (err) { S.erro = err.message; S.carregando = false; atualizarLogin(recarregar); }
  });
  const troca = $l("#loginTroca");
  if (troca) troca.addEventListener("click", () => { S.modo = S.modo === "entrar" ? "fechado" : "entrar"; S.erro = ""; S.aviso = ""; atualizarLogin(recarregar); });
  const ver = $l('[data-acao="verSenha"]');
  if (ver) ver.addEventListener("click", () => {
    const campo = $l("#lgSenha");
    if (campo) { campo.type = campo.type === "password" ? "text" : "password"; ver.classList.toggle("ativo"); }
  });
}

let captchaId = null;
function carregarCaptcha(siteKey) {
  const pintar = () => { const el = document.getElementById("lgCaptcha"); if (el && window.turnstile) captchaId = window.turnstile.render(el, { sitekey: siteKey, theme: "dark" }); };
  if (window.turnstile) return pintar();
  if (document.getElementById("cf-turnstile-api")) return;
  const s = document.createElement("script"); s.id = "cf-turnstile-api"; s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.onload = pintar; document.head.append(s);
}

function atualizarLogin(recarregar) {
  const $l = (s, el = document) => el.querySelector(s);
  const fundo = $l(".login-fundo");
  if (fundo) fundo.outerHTML = vLogin();
  else document.body.insertAdjacentHTML("beforeend", vLogin());
  montarLogin(recarregar);
}

// Registra a conexão Zernio no banco quando o usuário está logado (chamado depois de salvar a chave).
export async function registrarZernioNoBanco() {
  try { await fetch("/api/auth/registrar-zernio", { method: "POST", headers: { "x-estudio": "1" } }); } catch {}
}

// Boas-vindas da fase de testes, por usuário e versão neste dispositivo.
export function mostrarBoasVindas(usuario) {
  if (!usuario?.id || document.querySelector('#boasVindasTeste')) return;
  const chave = 'estudio-boas-vindas-teste-v1-' + usuario.id;
  try { if (localStorage.getItem(chave)) return; } catch {}
  const nome = usuario.nome || usuario.email?.split('@')[0] || 'criador';
  const dialog = document.createElement('dialog');
  dialog.id = 'boasVindasTeste';
  dialog.style.cssText = 'max-width:460px;width:calc(100% - 40px);box-sizing:border-box;padding:28px;border:1px solid #6574a6;border-radius:20px;background:#161b2b;color:#fff;line-height:1.6';
  dialog.setAttribute('aria-labelledby', 'bemVindoTitulo');
  dialog.innerHTML = '<span>HYDRA SCALE PRO · FASE DE TESTES</span><h2 id="bemVindoTitulo">Bem-vindo, ' + esc(nome) + '!</h2><p>Seu espaço para criar, organizar e publicar conteúdo está pronto para você explorar.</p><p>Estamos em fase de testes: alguns recursos podem mudar ou apresentar instabilidades. Conte para quem te convidou o que funcionou e o que podemos melhorar.</p><p>Comece em Ajustes para conectar suas contas. Depois, organize sua pauta e revise seus conteúdos antes de publicar.</p><button class="btn prim" autofocus>Entendi, vamos começar</button>';
  const fechar = () => { try { localStorage.setItem(chave, '1'); } catch {} dialog.close(); dialog.remove(); };
  dialog.querySelector('button').addEventListener('click', fechar);
  dialog.addEventListener('cancel', e => { e.preventDefault(); fechar(); });
  document.body.append(dialog);
  dialog.showModal();
}
