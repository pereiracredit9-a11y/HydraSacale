// Instalação nova. Em callback compartilhado, integrar handler.ts ao roteamento existente.
import { handleEscallehotCallback } from './handler.ts';
Deno.serve(async req => await handleEscallehotCallback(req) ?? new Response('Fluxo não reconhecido.', { status: 400, headers: { 'Cache-Control': 'no-store' } }));
