// Cena interativa do lado visual do login: uma rede de energia que acompanha o cursor,
// reage a toques/cliques, à digitação nos campos e ao envio do formulário.
// Respeita prefers-reduced-motion (desenha um quadro estático, sem laço de animação).
let cenaAtual = null;

export function pararCenaLogin() {
  if (cenaAtual) {
    cenaAtual.parar();
    cenaAtual = null;
  }
}

export function pulsarCenaLogin(x = 0.5, y = 0.55, forca = 1) {
  if (cenaAtual) cenaAtual.pulsar(x, y, forca);
}

export function montarCenaVisualLogin() {
  pararCenaLogin();
  if (typeof document === "undefined") return;
  const painel = document.querySelector(".login-visual");
  if (!painel || painel.querySelector(".login-cena")) return;
  const ctxCanvas = document.createElement("canvas");
  ctxCanvas.className = "login-cena";
  ctxCanvas.setAttribute("aria-hidden", "true");
  painel.prepend(ctxCanvas);
  const ctx = ctxCanvas.getContext("2d");
  if (!ctx) { ctxCanvas.remove(); return; }

  const calmo = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tema = document.documentElement?.getAttribute("data-theme") || "monobots";
  const monocromatico = tema === "monobots";
  const acento = monocromatico ? "255,255,255" : "255,84,104";
  const TAU = Math.PI * 2;

  const cartao = painel.closest(".login-card") || painel;
  const fundo = document.querySelector(".login-fundo");
  let w = 1, h = 1, maxDist = 110;
  let nos = [];
  let ondas = [];
  let faiscas = [];
  let ponteiro = { x: 0.5, y: 0.5, ativo: 0, dentro: false };
  let tempo = 0, ultimo = 0, raf = 0, rodando = true, ro = null;

  function criarNos(qtd, antigos = []) {
    nos = Array.from({ length: qtd }, (_, i) => {
      const velho = antigos[i];
      return velho ? { ...velho } : {
        x: Math.random(),
        y: Math.random(),
        bx: (Math.random() - 0.5) * 0.022,
        by: (Math.random() - 0.5) * 0.022,
        ix: 0,
        iy: 0,
        r: 0.8 + Math.random() * 1.5,
        fase: Math.random() * TAU,
        brilho: 0.45 + Math.random() * 0.38,
        acento: i % 6 === 0
      };
    });
  }

  function dimensionar() {
    const rect = painel.getBoundingClientRect();
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctxCanvas.width = Math.round(w * dpr);
    ctxCanvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    maxDist = Math.max(78, Math.min(134, Math.min(w, h) * 0.28));
    const qtd = Math.min(74, Math.max(34, Math.round((w * h) / 13000)));
    if (nos.length !== qtd) criarNos(qtd, nos);
  }

  function normalizar(ev) {
    const r = ctxCanvas.getBoundingClientRect();
    const nx = (ev.clientX - r.left) / Math.max(1, r.width);
    const ny = (ev.clientY - r.top) / Math.max(1, r.height);
    return { nx, ny, dentro: nx >= -0.12 && nx <= 1.12 && ny >= -0.12 && ny <= 1.12 };
  }

  function dispararFaiscas(fx, fy, forca) {
    const n = Math.round(8 + 8 * forca);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = (0.10 + Math.random() * 0.30) * forca;
      faiscas.push({
        x: fx, y: fy,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * (h / Math.max(1, w)),
        vida: 0,
        dur: 0.45 + Math.random() * 0.55,
        tam: 0.9 + Math.random() * 1.6,
        acento: !monocromatico && i % 4 === 0
      });
    }
  }

  function pulsar(x = 0.5, y = 0.55, forca = 1) {
    if (calmo || !rodando) return;
    const fx = Math.min(1, Math.max(0, x));
    const fy = Math.min(1, Math.max(0, y));
    const f = Math.min(1.6, Math.max(0.2, forca));
    ondas.push({ x: fx, y: fy, r: 6, rPrev: 0, rMax: Math.hypot(w, h) * (0.42 + 0.12 * f), forca: f });
    dispararFaiscas(fx, fy, f);
  }

  const aoMover = (ev) => {
    const p = normalizar(ev);
    if (p.dentro) {
      ponteiro.x = Math.min(1, Math.max(0, p.nx));
      ponteiro.y = Math.min(1, Math.max(0, p.ny));
      ponteiro.dentro = true;
    } else {
      ponteiro.dentro = false;
    }
  };
  const aoSair = () => { ponteiro.dentro = false; };
  const aoTocar = (ev) => {
    if (calmo) return;
    const p = normalizar(ev);
    if (!p.dentro) return;
    ponteiro.x = Math.min(1, Math.max(0, p.nx));
    ponteiro.y = Math.min(1, Math.max(0, p.ny));
    ponteiro.dentro = true;
    pulsar(ponteiro.x, ponteiro.y, 1.15);
  };

  function atualizar(dt) {
    tempo += dt;
    const alvo = ponteiro.dentro ? 1 : 0;
    ponteiro.ativo += (alvo - ponteiro.ativo) * Math.min(1, dt * 6);
    const senhaFocada = !!fundo?.classList?.contains("senha-focada");
    const fatorOlho = senhaFocada ? 0.5 : 1;
    const escala = Math.max(1, Math.min(w, h));
    const mx = ponteiro.x * w, my = ponteiro.y * h;
    const raioPonteiro = Math.max(120, escala * 0.42);
    const decay = Math.exp(-2.4 * dt);

    for (const o of ondas) {
      o.rPrev = o.r;
      o.r += (430 + 110 * o.forca) * dt;
    }
    ondas = ondas.filter((o) => o.r < o.rMax);

    for (const n of nos) {
      const derivaX = Math.sin(tempo * 0.35 + n.fase) * 0.0042;
      const derivaY = Math.cos(tempo * 0.31 + n.fase * 1.7) * 0.0042;
      const px = n.x * w, py = n.y * h;

      if (ponteiro.ativo > 0.01 && fatorOlho > 0.6) {
        const dx = mx - px, dy = my - py;
        const d = Math.hypot(dx, dy) || 1;
        if (d < raioPonteiro) {
          const f = (1 - d / raioPonteiro) * ponteiro.ativo;
          n.ix += (dx / d) * f * 0.15 * dt * (escala / w) + (-dy / d) * f * 0.20 * dt * (escala / w);
          n.iy += (dy / d) * f * 0.15 * dt * (escala / h) + (dx / d) * f * 0.20 * dt * (escala / h);
        }
      }

      for (const o of ondas) {
        const dx = px - o.x * w, dy = py - o.y * h;
        const d = Math.hypot(dx, dy) || 1;
        if (d > o.rPrev - 18 && d <= o.r + 18) {
          const k = 0.26 * o.forca * (0.45 + 0.55 * (1 - d / o.rMax));
          n.ix += (dx / d) * k * (escala / w);
          n.iy += (dy / d) * k * (escala / h);
        }
      }

      n.x += (n.bx + n.ix + derivaX) * dt;
      n.y += (n.by + n.iy + derivaY) * dt;
      n.ix *= decay;
      n.iy *= decay;

      const m = 0.035;
      if (n.x < m) { n.x = m; n.bx = Math.abs(n.bx); n.ix = Math.abs(n.ix) * 0.5; }
      if (n.x > 1 - m) { n.x = 1 - m; n.bx = -Math.abs(n.bx); n.ix = -Math.abs(n.ix) * 0.5; }
      if (n.y < m) { n.y = m; n.by = Math.abs(n.by); n.iy = Math.abs(n.iy) * 0.5; }
      if (n.y > 1 - m) { n.y = 1 - m; n.by = -Math.abs(n.by); n.iy = -Math.abs(n.iy) * 0.5; }
    }

    for (const f of faiscas) {
      f.vida += dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= Math.exp(-2.2 * dt);
      f.vy *= Math.exp(-2.2 * dt);
    }
    faiscas = faiscas.filter((f) => f.vida < f.dur);
  }

  function desenhar() {
    const senhaFocada = !!fundo?.classList?.contains("senha-focada");
    const fatorOlho = senhaFocada ? 0.5 : 1;
    const entrada = calmo ? 1 : Math.min(1, (tempo + 0.25) / 0.9);
    const escala = Math.max(1, Math.min(w, h));
    const mx = ponteiro.x * w, my = ponteiro.y * h;
    const raioPonteiro = Math.max(120, escala * 0.42);
    const brilhoOlho = 0.55 + 0.45 * fatorOlho;

    ctx.clearRect(0, 0, w, h);

    if (ponteiro.ativo > 0.02) {
      const g = ctx.createRadialGradient(mx, my, 0, mx, my, raioPonteiro * 0.92);
      g.addColorStop(0, `rgba(${acento},${0.12 * ponteiro.ativo * fatorOlho})`);
      g.addColorStop(0.5, `rgba(255,255,255,${0.035 * ponteiro.ativo * fatorOlho})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(mx, my, raioPonteiro * 0.92, 0, TAU);
      ctx.fill();
    }

    const pts = new Array(nos.length);
    for (let i = 0; i < nos.length; i++) pts[i] = [nos[i].x * w, nos[i].y * h];

    // conexões entre nós, agrupadas por faixa de opacidade para desenhar em poucos traços
    const faixas = [[], [], [], [], []];
    const opacidades = [0.055, 0.10, 0.16, 0.23, 0.32];
    const max2 = maxDist * maxDist;
    for (let i = 0; i < pts.length; i++) {
      const [xi, yi] = pts[i];
      for (let j = i + 1; j < pts.length; j++) {
        const dx = xi - pts[j][0], dy = yi - pts[j][1];
        const d2 = dx * dx + dy * dy;
        if (d2 >= max2) continue;
        const d = Math.sqrt(d2);
        let a = (1 - d / maxDist) * 0.34 * brilhoOlho * entrada;
        if (ponteiro.ativo > 0.02) {
          const cx = (xi + pts[j][0]) / 2 - mx, cy = (yi + pts[j][1]) / 2 - my;
          const pd = Math.hypot(cx, cy);
          if (pd < raioPonteiro) a += (1 - pd / raioPonteiro) * 0.22 * ponteiro.ativo * fatorOlho;
        }
        const k = a < 0.08 ? 0 : a < 0.14 ? 1 : a < 0.21 ? 2 : a < 0.30 ? 3 : 4;
        faixas[k].push(xi, yi, pts[j][0], pts[j][1]);
      }
    }
    ctx.lineWidth = 1;
    for (let k = 0; k < faixas.length; k++) {
      const arr = faixas[k];
      if (!arr.length) continue;
      ctx.strokeStyle = `rgba(255,255,255,${opacidades[k] * fatorOlho})`;
      ctx.beginPath();
      for (let q = 0; q < arr.length; q += 4) {
        ctx.moveTo(arr[q], arr[q + 1]);
        ctx.lineTo(arr[q + 2], arr[q + 3]);
      }
      ctx.stroke();
    }

    // ligações luminosas até o ponteiro
    if (ponteiro.ativo > 0.02) {
      const lim = raioPonteiro * 0.56;
      ctx.lineWidth = 1.05;
      for (let i = 0; i < pts.length; i++) {
        const dx = pts[i][0] - mx, dy = pts[i][1] - my;
        const d = Math.hypot(dx, dy);
        if (d >= lim) continue;
        const a = (1 - d / lim) * 0.46 * ponteiro.ativo * (0.4 + 0.6 * fatorOlho);
        ctx.strokeStyle = `rgba(${acento},${a})`;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      }
    }

    // anéis das ondas
    for (const o of ondas) {
      const a = Math.max(0, 1 - o.r / o.rMax) * 0.5 * Math.min(1, o.forca);
      if (a <= 0.004) continue;
      ctx.beginPath();
      ctx.arc(o.x * w, o.y * h, o.r, 0, TAU);
      ctx.strokeStyle = `rgba(255,255,255,${a})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      if (!monocromatico) {
        ctx.beginPath();
        ctx.arc(o.x * w, o.y * h, o.r * 0.9, 0, TAU);
        ctx.strokeStyle = `rgba(${acento},${a * 0.55})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // faíscas
    for (const f of faiscas) {
      const p = 1 - f.vida / f.dur;
      if (p <= 0) continue;
      const fx = f.x * w, fy = f.y * h;
      const cor = f.acento ? acento : "255,255,255";
      ctx.strokeStyle = `rgba(${cor},${p * 0.7})`;
      ctx.lineWidth = f.tam;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx - f.vx * w * 0.035, fy - f.vy * h * 0.035);
      ctx.stroke();
    }

    // nós
    const pulso = 0.5 + 0.5 * Math.sin(tempo * 2.1);
    for (let i = 0; i < pts.length; i++) {
      const n = nos[i];
      const [xi, yi] = pts[i];
      let brilho = n.brilho * brilhoOlho * entrada;
      let raio = n.r * (0.86 + 0.14 * Math.sin(tempo * 1.6 + n.fase));
      if (ponteiro.ativo > 0.02) {
        const d = Math.hypot(xi - mx, yi - my);
        const lim = raioPonteiro * 0.56;
        if (d < lim) {
          const f = 1 - d / lim;
          brilho = Math.min(1, brilho + f * 0.55 * ponteiro.ativo);
          raio += f * 0.8 * ponteiro.ativo;
        }
      }
      if (!monocromatico && n.acento) {
        ctx.fillStyle = `rgba(${acento},${brilho * 0.16})`;
        ctx.beginPath(); ctx.arc(xi, yi, raio * 3.6, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(${acento},${brilho})`;
      } else {
        ctx.fillStyle = `rgba(255,255,255,${brilho * 0.11})`;
        ctx.beginPath(); ctx.arc(xi, yi, raio * 3.4, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${brilho})`;
      }
      ctx.beginPath();
      ctx.arc(xi, yi, raio, 0, TAU);
      ctx.fill();
    }

    // cursor: anel pulsante + ponto central
    if (ponteiro.ativo > 0.02) {
      const a = ponteiro.ativo * fatorOlho;
      const tam = 8 + pulso * 8;
      ctx.beginPath();
      ctx.arc(mx, my, tam, 0, TAU);
      ctx.strokeStyle = `rgba(255,255,255,${0.32 * a})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx, my, 2.4, 0, TAU);
      ctx.fillStyle = `rgba(255,255,255,${0.88 * a})`;
      ctx.fill();
    }
  }

  function quadro(agora) {
    raf = 0;
    if (!rodando) return;
    if (!ctxCanvas.isConnected) { parar(); return; }
    if (!ultimo) ultimo = agora;
    const dt = Math.min(0.034, Math.max(0.001, (agora - ultimo) / 1000));
    ultimo = agora;
    atualizar(dt);
    desenhar();
    raf = requestAnimationFrame(quadro);
  }

  function parar() {
    if (!rodando) return;
    rodando = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    ro?.disconnect();
    cartao.removeEventListener("pointermove", aoMover);
    cartao.removeEventListener("pointerleave", aoSair);
    painel.removeEventListener("pointerdown", aoTocar);
    ctxCanvas.remove();
  }

  dimensionar();
  if (calmo) {
    desenhar();
    const aoRedimensionar = () => { if (!rodando) return; dimensionar(); desenhar(); };
    if (typeof ResizeObserver === "function") { ro = new ResizeObserver(aoRedimensionar); ro.observe(painel); }
    else window.addEventListener("resize", aoRedimensionar);
  } else {
    cartao.addEventListener("pointermove", aoMover, { passive: true });
    cartao.addEventListener("pointerleave", aoSair, { passive: true });
    painel.addEventListener("pointerdown", aoTocar, { passive: true });
    if (typeof ResizeObserver === "function") { ro = new ResizeObserver(() => { if (rodando) dimensionar(); }); ro.observe(painel); }
    else window.addEventListener("resize", () => { if (rodando) dimensionar(); });
    raf = requestAnimationFrame(quadro);
  }

  cenaAtual = { pulsar, parar };
}
