import { createClient } from "@supabase/supabase-js";

// Modo local: testes e prévia rodam sem tocar no Supabase, mesmo com .env.local presente.
export function semNuvem(env = process.env) {
  return env.ESTUDIO_SEM_SUPABASE === "1" || env.ESTUDIO_NUVEM === "0";
}

// Tabela que ainda não existe é migração pendente; o resto é indisponibilidade da nuvem.
export function tabelaAusente(e) {
  return ["PGRST205", "42P01", "PGRST202"].includes(e?.code) || /could not find the table|does not exist|schema cache/i.test(e?.message || "");
}

export function criarSupabase() {
  if (semNuvem()) return null; // testes
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !chave) return null;
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
