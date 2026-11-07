import test from "node:test";
import assert from "node:assert/strict";
import { statusMetaPublico } from "../lib/meta-config.mjs";
import { modeloAcaoMeta, rotuloConexaoPublicacao } from "../public/js/conexao-meta.mjs";

test("status Meta expõe apenas nomes das variáveis ausentes, nunca valores", () => {
  const faltando = statusMetaPublico({
    META_APP_ID: "id-interno",
    META_REDIRECT_URI: "https://escallehot.vercel.app/api/meta/callback",
  });
  assert.deepEqual(faltando, { configurado: false, faltando: ["META_APP_SECRET"] });
});

test("Meta fica disponível quando App ID e Secret estão presentes", () => {
  assert.deepEqual(statusMetaPublico({ META_APP_ID: "id", META_APP_SECRET: "secret" }), {
    configurado: true,
    faltando: [],
  });
});

test("distingue CTA Meta pronto, pendente e já conectado", () => {
  assert.deepEqual(modeloAcaoMeta({ configurado: false, conectado: false, faltando: ["META_APP_SECRET"] }), {
    label: "Meta aguardando configuração",
    disabled: true,
    help: "Cadastre META_APP_SECRET na Vercel Production para habilitar o OAuth.",
  });
  assert.deepEqual(modeloAcaoMeta({ configurado: true, conectado: false }), {
    label: "Autorizar via OAuth da Meta",
    disabled: false,
    help: "Abre a autorização oficial do app Meta.",
  });
  assert.deepEqual(modeloAcaoMeta({ configurado: true, conectado: true }), {
    label: "Conta Meta conectada",
    disabled: true,
    help: "Selecione ou desconecte a conta profissional abaixo.",
  });
});

test("nomeia a conexão de publicação separadamente da autorização Meta", () => {
  assert.equal(rotuloConexaoPublicacao(false), "Conectar Zernio");
  assert.equal(rotuloConexaoPublicacao(true), "Reconectar Zernio");
});
