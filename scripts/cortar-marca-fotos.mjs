// A geração gratuita carimba "pollinations.ai" no canto inferior direito da foto.
// Este passo corta a faixa do rodapé e regrava o JPG no lugar, mantendo o resto intacto.
// Uso: node scripts/cortar-marca-fotos.mjs   (roda com ffmpeg do sistema)
import {readdir, rename, rm, stat} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';

const rodar = promisify(execFile);
const RAIZ = path.resolve(import.meta.dirname, '..', 'public', 'img', 'biblioteca');
const CORTE = 104; // px do rodapé onde fica o carimbo

const arquivos = (await readdir(RAIZ)).filter((n) => n.endsWith('.jpg'));
let cortadas = 0;

for (const nome of arquivos) {
  const alvo = path.join(RAIZ, nome);
  const marca = path.join(RAIZ, '.' + nome + '.marca');
  const temp = path.join(RAIZ, '.' + nome + '.crop.jpg');
  await stat(alvo);
  if (await stat(marca).then(() => true, () => false)) continue;
  await rename(alvo, marca);
  try {
    await rodar('ffmpeg', ['-y', '-loglevel', 'error', '-i', marca, '-vf', `crop=iw:ih-${CORTE}:0:0`, '-q:v', '3', temp]);
    await rename(temp, alvo);
    const {size} = await stat(alvo);
    cortadas++;
    console.log('✓', nome, Math.round(size / 1024) + ' KB');
    await rm(marca, {force: true});
  } catch (e) {
    await rename(marca, alvo);
    console.error('✗', nome, e.message);
  }
}
console.log(`\n${cortadas} foto(s) sem o carimbo do rodapé.`);
