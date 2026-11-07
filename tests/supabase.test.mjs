import test from "node:test";
import assert from "node:assert/strict";
import { criarSupabase } from "../lib/supabase.mjs";

test("não cria cliente Supabase sem configuração", () => {
  const anterior = { url: process.env.SUPABASE_URL, chave: process.env.SUPABASE_PUBLISHABLE_KEY };
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_PUBLISHABLE_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  assert.equal(criarSupabase(), null);
  if (anterior.url) process.env.SUPABASE_URL = anterior.url;
  if (anterior.chave) process.env.SUPABASE_PUBLISHABLE_KEY = anterior.chave;
});
