// Painel de administração (só aparece para o administrador; o servidor confere o acesso em toda chamada).
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const quando = (v) => { try { return v ? new Date(v).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "nunca"; } catch { return "—"; } };
const ABAS = [["geral", "Visão geral"], ["saude", "Saúde e tráfego"], ["usuarios", "Usuários"], ["extensao", "Extensão"], ["convites", "Convites e links"], ["avisos", "Avisos"], ["seguranca", "Segurança"]];
const STATUS = { aprovado: "Aprovado", pendente: "Aguardando", vencido: "Vencido", bloqueado: "Bloqueado", banido: "Banido" };
const EVENTOS = { "login.falha": "Falha de login", "licenca.invalida": "Chave inválida na extensão", "licenca.bloqueada": "Extensão bloqueada por excesso de tentativas", "acesso.negado": "Acesso negado (conta sem liberação)", "limite.excedido": "Limite de requisições excedido", "csrf.bloqueado": "Pedido de origem estranha bloqueado", "admin.tentativa": "Tentativa de abrir o painel admin", "usuario.cadastrado": "Novo cadastro", "captcha.falha": "Captcha falhou no cadastro", "conta.excluida": "Conta excluída pela própria pessoa" };
const nomeEvento = (t) => EVENTOS[t] || (t.startsWith("alerta.") ? "Alerta enviado: " + t.slice(7) : "") || (t.startsWith("admin.") ? "Ação do admin: " + t.slice(6).replace(/_/g, " ") : t);
const E = { aba: "geral", saude: null, resumo: null, usuarios: null, avisos: null, seg: null, busca: "", filtro: "todos", msg: "", erro: "", link: null, confirma: "", carregando: false, ctx: null };
const raiz = () => document.getElementById("admin");

function pinta() {
  const r = raiz(); if (!r) return;
  const corpo = { geral: vGeral, saude: vSaude, usuarios: vUsuarios, extensao: vExtensao, convites: vConvites, avisos: vAvisos, seguranca: vSeguranca }[E.aba]();
  r.innerHTML = `<header class="adm-topo"><div><span class="adm-eyebrow">ÁREA RESTRITA</span><h2>Painel do administrador</h2></div><button class="adm-btn" data-adm="recarregar">Atualizar</button></header>
  <nav class="adm-abas" role="tablist">${ABAS.map(([k, n]) => `<button role="tab" aria-selected="${E.aba === k}" data-adm="aba" data-aba="${k}">${n}${k === "usuarios" && E.resumo?.usuarios?.pendente ? `<i>${E.resumo.usuarios.pendente}</i>` : ""}</button>`).join("")}</nav>
  ${E.erro ? `<p class="adm-erro" role="alert">${esc(E.erro)}</p>` : ""}${E.msg ? `<p class="adm-ok" role="status">${esc(E.msg)}</p>` : ""}
  <div class="adm-corpo" aria-busy="${E.carregando}">${E.carregando && !corpo ? "<p>Carregando…</p>" : corpo}</div>`;
}

function stat(rot, val, sub = "", tom = "") { return `<div class="adm-stat ${tom}"><small>${rot}</small><b>${esc(val)}</b>${sub ? `<span>${sub}</span>` : ""}</div>`; }
function vGeral() {
  const s = E.resumo; if (!s) return "<p>Carregando…</p>";
  const rot = { ok: "Tudo funcionando", atencao: "Atenção: há itens para ajustar", critico: "Crítico: o painel precisa de configuração" }[s.situacao];
  return `<div class="adm-situacao ${s.situacao}"><span class="adm-led"></span><div><b>${rot}</b><small>Atualizado ${quando(s.agora)} · servidor ativo há ${Math.round(s.uptimeSeg / 60)} min · região ${esc(s.regiao)}</small></div></div>
  <div class="adm-grade">${stat("USUÁRIOS", s.usuarios.total, `${s.usuarios.ativos24h} ativos nas últimas 24h`)}${stat("AGUARDANDO", s.usuarios.pendente, "pedem aprovação", s.usuarios.pendente ? "alerta" : "")}${stat("BLOQUEADOS / BANIDOS", s.usuarios.bloqueado + s.usuarios.banido)}${stat("INSTAGRAM CONECTADO", s.instagram.ativas, `${s.instagram.contas} contas em ${s.instagram.integracoes} integrações`)}${stat("CHAVES DA EXTENSÃO", s.extensao.chaves, `${s.extensao.computadores} computadores · ${s.extensao.ativos24h} ativos hoje`)}${stat("FALHAS DE LOGIN (24H)", s.seguranca.falhasLogin24h, `${s.seguranca.licencaInvalida24h} chaves inválidas · ${s.seguranca.bloqueios24h} bloqueios`, s.seguranca.falhasLogin24h > 10 ? "alerta" : "")}</div>
  <h3>Situação do sistema</h3><ul class="adm-checks">${s.checagens.map((c) => `<li class="${c.ok ? "ok" : c.opcional ? "opc" : "ruim"}"><i></i><b>${esc(c.nome)}</b><span>${esc(c.detalhe || "")}</span></li>`).join("")}</ul>
  <h3>Regras de acesso</h3><div class="adm-card"><label class="adm-chave"><input type="checkbox" data-adm-cfg="exigir_aprovacao" ${s.config.exigir_aprovacao ? "checked" : ""}><span><b>Exigir aprovação em novos cadastros</b><small>Quem criar conta fica “aguardando” até você aprovar. Contas antigas continuam liberadas.</small></span></label>
  <div class="adm-linha"><label>Limite padrão de requisições por minuto, por pessoa (0 = sem limite)<input type="number" min="0" max="6000" id="adm-limite-padrao" value="${s.config.limite_padrao_min}"></label><button class="adm-btn pri" data-adm="salvar-limite">Salvar limite</button></div></div>
  <h3>Modo manutenção</h3><div class="adm-card"><label class="adm-chave"><input type="checkbox" data-adm-cfg="manutencao" ${s.config.manutencao ? "checked" : ""}><span><b>Ligar modo manutenção</b><small>Todo mundo, menos você, vê uma tela de “voltamos já”. Use para rodar migrações com calma.</small></span></label><div class="adm-linha"><label>Mensagem para as pessoas (opcional)<input id="adm-manut-msg" maxlength="200" value="${esc(s.config.manutencao_msg || "")}" placeholder="Estamos atualizando a plataforma. Voltamos já."></label><button class="adm-btn pri" data-adm="salvar-manut">Salvar mensagem</button></div></div>
  <h3>Backup</h3><div class="adm-card"><p class="adm-desc" style="margin:0 0 12px">${s.ultimoBackup ? "Último backup: " + quando(s.ultimoBackup) + "." : "Nenhum backup feito ainda."} O arquivo traz usuários, regras, avisos, chaves da extensão e registros de segurança. Guarde em lugar seguro.</p><button class="adm-btn pri" data-adm="baixar-backup">Baixar backup agora (JSON)</button></div>
  <h3>Alertas para você</h3><div class="adm-card"><p class="adm-desc" style="margin:0 0 12px">Aviso quando o banco ficar lento ou fora do ar, aparecerem muitos erros, muitas falhas de login, contas esperando aprovação ou o backup passar de 7 dias.</p><div class="adm-user-info"><span>Aparelhos com push: <b>${s.alertas.push}</b></span><span>Telegram: <b>${s.alertas.telegram ? "ligado" : "desligado"}</b></span><span>Webhook: <b>${s.alertas.webhook ? "ligado" : "desligado"}</b></span></div><div class="adm-ops"><button class="adm-btn pri" data-adm="push-ativar">Ativar neste aparelho</button><button class="adm-btn" data-adm="push-desativar">Desativar neste aparelho</button><button class="adm-btn" data-adm="alerta-teste">Enviar teste</button></div></div>`;
}
const ha = (v) => { const s = Math.round((Date.now() - Date.parse(v)) / 1000); if (!v || !Number.isFinite(s)) return "nunca"; if (s < 90) return "agora há pouco"; if (s < 3600) return "há " + Math.round(s / 60) + " min"; if (s < 86400) return "há " + Math.round(s / 3600) + " h"; return "há " + Math.round(s / 86400) + " d"; };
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
  return (E.usuarios || []).filter((u) => (E.filtro === "todos" || u.status === E.filtro) && (!q || (u.email + " " + u.nome + " " + (u.etiquetas || []).join(" ") + " " + (u.nota || "")).toLowerCase().includes(q)));
}
function confirmaBtn(id, acao, rotulo, classe = "") { const ativo = E.confirma === id + ":" + acao; return `<button class="adm-btn ${ativo ? "perigo" : classe}" data-adm="usuario" data-id="${esc(id)}" data-acao="${acao}">${ativo ? "Confirmar: " + rotulo : rotulo}</button>`; }
function vUsuarios() {
  if (!E.usuarios) return "<p>Carregando…</p>";
  const lista = filtrados(), cont = (k) => E.usuarios.filter((u) => k === "todos" || u.status === k).length;
  const val = (u) => u.acessoAte ? `<span>Acesso até <b>${quando(u.acessoAte)}</b></span>` : "";
  return `<div class="adm-filtros"><input type="search" id="adm-busca" placeholder="Buscar por e-mail, nome, etiqueta ou nota" value="${esc(E.busca)}" aria-label="Buscar usuário">${["todos", "pendente", "aprovado", "vencido", "bloqueado", "banido"].map((k) => `<button data-adm="filtro" data-filtro="${k}" aria-pressed="${E.filtro === k}">${k === "todos" ? "Todos" : STATUS[k]} <i>${cont(k)}</i></button>`).join("")}</div>
  <ul class="adm-usuarios">${lista.length ? lista.map((u) => `<li class="adm-user ${u.status}"><div class="adm-user-topo"><div><b>${esc(u.email || "sem e-mail")}</b>${u.admin ? '<em class="adm-tag">ADMIN</em>' : ""}${u.etiquetas.map((t) => `<em class="adm-tag etq">${esc(t)}</em>`).join("")}<small>${esc(u.nome || "sem nome")} · criado ${quando(u.criadoEm)} · último acesso ${quando(u.ultimoLogin)}</small></div><span class="adm-status ${u.status}">${STATUS[u.status]}</span></div>
  <div class="adm-user-info"><span>Instagram: <b>${u.conexoes.instagramAtivas}</b> ativo(s) de ${u.conexoes.instagram}</span><span>Extensão: <b>${u.chave ? u.chave.dispositivos.length + "/" + u.chave.max : "sem chave"}</b></span>${u.limiteMin ? `<span>Limite: <b>${u.limiteMin}/min</b></span>` : ""}${val(u)}${u.termosEm ? `<span>Termos aceitos ${quando(u.termosEm)}</span>` : ""}${u.motivo ? `<span>Motivo: ${esc(u.motivo)}</span>` : ""}${u.nota ? `<span class="adm-nota">Nota: ${esc(u.nota)}</span>` : ""}</div>
  ${u.admin ? "" : `<div class="adm-ops">${u.status === "pendente" ? `<button class="adm-btn pri" data-adm="usuario" data-id="${esc(u.id)}" data-acao="aprovar">Aprovar</button>` : ""}${u.status === "aprovado" ? confirmaBtn(u.id, "bloquear", "Bloquear") : ""}${u.status !== "banido" ? confirmaBtn(u.id, "banir", "Banir", "") : ""}${["bloqueado", "banido", "vencido"].includes(u.status) ? `<button class="adm-btn pri" data-adm="usuario" data-id="${esc(u.id)}" data-acao="restaurar">${u.status === "vencido" ? "Reativar" : "Restaurar acesso"}</button>` : ""}<input type="number" min="0" max="6000" value="${u.limiteMin}" id="adm-lim-${esc(u.id)}" aria-label="Limite de requisições por minuto" title="Requisições por minuto (0 = padrão)"><button class="adm-btn" data-adm="usuario" data-id="${esc(u.id)}" data-acao="limite">Travar limite</button><button class="adm-btn" data-adm="link-rapido" data-email="${esc(u.email)}" data-tipo="senha">Link de senha</button><button class="adm-btn" data-adm="link-rapido" data-email="${esc(u.email)}" data-tipo="magico">Link de acesso</button></div>
  <details class="adm-mais"><summary>Validade, etiquetas e nota</summary><div class="adm-ops"><input type="number" min="0" max="3650" placeholder="dias" id="adm-val-${esc(u.id)}" aria-label="Dias de acesso a partir de hoje" title="Dias de acesso a partir de hoje (0 = sem validade)"><button class="adm-btn" data-adm="usuario" data-id="${esc(u.id)}" data-acao="validade">Definir validade</button></div><div class="adm-ops"><input class="adm-largo" id="adm-etq-${esc(u.id)}" value="${esc(u.etiquetas.join(", "))}" placeholder="etiquetas separadas por vírgula" aria-label="Etiquetas"><button class="adm-btn" data-adm="usuario" data-id="${esc(u.id)}" data-acao="etiquetas">Salvar etiquetas</button></div><div class="adm-ops"><input class="adm-largo" id="adm-not-${esc(u.id)}" value="${esc(u.nota)}" maxlength="300" placeholder="anotação interna (só você vê)" aria-label="Nota interna"><button class="adm-btn" data-adm="usuario" data-id="${esc(u.id)}" data-acao="nota">Salvar nota</button></div></details>`}</li>`).join("") : '<li class="adm-vazio">Nenhum usuário nesse filtro.</li>'}</ul>`;
}function vExtensao() {
  if (!E.usuarios) return "<p>Carregando…</p>";
  const lista = E.usuarios.filter((u) => u.chave || u.status === "aprovado");
  return `<p class="adm-desc">Cada pessoa tem uma chave pessoal. Aqui você libera mais computadores, ajusta o limite ou gera uma chave nova (a antiga para de funcionar e a pessoa pega a nova no painel dela).</p>
  <ul class="adm-usuarios">${lista.map((u) => `<li class="adm-user"><div class="adm-user-topo"><div><b>${esc(u.email)}</b><small>${u.chave ? "Chave " + esc(u.chave.mascarada) : "Ainda não abriu a chave da extensão"}</small></div>${u.chave ? `<span class="adm-status aprovado">${u.chave.dispositivos.length}/${u.chave.max} computadores</span>` : ""}</div>
  ${u.chave ? `<div class="adm-user-info">${u.chave.dispositivos.map((d) => `<span>${esc(d.nome)} · ${quando(d.ultimoUso)}</span>`).join("") || "<span>Nenhum computador ativado</span>"}</div>` : ""}
  <div class="adm-ops">${u.chave ? `<button class="adm-btn" data-adm="chave" data-id="${esc(u.id)}" data-acao="redefinir">Liberar computadores</button><input type="number" min="1" max="20" value="${u.chave.max}" id="adm-max-${esc(u.id)}" aria-label="Limite de computadores"><button class="adm-btn" data-adm="chave" data-id="${esc(u.id)}" data-acao="limite">Salvar limite</button>` : ""}${E.confirma === u.id + ":regenerar" ? `<button class="adm-btn perigo" data-adm="chave" data-id="${esc(u.id)}" data-acao="regenerar">Confirmar: gerar nova</button>` : `<button class="adm-btn" data-adm="confirma" data-chave="${esc(u.id)}:regenerar">Gerar nova chave</button>`}</div></li>`).join("") || '<li class="adm-vazio">Nenhum usuário ainda.</li>'}</ul>`;
}
function vConvites() {
  return `<p class="adm-desc">Gere um link e envie você mesmo (WhatsApp, e-mail). O link vale por tempo limitado e só pode ser usado uma vez.</p>
  <form class="adm-card adm-form" data-adm-form="link"><label>E-mail da pessoa<input name="email" type="email" required placeholder="pessoa@exemplo.com" autocomplete="off"></label>
  <label>Tipo de link<select name="tipo"><option value="convite">Convite (cria a conta já aprovada)</option><option value="magico">Link mágico (entrar sem senha)</option><option value="senha">Redefinir senha</option></select></label><button class="adm-btn pri" type="submit">Gerar link</button></form>
  ${E.link ? `<div class="adm-card adm-link"><b>Link gerado para ${esc(E.link.email)}</b><input readonly value="${esc(E.link.link)}" aria-label="Link gerado" onfocus="this.select()"><div class="adm-ops"><button class="adm-btn pri" data-adm="copiar-link">Copiar link</button></div><small>${esc(E.link.expira)}</small></div>` : ""}`;
}
function vAvisos() {
  const lista = E.avisos;
  return `<p class="adm-desc">O aviso aparece como uma faixa no topo do app de todo mundo até a pessoa fechar ou você desativar.</p>
  <form class="adm-card adm-form" data-adm-form="aviso"><label>Título<input name="titulo" maxlength="80" required placeholder="Ex.: Manutenção hoje às 22h"></label><label>Mensagem<textarea name="texto" maxlength="600" rows="3" required placeholder="Escreva o aviso para a turma"></textarea></label>
  <div class="adm-linha"><label>Tipo<select name="tipo"><option value="info">Informação</option><option value="alerta">Alerta</option><option value="critico">Importante</option></select></label><label>Some sozinho em (horas, opcional)<input name="horas" type="number" min="0" max="2160" placeholder="sem prazo"></label></div><button class="adm-btn pri" type="submit">Publicar aviso</button></form>
  <ul class="adm-usuarios">${!lista ? "<li>Carregando…</li>" : lista.length ? lista.map((a) => `<li class="adm-user"><div class="adm-user-topo"><div><b>${esc(a.titulo)}</b><small>${esc(a.texto)}</small><small>${quando(a.criado_em)}${a.expira_em ? " · some em " + quando(a.expira_em) : ""}</small></div><span class="adm-status ${a.ativo ? "aprovado" : "bloqueado"}">${a.ativo ? "No ar" : "Desativado"}</span></div><div class="adm-ops"><button class="adm-btn" data-adm="aviso" data-id="${esc(a.id)}" data-acao="alternar">${a.ativo ? "Tirar do ar" : "Colocar no ar"}</button><button class="adm-btn" data-adm="aviso" data-id="${esc(a.id)}" data-acao="remover">Apagar</button></div></li>`).join("") : '<li class="adm-vazio">Nenhum aviso criado.</li>'}</ul>`;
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
    if (aba === "geral" || !E.resumo) E.resumo = await api("admin/resumo");
    if (["usuarios", "extensao"].includes(aba)) E.usuarios = (await api("admin/usuarios")).usuarios;
    if (aba === "saude") E.saude = await api("admin/saude");
    if (aba === "avisos") E.avisos = (await api("admin/avisos")).avisos;
    if (aba === "seguranca") E.seg = await api("admin/seguranca");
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
      const c = e.target.closest("[data-adm-cfg]"); if (!c) return;
      executar(() => api("admin/config", { metodo: "POST", corpo: { [c.dataset.admCfg]: c.checked } }), api, "Regra salva.");
    });
    r.addEventListener("submit", (e) => {
      const f = e.target.closest("[data-adm-form]"); if (!f) return; e.preventDefault();
      const d = Object.fromEntries(new FormData(f)), tipo = f.dataset.admForm;
      if (tipo === "link") return executar(async () => { const x = await api("admin/link", { metodo: "POST", corpo: d }); E.link = { ...x, email: d.email }; }, api, "Link gerado.");
      if (tipo === "aviso") return executar(() => api("admin/avisos", { metodo: "POST", corpo: { acao: "criar", ...d } }), api, "Aviso publicado.");
      if (tipo === "ip") return executar(() => api("admin/ip", { metodo: "POST", corpo: { ip: d.ip, acao: "bloquear" } }), api, "IP bloqueado.");
    });
    r.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-adm]"); if (!b) return; const a = b.dataset.adm, ds = b.dataset;
      if (a === "aba") { E.aba = ds.aba; E.msg = ""; E.confirma = ""; return carregar(api, ds.aba); }
      if (a === "recarregar") { E.resumo = null; return carregar(api); }
      if (a === "filtro") { E.filtro = ds.filtro; return pinta(); }
      if (a === "confirma") { E.confirma = ds.chave; return pinta(); }
      if (a === "copiar-link") { try { await navigator.clipboard.writeText(E.link.link); E.msg = "Link copiado."; } catch { E.erro = "Não consegui copiar: selecione o link e copie na mão."; } return pinta(); }
      if (a === "usuario") {
        const { id, acao } = ds;
        if (["bloquear", "banir"].includes(acao) && E.confirma !== id + ":" + acao) { E.confirma = id + ":" + acao; return pinta(); }
        E.confirma = ""; const valor = { limite: () => document.getElementById("adm-lim-" + id)?.value, validade: () => document.getElementById("adm-val-" + id)?.value, etiquetas: () => document.getElementById("adm-etq-" + id)?.value, nota: () => document.getElementById("adm-not-" + id)?.value }[acao]?.();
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
