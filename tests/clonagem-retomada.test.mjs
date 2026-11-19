import test from "node:test";
import assert from "node:assert/strict";
import { armazemMemoria, instantaneo, reaplicar, salvarJob, lerJob, marcarFeito, apagarJob, chaveItem } from "../public/js/clone-job.mjs";
import { executarPlano, montarPlano } from "../public/js/profile-batch.mjs";

const perfil = () => ({ perfil: { usuario: "origem" }, abrir: async (n) => ({ name: n, size: 10, type: 'image/jpeg', arrayBuffer: async () => new ArrayBuffer(10) }), posts: [1, 2, 3].map((i) => ({ id: "p" + i, tipo: "post", legenda: "L" + i, midias: ["m" + i + ".jpg"], selecionado: true })) });
const contas = [{ integracao: "i", conta: "mae", usuario: "mae", rede: "instagram" }, { integracao: "i", conta: "f1", usuario: "f1", rede: "instagram" }];

test("a clonagem é guardada, marca o que foi feito e retoma sem repetir", async () => {
  const arm = armazemMemoria(), d = perfil(), arquivos = [{ name: "perfil.zip" }];
  d.posts[1].legenda = "editada"; d.posts[2].selecionado = false;
  await salvarJob(arm, "u1", instantaneo({ arquivos, perfis: [d], lote: { mapa: { 0: ["i/mae", "i/f1"] }, modo: "agora", limpar: true, aparelho: "nenhum", identidades: true } }));
  const plano = montarPlano([d], contas, { 0: ["i/mae"] }, { modo: "agora" });
  await marcarFeito(arm, "u1", chaveItem(plano[0]));

  // "recarregou": relê o ZIP (perfil novo, sem as escolhas) e reaplica o que foi guardado
  const job = await lerJob(arm, "u1"), relido = reaplicar([perfil()], job)[0];
  assert.deepEqual(relido.posts.map((p) => p.selecionado), [true, true, false]);
  assert.equal(relido.posts[1].legenda, "editada");
  assert.deepEqual(job.lote.mapa, { 0: ["i/mae", "i/f1"] }); assert.equal(job.lote.identidades, true);

  const planoRetomado = montarPlano([relido], contas, job.lote.mapa, job.lote), chamadas = [];
  for (const x of planoRetomado) x.config = { uploadDireto: false };
  const api = async (rota, o = {}) => { chamadas.push(rota); if (rota === "importacao-perfil/rascunho") return { id: "r" + chamadas.length, midias: 0 }; return {}; };
  const feitos = job.feitos, concluidos = [];
  await executarPlano(planoRetomado, api, { pular: (x) => !!feitos[chaveItem(x)], concluido: async (x) => { concluidos.push(x.conta.conta + "/" + x.p.id); } });
  const enviados = chamadas.filter((r) => r === "importacao-perfil/rascunho").length;
  assert.equal(enviados, planoRetomado.length - 1);                       // o post já feito não foi reenviado
  assert.ok(!concluidos.includes("mae/p1"));
  assert.equal(concluidos.length, planoRetomado.length - 1);

  await apagarJob(arm, "u1"); assert.equal(await lerJob(arm, "u1"), null);
});

test("sem ZIP guardado não há o que retomar", async () => {
  const arm = armazemMemoria(); await salvarJob(arm, "u2", { versao: 1, arquivos: [] });
  assert.equal(await lerJob(arm, "u2"), null);
});