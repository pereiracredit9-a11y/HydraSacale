#!/usr/bin/env node
// Consulta SOMENTE o status de uma instância BTZap (GET, leitura).
//
// Configuração: %USERPROFILE%/.btzap/btzap.env (fora do repositório), com
//   BTZAP_URL=https://server.btzap.com.br
//   BTZAP_INSTANCIA=nome-ou-id-da-instancia
//   BTZAP_TOKEN=...
//
// Endpoint confirmado na especificação pública OpenAPI da BTZap
// (https://painel.btzap.com.br/app/assets/openapi.yaml, versão 3.0.2):
//   servers: https://server.btzap.com.br
//   GET /instance/status   (operationId getInstanceStatus)
//   autenticação: header "token" com o token da instância.
// A instância é identificada pelo token; BTZAP_INSTANCIA só serve para
// conferir se o token pertence à instância esperada (não é enviada).
//
// O script não envia mensagem, não altera webhook e não desconecta.
// Nunca imprime o token. A resposta da API contém campos sensíveis
// (token, qrcode, paircode, owner): só campos de uma lista permitida são exibidos.

import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const CAMINHO_STATUS = '/instance/status';
export const TIMEOUT_PADRAO_MS = 15000;
const HOST_PERMITIDO = 'btzap.com.br';

export function caminhoEnvPadrao(env = process.env) {
  const base = env.USERPROFILE || os.homedir();
  return path.join(base, '.btzap', 'btzap.env');
}

export function parseEnv(texto) {
  const valores = {};
  const linhas = String(texto).replace(/^﻿/, '').split(/\r?\n/);
  for (const bruta of linhas) {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#')) continue;
    const semExport = linha.replace(/^export\s+/, '');
    const igual = semExport.indexOf('=');
    if (igual <= 0) continue;
    const chave = semExport.slice(0, igual).trim();
    let valor = semExport.slice(igual + 1).trim();
    if (
      valor.length >= 2 &&
      ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'")))
    ) {
      valor = valor.slice(1, -1);
    }
    valores[chave] = valor;
  }
  return valores;
}

export class ErroBtzap extends Error {
  constructor(mensagem, codigo = 'erro') {
    super(mensagem);
    this.name = 'ErroBtzap';
    this.codigo = codigo;
  }
}

export function validarConfig(valores) {
  const url = (valores.BTZAP_URL || '').trim();
  const instancia = (valores.BTZAP_INSTANCIA || '').trim();
  const token = valores.BTZAP_TOKEN || '';

  const faltando = ['BTZAP_URL', 'BTZAP_INSTANCIA', 'BTZAP_TOKEN'].filter(
    (k) => !String(valores[k] || '').trim(),
  );
  if (faltando.length) {
    throw new ErroBtzap(`Variáveis ausentes no arquivo de configuração: ${faltando.join(', ')}`, 'config');
  }
  if (/[\s\u0000-\u001f\u007f]/.test(token)) {
    throw new ErroBtzap('BTZAP_TOKEN contém espaço ou caractere de controle. Confira o arquivo.', 'config');
  }

  let base;
  try {
    base = new URL(url);
  } catch {
    throw new ErroBtzap('BTZAP_URL não é uma URL válida.', 'config');
  }
  if (base.protocol !== 'https:') {
    throw new ErroBtzap('BTZAP_URL precisa usar HTTPS.', 'config');
  }
  if (base.username || base.password) {
    throw new ErroBtzap('BTZAP_URL não pode conter usuário ou senha.', 'config');
  }
  const host = base.hostname.toLowerCase();
  if (host !== HOST_PERMITIDO && !host.endsWith(`.${HOST_PERMITIDO}`)) {
    throw new ErroBtzap(`BTZAP_URL precisa apontar para um domínio ${HOST_PERMITIDO} (o token só é enviado para lá).`, 'config');
  }

  const endpoint = new URL(CAMINHO_STATUS, `${base.origin}/`);
  return { endpoint, instancia, token };
}

export async function lerConfig(caminho = caminhoEnvPadrao(), { lerArquivo = readFile } = {}) {
  let texto;
  try {
    texto = await lerArquivo(caminho, 'utf8');
  } catch (erro) {
    if (erro && erro.code === 'ENOENT') {
      throw new ErroBtzap(`Arquivo de configuração não encontrado: ${caminho}`, 'config');
    }
    throw new ErroBtzap(`Não foi possível ler o arquivo de configuração: ${caminho}`, 'config');
  }
  return validarConfig(parseEnv(texto));
}

function ocultar(texto, token) {
  let saida = String(texto ?? '');
  if (token && token.length >= 4) saida = saida.split(token).join('[token oculto]');
  return saida;
}

const MENSAGENS_HTTP = {
  401: 'Token inválido ou expirado (401).',
  403: 'Acesso negado (403).',
  404: 'Instância não encontrada (404).',
  429: 'Limite de chamadas excedido (429).',
};

export async function consultarStatus({ endpoint, token }, { fetchImpl = globalThis.fetch, timeoutMs = TIMEOUT_PADRAO_MS } = {}) {
  if (endpoint.protocol !== 'https:') throw new ErroBtzap('Recusado: endpoint sem HTTPS.', 'config');

  let resposta;
  try {
    resposta = await fetchImpl(endpoint.href, {
      method: 'GET',
      headers: { token, accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (erro) {
    const nome = erro && erro.name;
    if (nome === 'TimeoutError' || nome === 'AbortError') {
      throw new ErroBtzap(`Sem resposta em ${Math.round(timeoutMs / 1000)} s (timeout).`, 'timeout');
    }
    const causa = erro && erro.cause && erro.cause.code ? ` (${erro.cause.code})` : '';
    throw new ErroBtzap(ocultar(`Falha de rede ao consultar a BTZap${causa}.`, token), 'rede');
  }

  if (!resposta.ok) {
    let mensagem = MENSAGENS_HTTP[resposta.status] || `A API respondeu com HTTP ${resposta.status}.`;
    if (resposta.status === 429) {
      const espera = resposta.headers?.get?.('retry-after');
      if (espera && /^\d+$/.test(espera)) mensagem += ` Tente de novo em ${espera} s.`;
    }
    throw new ErroBtzap(mensagem, 'http');
  }

  try {
    return await resposta.json();
  } catch {
    throw new ErroBtzap('A resposta da API não é JSON válido.', 'resposta');
  }
}

// Só estes campos saem na tela. token, qrcode, paircode, owner e jid nunca são exibidos.
export function resumirStatus(dados, instanciaEsperada) {
  const inst = (dados && typeof dados.instance === 'object' && dados.instance) || {};
  const st = (dados && typeof dados.status === 'object' && dados.status) || {};
  const texto = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : null);

  const resumo = {
    estado: texto(inst.status),
    conectado: typeof st.connected === 'boolean' ? st.connected : null,
    autenticado: typeof st.loggedIn === 'boolean' ? st.loggedIn : null,
    whatsappVinculado: st.jid ? 'sim' : 'não',
    nome: texto(inst.name),
    perfil: texto(inst.profileName),
    business: typeof inst.isBusiness === 'boolean' ? inst.isBusiness : null,
    ultimaDesconexao: texto(inst.lastDisconnect),
    motivoDesconexao: texto(inst.lastDisconnectReason),
  };

  const esperado = String(instanciaEsperada || '').trim();
  resumo.instanciaConfere =
    !esperado || (!inst.name && !inst.id) ? null : esperado === texto(inst.name) || esperado === texto(inst.id);
  return resumo;
}

export function formatarResumo(resumo) {
  const sn = (v) => (v === true ? 'sim' : v === false ? 'não' : '—');
  const linhas = [
    `Estado:              ${resumo.estado ?? '—'}`,
    `Conectado:           ${sn(resumo.conectado)}`,
    `Autenticado:         ${sn(resumo.autenticado)}`,
    `WhatsApp vinculado:  ${resumo.whatsappVinculado}`,
    `Nome da instância:   ${resumo.nome ?? '—'}`,
    `Nome do perfil:      ${resumo.perfil ?? '—'}`,
    `Conta Business:      ${sn(resumo.business)}`,
  ];
  if (resumo.ultimaDesconexao) linhas.push(`Última desconexão:   ${resumo.ultimaDesconexao}`);
  if (resumo.motivoDesconexao) linhas.push(`Motivo:              ${resumo.motivoDesconexao}`);
  if (resumo.instanciaConfere === false) {
    linhas.push('Atenção: o token não pertence à instância indicada em BTZAP_INSTANCIA.');
  }
  return linhas.join('\n');
}

export async function executar({
  caminho = caminhoEnvPadrao(),
  lerArquivo,
  fetchImpl,
  timeoutMs,
  saida = (t) => console.log(t),
  erro = (t) => console.error(t),
} = {}) {
  let token = '';
  try {
    const config = await lerConfig(caminho, { lerArquivo });
    token = config.token;
    const dados = await consultarStatus(config, { fetchImpl, timeoutMs });
    const resumo = resumirStatus(dados, config.instancia);
    saida(ocultar(formatarResumo(resumo), token));
    return resumo.conectado === true ? 0 : 2;
  } catch (e) {
    const mensagem = e instanceof ErroBtzap ? e.message : 'Erro inesperado ao consultar o status.';
    erro(ocultar(`Erro: ${mensagem}`, token));
    return 1;
  }
}

const invocadoDireto = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invocadoDireto) {
  process.exitCode = await executar();
}
