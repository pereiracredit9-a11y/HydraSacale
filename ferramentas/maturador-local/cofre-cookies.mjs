// Cofre de cookies do auxiliar local.
// Cada conta tem seu próprio pote de cookies em disco. O Chrome do auxiliar abre
// um perfil temporário a cada execução; sem este cofre a sessão do Instagram morria
// ao fechar a janela (ou o contexto) e a conta precisava entrar de novo.
// O pote é gravado depois de cada navegação, a cada 15 s e ao fechar a sessão.
import {createHash} from 'node:crypto';
import {mkdir,readFile,rename,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

// Pasta estável entre reinícios. Em testes, HYDRA_MATURADOR_DADOS aponta para um
// diretório temporário; em produção fica no perfil local do Windows.
export const raizDeDados = () => process.env.HYDRA_MATURADOR_DADOS
  || path.join(process.env.LOCALAPPDATA || process.env.APPDATA || tmpdir(), 'HydraMaturador');
export const pastaDeCookies = (raiz = raizDeDados()) => path.join(raiz, 'cookies');

// Chave estável da conta: o mesmo e-mail + @ devolve sempre o mesmo arquivo,
// inclusive depois de reiniciar o computador. Contas diferentes não se misturam.
export function chaveDaConta(email, username = '') {
  const base = `${String(email || '').trim().toLowerCase()}|${String(username || '').replace(/^@/, '').trim().toLowerCase()}`;
  return createHash('sha256').update(base).digest('hex').slice(0, 32);
}

const arquivo = (chave, raiz) => path.join(pastaDeCookies(raiz), `${chave}.json`);

// Storage.setCookies não aceita todos os campos que getCookies devolve.
function limpar(c) {
  const saida = {};
  for (const k of ['name', 'value', 'domain', 'path', 'secure', 'httpOnly', 'sameSite', 'expires', 'priority', 'sourceScheme', 'sourcePort', 'partitionKey']) {
    if (c?.[k] !== undefined) saida[k] = c[k];
  }
  if (typeof saida.value !== 'string') saida.value = String(saida.value ?? '');
  return saida;
}

export async function lerCookies(chave, raiz) {
  if (!chave) return [];
  try {
    const doc = JSON.parse(await readFile(arquivo(chave, raiz), 'utf8'));
    return Array.isArray(doc?.cookies) ? doc.cookies.filter((c) => c && c.name && c.domain).map(limpar) : [];
  } catch {
    return [];
  }
}

export async function gravarCookies(chave, cookies, raiz) {
  if (!chave) return 0;
  const lista = (cookies || []).filter((c) => c && c.name && c.domain).map(limpar);
  if (!lista.length) return 0;
  await mkdir(pastaDeCookies(raiz), {recursive: true});
  const destino = arquivo(chave, raiz), temporario = destino + '.tmp';
  await writeFile(temporario, JSON.stringify({salvoEm: new Date().toISOString(), cookies: lista}), 'utf8');
  await rename(temporario, destino);
  return lista.length;
}

// O @ pode ser trocado pela própria conta durante o cadastro. O pote acompanha
// o nome final para a próxima execução encontrar a sessão pelo @ de verdade.
export async function renomearCookies(de, para, raiz) {
  if (!de || !para || de === para) return false;
  try {
    await rename(arquivo(de, raiz), arquivo(para, raiz));
    return true;
  } catch {
    return false;
  }
}

export async function apagarCookies(chave, raiz) {  if (!chave) return false;
  try {
    await rm(arquivo(chave, raiz));
    return true;
  } catch {
    return false;
  }
}
