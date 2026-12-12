// Revisão da Hydra Priv sem Supabase: sobe o servidor em modo local e percorre as rotas
// da bio, do redirecionador, dos clientes e do checkout. Qualquer 5xx ou mensagem técnica
// aparece no relatório com o nome da rota — é o "tudo liso" sem depender da nuvem.
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const raiz = await mkdtemp(path.join(os.tmpdir(), "estoque-priv-qa-"));
process.env.ESTUDIO_PASTA = raiz;
process.env.ESTUDIO_DEV_HOT = "1";
process.env.ESTUDIO_SEM_SUPABASE = "1";
process.env.VERCEL = "0";
process.env.SITE_URL = "http://127.0.0.1:0";

const { iniciar } = await import("../server.mjs");
const { srv, porta } = await iniciar(0);
const base = `http://127.0.0.1:${porta}`;

const resultados = [];
const problemas = [];
const chamar = async (nome, metodo, caminho, corpo, opcoes = {}) => {
  const r = await fetch(base + caminho, {
    method: metodo,
    redirect: opcoes.redirect || "follow",
    headers: { "x-estudio": "1", "content-type": "application/json", ...(opcoes.headers || {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const texto = await r.text();
  let json = null;
  try { json = JSON.parse(texto); } catch {}
  const erroTecnico = r.status >= 500 || /Cannot read propert|is not a function|undefined is not/.test(texto);
  resultados.push({ nome, metodo, caminho, status: r.status });
  if (erroTecnico) problemas.push({ nome, status: r.status, corpo: texto.slice(0, 400) });
  return { status: r.status, json, texto, cabecalhos: r.headers };
};

const exigir = (cond, mensagem) => { if (!cond) problemas.push({ nome: "verificação", status: 0, corpo: mensagem }); };

const pagamento = { provedor: "estatico", gateway: "nxgate", ambiente: "producao" };
const pix = { chave: "123e4567-e89b-12d3-a456-426614174000", nome: "Conta demonstracao", cidade: "Sao Paulo" };
const bio = {
  nome: "Minha página", usuario: "perfil_teste", slug: "perfil-teste", descricao: "Meus conteúdos", cor: "#ec6e9b",
  brinde: { ativo: true, entrega: "aviso", whatsapp: true },
  botoes: [
    { id: "oferta-1", titulo: "Conteúdo exclusivo", tipo: "link", url: "https://example.com/checkout", ativo: true },
    { id: "pix-1", titulo: "Meu Pix", tipo: "pix", centavos: 1990, ativo: true },
  ],
  pix, pagamento,
  redirecionadores: [{ id: "link-1", nome: "Meu Telegram", slug: "telegram", destino: "https://t.me/hydra", ativo: true }],
};

try {
  // --- Painel da bio ---
  const inicio = await chamar("bio: abrir", "GET", "/api/bio-priv");
  exigir(inicio.status === 200 && inicio.json?.rascunho, "GET /api/bio-priv não devolveu o rascunho");
  const salvo = await chamar("bio: salvar", "PUT", "/api/bio-priv", bio);
  exigir(salvo.status === 200, "PUT /api/bio-priv falhou");
  const publicado = await chamar("bio: publicar", "POST", "/api/bio-priv/publicar");
  exigir(publicado.status === 200 && publicado.json?.publicada, "publicar não confirmou a página");
  const publica = await chamar("bio: página pública", "GET", "/bio/perfil-teste");
  exigir(publica.status === 200 && /data-bio-pix="pix-1"/.test(publica.texto), "página pública sem o botão Pix");
  exigir(/object-src 'none'/.test(publica.cabecalhos.get("content-security-policy") || ""), "página pública sem CSP");

  // --- Clientes, painel e remarketing ---
  const clientes = await chamar("clientes: listar", "GET", "/api/bio-priv/clientes?tela=mobile&periodo=30d");
  exigir(clientes.status === 200 && clientes.json?.resumo, "clientes sem resumo");
  const eventos = await chamar("bio pública: eventos", "POST", "/api/bio-publica/perfil-teste/eventos", {
    visitante: "11111111-1111-4111-8111-111111111111",
    eventos: [
      { id: "22222222-2222-4222-8222-222222222222", tipo: "visita", alvo: "pagina", tela: "mobile", x: 20, y: 30 },
      { id: "33333333-3333-4333-8333-333333333333", tipo: "checkout", alvo: "botao-pix-1", tela: "mobile", x: 50, y: 60 },
    ],
  });
  exigir(eventos.status === 200, "eventos da página falharam");
  const lead = await chamar("bio pública: lead", "POST", "/api/bio-publica/perfil-teste/lead", {
    visitante: "11111111-1111-4111-8111-111111111111", nome: "Visitante", canal: "whatsapp", contato: "11999999999", consentimento: true,
  });
  exigir(lead.status === 200, "lead não foi aceito");
  const clientesDepois = await chamar("clientes: depois do lead", "GET", "/api/bio-priv/clientes?tela=mobile&periodo=30d");
  exigir(
    clientesDepois.status === 200 && (clientesDepois.json?.clientes || []).some((c) => c.contato === "11999999999"),
    "o contato do formulário não apareceu em Clientes"
  );
  const painel = await chamar("painel priv: dashboard", "GET", "/api/bio-priv/dashboard?dias=7");
  exigir(painel.status === 200 && painel.json?.clientes, "dashboard do painel priv falhou");
  const remarketing = await chamar("remarketing", "GET", "/api/bio-priv/remarketing");
  exigir(remarketing.status === 200, "remarketing falhou");
  const compras = await chamar("bio pública: compras", "POST", "/api/bio-publica/perfil-teste/compras", {});
  exigir(compras.status === 200, "compras recentes falharam");

  // --- Checkout (Pix estático e link fixo) ---
  const checkoutPix = await chamar("checkout: pix estático", "POST", "/api/bio-publica/perfil-teste/checkout", {
    plano: "pix-1", requestId: "44444444-4444-4444-8444-444444444444", visitante: "11111111-1111-4111-8111-111111111111",
  });
  exigir(checkoutPix.status === 200 && checkoutPix.json?.metodo === "pix-estatico", "checkout do Pix estático não devolveu pix-estatico");
  const checkoutLink = await chamar("checkout: link fixo", "POST", "/api/bio-publica/perfil-teste/checkout", {
    plano: "oferta-1", requestId: "55555555-5555-4555-8555-555555555555", visitante: "11111111-1111-4111-8111-111111111111",
  });
  exigir(checkoutLink.status === 200 && checkoutLink.json?.metodo === "redirect", "checkout do link fixo não redirecionou");
  const cartao = await chamar("checkout: recusa cartão", "POST", "/api/bio-publica/perfil-teste/checkout", {
    plano: "pix-1", requestId: "66666666-6666-4666-8666-666666666666", visitante: "11111111-1111-4111-8111-111111111111", card: "4111",
  });
  exigir(cartao.status === 400, "checkout aceitou dados de cartão");
  const pagamentoEstatico = await chamar("pagamento: sem gateway", "POST", "/api/bio-publica/perfil-teste/pagamento", {
    plano: "pix-1", requestId: "77777777-7777-4777-8777-777777777777", visitante: "11111111-1111-4111-8111-111111111111",
  });
  exigir(pagamentoEstatico.status === 409, `pagamento estático devolveu ${pagamentoEstatico.status}`);

  // --- Redirecionador ---
  const painelRedir = await chamar("redirecionador: painel", "GET", "/api/bio-priv/redirecionadores");
  exigir(painelRedir.status === 200 && painelRedir.json?.codigo, "painel do redirecionador sem código");
  const links = [{ id: "link-1", nome: "Meu Telegram", slug: "telegram", destino: "https://t.me/hydra", ativo: true }];
  const salvarRedir = await chamar("redirecionador: salvar", "PUT", "/api/bio-priv/redirecionadores", { links });
  exigir(salvarRedir.status === 200, "salvar links do redirecionador falhou");
  const codigo = painelRedir.json?.codigo;
  const abrirLink = codigo
    ? await chamar("redirecionador: abrir link", "GET", `/r/${codigo}/telegram`, undefined, { redirect: "manual" })
    : { status: 0 };
  exigir(abrirLink.status === 200, `link /r/ devolveu ${abrirLink.status}`);
  const clique = codigo
    ? await chamar("redirecionador: contar clique", "POST", `/r/${codigo}/telegram`)
    : { status: 0 };
  exigir(clique.status === 204, `clique /r/ devolveu ${clique.status}`);

  // --- Área de membros e entregáveis ---
  const areaLogin = await chamar("área: login inválido", "POST", "/api/bio-publica/perfil-teste/area-login", { usuario: "00000000", senha: "errada" });
  exigir([401, 404].includes(areaLogin.status), `login da área devolveu ${areaLogin.status}`);
  const entrega = await chamar("entrega: sem pagamento", "POST", "/api/bio-publica/perfil-teste/entrega", { pedido: "88888888-8888-4888-8888-888888888888", acesso: "x" });
  exigir(entrega.status < 500, "entrega devolveu erro de servidor");

  // --- Várias páginas por conta ---
  const nova = await chamar("bio: nova página", "POST", "/api/bio-priv/paginas", {});
  exigir(nova.status === 201 && nova.json?.atual, "nova página falhou");
  const duplicar = await chamar("bio: duplicar página", "POST", "/api/bio-priv/paginas", { duplicarDe: nova.json?.atual });
  exigir(duplicar.status === 201, "duplicar página falhou");
  const outraPagina = await chamar("bio: abrir outra página", "GET", `/api/bio-priv?pagina=${encodeURIComponent(nova.json?.atual || "")}`);
  exigir(outraPagina.status === 200 && outraPagina.json?.rascunho?.id === nova.json?.atual, "página pedida não foi aberta");
  const excluir = await chamar("bio: excluir página", "DELETE", `/api/bio-priv/paginas/${encodeURIComponent(duplicar.json?.atual || "")}`);
  exigir(excluir.status === 200, "excluir página falhou");
  const despublicar = await chamar("bio: despublicar", "POST", "/api/bio-priv/despublicar");
  exigir(despublicar.status === 200, "despublicar falhou");
  const fora = await chamar("bio: página fora do ar", "GET", "/bio/perfil-teste");
  exigir(fora.status === 404, "página continuou no ar depois de despublicar");

  // --- Rotas que precisam recusar bonito ---
  const paginaInexistente = await chamar("bio pública: slug inválido", "POST", "/api/bio-publica/xx/eventos", {});
  exigir(paginaInexistente.status === 400 || paginaInexistente.status === 404, `slug inválido devolveu ${paginaInexistente.status}`);
  const semCorpo = await chamar("bio: plano inexistente", "POST", "/api/bio-publica/perfil-teste/checkout", { plano: "nao-existe", requestId: "99999999-9999-4999-8999-999999999999", visitante: "11111111-1111-4111-8111-111111111111" });
  exigir(semCorpo.status === 404, `plano inexistente devolveu ${semCorpo.status}`);
} finally {
  srv.closeAllConnections();
  await new Promise((r) => srv.close(r));
  await rm(raiz, { recursive: true, force: true });
}

console.log("Hydra Priv · rotas exercitadas:", resultados.length);
for (const r of resultados) console.log(String(r.status).padStart(3), r.metodo.padEnd(6), r.nome);
if (problemas.length) {
  console.error("\nPROBLEMAS:", problemas.length);
  for (const p of problemas) console.error("-", p.nome, p.status, p.corpo);
  process.exit(1);
}
console.log("\nTudo liso: nenhuma rota devolveu 5xx e as recusas esperadas aconteceram.");
