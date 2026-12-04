// Painel de administração (só aparece para o administrador; o servidor confere o acesso em toda chamada).
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const quando = (v) => { try { return v ? new Date(v).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "nunca"; } catch { return "—"; } };
const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICO = {
  geral: I('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
  saude: I('<path d="M3 12h4l2-6 4 12 2-6h6"/>'),
  usuarios: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 20a6 6 0 0 0-2.5-4.9"/>'),
  extensao: I('<path d="M9 3h6v4h3a1 1 0 0 1 1 1v4h-3a2 2 0 1 0 0 4h3v3a1 1 0 0 1-1 1h-4v-3a2 2 0 1 0-4 0v3H6a1 1 0 0 1-1-1v-4h3a2 2 0 1 0 0-4H5V8a1 1 0 0 1 1-1h3z"/>'),
  convites: I('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  avisos: I('<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M17 9a4 4 0 0 1 0 6"/>'),
  seguranca: I('<path d="M12 3 4 6v6c0 4.5 3.3 8.2 8 9 4.7-.8 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>'),
  config: I('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  transferir: I('<path d="M4 8h14l-4-4M20 16H6l4 4"/>'),
  insta: I('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".8" fill="currentColor"/>'),
  alerta: I('<path d="M12 3 2.5 20h19z"/><path d="M12 10v4M12 17.5v.01"/>'),
  funcoes: I('<path d="m5 12 4.5 4.5L19 7"/>'),
  machine: I('<rect x="3" y="5" width="13" height="14" rx="2.5"/><path d="m16 10 5-3v10l-5-3"/><path d="M8 9.5v5l4-2.5z"/>'),
};
const ABAS = [["geral", "Visão geral"], ["usuarios", "Usuários"], ["transferir", "Transferir contas"], ["saude", "Saúde e tráfego"], ["extensao", "Extensão"], ["convites", "Convites e links"], ["avisos", "Avisos"], ["seguranca", "Segurança"], ["machine", "Machine Studio"], ["config", "Configurações"]];const STATUS = { aprovado: "Aprovado", pendente: "Aguardando", vencido: "Vencido", bloqueado: "Bloqueado", banido: "Banido" };
const EVENTOS = { "login.falha": "Falha de login", "licenca.invalida": "Chave inválida na extensão", "licenca.bloqueada": "Extensão bloqueada por excesso de tentativas", "acesso.negado": "Acesso negado (conta sem liberação)", "limite.excedido": "Limite de requisições excedido", "csrf.bloqueado": "Pedido de origem estranha bloqueado", "admin.tentativa": "Tentativa de abrir o painel admin", "usuario.cadastrado": "Novo cadastro", "captcha.falha": "Captcha falhou no cadastro", "conta.excluida": "Conta excluída pela própria pessoa" };
const nomeEvento = (t) => EVENTOS[t] || (t.startsWith("alerta.") ? "Alerta enviado: " + t.slice(7) : "") || (t.startsWith("admin.") ? "Ação do admin: " + t.slice(6).replace(/_/g, " ") : t);
const E = { aba: "geral", saude: null, resumo: null, usuarios: null, avisos: null, seg: null, busca: "", filtro: "todos", msg: "", erro: "", link: null, confirma: "", carregando: false, ctx: null, tr: { de: "", para: "", previa: null, ids: [] } };
const raiz = () => document.getElementById("admin");

function pinta() {
  const r = raiz(); if (!r) return;
  const corpo = { geral: vGeral, config: vConfig, saude: vSaude, usuarios: vUsuarios, transferir: vTransferir, extensao: vExtensao, convites: vConvites, avisos: vAvisos, seguranca: vSeguranca, machine: vMachineAdmin }[E.aba]();
  const s = E.resumo, rf = s?.resumoFuncoes, pend = s?.usuarios?.pendente || 0;
  const pilula = !rf ? "" : rf.problema ? `<span class="adm-pill critico"><i></i>${rf.problema} função(ões) com problema</span>` : rf.atencao ? `<span class="adm-pill atencao"><i></i>${rf.atencao} em atenção</span>` : `<span class="adm-pill ok"><i></i>Tudo operando</span>`;
  const titulo = ABAS.find(([k]) => k === E.aba)?.[1] || "";
  r.innerHTML = `<div class="adm-layout"><aside class="adm-nav" aria-label="Seções do painel"><div class="adm-marca"><span class="adm-marca-ico">${ICO.seguranca}</span><div><b>Administração</b><small>Hydra Scale</small></div></div><nav role="tablist">${ABAS.map(([k, n]) => `<button role="tab" aria-selected="${E.aba === k}" data-adm="aba" data-aba="${k}">${ICO[k]}<span>${n}</span>${k === "usuarios" && pend ? `<i class="adm-badge">${pend}</i>` : ""}</button>`).join("")}</nav></aside>
  <div class="adm-main"><header class="adm-topo"><div><span class="adm-eyebrow">ÁREA RESTRITA</span><h2>${titulo}</h2></div><div class="adm-topo-dir">${pilula}<button class="adm-btn" data-adm="recarregar">Atualizar</button></div></header>
  ${E.erro ? `<p class="adm-erro" role="alert">${esc(E.erro)}</p>` : ""}${E.msg ? `<p class="adm-ok" role="status">${esc(E.msg)}</p>` : ""}${E.senhaNova ? `<div class="adm-senha-nova" role="status"><span>Nova senha de <b>${esc(E.senhaNova.email)}</b></span><code>${esc(E.senhaNova.senha)}</code><button type="button" class="adm-btn pri" data-adm="copiar-senha">Copiar</button><button type="button" class="adm-btn" data-adm="fechar-senha">Fechar</button></div>` : ""}
  <div class="adm-corpo" aria-busy="${E.carregando}">${E.carregando && !corpo ? "<p>Carregando…</p>" : corpo}</div></div></div>`;
}
function stat(rot, val, sub = "", tom = "") { return `<div class="adm-stat ${tom}"><small>${rot}</small><b>${esc(val)}</b>${sub ? `<span>${sub}</span>` : ""}</div>`; }
const kpi = (ico, rot, val, sub = "", tom = "") => `<div class="adm-kpi ${tom}"><span class="adm-kpi-ico">${ico}</span><div><small>${rot}</small><b>${esc(val)}</b>${sub ? `<span>${sub}</span>` : ""}</div></div>`;
const CHIP = { ok: "Operando", atencao: "Atenção", problema: "Com problema", inativo: "Desligada" };
function vGeral() {
  const s = E.resumo; if (!s) return '<p class="adm-carregando">Carregando…</p>';
  const u = s.usuarios, ig = s.instagram, rf = s.resumoFuncoes, ativasFn = rf.ok, totalFn = rf.ok + rf.atencao + rf.problema;
  const rot = { ok: "Tudo funcionando", atencao: "Atenção: há itens para ajustar", critico: "Crítico: algo essencial está com problema" }[s.situacao];
  const pct = ig.contas ? Math.round(ig.ativas * 100 / ig.contas) : 100;
  const rede = (nome, r) => `<li><span>${nome}</span><b>${r.ativas}<em>/${r.total}</em></b></li>`;
  const grupos = [...new Set(s.funcoes.map((f) => f.grupo))];
  return `<div class="adm-situacao ${s.situacao}"><span class="adm-led"></span><div><b>${rot}</b><small>${ativasFn} de ${totalFn} funções operando${rf.inativo ? " · " + rf.inativo + " desligada(s) por opção" : ""} · atualizado ${quando(s.agora)} · servidor ativo há ${Math.round(s.uptimeSeg / 60)} min · região ${esc(s.regiao)}</small></div></div>
  <div class="adm-kpis">${kpi(ICO.usuarios, "CONTAS NA PLATAFORMA", u.total, `${u.ativos24h} ativas nas últimas 24h`)}${kpi(ICO.convites, "SOLICITAÇÕES DE ACESSO", u.pendente, u.pendente ? "aguardando a sua aprovação" : "nenhuma pendente", u.pendente ? "alerta" : "")}${kpi(ICO.insta, "CONTAS DO INSTAGRAM", ig.contas, `${ig.ativas} ativas · ${ig.desconectadas} desconectadas`, ig.desconectadas ? "alerta" : "")}${kpi(ICO.extensao, "COMPUTADORES NA EXTENSÃO", s.extensao.computadores, `${s.extensao.chaves} chaves · ${s.extensao.ativos24h} ativos hoje`)}${kpi(ICO.funcoes, "FUNÇÕES OPERANDO", ativasFn + "/" + totalFn, rf.problema ? rf.problema + " com problema" : rf.atencao ? rf.atencao + " em atenção" : "tudo certo", rf.problema ? "critico" : rf.atencao ? "alerta" : "")}${kpi(ICO.alerta, "FALHAS DE LOGIN (24H)", s.seguranca.falhasLogin24h, `${s.seguranca.licencaInvalida24h} chaves inválidas · ${s.seguranca.bloqueios24h} bloqueios`, s.seguranca.falhasLogin24h > 10 ? "alerta" : "")}</div>
  <div class="adm-duas">
    <section class="adm-painel"><header><h3>Solicitações de acesso</h3>${u.pendente ? `<button class="adm-link" data-adm="ver-pendentes">Ver todas (${u.pendente})</button>` : ""}</header>
    ${s.pendentes.length ? `<ul class="adm-fila">${s.pendentes.map((p) => `<li><div><b>${esc(p.email || "sem e-mail")}</b><small>${esc(p.nome || "sem nome")} · pediu ${ha(p.criadoEm)}</small></div><div class="adm-ops"><button class="adm-btn pri" data-adm="usuario" data-id="${esc(p.id)}" data-acao="aprovar">Aprovar</button></div></li>`).join("")}</ul>` : '<p class="adm-vazio-box">Nenhuma solicitação pendente. Quando alguém criar uma conta, ela aparece aqui para você aprovar.</p>'}</section>
    <section class="adm-painel"><header><h3>Contas conectadas</h3></header>
    <div class="adm-ig"><div class="adm-ig-num"><b>${ig.contas}</b><small>contas do Instagram</small></div><div class="adm-ig-barra"><div class="adm-barra" role="img" aria-label="${pct}% das contas ativas"><span style="width:${pct}%"></span></div><small>${ig.ativas} ativas · ${ig.desconectadas} desconectadas · ${pct}%</small></div></div>
    <ul class="adm-redes">${rede("Instagram", ig.redes.instagram)}${rede("TikTok", ig.redes.tiktok)}${rede("YouTube", ig.redes.youtube)}</ul><p class="adm-rodape-painel">${ig.usuarios} pessoa(s) com contas conectadas · ${ig.integracoes} integração(ões)</p></section>
  </div>
  <section class="adm-painel adm-largo-painel"><header><h3>Funções da plataforma</h3><div class="adm-legenda"><span class="ok">Operando</span><span class="atencao">Atenção</span><span class="problema">Com problema</span><span class="inativo">Desligada</span></div></header>
  ${grupos.map((g) => `<h4 class="adm-grupo">${esc(g)}</h4><div class="adm-funcs">${s.funcoes.filter((f) => f.grupo === g).map((f) => `<div class="adm-func ${f.estado}"><i></i><div><b>${esc(f.nome)}</b><small>${esc(f.detalhe)}</small></div><span class="adm-chip ${f.estado}">${CHIP[f.estado]}</span></div>`).join("")}</div>`).join("")}</section>`;
}
function vMetaLogin(m) {
  if (!m) return '<p class="adm-desc">Sem informações.</p>';
  const linha = (rot, v) => `<div class="adm-meta-linha"><span>${esc(rot)}</span><code>${esc(v || "—")}</code>${v ? `<button class="adm-btn" data-adm-copiar="${esc(v)}">Copiar</button>` : ""}</div>`;
  const passos = [[m.supabase, "Supabase conectado"], [!!m.appId, "ID do app do Meta informado (ESTUDIO_META_APP_ID)"], [m.ativo, "Botão ligado (ESTUDIO_META_LOGIN=1)"]];
  return `<p class="adm-desc">Deixa as pessoas entrarem com a conta do Meta (Facebook). O app do Meta fica em <b>modo Desenvolvimento</b>: só quem tem função no app (administrador, desenvolvedor ou testador) consegue entrar. Contas novas passam pelos termos e pela sua aprovação.</p>
  <ul class="adm-checks">${passos.map(([ok, t]) => `<li class="${ok ? "ok" : "opc"}"><i></i><b>${esc(t)}</b><span>${ok ? "ok" : "falta"}</span></li>`).join("")}</ul>
  ${linha("ID do app (Meta)", m.appId)}${linha("URI no app do Meta (OAuth redirect)", m.redirectSupabase)}${linha("Redirect URL no Supabase", m.redirectSite)}
  <p class="adm-desc">No Supabase: Authentication › Providers › Facebook › ative e cole o ID e a chave secreta do app. Em URL Configuration, adicione o endereço acima de “Redirect URL”.</p>`;
}
function vConfig() {
  const s = E.resumo; if (!s) return '<p class="adm-carregando">Carregando…</p>';
  return `<section class="adm-painel"><header><h3>Regras de acesso</h3></header><label class="adm-chave"><input type="checkbox" data-adm-cfg="exigir_aprovacao" ${s.config.exigir_aprovacao ? "checked" : ""}><span><b>Exigir aprovação em novos cadastros</b><small>Quem criar conta fica “aguardando” até você aprovar. Contas antigas continuam liberadas.</small></span></label>
  <div class="adm-linha"><label>Limite padrão de requisições por minuto, por pessoa (0 = sem limite)<input type="number" min="0" max="6000" id="adm-limite-padrao" value="${s.config.limite_padrao_min}"></label><button class="adm-btn pri" data-adm="salvar-limite">Salvar limite</button></div></section>
  <section class="adm-painel"><header><h3>Modo manutenção</h3></header><label class="adm-chave"><input type="checkbox" data-adm-cfg="manutencao" ${s.config.manutencao ? "checked" : ""}><span><b>Ligar modo manutenção</b><small>Todo mundo, menos você, vê uma tela de “voltamos já”. Use para rodar migrações com calma.</small></span></label><div class="adm-linha"><label>Mensagem para as pessoas (opcional)<input id="adm-manut-msg" maxlength="200" value="${esc(s.config.manutencao_msg || "")}" placeholder="Estamos atualizando a plataforma. Voltamos já."></label><button class="adm-btn pri" data-adm="salvar-manut">Salvar mensagem</button></div></section>
  <section class="adm-painel"><header><h3>Backup</h3></header><p class="adm-desc">${s.ultimoBackup ? "Último backup: " + quando(s.ultimoBackup) + "." : "Nenhum backup feito ainda."} O arquivo traz usuários, regras, avisos, chaves da extensão e registros de segurança. Guarde em lugar seguro.</p><button class="adm-btn pri" data-adm="baixar-backup">Baixar backup agora (JSON)</button></section>
  <section class="adm-painel"><header><h3>Alertas para você</h3></header><p class="adm-desc">Aviso quando o banco ficar lento ou fora do ar, aparecerem muitos erros, muitas falhas de login, contas esperando aprovação ou o backup passar de 7 dias.</p><div class="adm-user-info"><span>Aparelhos com push: <b>${s.alertas.push}</b></span><span>Telegram: <b>${s.alertas.telegram ? "ligado" : "desligado"}</b></span><span>Webhook: <b>${s.alertas.webhook ? "ligado" : "desligado"}</b></span></div><div class="adm-ops"><button class="adm-btn pri" data-adm="push-ativar">Ativar neste aparelho</button><button class="adm-btn" data-adm="push-desativar">Desativar neste aparelho</button><button class="adm-btn" data-adm="alerta-teste">Enviar teste</button></div></section>
  <section class="adm-painel"><header><h3>Login com Meta</h3></header>${vMetaLogin(s.metaLogin)}</section>
  <section class="adm-painel"><header><h3>Verificações técnicas</h3></header><ul class="adm-checks">${s.checagens.map((c) => `<li class="${c.ok ? "ok" : c.opcional ? "opc" : "ruim"}"><i></i><b>${esc(c.nome)}</b><span>${esc(c.detalhe || "")}</span></li>`).join("")}</ul></section>`;
}const ha = (v) => { const s = Math.round((Date.now() - Date.parse(v)) / 1000); if (!v || !Number.isFinite(s)) return "nunca"; if (s < 90) return "agora há pouco"; if (s < 3600) return "há " + Math.round(s / 60) + " min"; if (s < 86400) return "há " + Math.round(s / 3600) + " h"; return "há " + Math.round(s / 86400) + " d"; };
const ESTADO_BANCO = { ok: ["Saudável", "ok"], atencao: ["Atenção", "atencao"], lento: ["Lento", "atencao"], erro: ["Fora do ar", "critico"] };
function grafico(horas, pico) {
  const W = 480, H = 110, bw = W / 24, max = Math.max(1, pico);
  const barras = horas.map((h, i) => { const hh = Math.round(h.req / max * H), he = Math.round(h.err / max * H), x = i * bw + 3; return `<g><title>${new Date(h.inicio).getHours()}h: ${h.req} requisições, ${h.err} erros</title><rect x="${x}" y="${H - Math.max(hh, h.req ? 2 : 0)}" width="${bw - 6}" height="${Math.max(hh, h.req ? 2 : 0)}" rx="3" fill="#3b6dff"/>${he ? `<rect x="${x}" y="${H - he}" width="${bw - 6}" height="${he}" rx="3" fill="#e5646f"/>` : ""}</g>`; }).join("");
  const rot = [0, 6, 12, 18, 23].map((i) => `<text x="${i * bw + bw / 2}" y="${H + 15}" text-anchor="middle">${new Date(horas[i].inicio).getHours()}h</text>`).join("");
  return `<svg class="adm-grafico" viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="Requisições por hora nas últimas 24 horas"><line x1="0" y1="${H}" x2="${W}" y2="${H}" stroke="#7f9ff433"/>${barras}${rot}</svg>`;
}
function vSaude() {
  const s = E.saude; if (!s) return "<p>Carregando…</p>";
  const b = s.banco, t = s.trafego, a = s.acessos, [rot, tom] = ESTADO_BANCO[b.estado] || ESTADO_BANCO.erro;
  return `<h3>Banco de dados</h3><div class="adm-situacao ${tom}"><span class="adm-led"></span><div><b>${rot} · ${b.modo}</b><small>${b.pingMs == null ? "Sem resposta: " + esc(b.erro) : "Resposta em " + b.pingMs + " ms · consulta mais lenta " + b.maisLentaMs + " ms"}</small></div></div>
  ${b.tabelas.length ? `<ul class="adm-checks adm-tabelas">${b.tabelas.map((x) => `<li class="${x.ok ? "ok" : "ruim"}"><i></i><b>${esc(x.nome)}</b><span>${x.ok ? Number(x.linhas).toLocaleString("pt-BR") + " registros · " + x.ms + " ms" : esc(x.erro || "indisponível")}</span></li>`).join("")}</ul>` : '<p class="adm-desc">O detalhe por tabela aparece quando o Supabase administrativo está configurado.</p>'}
  <h3>Tráfego nas últimas 24 horas</h3><div class="adm-grade">${stat("REQUISIÇÕES", t.total24h.toLocaleString("pt-BR"), `pico de ${t.pico}/hora`)}${stat("ERROS DO SERVIDOR", t.erros24h, t.taxaErro + "% das requisições", t.taxaErro > 2 ? "alerta" : "")}${stat("RESPOSTA MÉDIA", t.latenciaMediaMs + " ms", `${t.lentos24h} acima de 2 s`, t.latenciaMediaMs > 1500 ? "alerta" : "")}${stat("SERVIDORES ATIVOS", t.instancias, "instâncias respondendo")}</div>
  <div class="adm-card adm-grafico-box">${grafico(t.horas, t.pico)}<small>Azul: requisições por hora · vermelho: erros. Passe o mouse nas barras.</small></div>
  <h3>Quem está usando</h3><div class="adm-grade">${stat("ONLINE AGORA", a.online5min, "últimos 5 minutos")}${stat("ÚLTIMA HORA", a.ativos1h)}${stat("ÚLTIMAS 24 H", a.ativos24h)}${stat("ÚLTIMOS 7 DIAS", a.ativos7d)}</div>
  <h3>Últimos acessos</h3><ul class="adm-eventos adm-acessos">${a.ultimos.length ? a.ultimos.map((x) => `<li><time>${ha(x.quando)}</time><b>${esc(x.email)}</b><span>${esc(x.ip || (x.origem === "login" ? "entrou" : ""))}</span><small>${quando(x.quando)} · ${x.origem === "login" ? "entrou na conta" : "usando a plataforma"}</small></li>`).join("") : '<li class="adm-vazio">Nenhum acesso registrado ainda. Ele passa a aparecer conforme as pessoas usam a plataforma.</li>'}</ul>`;
}
function filtrados() {
  const q = E.busca.trim().toLowerCase();
  return (E.usuarios || []).filter((u) => (E.filtro === "todos" || (E.filtro === "tester" ? u.tester === "pedido" : u.status === E.filtro)) && (!q || (u.email + " " + u.nome + " " + (u.instagram || "") + " " + (u.etiquetas || []).join(" ") + " " + (u.nota || "")).toLowerCase().includes(q)));
}
function confirmaBtn(id, acao, rotulo, classe = "") { const ativo = E.confirma === id + ":" + acao; return `<button class="adm-btn ${ativo ? "perigo" : classe}" data-adm="usuario" data-id="${esc(id)}" data-acao="${acao}">${ativo ? "Confirmar: " + rotulo : rotulo}</button>`; }
function vUsuarios() {
  if (!E.usuarios) return "<p>Carregando…</p>";
  const lista = filtrados(), cont = (k) => E.usuarios.filter((u) => k === "todos" || (k === "tester" ? u.tester === "pedido" : u.status === k)).length;
  const igBloco = (u) => `<div class="adm-ig"><span class="adm-ig-rotulo">INSTAGRAM</span>${u.instagram ? `<b class="adm-ig-arroba">@${esc(u.instagram)}</b><button class="adm-btn" data-adm="copiar-ig" data-ig="${esc(u.instagram)}">Copiar @</button><a class="adm-btn" href="https://www.instagram.com/${encodeURIComponent(u.instagram)}/" target="_blank" rel="noopener noreferrer">Abrir perfil</a>` : '<small>ainda não informou o @</small>'}<span class="adm-tester ${esc(u.tester)}">${{ nenhum: "Sem pedido", pedido: "Pedido de testador", liberado: "Testador liberado" }[u.tester] || "Sem pedido"}</span>${u.instagram && u.tester !== "liberado" ? `<button class="adm-btn pri" data-adm="usuario" data-id="${esc(u.id)}" data-acao="tester" data-valor="liberado">Marcar como liberado</button>` : ""}${u.tester === "liberado" ? `<button class="adm-btn" data-adm="usuario" data-id="${esc(u.id)}" data-acao="tester" data-valor="pedido">Voltar para pedido</button>` : ""}<input id="adm-ig-${esc(u.id)}" value="${u.instagram ? "@" + esc(u.instagram) : ""}" placeholder="@usuario" aria-label="@ do Instagram" autocomplete="off"><button class="adm-btn" data-adm="usuario" data-id="${esc(u.id)}" data-acao="instagram">Salvar @</button></div>`;
  const val = (u) => u.acessoAte ? `<span>Acesso até <b>${quando(u.acessoAte)}</b></span>` : "";
  return `<div class="adm-filtros"><input type="search" id="adm-busca" placeholder="Buscar por e-mail, nome, etiqueta ou nota" value="${esc(E.busca)}" aria-label="Buscar usuário">${["todos", "pendente", "tester", "aprovado", "vencido", "bloqueado", "banido"].map((k) => `<button data-adm="filtro" data-filtro="${k}" aria-pressed="${E.filtro === k}">${k === "todos" ? "Todos" : k === "tester" ? "Pedidos de testador" : STATUS[k]} <i>${cont(k)}</i></button>`).join("")}</div>
  <ul class="adm-usuarios">${lista.length ? lista.map((u) => `<li class="adm-user ${u.status}"><div class="adm-user-topo"><div><b>${esc(u.email || "sem e-mail")}</b>${u.admin ? '<em class="adm-tag">ADMIN</em>' : ""}${u.etiquetas.map((t) => `<em class="adm-tag etq">${esc(t)}</em>`).join("")}<small>${esc(u.nome || "sem nome")} · criado ${quando(u.criadoEm)} · último acesso ${quando(u.ultimoLogin)}</small></div><span class="adm-status ${u.status}">${STATUS[u.status]}</span></div>
  ${u.admin ? "" : igBloco(u)}<div class="adm-user-info"><span>Instagram: <b>${u.conexoes.instagramAtivas}</b> ativo(s) de ${u.conexoes.instagram}</span><span>Extensão: <b>${u.chave ? u.chave.dispositivos.length + "/" + u.chave.max : "sem chave"}</b></span>${u.limiteMin ? `<span>Limite: <b>${u.limiteMin}/min</b></span>` : ""}${val(u)}${u.termosEm ? `<span>Termos aceitos ${quando(u.termosEm)}</span>` : ""}${u.motivo ? `<span>Motivo: ${esc(u.motivo)}</span>` : ""}${u.nota ? `<span class="adm-nota">Nota: ${esc(u.nota)}</span>` : ""}</div>
  ${u.admin ? "" : `<div class="adm-ops">${u.status === "pendente" ? `<button class="adm-btn pri" data-adm="usuario" data-id="${esc(u.id)}" data-acao="aprovar">Aprovar</button>` : ""}${u.status === "aprovado" ? confirmaBtn(u.id, "bloquear", "Bloquear") : ""}${u.status !== "banido" ? confirmaBtn(u.id, "banir", "Banir", "") : ""}${["bloqueado", "banido", "vencido"].includes(u.status) ? `<button class="adm-btn pri" data-adm="usuario" data-id="${esc(u.id)}" data-acao="restaurar">${u.status === "vencido" ? "Reativar" : "Restaurar acesso"}</button>` : ""}<input type="number" min="0" max="6000" value="${u.limiteMin}" id="adm-lim-${esc(u.id)}" aria-label="Limite de requisições por minuto" title="Requisições por minuto (0 = padrão)"><button class="adm-btn" data-adm="usuario" data-id="${esc(u.id)}" data-acao="limite">Travar limite</button><button class="adm-btn" data-adm="link-rapido" data-email="${esc(u.email)}" data-tipo="senha">Link de senha</button><button class="adm-btn" data-adm="link-rapido" data-email="${esc(u.email)}" data-tipo="magico">Link de acesso</button></div>
  <div class="adm-ops"><button class="adm-btn" data-adm="usuario" data-id="${esc(u.id)}" data-acao="nova-senha" title="Gera uma senha temporária para a pessoa que esqueceu a dela">Gerar nova senha</button></div>
  <div class="adm-ops adm-excluir">${E.confirma === u.id + ":excluir" ? `<input class="adm-largo" id="adm-del-${esc(u.id)}" placeholder="Digite ${esc(u.email)} para confirmar" autocomplete="off" aria-label="Digite o e-mail para confirmar a exclusão"><button class="adm-btn perigo" data-adm="usuario" data-id="${esc(u.id)}" data-acao="excluir">Confirmar exclusão definitiva</button><button class="adm-btn" data-adm="confirma" data-chave="">Cancelar</button>` : `<button class="adm-btn" data-adm="confirma" data-chave="${esc(u.id)}:excluir">Excluir usuário…</button>`}</div>
  <details class="adm-mais"><summary>Validade, etiquetas e nota</summary><div class="adm-ops"><input type="number" min="0" max="3650" placeholder="dias" id="adm-val-${esc(u.id)}" aria-label="Dias de acesso a partir de hoje" title="Dias de acesso a partir de hoje (0 = sem validade)"><button class="adm-btn" data-adm="usuario" data-id="${esc(u.id)}" data-acao="validade">Definir validade</button></div><div class="adm-ops"><input class="adm-largo" id="adm-etq-${esc(u.id)}" value="${esc(u.etiquetas.join(", "))}" placeholder="etiquetas separadas por vírgula" aria-label="Etiquetas"><button class="adm-btn" data-adm="usuario" data-id="${esc(u.id)}" data-acao="etiquetas">Salvar etiquetas</button></div><div class="adm-ops"><input class="adm-largo" id="adm-not-${esc(u.id)}" value="${esc(u.nota)}" maxlength="300" placeholder="anotação interna (só você vê)" aria-label="Nota interna"><button class="adm-btn" data-adm="usuario" data-id="${esc(u.id)}" data-acao="nota">Salvar nota</button></div></details>`}</li>`).join("") : '<li class="adm-vazio">Nenhum usuário nesse filtro.</li>'}</ul>`;
}
function vTransferir() {
  const t = E.tr, p = t.previa;
  const campo = (nome, rotulo) => `<label>${rotulo}<input class="adm-largo" type="email" name="${nome}" value="${esc(t[nome])}" placeholder="email@exemplo.com" autocomplete="off" required></label>`;
  const lista = !p ? "" : !p.integracoes.length ? `<p>${esc(p.de)} não tem contas conectadas.</p>` : `<ul class="adm-usuarios">${p.integracoes.map((i) => `<li class="adm-user"><label><input type="checkbox" data-adm-tr="${esc(i.id)}"${t.ids.includes(i.id) ? " checked" : ""}> <b>${esc(i.contas.map((c) => "@" + c.usuario).join(", ") || i.nome)}</b> <small>${i.provider === "instagram" ? "Instagram · API oficial" : esc(i.nome)}</small></label></li>`).join("")}</ul>
  <div class="adm-ops">${E.confirma === "transferir" ? `<button class="adm-btn perigo" data-adm="transferir-mover">Confirmar: mover ${t.ids.length} para ${esc(p.para)}</button><button class="adm-btn" data-adm="confirma" data-chave="">Cancelar</button>` : `<button class="adm-btn pri" data-adm="confirma" data-chave="transferir"${t.ids.length ? "" : " disabled"}>Transferir selecionadas</button>`}</div>`;
  return `<p class="adm-desc">Move contas conectadas de um usuário para outro, sem reconectar. Vão junto agendamentos, histórico e páginas ligadas a elas. Pagamentos, bots do Telegram e saldo ficam com o dono original.</p>
  <form class="adm-ops" data-adm-form="transferir">${campo("de", "De (origem)")}${campo("para", "Para (destino)")}<button class="adm-btn" type="submit">Ver contas</button></form>${lista}`;
}
function vExtensao() {
  if (!E.usuarios) return "<p>Carregando…</p>";
  const lista = E.usuarios.filter((u) => u.chave || u.status === "aprovado");
  return `<p class="adm-desc">Cada pessoa tem uma chave pessoal. Aqui você libera mais computadores, ajusta o limite ou gera uma chave nova (a antiga para de funcionar e a pessoa pega a nova no painel dela).</p>
  <ul class="adm-usuarios">${lista.map((u) => `<li class="adm-user"><div class="adm-user-topo"><div><b>${esc(u.email)}</b><small>${u.chave ? "Chave " + esc(u.chave.mascarada) : "Ainda não abriu a chave da extensão"}</small></div>${u.chave ? `<span class="adm-status aprovado">${u.chave.dispositivos.length}/${u.chave.max} computadores</span>` : ""}</div>
  ${u.chave ? `<div class="adm-user-info">${u.chave.dispositivos.map((d) => `<span>${esc(d.nome)} · ${quando(d.ultimoUso)}</span>`).join("") || "<span>Nenhum computador ativado</span>"}</div>` : ""}
  <div class="adm-ops">${u.chave ? `<button class="adm-btn" data-adm="chave" data-id="${esc(u.id)}" data-acao="redefinir">Liberar computadores</button><input type="number" min="1" max="20" value="${u.chave.max}" id="adm-max-${esc(u.id)}" aria-label="Limite de computadores"><button class="adm-btn" data-adm="chave" data-id="${esc(u.id)}" data-acao="limite">Salvar limite</button>` : ""}${E.confirma === u.id + ":regenerar" ? `<button class="adm-btn perigo" data-adm="chave" data-id="${esc(u.id)}" data-acao="regenerar">Confirmar: gerar nova</button>` : `<button class="adm-btn" data-adm="confirma" data-chave="${esc(u.id)}:regenerar">Gerar nova chave</button>`}</div></li>`).join("") || '<li class="adm-vazio">Nenhum usuário ainda.</li>'}</ul>`;
}
function vConvites() {
  return `<section class="adm-painel adm-criar-conta"><header><div><h3>Adicionar uma conta</h3><p class="adm-desc">Crie com senha agora ou gere um convite para a pessoa definir a própria senha.</p></div></header><form class="adm-card adm-form" data-adm-form="conta"><label>E-mail da pessoa<input name="email" type="email" required placeholder="pessoa@exemplo.com" autocomplete="off"></label><label>Forma de acesso<select name="modo"><option value="senha">Criar com senha agora</option><option value="convite">Enviar convite para definir a senha</option></select></label><label>Senha inicial<input name="senha" type="password" minlength="8" placeholder="mínimo de 8 caracteres" autocomplete="new-password"></label><button class="adm-btn pri" type="submit">Criar conta</button></form></section><p class="adm-desc">Gere também um link avulso de acesso, convite ou redefinição. O link vale por tempo limitado e só pode ser usado uma vez.</p><form class="adm-card adm-form" data-adm-form="link"><label>E-mail da pessoa<input name="email" type="email" required placeholder="pessoa@exemplo.com" autocomplete="off"></label><label>Tipo de link<select name="tipo"><option value="convite">Convite (cria a conta já aprovada)</option><option value="magico">Link mágico (entrar sem senha)</option><option value="senha">Redefinir senha</option></select></label><button class="adm-btn pri" type="submit">Gerar link</button></form>${E.link ? `<div class="adm-card adm-link"><b>Link gerado para ${esc(E.link.email)}</b><input readonly value="${esc(E.link.link)}" aria-label="Link gerado" onfocus="this.select()"><div class="adm-ops"><button class="adm-btn pri" data-adm="copiar-link">Copiar link</button></div><small>${esc(E.link.expira)}</small></div>` : ""}`;
}
function vAvisos() {
  const lista = E.avisos;
  return `<p class="adm-desc">O aviso aparece como uma faixa no topo do app de todo mundo até a pessoa fechar ou você desativar.</p>
  <form class="adm-card adm-form" data-adm-form="aviso"><label>Título<input name="titulo" maxlength="80" required placeholder="Ex.: Manutenção hoje às 22h"></label><label>Mensagem<textarea name="texto" maxlength="600" rows="3" required placeholder="Escreva o aviso para a turma"></textarea></label>
  <div class="adm-linha"><label>Tipo<select name="tipo"><option value="info">Informação</option><option value="alerta">Alerta</option><option value="critico">Importante</option></select></label><label>Some sozinho em (horas, opcional)<input name="horas" type="number" min="0" max="2160" placeholder="sem prazo"></label></div><button class="adm-btn pri" type="submit">Publicar aviso</button></form>
  <ul class="adm-usuarios">${!lista ? "<li>Carregando…</li>" : lista.length ? lista.map((a) => `<li class="adm-user"><div class="adm-user-topo"><div><b>${esc(a.titulo)}</b><small>${esc(a.texto)}</small><small>${quando(a.criado_em)}${a.expira_em ? " · some em " + quando(a.expira_em) : ""}</small></div><span class="adm-status ${a.ativo ? "aprovado" : "bloqueado"}">${a.ativo ? "No ar" : "Desativado"}</span></div><div class="adm-ops"><button class="adm-btn" data-adm="aviso" data-id="${esc(a.id)}" data-acao="alternar">${a.ativo ? "Tirar do ar" : "Colocar no ar"}</button><button class="adm-btn" data-adm="aviso" data-id="${esc(a.id)}" data-acao="remover">Apagar</button></div></li>`).join("") : '<li class="adm-vazio">Nenhum aviso criado.</li>'}</ul>`;
}
// Machine Studio: chave do fal (guardada cifrada no servidor) e o endpoint de cada workflow.
function vMachineAdmin() {
  const c = E.machine; if (!c) return "<p>Carregando…</p>";
  const ws = Object.entries(c.workflows || {});
  return `<p class="adm-desc">A turma usa os workflows do Machine Studio com a sua conta do fal. A chave é guardada cifrada no servidor e nunca aparece para os usuários.</p>
  <div class="adm-grade">${stat("CHAVE DO FAL", c.configurado ? "Ativa" : "Sem chave", c.configurado ? (c.origemKey === "painel" ? "salva pelo painel" : "variável de ambiente") : "a geração fica bloqueada", c.configurado ? "ok" : "atencao")}${stat("WORKFLOWS", ws.length, "visíveis para a turma")}</div>
  <form class="adm-card adm-form adm-ms" data-adm-form="machine">
    <label>Chave da API do fal<input type="password" name="fal_key" autocomplete="off" placeholder="${c.configurado ? "•••••••• já configurada (digite só para trocar)" : "Cole a chave do fal aqui"}"></label>
    <div class="adm-ms-endpoints">${ws.map(([id, w]) => `<label>${esc(w.nome)}<small>endpoint do fal</small><input name="modelo:${esc(id)}" value="${esc(c.modelos?.[id] || w.modeloPadrao)}" placeholder="${esc(w.modeloPadrao)}" spellcheck="false"></label>`).join("")}</div>
    <div class="adm-ops"><button class="adm-btn pri" type="submit">Salvar configuração</button><a class="adm-btn" href="/docs/machine-studio-setup.md" target="_blank" rel="noopener">Passo a passo</a></div>
  </form>
  <div class="adm-card adm-ms-passos"><b>Como deixar pronto para a turma</b><ol><li>Crie a conta em <code>fal.ai</code>, adicione crédito e gere a chave em <b>Settings › API Keys</b>.</li><li>Cole a chave acima e clique em <b>Salvar configuração</b>.</li><li>Aplique uma vez a migração <code>supabase/migracao-020-machine-studio.sql</code> no SQL Editor do Supabase.</li><li>Pronto: a turma abre o <b>Machine Studio</b> no menu e gera os vídeos. O custo vai para a sua conta do fal.</li></ol></div>`;
}
function vSeguranca() {
  const s = E.seg; if (!s) return "<p>Carregando…</p>";
  return `<p class="adm-desc">Tentativas estranhas das últimas 24 horas. IPs com 5 ou mais ocorrências aparecem como suspeitos.</p>
  <div class="adm-grade">${Object.entries(s.porTipo).slice(0, 6).map(([t, n]) => stat(nomeEvento(t).toUpperCase(), n)).join("") || stat("EVENTOS", 0, "nada suspeito")}</div>
  <h3>IPs suspeitos</h3><ul class="adm-usuarios">${s.suspeitos.length ? s.suspeitos.map((x) => `<li class="adm-user"><div class="adm-user-topo"><div><b>${esc(x.ip)}</b><small>${x.tentativas} ocorrências</small></div><button class="adm-btn ${x.bloqueado ? "" : "perigo"}" data-adm="ip" data-ip="${esc(x.ip)}" data-acao="${x.bloqueado ? "liberar" : "bloquear"}">${x.bloqueado ? "Liberar IP" : "Bloquear IP"}</button></div></li>`).join("") : '<li class="adm-vazio">Nenhum IP suspeito.</li>'}</ul>
  <form class="adm-card adm-linha adm-form" data-adm-form="ip"><label>Bloquear um IP manualmente<input name="ip" placeholder="Ex.: 203.0.113.10" required></label><button class="adm-btn perigo" type="submit">Bloquear</button></form>
  ${s.ipsBloqueados.length ? `<h3>IPs bloqueados</h3><ul class="adm-usuarios">${s.ipsBloqueados.map((ip) => `<li class="adm-user"><div class="adm-user-topo"><b>${esc(ip)}</b><button class="adm-btn" data-adm="ip" data-ip="${esc(ip)}" data-acao="liberar">Liberar</button></div></li>`).join("")}</ul>` : ""}
  <h3>Últimos eventos</h3><ul class="adm-eventos">${s.eventos.length ? s.eventos.map((e) => `<li><time>${quando(e.criado_em)}</time><b>${esc(nomeEvento(e.tipo))}</b><span>${esc(e.ip)}</span>${e.detalhe && Object.keys(e.detalhe).length ? `<small>${esc(Object.entries(e.detalhe).map(([k, v]) => k + ": " + v).join(" · ").slice(0, 120))}</small>` : ""}</li>`).join("") : '<li class="adm-vazio">Sem eventos registrados.</li>'}</ul>`;
}

async function carregar(api, aba = E.aba) {
  E.erro = ""; E.carregando = true; pinta();
  try {
    if (aba === "geral" || aba === "config" || !E.resumo) E.resumo = await api("admin/resumo");
    if (["usuarios", "extensao"].includes(aba)) E.usuarios = (await api("admin/usuarios")).usuarios;
    if (aba === "saude") E.saude = await api("admin/saude");
    if (aba === "avisos") E.avisos = (await api("admin/avisos")).avisos;
    if (aba === "seguranca") E.seg = await api("admin/seguranca");
    if (aba === "machine") E.machine = await api("machine-studio/config");
  } catch (e) { E.erro = e.message; }
  E.carregando = false; pinta();
}
const executar = async (fn, api, ok) => { E.erro = ""; E.msg = ""; try { await fn(); if (ok) E.msg = ok; } catch (e) { E.erro = e.message; } await carregar(api); };

async function pushAtivar(api) {
  if (!window.isSecureContext || !("PushManager" in window) || !("Notification" in window)) throw Error("Abra em HTTPS num navegador com notificações. No iPhone, instale o app na tela de início antes.");
  const info = await api("admin/push");
  if (await Notification.requestPermission() !== "granted") throw Error("Permita as notificações no navegador para ativar.");
  const reg = await navigator.serviceWorker.ready, texto = info.publicKey.replace(/-/g, "+").replace(/_/g, "/"), chave = Uint8Array.from(atob(texto + "=".repeat((4 - texto.length % 4) % 4)), (c) => c.charCodeAt(0));
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave }));
  await api("admin/push", { metodo: "POST", corpo: { subscription: sub.toJSON() } });
}
export function vAdmin() { return `<section id="admin" class="adm" aria-label="Painel administrativo"></section>`; }
export function montarAdmin(S, aviso, api) {
  const r = raiz(); if (!r) return;
  if (!r.dataset.pronto) {
    r.dataset.pronto = "1";
    r.addEventListener("input", (e) => { if (e.target.id === "adm-busca") { E.busca = e.target.value; const pos = e.target.selectionStart; pinta(); const i = document.getElementById("adm-busca"); i?.focus(); i?.setSelectionRange(pos, pos); } });
    r.addEventListener("change", (e) => {
      const m = e.target.closest("[data-adm-tr]");
      if (m) { E.tr.ids = [...r.querySelectorAll("[data-adm-tr]:checked")].map((x) => x.dataset.admTr); E.confirma = ""; return pinta(); }
      const c = e.target.closest("[data-adm-cfg]"); if (!c) return;
      executar(() => api("admin/config", { metodo: "POST", corpo: { [c.dataset.admCfg]: c.checked } }), api, "Regra salva.");
    });
    r.addEventListener("submit", (e) => {
      const f = e.target.closest("[data-adm-form]"); if (!f) return; e.preventDefault();
      const d = Object.fromEntries(new FormData(f)), tipo = f.dataset.admForm;
      if (tipo === "transferir") { E.tr = { de: d.de, para: d.para, previa: null, ids: [] }; E.confirma = ""; return executar(async () => { const p = await api("admin/transferir", { metodo: "POST", corpo: d }); E.tr = { de: p.de, para: p.para, previa: p, ids: p.integracoes.map((i) => i.id) }; }, api); }
      if (tipo === "link") return executar(async () => { const x = await api("admin/link", { metodo: "POST", corpo: d }); E.link = { ...x, email: d.email }; }, api, "Link gerado.");
      if (tipo === "conta") return executar(async () => { const x = await api("admin/conta", { metodo: "POST", corpo: d }); if (x.link) E.link = { ...x, email: d.email }; }, api, d.modo === "convite" ? "Convite gerado. Copie o link e envie para a pessoa." : "Conta criada e liberada.");
      if (tipo === "aviso") return executar(() => api("admin/avisos", { metodo: "POST", corpo: { acao: "criar", ...d } }), api, "Aviso publicado.");
      if (tipo === "machine") { const modelos = Object.fromEntries(Object.entries(d).filter(([k]) => k.startsWith("modelo:")).map(([k, v]) => [k.slice(7), String(v).trim()])); return executar(async () => { E.machine = await api("machine-studio/config", { metodo: "PUT", corpo: { fal_key: d.fal_key || "", modelos } }); f.reset(); }, api, "Configuração do Machine Studio salva."); }
      if (tipo === "ip") return executar(() => api("admin/ip", { metodo: "POST", corpo: { ip: d.ip, acao: "bloquear" } }), api, "IP bloqueado.");
    });
    r.addEventListener("click", async (e) => {
      const cp = e.target.closest("[data-adm-copiar]"); if (cp) { try { await navigator.clipboard.writeText(cp.dataset.admCopiar); cp.textContent = "Copiado"; setTimeout(() => { cp.textContent = "Copiar"; }, 1500); } catch { /* sem permissão da área de transferência */ } return; }
      const b = e.target.closest("[data-adm]"); if (!b) return; const a = b.dataset.adm, ds = b.dataset;
      if (a === "aba") { E.aba = ds.aba; E.msg = ""; E.confirma = ""; return carregar(api, ds.aba); }
      if (a === "recarregar") { E.resumo = null; return carregar(api); }
      if (a === "filtro") { E.filtro = ds.filtro; return pinta(); }
      if (a === "ver-pendentes") { E.aba = "usuarios"; E.filtro = "pendente"; return carregar(api, "usuarios"); }
      if (a === "confirma") { E.confirma = ds.chave; return pinta(); }
      if (a === "copiar-ig") { try { await navigator.clipboard.writeText("@" + ds.ig); E.msg = "@" + ds.ig + " copiado. Cole em Funções do app, Instagram Testers, na Meta."; } catch { E.erro = "Não consegui copiar: o @ é " + ds.ig; } return pinta(); }
      if (a === "copiar-senha") { try { await navigator.clipboard.writeText(E.senhaNova.senha); E.msg = "Senha copiada."; } catch { E.erro = "Não consegui copiar: selecione a senha e copie na mão."; } return pinta(); }
      if (a === "fechar-senha") { E.senhaNova = null; return pinta(); }
      if (a === "copiar-link") { try { await navigator.clipboard.writeText(E.link.link); E.msg = "Link copiado."; } catch { E.erro = "Não consegui copiar: selecione o link e copie na mão."; } return pinta(); }
      if (a === "transferir-mover") {
        const { de, para, ids } = E.tr; E.confirma = "";
        // A prévia sai da tela antes do envio: não dá para clicar duas vezes.
        E.tr = { de, para, previa: null, ids: [] }; pinta();
        return executar(async () => { const x = await api("admin/transferir", { metodo: "POST", corpo: { de, para, ids, acao: "mover" } }); E.msg = `${x.movidas} integração(ões) agora em ${x.para}.`; E.usuarios = null; E.resumo = null; }, api);
      }
      if (a === "usuario") {
        const { id, acao } = ds;
        if (acao === "nova-senha") { const alvo = E.usuarios.find((x) => x.id === id); return executar(async () => { const x = await api("admin/usuario", { metodo: "POST", corpo: { id, acao } }); E.senhaNova = { email: alvo?.email || "", senha: x.senha }; }, api, "Nova senha gerada. Copie e envie à pessoa agora: ela não aparece de novo."); }
        if (["bloquear", "banir"].includes(acao) && E.confirma !== id + ":" + acao) { E.confirma = id + ":" + acao; return pinta(); }
        if (acao === "excluir" && !document.getElementById("adm-del-" + id)?.value.trim()) { E.erro = "Digite o e-mail da pessoa no campo para confirmar."; return pinta(); }
        E.confirma = ""; const valor = { limite: () => document.getElementById("adm-lim-" + id)?.value, validade: () => document.getElementById("adm-val-" + id)?.value, etiquetas: () => document.getElementById("adm-etq-" + id)?.value, nota: () => document.getElementById("adm-not-" + id)?.value, instagram: () => document.getElementById("adm-ig-" + id)?.value, excluir: () => document.getElementById("adm-del-" + id)?.value }[acao]?.() ?? ds.valor;
        return executar(() => api("admin/usuario", { metodo: "POST", corpo: { id, acao, valor } }).then(async () => { E.usuarios = (await api("admin/usuarios")).usuarios; E.resumo = null; }), api, "Pronto.");
      }
      if (a === "chave") {
        const { id, acao } = ds; E.confirma = ""; const valor = acao === "limite" ? document.getElementById("adm-max-" + id)?.value : undefined;
        return executar(() => api("admin/chave", { metodo: "POST", corpo: { usuarioId: id, acao, valor } }), api, acao === "regenerar" ? "Chave nova criada. A pessoa pega no painel dela (Story com link)." : "Pronto.");
      }
      if (a === "link-rapido") { E.aba = "convites"; return executar(async () => { const x = await api("admin/link", { metodo: "POST", corpo: { tipo: ds.tipo, email: ds.email } }); E.link = { ...x, email: ds.email }; }, api, "Link gerado."); }
      if (a === "baixar-backup") return executar(async () => { const d = await api("admin/backup"), url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" })), l = document.createElement("a"); l.href = url; l.download = "backup-seu-estudio-" + new Date().toISOString().slice(0, 10) + ".json"; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); E.resumo = null; }, api, "Backup baixado.");
      if (a === "salvar-manut") return executar(() => api("admin/config", { metodo: "POST", corpo: { manutencao_msg: document.getElementById("adm-manut-msg")?.value || "" } }), api, "Mensagem salva.");
      if (a === "push-ativar") return executar(async () => { await pushAtivar(api); E.resumo = null; }, api, "Alertas ativados neste aparelho.");
      if (a === "push-desativar") return executar(async () => { const reg = await navigator.serviceWorker?.ready, sub = await reg?.pushManager?.getSubscription(); if (sub) await api("admin/push", { metodo: "POST", corpo: { subscription: sub.toJSON(), desativar: true } }); E.resumo = null; }, api, "Alertas desativados neste aparelho.");
      if (a === "alerta-teste") return executar(async () => { const r = await api("admin/alerta-teste", { metodo: "POST", corpo: {} }); E.msg = `Teste enviado: push ${r.push}, Telegram ${r.telegram ? "ok" : "não"}, webhook ${r.webhook ? "ok" : "não"}.`; }, api);
      if (a === "salvar-limite") return executar(() => api("admin/config", { metodo: "POST", corpo: { limite_padrao_min: document.getElementById("adm-limite-padrao")?.value } }), api, "Limite salvo.");
      if (a === "aviso") return executar(() => api("admin/avisos", { metodo: "POST", corpo: { acao: ds.acao, id: ds.id } }), api, "Pronto.");
      if (a === "ip") return executar(() => api("admin/ip", { metodo: "POST", corpo: { ip: ds.ip, acao: ds.acao } }), api, "Pronto.");
    });
  }
  carregar(api);
  if (!r.dataset.auto) { r.dataset.auto = "1"; setInterval(() => { if (!document.hidden && E.aba === "saude" && document.getElementById("admin") && !E.carregando) carregar(api, "saude"); }, 30000); }
}

// ---------- faixa de avisos gerais (todos os usuários) ----------
export async function mostrarAvisos(api) {
  try {
    const { avisos } = await api("avisos"); let vistos = []; try { vistos = JSON.parse(localStorage.getItem("estudio-avisos-vistos") || "[]"); } catch { /* sem armazenamento */ }
    const novos = (avisos || []).filter((a) => !vistos.includes(a.id));
    let el = document.getElementById("avisos-gerais"); el?.remove(); if (!novos.length) return;
    el = document.createElement("div"); el.id = "avisos-gerais"; el.setAttribute("role", "region"); el.setAttribute("aria-label", "Avisos da plataforma");
    el.innerHTML = novos.map((a) => `<div class="aviso-geral ${esc(a.tipo)}" data-id="${esc(a.id)}"><div><b>${esc(a.titulo)}</b><span>${esc(a.texto)}</span></div><button type="button" aria-label="Fechar aviso">×</button></div>`).join("");
    el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const card = b.closest(".aviso-geral"); vistos.push(card.dataset.id); try { localStorage.setItem("estudio-avisos-vistos", JSON.stringify(vistos.slice(-50))); } catch { /* ok */ } card.remove(); if (!el.children.length) el.remove(); });
    document.body.prepend(el);
  } catch { /* sem avisos: segue o jogo */ }
}

// ---------- manutenção: todo mundo, menos o admin ----------
export function vManutencao(m) { return `<div class="adm-bloqueio" role="alert"><div class="adm-bloqueio-card"><span class="adm-led atencao"></span><h2>Voltamos já</h2><p>${esc(m.mensagem)}</p><div class="adm-ops"><button class="adm-btn pri" data-bloqueio="recarregar">Tentar de novo</button></div></div></div>`; }

// ---------- tela para contas aguardando aprovação, bloqueadas ou banidas ----------
export function vBloqueio(b) {
  const t = { pendente: ["Quase lá!", "Sua conta foi criada e está aguardando a aprovação do administrador. Assim que for liberada, é só entrar de novo."], bloqueado: ["Conta bloqueada", "Sua conta está bloqueada no momento. Fale com o administrador para entender o motivo."], banido: ["Conta banida", "Esta conta não pode mais usar a plataforma."] }[b.status] || ["Sem acesso", "Fale com o administrador."];
  return `<div class="adm-bloqueio" role="alert"><div class="adm-bloqueio-card"><span class="adm-led ${b.status === "pendente" ? "atencao" : "critico"}"></span><h2>${t[0]}</h2><p>${t[1]}</p>${b.motivo ? `<small>Motivo informado: ${esc(b.motivo)}</small>` : ""}<div class="adm-ops"><button class="adm-btn pri" data-bloqueio="recarregar">Já fui aprovado: verificar</button><button class="adm-btn" data-bloqueio="sair">Sair</button></div></div></div>`;
}
