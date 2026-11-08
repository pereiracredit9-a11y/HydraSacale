import test from "node:test";
import assert from "node:assert/strict";
import { IntegrationManager } from "../lib/integration-manager.mjs";

test("integrações usam o projeto explícito do login quando a Vercel também fornece outro SUPABASE_URL", () => {
  const manager = new IntegrationManager({ dados: "." }, { env: {
    VERCEL: "1", NEXT_PUBLIC_SUPABASE_URL: "https://projeto-login.supabase.co",
    SUPABASE_URL: "https://outro-projeto.supabase.co", ESTUDIO_SUPABASE_SERVICE_ROLE_KEY: "fixture-admin",
  } });
  assert.equal(manager.db.supabaseUrl, "https://projeto-login.supabase.co");
});

test("integrações preservam configuração com os nomes automáticos da Vercel", () => {
  const manager = new IntegrationManager({ dados: "." }, { env: {
    VERCEL: "1", SUPABASE_URL: "https://projeto-unico.supabase.co", SUPABASE_SECRET_KEY: "fixture-admin",
  } });
  assert.equal(manager.db.supabaseUrl, "https://projeto-unico.supabase.co");
});

test("erros da nuvem distinguem credencial, permissão e tabelas sem expor detalhes sensíveis", async () => {
  const manager = new IntegrationManager({ dados: "." }, { client: {} });
  for (const [error, esperado] of [
    [{ message: "Invalid API key: segredo-fixture" }, /credencial administrativa/],
    [{ code: "42501", message: "segredo-fixture" }, /não tem permissão/],
    [{ code: "PGRST205", message: "segredo-fixture" }, /tabelas de integrações não foram encontradas/],
    [{ code: "42P01", message: "segredo-fixture" }, /migracao-004-integracoes.sql/],
    [{ code: "XX000", message: "segredo-fixture" }, /armazenamento de integrações não está disponível/],
  ]) {
    await assert.rejects(manager.banco(Promise.resolve({ data: null, error })), e => {
      assert.equal(e.status, 503);
      assert.match(e.message, esperado);
      assert.doesNotMatch(e.message, /segredo-fixture/);
      return true;
    });
  }
});
