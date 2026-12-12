import { codigoDoNumero, prepararNumero } from "./criador-provedores.mjs?v=1";
import { numeroSms } from "./maturador-lote.mjs";
// O auxiliar local só devolve número → código. A API do SMS Bear e o token ficam no painel.
export const ehNumeroSms = (valor) => !!numeroSms(valor);
export async function responderSmsLocal(p, { api }) {
  if (!p.buscar) return prepararNumero({ api, numero: p.email });
  const r = await codigoDoNumero({ api, numero: p.email });
  if (r.codigo) return { codigo: r.codigo };
  if (r.encerrado) return { bloqueado: true, nota: r.nota };
  return { esperar: true, nota: r.nota };
}
