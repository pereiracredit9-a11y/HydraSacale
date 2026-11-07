const OBRIGATORIAS_META = ["META_APP_ID", "META_APP_SECRET"];

export function statusMetaPublico(env = process.env) {
  const faltando = OBRIGATORIAS_META.filter((nome) => !String(env[nome] || "").trim());
  return { configurado: faltando.length === 0, faltando };
}
