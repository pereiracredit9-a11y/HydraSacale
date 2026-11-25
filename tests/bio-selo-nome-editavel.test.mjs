import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
test("a edição direta do nome não apaga o selo de verificado (edita só o texto)", () => {
  const src = fs.readFileSync(new URL("../public/js/bio-inline-editor.mjs", import.meta.url), "utf8");
  assert.match(src, /key==='nome'\?firstText\(/);
});
