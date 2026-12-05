// Painel aberto pede a conferência dos marcos de views (push no celular), sem depender de cron.
// O servidor também limita a 1 vez a cada 5 min por dono.
const INTERVALO = 5 * 60_000;
let ultimo = 0;

export const precisaConferirMarcos = (antes, agora, visivel) => visivel !== "hidden" && (!antes || agora - antes >= INTERVALO);

export function conferirMarcos(api) {
  if (!api || !precisaConferirMarcos(ultimo, Date.now(), globalThis.document?.visibilityState)) return;
  ultimo = Date.now();
  // Falha aqui não aparece na tela: a próxima rodada tenta de novo.
  Promise.resolve(api("dashboard/marcos", { metodo: "POST" })).catch(() => {});
}
