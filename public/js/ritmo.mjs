// Ritmo das consultas automáticas: cada pedido à nuvem gasta CPU da função.
// Os relógios do painel podem bater com frequência (é barato); estas regras decidem quando pedir de verdade.
export const INTERVALO_SINCRONIA = 5 * 60_000;
export const INTERVALO_FEED = 3 * 60_000;
export const DIRECT_BASE = 45_000;
export const DIRECT_MAXIMO = 3 * 60_000;
export const SEM_ATIVIDADE = 5 * 60_000;

// A pasta "postar" só existe no estúdio aberto neste computador (o servidor local escuta em 127.0.0.1).
export const painelLocal = (host) => ["127.0.0.1", "localhost", "[::1]"].includes(host);

export const vencido = (ultimo, intervalo, agora = Date.now()) => agora - (ultimo || 0) >= intervalo;

// Sem toque, tecla, mouse ou rolagem por um tempo, a pessoa não está olhando a tela.
export function criarAtividade({ agora = () => Date.now(), limite = SEM_ATIVIDADE } = {}) {
  let ultima = agora();
  const marcar = () => { ultima = agora(); };
  return {
    marcar,
    ativa: () => agora() - ultima < limite,
    observar(janela, documento) {
      for (const tipo of ["pointerdown", "pointermove", "keydown", "scroll", "touchstart", "wheel"])
        documento.addEventListener(tipo, marcar, { passive: true, capture: true });
      janela.addEventListener("focus", marcar);
      documento.addEventListener("visibilitychange", () => { if (!documento.hidden) marcar(); });
    },
  };
}

// Dobra o intervalo a cada consulta sem novidade, até o teto; novidade ou outro assunto voltam ao início.
export function criarRecuo({ agora = () => Date.now(), base = DIRECT_BASE, maximo = DIRECT_MAXIMO } = {}) {
  let intervalo = base, ultimo = agora(), assunto = null;
  const zerar = () => { intervalo = base; ultimo = agora(); };
  return {
    zerar,
    pronto(chave) {
      if (chave !== assunto) { assunto = chave; zerar(); return false; }
      return agora() - ultimo >= intervalo;
    },
    iniciar() { ultimo = agora(); },
    registrar(novidade) { intervalo = novidade ? base : Math.min(intervalo * 2, maximo); },
  };
}
