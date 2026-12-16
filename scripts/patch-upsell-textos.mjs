// Patch 2: varia o texto dos lembretes do upsell (mesmo texto 7x seguido é
// bloqueado pelo Telegram e enche o chat) e usa a lista na cadência.
import fs from "node:fs";

const arq = new URL("../lib/telegram-grafo.mjs", import.meta.url);
let t = fs.readFileSync(arq, "utf8");

// 1) Lista de lembretes, logo depois da constante UP_LEMBRETE.
const linha = t.match(/^const UP_LEMBRETE = .*;$/m);
if (!linha) { console.log("NÃO ACHEI: const UP_LEMBRETE"); process.exit(1); }
const lista =
  "\nconst UP_LEMBRETES = [\n" +
  '  "{nome}, a condição para deixar seu acesso vitalício ainda está aberta. Depois ela some.",\n' +
  '  "{nome}, o Pix do acesso vitalício é o mesmo de antes — pagando ele, você nunca mais renova.",\n' +
  '  "{nome}, acesso vitalício sem renovação: o Pix continua valendo por aqui.",\n' +
  '  "{nome}, essa é a última chamada do acesso vitalício antes de a condição fechar.",\n' +
  "];";
t = t.replace(linha[0], linha[0] + lista);

// 2) O lembrete usa a lista (um texto diferente por horário).
const antes = '      const m = mensagemCobranca(this.f, this.pn(UP_LEMBRETE, lead), e.pedidoValor || n.centavos, e.pedidoCodigo, this.ix.get(n.id));';
const depois = '      const variacao = UP_LEMBRETES[(k - 1) % UP_LEMBRETES.length];\n      const m = mensagemCobranca(this.f, this.pn(variacao, lead), e.pedidoValor || n.centavos, e.pedidoCodigo, this.ix.get(n.id));';
if (!t.includes(antes)) { console.log("NÃO ACHEI: lembrete do upsell"); process.exit(1); }
t = t.replace(antes, depois);

fs.writeFileSync(arq, t, "utf8");
console.log("aplicado: textos variados nos lembretes do upsell");
