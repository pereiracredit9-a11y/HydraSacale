import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { zipArquivos } from "./zip.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../extensao-story");
// Lista explícita: o pacote nunca inclui credenciais nem arquivos privados do projeto.
export const ARQUIVOS_EXTENSAO = ["manifest.json", "instagram-identity.js", "background.js", "story-draft.js", "story-transport.js", "story-scheduler.js", "maturador-core.js", "maturador-cadastro.js", "maturador-background.js", "maturador-content.js", "content-instagram.js", "content-bridge.js", "telegram-funil-studio.css", "telegram-funil-visual.js", "telegram-clonador.js", "telegram-midias-core.js", "telegram-midias.js", "popup-midias-view.js", "TRANSFERIR-MIDIAS.md", "sharkbot-exportar.js", "popup.html", "popup.css", "popup-minimal.css", "popup-janela.js", "popup.js", "importar.html", "importar.css", "importar.js", "logo.png", "icon.svg", "README.md"];
ARQUIVOS_EXTENSAO.push("telegram-downloads.js");
ARQUIVOS_EXTENSAO.push("telegram-direct-page.js", "telegram-direct-background.js");
ARQUIVOS_EXTENSAO.push('licenca-gate.js','licenca.js','licenca-ui.js','licenca.css');
ARQUIVOS_EXTENSAO.push('instagram-workspace.js','instagram-session.js','profile-media-download.mjs','profile-capture-cache.mjs','profile-capture-background.js','profile-capture.css','captura-v2.css','popup-glass.css','maturador-zernio.js','profile-zip.mjs');
ARQUIVOS_EXTENSAO.push('instagram-reels-page.js');
ARQUIVOS_EXTENSAO.push('funil-zip-background.js','popup-tracker.css','telegram-legenda.js','telegram-explorador.js','accountcenter-background.js');
ARQUIVOS_EXTENSAO.push('maturador-outlook.js','maturador-email-usage.js','aba-selo.js');
ARQUIVOS_EXTENSAO.push('companion-reconnect.js','temp-email.js','companion-dock.js');
ARQUIVOS_EXTENSAO.push('mono-carregar.js','mono-desenho.js','mono-bots.js','mono-bots.css','mono-marca.svg');
// Versão publicada do Companion: a extensão instalada consulta para avisar quando há uma nova.
export async function versaoExtensaoStory() {
  const manifest = JSON.parse(await fs.readFile(path.join(ROOT, "manifest.json"), "utf8"));
  if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) throw Error("Manifesto da extensão inválido.");
  return { versao: manifest.version, rotulo: String(manifest.version_name || manifest.version).slice(0, 40), download: `/api/extensao-story/download?v=${manifest.version}` };
}
export async function gerarExtensaoStory() {
  const arquivos = await Promise.all(ARQUIVOS_EXTENSAO.map(async nome => [nome, await fs.readFile(path.join(ROOT, nome))]));
  const manifest = JSON.parse(arquivos.find(([nome]) => nome === "manifest.json")[1].toString("utf8"));
  if (manifest.manifest_version !== 3 || !/^\d+\.\d+\.\d+$/.test(manifest.version)) throw Error("Manifesto da extensão inválido.");
  return { bytes: zipArquivos(arquivos), versao: manifest.version, nome: `HydraScale-Story-Companion-${manifest.version}.zip` };
}

ARQUIVOS_EXTENSAO.push('mono-progresso.js');
ARQUIVOS_EXTENSAO.push('atualizacao-check.js','atualizacao-aviso.js');

ARQUIVOS_EXTENSAO.push('email-access.html','email-access.css','email-access.js');

ARQUIVOS_EXTENSAO.push("maturador-local.js");

ARQUIVOS_EXTENSAO.push('email-reader.js','email-codes.html','email-codes.css','email-codes.mjs','email-codes-core.mjs');

ARQUIVOS_EXTENSAO.push('telegram-funil-originais.js');
ARQUIVOS_EXTENSAO.push('tema.js','mono-paginas.css','mono-icone.png');
// Story com link padrão: o painel guarda, o popup posta na conta aberta.
ARQUIVOS_EXTENSAO.push('story-padrao.js','popup-story-padrao.js');
// Cofre de contas: Story com link sem aba do Instagram e sem login no navegador.
ARQUIVOS_EXTENSAO.push('account-vault.js','story-offscreen.js','story-compose.js','compose.html','compose.js','contas.html','contas.css','contas.js','COFRE-DE-CONTAS.md');

ARQUIVOS_EXTENSAO.push("hydra-ui.css");
// Atualização do Companion pelo próprio navegador: a página baixa o ZIP e grava na pasta da extensão.
ARQUIVOS_EXTENSAO.push("atualizar.html", "atualizar.js");
