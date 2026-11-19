import test from "node:test";
import assert from "node:assert/strict";
import { urlLoginMeta, usuarioEhMeta, planoSessaoMeta } from "../lib/meta-login.mjs";
import { lerRetorno } from "../public/js/entrar-meta.mjs";

test("monta a URL do Supabase para o provedor facebook com o retorno da plataforma", () => {
  const u = new URL(urlLoginMeta({ supabaseUrl: "https://abc.supabase.co", redirectTo: "https://seuestudio.vercel.app/entrar-meta.html" }));
  assert.equal(u.origin + u.pathname, "https://abc.supabase.co/auth/v1/authorize");
  assert.equal(u.searchParams.get("provider"), "facebook"); assert.equal(u.searchParams.get("redirect_to"), "https://seuestudio.vercel.app/entrar-meta.html"); assert.equal(u.searchParams.get("scopes"), "email,public_profile");
  assert.throws(() => urlLoginMeta({ supabaseUrl: "http://abc.supabase.co", redirectTo: "https://x.app/" }), /HTTPS/);
});

test("só aceita sessão vinda do login com Meta", () => {
  const meta = { id: "1", email: "a@b.com", app_metadata: { provider: "facebook", providers: ["facebook"] } };
  assert.equal(usuarioEhMeta(meta), true); assert.equal(usuarioEhMeta({ app_metadata: { provider: "email" } }), false); assert.equal(usuarioEhMeta(null), false);
  assert.equal(planoSessaoMeta({ usuario: { id: "1", email: "a@b.com", app_metadata: { provider: "email" } }, controle: null, termos: true }).acao, "recusar");
});

test("conta nova pede os termos e passa pela aprovação; conta existente entra direto; sem email é recusada", () => {
  const meta = { id: "1", email: "a@b.com", app_metadata: { provider: "facebook" } };
  assert.equal(planoSessaoMeta({ usuario: meta, controle: null, termos: false }).acao, "pedir-termos");
  assert.deepEqual(planoSessaoMeta({ usuario: meta, controle: null, termos: true }), { acao: "entrar", nova: true });
  assert.deepEqual(planoSessaoMeta({ usuario: meta, controle: { status: "aprovado" }, termos: false }), { acao: "entrar", nova: false });
  const semEmail = planoSessaoMeta({ usuario: { ...meta, email: "" }, controle: null, termos: true });
  assert.equal(semEmail.acao, "recusar"); assert.equal(semEmail.sair, true);
});

test("a página de retorno lê tokens e erros do endereço", () => {
  assert.deepEqual(lerRetorno("#access_token=aa&refresh_token=bb&expires_in=3600"), { access: "aa", refresh: "bb" });
  assert.match(lerRetorno("#error=access_denied&error_description=Cancelado").erro, /Cancelado/);
  assert.match(lerRetorno("").erro, /não devolveu/);
});