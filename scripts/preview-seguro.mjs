// Prévia local do painel em modo demonstração: sem Supabase, sem login e com dados
// separados em dados/preview (ignorado pelo Git). Não roda as tarefas de fundo do
// `npm start` (sincronização, Maturador automático, push de vendas, pasta "postar").
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
process.env.ESTUDIO_PASTA = path.join(raiz, 'dados', 'preview');
process.env.ESTUDIO_SEM_SUPABASE = '1';

const { iniciar, estudio } = await import('../server.mjs');
await estudio.primeiraVez();
const { porta } = await iniciar();
console.log(`Prévia (demonstração) em http://127.0.0.1:${porta}  ·  Ctrl+C encerra`);
