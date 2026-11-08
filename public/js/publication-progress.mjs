export function vProgresso(np, esc) {
  const total = np.itens.length;
  const enviados = np.itens.filter(i => i.enviado).length;
  const falhas = np.itens.filter(i => i.erro && !i.enviado).length;
  const pct = total ? Math.round(enviados / total * 100) : 0;
  return `<div class="np-envio" aria-live="polite"><div class="np-envio-titulo">${np.publicando ? '<i class="np-spinner" aria-hidden="true"></i>' : ''}<b>${enviados} de ${total} enviados${falhas ? ` · ${falhas} com erro` : ''}</b></div><div class="np-envio-trilha" role="progressbar" aria-label="Publicações enviadas" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${enviados}"><i style="width:${pct}%"></i></div><span class="np-envio-detalhe" data-np-detalhe>${esc(np.progresso || 'Confira os arquivos e a conta antes de confirmar.')}</span></div>`;
}
