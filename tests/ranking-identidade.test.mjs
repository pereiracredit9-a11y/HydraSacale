import test from "node:test";
import assert from "node:assert/strict";
import { identidadeDoEmail } from "../lib/user-workspace.mjs";
test("nome do ranking vem do primeiro nome do Gmail e alguns têm nome e foto definidos", () => {
  assert.deepEqual(identidadeDoEmail("boris.silva92@gmail.com"), { nick: "Boris", foto: "/img/ranking/boris.png" });
  assert.deepEqual(identidadeDoEmail("Mateus_x@gmail.com"), { nick: "Mateus", foto: "/img/ranking/mateus.png" });
  assert.deepEqual(identidadeDoEmail("youri123@gmail.com"), { nick: "Medeiros", foto: "" });
  assert.deepEqual(identidadeDoEmail("cleidson.cortes@gmail.com"), { nick: "Cortes", foto: "/img/ranking/cortez.png" });
  assert.deepEqual(identidadeDoEmail("joana77@gmail.com"), { nick: "Joana", foto: "" });
  assert.deepEqual(identidadeDoEmail("1234@gmail.com"), { nick: "", foto: "" });
});
