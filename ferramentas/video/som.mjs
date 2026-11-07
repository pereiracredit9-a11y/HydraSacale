// Desenho de som do vídeo: o som só existe pra reforçar algo que SE VÊ, e a voz manda.
// 3 famílias: movimento (whoosh), evento (clique, pop, impacto) e expectativa (riser + impacto grave).
// Biblioteca em sfx/ (sintetizada pelo próprio estúdio: livre de direitos). Lista com duração e pico: sfx/SONS.md.
//
// Regras (aprendidas na prática; vídeo com som demais foi rejeitado):
// - no máximo ~0,8 som por segundo (≈ 40 sons em 50 s); na dúvida, tira
// - whoosh: o PICO do arquivo cai no quadro mais rápido do movimento
// - riser: TERMINA no quadro da virada, com o impacto grave colado embaixo
// - digitação: 1 som por trecho digitado, nunca 1 por letra
// - cliques e pops: no máximo 1 a cada ~0,9 s da mesma família; impactos só nas revelações grandes
// - "sucesso" no máximo 1 por vídeo

const LIB = {
  mov: { arquivos: [["whoosh_oco_1", 0.33], ["whoosh_oco_2", 0.35], ["whoosh_oco_3", 0.33]], vol: 0.18, prio: 2, intervalo: 0.35 },
  movCurto: { arquivos: [["whoosh_curto", 0.19]], vol: 0.16, prio: 2, intervalo: 0.35 },
  movGrande: { arquivos: [["whoosh_grande", 0.47]], vol: 0.2, prio: 2, intervalo: 0.6 },
  texto: { arquivos: [["pop_1", 0], ["pop_2", 0], ["pop_3", 0]], vol: 0.22, prio: 1, intervalo: 0.9 },
  ui: { arquivos: [["clique_ui_1", 0], ["clique_ui_2", 0], ["clique_ui_3", 0]], vol: 0.25, prio: 1, intervalo: 0.9 },
  muda: { arquivos: [["clique_scifi_1", 0], ["clique_scifi_2", 0], ["clique_scifi_3", 0]], vol: 0.26, prio: 2, intervalo: 0.9 },
  impacto: { arquivos: [["impacto_scifi_1", 0], ["impacto_scifi_2", 0.01], ["impacto_scifi_3", 0.01]], vol: 0.36, prio: 3, intervalo: 1.5 },
  digitar: { arquivos: [["teclado", 0]], vol: 0.28, prio: 2, intervalo: 1 },
  sucesso: { arquivos: [["sucesso", 0.17]], vol: 0.3, prio: 3, intervalo: 999, maximo: 1 },
  corte: { arquivos: [["clique_camera", 0]], vol: 0.25, prio: 2, intervalo: 0.5 },
};
const RISERS = [["riser_grave_1", 2.0], ["riser_metalico_1", 1.8], ["riser_grave_2", 2.6], ["riser_metalico_2", 2.4]];
const GRAVES = ["impacto_grave_1", "impacto_grave_2"];

export function desenhoDeSom(duracao) {
  const lista = [];
  const giro = {};
  const prox = (fam) => { const a = LIB[fam].arquivos; giro[fam] = ((giro[fam] ?? -1) + 1) % a.length; return a[giro[fam]]; };
  let nRiser = 0;
  return {
    // momento = quando a coisa ACONTECE na tela (pro whoosh: o instante mais rápido do movimento)
    som(fam, momento, { vol } = {}) {
      const L = LIB[fam];
      if (!L || !(momento >= 0) || momento > duracao) return;
      const [arq, pico] = prox(fam);
      lista.push({ arq: `${arq}.wav`, t: Math.max(0, momento - pico), em: momento, v: vol ?? L.vol, prio: L.prio, fam });
    },
    // expectativa: o riser termina na virada e o impacto grave cai em cima dela
    virada(momento) {
      if (!(momento > 1.2) || momento > duracao) return;
      const [arq, dur] = RISERS[nRiser++ % RISERS.length];
      lista.push({ arq: `${arq}.wav`, t: Math.max(0, momento - dur), em: momento, v: 0.4, prio: 3, fam: "riser" });
      lista.push({ arq: `${GRAVES[(nRiser - 1) % 2]}.wav`, t: momento, em: momento, v: 0.36, prio: 3, fam: "grave" });
    },
    // aplica as regras e devolve [arquivo, início, volume] em ordem de tempo
    finalizar() {
      const limite = Math.max(6, Math.round(duracao * 0.8));
      const ordem = [...lista].sort((a, b) => b.prio - a.prio || a.em - b.em);
      const fica = [];
      const cont = {};
      for (const s of ordem) {
        if (fica.length >= limite) break;
        const L = LIB[s.fam];
        if (L?.maximo && (cont[s.fam] || 0) >= L.maximo) continue;
        if (fica.some((o) => o.fam === s.fam && Math.abs(o.em - s.em) < (L?.intervalo ?? 0.5))) continue; // mesma família colada
        if (s.prio < 3 && fica.some((o) => o.prio > s.prio && Math.abs(o.em - s.em) < 0.12)) continue; // som maior no mesmo quadro
        fica.push(s);
        cont[s.fam] = (cont[s.fam] || 0) + 1;
      }
      return fica.sort((a, b) => a.t - b.t).map((s) => [s.arq, s.t, s.v]);
    },
    get total() { return lista.length; },
  };
}
