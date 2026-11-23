import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const pub = (p) => path.join("public", p.split("?")[0]);
test("app instalado: ícones do manifesto, do cache offline e das notificações existem", () => {
  const manifest = JSON.parse(fs.readFileSync("public/manifest.webmanifest", "utf8"));
  assert.equal(manifest.name, "Hydra Scale"); assert.equal(manifest.display, "standalone");
  assert.ok(manifest.icons.some((i) => i.purpose === "maskable") && manifest.icons.some((i) => i.sizes === "512x512" && i.purpose === "any") && manifest.icons.some((i) => i.sizes === "192x192"));
  for (const i of manifest.icons) assert.ok(fs.existsSync(pub(i.src)), i.src);
  const sw = fs.readFileSync("public/sw.js", "utf8"), shell = JSON.parse(sw.match(/const SHELL = (\[.*?\]);/s)[1].replaceAll("'", '"'));
  for (const f of shell) assert.ok(fs.existsSync(pub(f)), "cache offline: " + f);
  const badge = sw.match(/badge:'([^']+)'/)[1]; assert.match(badge, /hydra-badge/); assert.ok(fs.existsSync(pub(badge)));
  assert.match(fs.readFileSync("public/js/pwa.mjs", "utf8"), /hydra-badge.png/);
});
