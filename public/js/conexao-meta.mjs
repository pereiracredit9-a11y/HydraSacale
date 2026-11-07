export function modeloAcaoMeta(meta = {}) {
  if (meta.conectado) {
    return {
      label: "Conta Meta conectada",
      disabled: true,
      help: "Selecione ou desconecte a conta profissional abaixo.",
    };
  }
  if (!meta.configurado) {
    const faltando = Array.isArray(meta.faltando) ? meta.faltando : [];
    const ausente = faltando.length ? faltando.join(", ") : "META_APP_ID e META_APP_SECRET";
    return {
      label: "Meta aguardando configuração",
      disabled: true,
      help: `Cadastre ${ausente} na Vercel Production para habilitar o OAuth.`,
    };
  }
  return {
    label: "Autorizar via OAuth da Meta",
    disabled: false,
    help: "Abre a autorização oficial do app Meta.",
  };
}

export function rotuloConexaoPublicacao(conectado) {
  return conectado ? "Reconectar Zernio" : "Conectar Zernio";
}
