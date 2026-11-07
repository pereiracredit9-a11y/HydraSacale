// Comandos do estúdio pro Claude (não precisa da tela aberta). Sempre responde em JSON.
//
//   node ferramentas/estudio.mjs estado
//   node ferramentas/estudio.mjs listar
//   node ferramentas/estudio.mjs agendar <id> [AAAA-MM-DDTHH:mm]
//   node ferramentas/estudio.mjs agora <id>
//   node ferramentas/estudio.mjs cancelar <id>
//   node ferramentas/estudio.mjs encaixar
//   node ferramentas/estudio.mjs sincronizar
//   node ferramentas/estudio.mjs proximo
//   node ferramentas/estudio.mjs contas      (atualiza as contas conectadas na linha ligada: Zernio ou GoHighLevel)
//   node ferramentas/estudio.mjs direct      (respostas no direct: quais estão rodando, números e uso do mês)
//   node ferramentas/estudio.mjs direct-registro|direct-pausar|direct-ativar|direct-excluir <id>
//   node ferramentas/estudio.mjs direct-novo resposta.json   (Story, qualquer post ou menção; veja a skill)
//   node ferramentas/estudio.mjs direct-seguir <id> sim|nao   (exigir seguir antes de mandar)
//   node ferramentas/estudio.mjs resultados [7|30|90]          (números x período anterior, o que fazer, formatos, horários, público e posts)
//   node ferramentas/estudio.mjs horarios-na-grade             (troca a grade pelos melhores horários)
//   node ferramentas/estudio.mjs marca [marca.json]              (sem arquivo mostra; com arquivo grava só o que veio)
//   node ferramentas/estudio.mjs editar <id> mudancas.json      (legenda, título, redes, resposta no direct de um post que já existe)
//   node ferramentas/estudio.mjs conectar-demo [instagram|tiktok] (só no modo demonstração: conecta a conta de mentira)
//   node ferramentas/estudio.mjs postar                        (puxa agora o que está na pasta postar)
//   node ferramentas/estudio.mjs pauta [todas]                 (ideias anotadas; sem "todas" esconde as descartadas)
//   node ferramentas/estudio.mjs pauta-add ideias.json         (uma ideia ou uma lista: titulo, gancho, formato, notas, fonte, prazo AAAA-MM-DD)
//   node ferramentas/estudio.mjs pauta-mover <id> ideia|produzindo|feito|descartada
//   node ferramentas/estudio.mjs pauta-ligar <id da ideia> <id do post>
//   node ferramentas/estudio.mjs pauta-excluir <id>
//   node ferramentas/estudio.mjs comentarios [cursor]                       (posts com comentário no Instagram e no TikTok)
//   node ferramentas/estudio.mjs comentarios-post <postId> <accountId>      (comentários de um post; "respondido" = a conta já respondeu)
//   node ferramentas/estudio.mjs responder <postId> <accountId> <commentId> resposta.txt
//        (resposta PÚBLICA embaixo do comentário; o texto vai num arquivo por causa dos acentos no Windows;
//         use "-" no lugar do commentId pra comentar direto no post. Mostre o texto pra pessoa e peça ok antes.)
//   node ferramentas/estudio.mjs saude                     (alguma conta desconectou ou não consegue postar?)
//   node ferramentas/estudio.mjs linha                     (qual linha de publicação está ligada e o que ela tem)
//   node ferramentas/estudio.mjs linha zernio|ghl          (troca a linha; Zernio é a recomendada. Avise a pessoa do que muda antes)
//   node ferramentas/estudio.mjs ghl-conectar ghl.json     (linha GHL: {"token":"pit-...","locationId":"...","userId":"(opcional)"}; apague o arquivo depois)
//   node ferramentas/estudio.mjs ghl-desconectar           (tira o token do GHL do estúdio)
//   Na linha GHL, direct, direct-*, comentarios, comentarios-post, responder e horarios-na-grade respondem com erro explicando.
import { promises as fs } from "node:fs";
import { pastas, lerJSON } from "../lib/util.mjs";
import { Estudio, NOME_LINHA } from "../lib/estudio.mjs";
import { conferir } from "../public/js/conferencia.mjs";

const RESUMO_LINHA = {
  zernio: "Zernio (recomendado): publica Instagram e TikTok, Story, primeiro comentário, direct automático, caixa de comentários e todos os números (7, 30 e 90 dias, mapa de calor, público, melhores horários).",
  ghl: "GoHighLevel: publica Instagram e TikTok pelo Social Planner da subconta e mostra números básicos dos últimos 7 dias. Não ficam no estúdio: Story, primeiro comentário, capa do Reels, direct automático e comentários (esses dois são feitos nos Workflows do GHL, gatilho Instagram Comment), melhores horários, mapa de calor e público.",
};

const e = new Estudio(pastas());
const [cmd, a1, a2, a3, a4] = process.argv.slice(2);
const REC = { recursos: e.recursos(await e.config()) }; // a conferência segue o que a linha tem
const resumo = (i) => ({ id: i.id, titulo: i.titulo, tipo: i.tipo, status: i.status, quando: i.quando, redes: i.redes, erro: i.erro, conferencia: conferir(i, REC).filter((c) => c.nivel !== "ok").map((c) => `${c.nivel}: ${c.texto}`) });

const comandos = {
  async estado() { await e.primeiraVez(); const s = await e.estado(); return { ...s, marca: s.marca }; },
  async listar() { return { itens: (await e.itens.listar()).map(resumo) }; },
  async agendar() { if (!a1) throw new Error("Falta o id do post."); return { item: resumo(await e.agendar(a1, { quando: a2 || null })) }; },
  async agora() { if (!a1) throw new Error("Falta o id do post."); return { item: resumo(await e.agendar(a1, { agora: true })) }; },
  async cancelar() { if (!a1) throw new Error("Falta o id do post."); return { item: resumo(await e.cancelar(a1)) }; },
  async encaixar() {
    const r = await e.encaixar();
    if (!r.ok.length && r.falhas.length) throw Object.assign(new Error(`Nenhum post foi agendado. ${r.falhas[0].erro}`), { falhas: r.falhas });
    return { encaixados: r.ok, falhas: r.falhas, ...(r.falhas.length ? { aviso: `${r.falhas.length} post(s) ficaram de fora; veja "falhas".` } : {}), ...(!r.ok.length ? { aviso: "Nenhum post pronto pra encaixar (posts de exemplo nunca entram)." } : {}) };
  },
  async direct() { const [lista, uso] = await Promise.all([e.automacoes(), e.usoDoMes().catch(() => null)]); return { automacoes: lista.map((a) => ({ id: a.id, palavra: a.palavras.join(", "), ativa: a.ativa, post: a.post?.titulo || "(post fora do estúdio)", link: a.post?.link, numeros: a.numeros, botao: a.botoes[0] || null })), usoDoMes: uso }; },
  async "direct-registro"() { if (!a1) throw new Error("Falta o id da automação."); return e.registroAutomacao(a1); },
  async "direct-pausar"() { if (!a1) throw new Error("Falta o id da automação."); return { automacao: await e.editarAutomacao(a1, { ativa: false }) }; },
  async "direct-ativar"() { if (!a1) throw new Error("Falta o id da automação."); return { automacao: await e.editarAutomacao(a1, { ativa: true }) }; },
  async "direct-excluir"() { if (!a1) throw new Error("Falta o id da automação."); return e.excluirAutomacao(a1); },
  async editar() {
    if (!a1 || !a2) throw new Error("Use: editar <id do post> mudancas.json (titulo, legenda, redes, automacao, primeiroComentario, quando).");
    const b = await lerJSON(a2, null);
    if (!b || typeof b !== "object") throw new Error(`Não consegui ler ${a2} (precisa ser um JSON em UTF-8).`);
    const it = await e.editarItem(a1, b);
    const agendado = it.zernio?.postId && ["agendado", "parcial", "erro"].includes(it.status);
    return {
      item: resumo(it),
      ...(agendado ? { aviso: `O post já está agendado: pra mudança chegar na rede, reenvie com node ferramentas/estudio.mjs agendar ${it.id} ${it.quando}.${b.automacao && it.automacao?.automacaoId ? " A resposta no direct que já está rodando muda pela tela (Conversas → Respostas automáticas → Editar) ou com direct-seguir/direct-pausar." : ""}` } : {}),
    };
  },
  async marca() {
    if (!a1) return { marca: await e.marca() };
    const m = await lerJSON(a1, null);
    if (!m || typeof m !== "object") throw new Error(`Não consegui ler ${a1} (precisa ser um JSON em UTF-8).`);
    return { marca: await e.gravarMarca({ ...(await e.marca()), ...m }) };
  },
  async "conectar-demo"() {
    const s = await e.estado();
    if (!s.demo) throw new Error("Isso é só pro modo demonstração. Na conta de verdade quem conecta é a pessoa, na tela: Ajustes → Contas → Conectar.");
    if (s.linha === "ghl") return { demo: true, contas: s.contas, aviso: "Na linha GoHighLevel a demonstração já vem com Instagram e TikTok de mentira conectados. Na conta de verdade, as redes são conectadas no Social Planner do GHL." };
    const redes = a1 ? [a1] : ["instagram", "tiktok"];
    for (const r of redes) await e.linkConectar(r, "http://127.0.0.1/");
    const d = await e.estado();
    return { demo: true, contas: d.contas };
  },
  async "direct-novo"() {
    if (!a1) throw new Error("Falta o arquivo JSON da resposta (tipo, palavra, mensagem, link, textoBotao, exigirSeguir).");
    const dados = await lerJSON(a1, null);
    if (!dados) throw new Error(`Não consegui ler ${a1}.`);
    return { automacao: await e.criarAutomacao(dados) };
  },
  async "direct-seguir"() { if (!a1 || !/^(sim|nao|não)$/i.test(a2 || "")) throw new Error("Use: direct-seguir <id> sim|nao"); return { automacao: await e.editarAutomacao(a1, { exigirSeguir: /^sim$/i.test(a2) }) }; },
  // Enxuto pro Claude montar a pauta: comparação, o que fazer, formatos, horários, público e os posts.
  async resultados() {
    const r = await e.resultados(a1 || 30);
    if (r.linha === "ghl") {
      // linha GoHighLevel: só 7 dias, sem formatos, horários, mapa de calor e público
      const cmp = Object.fromEntries(Object.entries(r.comparacao || {}).filter(([, c]) => c).map(([k, c]) => [k, c.antes == null ? { agora: c.agora } : { agora: c.agora, antes: c.antes, pct: c.pct }]));
      return {
        ...(r.demo ? { aviso: "MODO DEMONSTRAÇÃO: números de exemplo, não use pra pauta." } : {}),
        linha: "ghl", periodo: `7 dias (desde ${r.desde}); o GoHighLevel só dá os últimos 7 dias`, fuso: r.fuso, observacao: r.avisos?.linha,
        seguidoresGanhos: r.seguidores?.ganho ?? null, comparacaoComOs7DiasAntes: cmp,
        oQueFazer: (r.recomendacoes || []).map((x) => `${x.titulo}: ${x.texto}`),
        melhores: (r.melhores || []).map((p) => ({ titulo: p.titulo, tipo: p.tipo, dia: (p.publicadoEm || "").slice(0, 10), curtidas: p.n.curtidas, comentarios: p.n.comentarios, envios: p.n.compart, link: p.link })),
        posts: (r.posts || []).map((p) => [p.titulo, p.tipo, (p.publicadoEm || "").slice(0, 10), p.n.curtidas, p.n.comentarios, p.n.compart]), colunasPosts: ["titulo", "tipo", "dia", "curtidas", "comentarios", "envios"],
        naoVeio: Object.fromEntries(Object.entries(r.avisos || {}).filter(([k, v]) => v && k !== "linha")),
        ...(r.erro ? { erro: r.erro } : {}),
      };
    }
    const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
    const cmp = Object.fromEntries(Object.entries(r.comparacao || {}).filter(([, c]) => c).map(([k, c]) => [k, c.antes == null ? { agora: c.agora } : { agora: c.agora, antes: c.antes, pct: c.pct }]));
    const o = r.online;
    return {
      ...(r.demo ? { aviso: "MODO DEMONSTRAÇÃO: números de exemplo, não use pra pauta." } : {}),
      periodo: `${r.dias} dias (desde ${r.desde})`, fuso: r.fuso,
      seguidores: r.seguidores, comparacaoComPeriodoAnterior: cmp,
      oQueFazer: r.recomendacoes.map((x) => `${x.titulo}: ${x.texto}`),
      formatos: r.formatos.map((f) => ({ formato: f.nome, posts: f.posts, viewsPorPost: f.views, engajamento: f.engajamento })), dicaFormato: r.formatoDica,
      melhoresHorariosEngajamento: r.horarios.slice(0, 5).map((h) => `${DIAS[h.dia]} ${h.hora} (${h.posts} post(s))`),
      seguidoresOnline: o ? { diaMaisForte: DIAS[o.diaForte], horaMaisForte: `${o.horaForte}h`, pico: `${DIAS[o.pico.dia]} ${o.pico.hora}h (~${o.pico.valor})` } : null,
      publico: r.publico ? { idade: r.publico.idade.map((x) => `${x.rotulo}: ${x.pct}%`), genero: r.publico.genero.map((x) => `${x.rotulo}: ${x.pct}%`), cidades: r.publico.cidades.map((x) => `${x.rotulo}: ${x.pct}%`), pais: r.publico.pais } : null,
      ritmoIdeal: r.frequencia?.ideal ? `${r.frequencia.ideal.porSemana} posts por semana (≈${r.frequencia.ideal.naSemana} interações na semana)` : null,
      engajamentoNas6PrimeirasHoras: r.vida ? `${r.vida.primeiras6h}%` : null,
      ganhosPerdasSeguidores: r.ganhosPerdas ? { ganhos: r.ganhosPerdas.ganhos, perdidos: r.ganhosPerdas.perdidos, saldo: r.ganhosPerdas.saldo } : null,
      melhorDia: r.serie?.length ? (({ data, views }) => ({ data, views }))(r.serie.reduce((m, x) => (x.views > m.views ? x : m))) : null,
      melhores: r.melhores.map((p) => ({ titulo: p.titulo, tipo: p.tipo, dia: (p.publicadoEm || "").slice(0, 10), views: p.n.views, engajamento: p.n.engajamento, salvos: p.n.salvos, envios: p.n.compart, link: p.link })),
      posts: r.posts.map((p) => [p.titulo, p.tipo, (p.publicadoEm || "").slice(0, 10), p.n.views, p.n.engajamento]), colunasPosts: ["titulo", "tipo", "dia", "views", "engajamento%"],
      naoVeio: Object.fromEntries(Object.entries(r.avisos || {}).filter(([, v]) => v)),
      ...(r.erro ? { erro: r.erro } : {}),
    };
  },
  async "horarios-na-grade"() { const r = await e.usarMelhoresHorarios(); return { grade: r.grade ?? r.config?.grade ?? r }; },
  async pauta() {
    const ideias = await e.pauta.listar();
    const vistas = a1 === "todas" ? ideias : ideias.filter((i) => i.status !== "descartada");
    const conta = (s) => ideias.filter((i) => i.status === s).length;
    const hoje = new Date().toISOString().slice(0, 10), em7 = new Date(Date.now() + 7 * 86400e3).toISOString().slice(0, 10);
    const perto = ideias.filter((i) => i.prazo && ["ideia", "produzindo"].includes(i.status) && i.prazo <= em7).map((i) => ({ id: i.id, titulo: i.titulo, prazo: i.prazo, atrasada: i.prazo < hoje }));
    return { resumo: { ideias: conta("ideia"), produzindo: conta("produzindo"), viraramPost: conta("feito"), descartadas: conta("descartada") }, prazoPerto: perto, ideias: vistas };
  },
  async "pauta-add"() {
    if (!a1) throw new Error("Falta o arquivo JSON com a ideia ou a lista de ideias.");
    const dados = await lerJSON(a1, null);
    if (!dados) throw new Error(`Não consegui ler ${a1}.`);
    const r = await e.pauta.adicionar(dados, "claude");
    return { anotadas: r.criadas.map((i) => ({ id: i.id, titulo: i.titulo })), jaExistiam: r.repetidas.map((i) => ({ id: i.id, titulo: i.titulo, status: i.status })) };
  },
  async "pauta-mover"() { if (!a1 || !a2) throw new Error("Use: pauta-mover <id> ideia|produzindo|feito|descartada (feito = virou post)"); return { ideia: await e.pauta.editar(a1, { status: a2 }) }; },
  async "pauta-ligar"() { if (!a1 || !a2) throw new Error("Use: pauta-ligar <id da ideia> <id do post>"); if (!(await e.itens.ler(a2))) throw new Error(`Post ${a2} não existe.`); return { ideia: await e.pauta.ligar(a1, a2) }; },
  async "pauta-excluir"() { if (!a1) throw new Error("Falta o id da ideia."); return e.pauta.excluir(a1); },
  async comentarios() {
    const r = await e.comentariosPosts(a1 || null);
    return { ...(r.semConta ? { aviso: "Nenhuma conta do Instagram ou do TikTok conectada." } : {}), posts: r.posts, maisPosts: r.cursor ? `node ferramentas/estudio.mjs comentarios ${r.cursor}` : null, ...(r.avisos.length ? { avisos: r.avisos } : {}) };
  },
  async "comentarios-post"() {
    if (!a1 || !a2) throw new Error("Use: comentarios-post <postId> <accountId> (os dois aparecem no comando comentarios).");
    const r = await e.comentariosDoPost(a1, a2);
    return { ...r, semResposta: r.comentarios.filter((c) => !c.meu && !c.respondido).length };
  },
  async responder() {
    if (!a1 || !a2 || !a3 || !a4) throw new Error("Use: responder <postId> <accountId> <commentId ou -> resposta.txt");
    const texto = (await fs.readFile(a4, "utf8").catch(() => { throw new Error(`Não consegui ler ${a4}.`); })).replace(/^﻿/, "").trim();
    return e.responderComentario(a1, { accountId: a2, texto, comentarioId: a3 === "-" ? null : a3 });
  },
  async saude() {
    const r = await e.saude();
    const ruins = r.contas.filter((c) => !c.ok);
    return { ...r, resumo: ruins.length ? ruins.map((c) => `${c.rede === "tiktok" ? "TikTok" : "Instagram"} @${c.usuario}: ${c.reconectar ? "precisa reconectar" : "não consegue postar"}${c.problemas.length ? ` (${c.problemas.join("; ")})` : ""}`) : ["Todas as contas estão funcionando."] };
  },
  async contas() { const s = await e.atualizarContas(); return { demo: s.demo, linha: s.linha, contas: s.contas }; },
  async linha() {
    if (!a1) {
      const s = await e.estado();
      return { linha: s.linha, nome: NOME_LINHA[s.linha], demo: s.demo, oQueTem: RESUMO_LINHA[s.linha], recursos: s.recursos, ...(s.ghl ? { ghl: { conectado: s.ghl.conectado, subconta: s.ghl.subconta, locationId: s.ghl.locationId, usuario: s.ghl.usuario, token: s.ghl.token } } : {}) };
    }
    const r = await e.trocarLinha(String(a1).toLowerCase());
    const s = r.estado;
    const passo = s.linha === "ghl"
      ? (s.ghl.conectado ? "Linha GoHighLevel pronta. Confira as contas com o comando contas." : "Agora a pessoa cola o token da integração privada e o ID da subconta em Ajustes → Contas (ou use ghl-conectar com um arquivo).")
      : (s.demo ? "Agora a pessoa cola a chave do Zernio em Ajustes → Contas e conecta Instagram e TikTok." : "Linha Zernio pronta. Confira as contas com o comando contas.");
    return {
      linha: r.linha, antes: r.antes, mudou: r.antes !== r.linha, oQueTem: RESUMO_LINHA[r.linha], proximoPasso: passo,
      ...(r.agendadosNaOutraLinha.length ? { aviso: `${r.agendadosNaOutraLinha.length} post(s) seguem agendados pela outra linha e saem normalmente por lá. O estúdio só acompanha (e só cancela) esses posts quando voltar pra ela.`, agendadosNaOutraLinha: r.agendadosNaOutraLinha } : {}),
    };
  },
  async "ghl-conectar"() {
    if (!a1) throw new Error('Falta o arquivo JSON: {"token":"pit-...","locationId":"...","userId":"(opcional)"}');
    const dados = await lerJSON(a1, null);
    if (!dados) throw new Error(`Não consegui ler ${a1}.`);
    const s = await e.salvarGHL(dados);
    return { linha: s.linha, conectado: s.ghl.conectado, subconta: s.ghl.subconta, usuario: s.ghl.usuario, token: s.ghl.token, contas: s.contas, aviso: `Apague o arquivo ${a1}: ele tem o token.` };
  },
  async "ghl-desconectar"() { const s = await e.removerGHL(); return { linha: s.linha, demo: s.demo }; },
  async sincronizar() { return e.sincronizar(); },
  async postar() {
    // a primeira olhada só mede o tamanho (pra não pegar arquivo pela metade); a segunda importa
    const { importarPostar } = await import("../lib/postar.mjs");
    await importarPostar(e.p);
    await new Promise((r) => setTimeout(r, 1500));
    const novos = await importarPostar(e.p);
    return { novos, aviso: novos.length ? "Os posts novos estão em Posts, sem legenda se não veio legenda.txt: escreva a legenda e agende." : "Nada novo na pasta postar." };
  },
  async proximo() { return { quando: await e.proximoLivre() }; },
};

if (!comandos[cmd]) {
  console.error(JSON.stringify({ ok: false, erro: `Comando desconhecido. Use: ${Object.keys(comandos).join(", ")}` }));
  process.exit(1);
}
comandos[cmd]()
  .then((r) => console.log(JSON.stringify({ ok: true, ...r }, null, 2)))
  .catch((err) => { console.error(JSON.stringify({ ok: false, erro: err.message, ...(err.conferencia ? { conferencia: err.conferencia } : {}), ...(err.falhas ? { falhas: err.falhas } : {}) }, null, 2)); process.exit(1); });
