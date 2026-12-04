// Machine Studio — workflows de vídeo IA (fal.ai) dentro do Seu Estúdio.
// Recria os fluxos da NEIA (Motion Clone, Motion Transfer, Upscale) na API do fal.
// Padrão do projeto: fetch com AbortSignal.timeout, erros com { status }, chave no servidor.
// A chave do fal e os modelos são configurados pelo admin (tabela estudio_plataforma_config,
// migração 020) ou pela variável de ambiente FAL_KEY. A chave NUNCA vai para o navegador.

import { cifrarSessaoMeta, decifrarSessaoMeta } from "./meta-session.mjs";

const falha = (m, status = 400) => Object.assign(new Error(m), { status });
const CONFIG_CHAVE = "machine-studio";
const FAL_HOSTS = new Set(["queue.fal.run", "fal.run", "rest.alpha.fal.ai"]);

// Workflows padrão. O admin pode trocar o `modelo` (endpoint do fal) de cada um no painel,
// sem mexer no código. `precisa` define quais mídias o fluxo exige.
export const WORKFLOWS = {
  "motion-clone": {
    nome: "Motion Clone",
    descricao: "Clona o movimento de um vídeo de referência para o seu personagem (foto).",
    modelo: "fal-ai/wan/v2.2-14b/animate/move",
    precisa: ["imagem", "video"],
    resolucoes: ["480p", "580p", "720p"],
    resolucaoPadrao: "720p",
  },
  "motion-transfer": {
    nome: "Motion Transfer",
    descricao: "Transfere a performance de um vídeo-guia para a imagem do personagem.",
    modelo: "fal-ai/wan-motion",
    precisa: ["imagem", "video"],
    resolucoes: ["480p", "580p", "720p"],
    resolucaoPadrao: "720p",
  },
  "imagem-para-video": {
    nome: "Foto em vídeo",
    descricao: "Dê vida a uma foto: descreva o movimento e gere um vídeo curto.",
    modelo: "fal-ai/kling-video/v2.1/standard/image-to-video",
    precisa: ["imagem"],
    prompt: "obrigatorio",
    duracoes: ["5", "10"],
    duracaoPadrao: "5",
    resolucoes: [],
    resolucaoPadrao: "",
  },
  "texto-para-video": {
    nome: "Texto em vídeo",
    descricao: "Descreva a cena e gere um vídeo do zero, sem precisar de mídia.",
    modelo: "fal-ai/kling-video/v2.1/master/text-to-video",
    precisa: [],
    prompt: "obrigatorio",
    duracoes: ["5", "10"],
    duracaoPadrao: "5",
    proporcoes: ["9:16", "16:9", "1:1"],
    proporcaoPadrao: "9:16",
    resolucoes: [],
    resolucaoPadrao: "",
  },
  "upscale": {
    nome: "Upscale V.2",
    descricao: "Aumenta a resolução e a nitidez de um vídeo.",
    modelo: "fal-ai/topaz/upscale/video",
    precisa: ["video"],
    resolucoes: [],
    resolucaoPadrao: "",
  },
};

export class FalStudio {
  // integrations = instância do IntegrationManager (reusa o client Supabase admin e o segredo de cifra).
  constructor({ env = process.env, integrations = null, fetcher = fetch } = {}) {
    this.env = env;
    this.integrations = integrations;
    this.fetcher = fetcher;
    this.cloud = env.VERCEL === "1";
  }

  get db() { return this.integrations?.db || null; }

  async segredo() {
    if (!this.integrations) throw falha("Armazenamento de configuração indisponível no servidor.", 503);
    return this.integrations.segredo();
  }

  // ---- Configuração (admin) ----
  async lerConfigBruta() {
    if (!this.db) return null;
    const { data, error } = await this.db
      .from("estudio_plataforma_config")
      .select("valor")
      .eq("chave", CONFIG_CHAVE)
      .maybeSingle();
    if (error) {
      if (["PGRST205", "42P01"].includes(error.code))
        throw falha("Aplique supabase/migracao-020-machine-studio.sql no Supabase para guardar a configuração do Machine Studio.", 503);
      throw falha("Não foi possível ler a configuração do Machine Studio.", 503);
    }
    return data?.valor || null;
  }

  // Modelos efetivos: padrão do código + overrides salvos pelo admin.
  modelosEfetivos(cfg) {
    const over = cfg?.modelos || {};
    const out = {};
    for (const [id, wf] of Object.entries(WORKFLOWS)) out[id] = String(over[id] || wf.modelo);
    return out;
  }

  // Chave do fal: primeiro a salva no painel (cifrada), senão a variável de ambiente.
  async falKey(cfg) {
    if (cfg?.fal_key_cipher) {
      try {
        const aberto = decifrarSessaoMeta(cfg.fal_key_cipher, await this.segredo());
        if (aberto?.k) return aberto.k;
      } catch { /* cai para o env */ }
    }
    const env = String(this.env.FAL_KEY || this.env.FAL_API_KEY || "").trim();
    return env || null;
  }

  // Resumo seguro para o painel admin (sem expor a chave).
  async configPublica() {
    const cfg = await this.lerConfigBruta().catch((e) => { if (e.status === 503) return { __erro: e.message }; throw e; });
    const temErro = cfg && cfg.__erro;
    const key = temErro ? null : await this.falKey(cfg).catch(() => null);
    const origemKey = temErro ? null : (cfg?.fal_key_cipher ? "painel" : (key ? "ambiente" : null));
    return {
      configurado: !!key,
      origemKey,
      erro: temErro || null,
      modelos: this.modelosEfetivos(temErro ? null : cfg),
      workflows: Object.fromEntries(Object.entries(WORKFLOWS).map(([id, w]) => [id, {
        nome: w.nome, descricao: w.descricao, precisa: w.precisa, resolucoes: w.resolucoes, resolucaoPadrao: w.resolucaoPadrao, modeloPadrao: w.modelo, prompt: w.prompt || null, duracoes: w.duracoes || [], duracaoPadrao: w.duracaoPadrao || "", proporcoes: w.proporcoes || [], proporcaoPadrao: w.proporcaoPadrao || "",
      }])),
    };
  }

  async salvarConfig(email, { fal_key, modelos } = {}) {
    if (!this.db) throw falha("Configure o Supabase administrativo (ESTUDIO_SUPABASE_SERVICE_ROLE_KEY) e aplique a migração 020 para salvar a chave do fal pelo painel. Enquanto isso, você pode usar a variável de ambiente FAL_KEY.", 503);
    const atual = (await this.lerConfigBruta()) || {};
    const valor = { ...atual };
    if (typeof fal_key === "string") {
      const k = fal_key.trim();
      if (k === "") delete valor.fal_key_cipher; // apaga a chave salva (volta para o env, se houver)
      else {
        if (k.length < 16 || k.length > 512 || /\s/.test(k)) throw falha("Informe uma chave do fal válida (sem espaços).");
        valor.fal_key_cipher = cifrarSessaoMeta({ k }, await this.segredo());
      }
    }
    if (modelos && typeof modelos === "object") {
      const lim = {};
      for (const id of Object.keys(WORKFLOWS)) {
        const v = String(modelos[id] || "").trim();
        if (v && !/^[a-z0-9][a-z0-9/_.\-]{2,120}$/i.test(v)) throw falha(`Endpoint inválido para "${WORKFLOWS[id].nome}".`);
        if (v && v !== WORKFLOWS[id].modelo) lim[id] = v;
      }
      valor.modelos = lim;
    }
    valor.atualizado_por = String(email || "").slice(0, 120);
    valor.atualizado_em = new Date().toISOString();
    const { error } = await this.db
      .from("estudio_plataforma_config")
      .upsert({ chave: CONFIG_CHAVE, valor, atualizado_em: valor.atualizado_em }, { onConflict: "chave" });
    if (error) {
      if (["PGRST205", "42P01"].includes(error.code)) throw falha("Aplique supabase/migracao-020-machine-studio.sql no Supabase primeiro.", 503);
      throw falha("Não foi possível salvar a configuração do Machine Studio.", 503);
    }
    return this.configPublica();
  }

  // ---- Execução dos workflows ----
  async pedirChave() {
    const cfg = await this.lerConfigBruta().catch(() => null);
    const key = await this.falKey(cfg);
    if (!key) throw falha("O Machine Studio ainda não foi configurado. O administrador precisa informar a chave do fal em Administração › Machine Studio.", 503);
    return { key, cfg };
  }

  validarMidia(url, rotulo) {
    const s = String(url || "").trim();
    if (!s) throw falha(`Envie ${rotulo}.`);
    if (/^data:(image|video)\//i.test(s)) return s;            // data URI (upload do navegador)
    if (/^https:\/\/[^\s]+$/i.test(s)) return s;               // URL pública
    throw falha(`${rotulo}: envie um arquivo ou uma URL https válida.`);
  }

  async rodar(workflowId, { imagem, video, resolucao, prompt, duracao, proporcao } = {}) {
    const wf = WORKFLOWS[workflowId];
    if (!wf) throw falha("Workflow desconhecido.", 404);
    const { key, cfg } = await this.pedirChave();
    const modelo = this.modelosEfetivos(cfg)[workflowId];

    const input = {};
    if (wf.precisa.includes("imagem")) input.image_url = this.validarMidia(imagem, "a imagem do personagem");
    if (wf.precisa.includes("video")) input.video_url = this.validarMidia(video, "o vídeo de referência");
    if (wf.prompt) {
      const p = String(prompt || "").trim();
      if (p.length < 5) throw falha("Descreva o que deve acontecer no vídeo (pelo menos 5 letras).");
      if (p.length > 1500) throw falha("A descrição passou de 1500 caracteres. Resuma um pouco.");
      input.prompt = p;
    }
    if (wf.duracoes?.length) input.duration = wf.duracoes.includes(String(duracao)) ? String(duracao) : wf.duracaoPadrao;
    if (wf.proporcoes?.length) input.aspect_ratio = wf.proporcoes.includes(proporcao) ? proporcao : wf.proporcaoPadrao;
    if (wf.resolucoes.length) {
      const r = wf.resolucoes.includes(resolucao) ? resolucao : wf.resolucaoPadrao;
      if (r) input.resolution = r;
    }

    let r;
    try {
      r = await this.fetcher(`https://queue.fal.run/${modelo}`, {
        method: "POST",
        headers: { Authorization: "Key " + key, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(60000),
        body: JSON.stringify(input),
      });
    } catch { throw falha("Não consegui falar com o fal agora. Tente de novo em instantes.", 503); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (r.status === 401 || r.status === 403) throw falha("A chave do fal foi recusada. Confira em Administração › Machine Studio.", 502);
      if (r.status === 404) throw falha(`O modelo "${modelo}" não foi encontrado no fal. Confira o endpoint na configuração.`, 502);
      if (r.status === 422) throw falha("O fal recusou as mídias enviadas. Verifique o formato da imagem e do vídeo.", 502);
      throw falha(j?.detail ? String(j.detail).slice(0, 200) : "O fal recusou o pedido.", 502);
    }
    return {
      modelo,
      requestId: j.request_id || null,
      statusUrl: this.urlFal(j.status_url),
      responseUrl: this.urlFal(j.response_url),
    };
  }

  // Só deixa passar URLs do próprio fal (evita usar este proxy para acessar outros hosts).
  urlFal(u) {
    const s = String(u || "").trim();
    if (!s) return null;
    let parsed; try { parsed = new URL(s); } catch { throw falha("URL do fal inválida.", 400); }
    if (parsed.protocol !== "https:" || !FAL_HOSTS.has(parsed.hostname)) throw falha("URL do fal inválida.", 400);
    return parsed.toString();
  }

  async status(statusUrl) {
    const { key } = await this.pedirChave();
    const url = this.urlFal(statusUrl);
    if (!url) throw falha("Informe o endereço de status.", 400);
    let r;
    try { r = await this.fetcher(url, { headers: { Authorization: "Key " + key }, signal: AbortSignal.timeout(30000) }); }
    catch { throw falha("Não consegui consultar o status agora.", 503); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw falha("Não consegui consultar o status no fal.", 502);
    return {
      status: j.status || "IN_PROGRESS",            // IN_QUEUE | IN_PROGRESS | COMPLETED
      fila: Number.isFinite(j.queue_position) ? j.queue_position : null,
      logs: Array.isArray(j.logs) ? j.logs.slice(-5).map((l) => String(l.message || "").slice(0, 200)) : [],
    };
  }

  async resultado(responseUrl) {
    const { key } = await this.pedirChave();
    const url = this.urlFal(responseUrl);
    if (!url) throw falha("Informe o endereço do resultado.", 400);
    let r;
    try { r = await this.fetcher(url, { headers: { Authorization: "Key " + key }, signal: AbortSignal.timeout(30000) }); }
    catch { throw falha("Não consegui buscar o resultado agora.", 503); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw falha("Não consegui buscar o resultado no fal.", 502);
    const video = j?.video?.url || j?.output?.video?.url || (Array.isArray(j?.videos) ? j.videos[0]?.url : null);
    const imagem = j?.image?.url || (Array.isArray(j?.images) ? j.images[0]?.url : null);
    return { pronto: !!(video || imagem), video: video || null, imagem: imagem || null, bruto: video || imagem ? undefined : j };
  }
}
