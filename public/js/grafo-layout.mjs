// Organiza os blocos de um fluxo em grafo em camadas, de cima para baixo: cada bloco fica abaixo de quem leva até ele, os
// filhos ficam alinhados com os pais e nada se sobrepõe. Ligações de volta (laços de lembrete) não entram no cálculo.
// Sem dependências: roda no navegador (botão Organizar) e no Node (importador e testes).
export const LARG_NO = 252, GAP_X = 64, GAP_Y = 96;
const ALT = { inicio: 74, pausa: 92, digitando: 92, mensagem: 124, midia: 130, resposta: 142, botoes: 160, pix: 156, entrega: 132 };
export const alturaEstimada = (n) => (ALT[n.tipo] || 120) + (n.tipo === "mensagem" && n.texto ? Math.min(60, Math.floor(n.texto.length / 42) * 14) : 0);

export function organizar(g, alturaDe = alturaEstimada) {
  const nos = g.nos, N = nos.length; if (!N) return { camadas: 0 };
  const ix = new Map(nos.map((n, i) => [n.id, i])), sai = nos.map(() => []);
  for (const a of g.arestas) { const d = ix.get(a.de), p = ix.get(a.para); if (d != null && p != null && d !== p) sai[d].push(p); }

  // 1) busca em profundidade: marca as ligações de volta (laços) e guarda a ordem de descoberta
  const estado = new Array(N).fill(0), pre = new Array(N).fill(0), volta = new Set(); let tique = 0;
  const raizes = [ix.get(g.inicio), ...nos.map((_, i) => i)].filter((v) => v != null);
  for (const r of raizes) {
    if (estado[r]) continue; const pilha = [[r, 0]]; estado[r] = 1; pre[r] = tique++;
    while (pilha.length) {
      const topo = pilha[pilha.length - 1], v = topo[0];
      if (topo[1] < sai[v].length) { const w = sai[v][topo[1]++]; if (estado[w] === 0) { estado[w] = 1; pre[w] = tique++; pilha.push([w, 0]); } else if (estado[w] === 1) volta.add(v * N + w); }
      else { estado[v] = 2; pilha.pop(); }
    }
  }
  const filhos = nos.map(() => []), pais = nos.map(() => []);
  sai.forEach((l, v) => { for (const w of l) if (!volta.has(v * N + w) && !filhos[v].includes(w)) { filhos[v].push(w); pais[w].push(v); } });

  // 2) camadas: caminho mais longo a partir do início (ordem topológica sem as ligações de volta)
  const grau = pais.map((p) => p.length), fila = []; const camada = new Array(N).fill(0);
  for (let v = 0; v < N; v++) if (!grau[v]) fila.push(v);
  fila.sort((a, b) => (a === ix.get(g.inicio) ? -1 : b === ix.get(g.inicio) ? 1 : pre[a] - pre[b]));
  for (let k = 0; k < fila.length; k++) { const v = fila[k]; for (const w of filhos[v]) { camada[w] = Math.max(camada[w], camada[v] + 1); if (--grau[w] === 0) fila.push(w); } }
  const total = Math.max(...camada) + 1, camadas = Array.from({ length: total }, () => []);
  for (let v = 0; v < N; v++) camadas[camada[v]].push(v);
  for (const c of camadas) c.sort((a, b) => pre[a] - pre[b]);

  // 3) posição horizontal: alinha cada bloco com a média dos pais (descendo) e dos filhos (subindo), sem sobrepor
  const esp = LARG_NO + GAP_X, x = new Array(N).fill(0);
  camadas.forEach((c) => c.forEach((v, i) => { x[v] = (i - (c.length - 1) / 2) * esp; }));
  const colocar = (c, vizinhos) => {
    const desejo = c.map((v) => { const vs = vizinhos[v]; return { v, d: vs.length ? vs.reduce((s, p) => s + x[p], 0) / vs.length : x[v] }; });
    desejo.sort((a, b) => a.d - b.d || pre[a.v] - pre[b.v]);
    let ult = -Infinity; const pos = desejo.map((o) => { const p = Math.max(o.d, ult + esp); ult = p; return p; });
    const desvio = pos.reduce((s, p, i) => s + (p - desejo[i].d), 0) / pos.length; // recentra o grupo perto do que cada bloco queria
    desejo.forEach((o, i) => { x[o.v] = Math.round(pos[i] - desvio * 0.7); }); c.splice(0, c.length, ...desejo.map((o) => o.v));
  };
  for (let passo = 0; passo < 4; passo++) {
    for (let L = 1; L < total; L++) colocar(camadas[L], pais);
    for (let L = total - 2; L >= 0; L--) colocar(camadas[L], filhos);
  }
  // 4) garante o espaçamento mínimo depois dos ajustes e começa em x = 0
  for (const c of camadas) { c.sort((a, b) => x[a] - x[b]); for (let i = 1; i < c.length; i++) if (x[c[i]] < x[c[i - 1]] + esp) x[c[i]] = x[c[i - 1]] + esp; }
  const minX = Math.min(...x);
  // 5) posição vertical: camada a camada, pela maior altura de cada uma
  let y = 0;
  for (const c of camadas) { let alta = 0; for (const v of c) { nos[v].x = Math.round(x[v] - minX); nos[v].y = y; alta = Math.max(alta, alturaDe(nos[v])); } y += alta + GAP_Y; }
  return { camadas: total, voltas: volta.size };
}
