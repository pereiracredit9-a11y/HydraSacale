const PROFILE_FIELDS = ["username", "name", "profile_picture_url", "account_type", "followers_count", "expires_at"];

export function instagramLoginViewModel(status = {}) {
  const configured = status.configured === true;
  const connected = status.connected === true;
  const missing = Array.isArray(status.missing) ? status.missing.filter((name) => typeof name === "string") : [];
  const profile = connected
    ? Object.fromEntries(PROFILE_FIELDS.filter((field) => status[field] !== undefined).map((field) => [field, status[field]]))
    : null;

  return {
    statusLabel: connected ? "Instagram conectado" : configured ? "Pronto para conectar" : "Configuração pendente",
    actionLabel: connected ? "Desconectar Instagram" : "Conectar pelo Instagram",
    disabled: !connected && !configured,
    help: connected
      ? "Conta profissional conectada por Instagram Login."
      : configured
        ? "Abre o Instagram com Instagram Login para entrar e autorizar a conta profissional, sem Página do Facebook."
        : `Configure ${missing.length ? missing.join(", ") : "IG_APP_ID, IG_APP_SECRET, IG_REDIRECT_URI, STATE_SECRET e SITE_URL"} no servidor para habilitar o Instagram Login.`,
    profile,
  };
}

export function instagramLoginErrorMessage(reason) {
  return ({
    permission_denied: "A autorização foi cancelada ou alguma permissão foi recusada. Revise as permissões do app e tente novamente.",
    missing_code: "O Instagram não retornou um código de autorização. Inicie a conexão novamente.",
    not_configured: "Instagram Login ainda não está configurado no servidor.",
    account_type: "Esta conta não é Profissional. Converta para Empresa ou Criador e tente novamente.",
    token_exchange: "A Meta não aceitou a configuração do app. Confira Instagram App ID, Instagram App Secret e Redirect URI.",
    profile: "Não foi possível ler o perfil autorizado. Confirme se a conta é profissional e tente novamente.",
    authorization: "Não foi possível concluir a validação da conta. Consulte o registro desta tentativa no callback do Supabase.",
    tester_required: "Esta conta precisa ser adicionada como Instagram Tester e aceitar o convite em Instagram → Configurações → Apps e sites.",
    session_expired: "Sua sessão do Estúdio expirou. Entre novamente e reinicie a conexão.",
    state_invalid: "Esta autorização expirou ou já foi utilizada. Inicie a conexão novamente.",
    storage: "Não foi possível salvar a conexão. Tente novamente depois de conferir a configuração do servidor.",
    refresh_failed: "Não foi possível renovar o acesso agora. Tente novamente; se o acesso foi revogado, reconecte a conta.",
    reconnect_required: "O acesso expirou ou foi revogado. Conecte novamente sua conta pelo Instagram.",
  })[reason] || "Não foi possível concluir Instagram Login. Confira a configuração e o convite de tester.";
}
