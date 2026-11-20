// Pacotes de arquivo único para o editor do Supabase. Nenhum secret é lido ou incluído.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const release = JSON.parse(await readFile(path.join(root, 'extensao-story/manifest.json'), 'utf8')).version;
const stripImports = source => source.replace(/^import .* from ["'][^"']+["'];\r?\n/gm, '');
async function moduleBlock(file, exports) {
  const source = stripImports(await readFile(path.join(root, file), 'utf8')).replace(/^export /gm, '');
  if (/^import |^export /m.test(source)) throw new Error(`Import/export não suportado em ${file}`);
  return `const { ${exports.join(', ')} } = (() => {\n${source}\nreturn { ${exports.join(', ')} };\n})();\n`;
}
const common = [
  '// Gerado por ferramentas/empacotar-instagram-edge.mjs. Não contém credenciais.\n',
  "import { createClient } from 'npm:@supabase/supabase-js@2.79.0';\n",
  "import { createHmac, randomBytes, timingSafeEqual, createCipheriv, createDecipheriv, createHash } from 'node:crypto';\n",
  "import { Buffer } from 'node:buffer';\n",
  await moduleBlock('lib/meta-session.mjs', ['cifrarSessaoMeta', 'decifrarSessaoMeta']),
  await moduleBlock('lib/instagram-login.mjs', ['InstagramLogin']),
  await moduleBlock('lib/instagram-store.mjs', ['InstagramStore']),
  await moduleBlock('lib/instagram-oauth-service.mjs', ['InstagramOAuthService', 'oauthSettings']),
].join('');
for (const name of ['instagram-refresh', 'meta-oauth-callback']) {
  let entry = stripImports(await readFile(path.join(root, 'supabase/functions', name, 'index.ts'), 'utf8'));
  if (name === 'meta-oauth-callback') entry = await moduleBlock('supabase/functions/meta-oauth-callback/handler.ts', ['handleEscallehotCallback']) + entry;
  const folder = path.join(root, 'supabase/build', name);
  await mkdir(folder, { recursive: true });
  const label = `// DESTINO EXCLUSIVO NO SUPABASE: ${name}\n// PACOTE: Seu Estudio ${release}. Cole somente na funcao acima.\n`;
  await writeFile(path.join(folder, 'index.ts'), label + common + entry);
  console.log(`Pacote sem secrets: supabase/build/${name}/index.ts`);
}
