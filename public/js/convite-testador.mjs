// Convite de testador do app — lado da tela.
// Quem fala com o Facebook é o servidor, com a sessão do administrador guardada lá;
// aqui só avisamos quando o cadastro de um @ confirmou. Vale para o Companion e para
// o auxiliar local, por isso a função é compartilhada.
const tentativas = new Map();
const MAX = 3;
const HANDLE = /^[a-z0-9._]{1,30}$/;

export function limparConvites() {
  tentativas.clear();
}

// contas: [{username, cadastroConcluido}]. Cada @ é convidado uma vez, com até 3
// tentativas se o servidor estiver fora do ar. Nunca bloqueia o lote.
export function convidarConforme(contas, {api, logar, aviso} = {}) {
  if (typeof api !== "function") return;
  for (const conta of contas || []) {
    const handle = String(conta?.username || "").replace(/^@/, "").toLowerCase();
    if (!conta?.cadastroConcluido || !HANDLE.test(handle)) continue;
    const feitas = tentativas.get(handle) || 0;
    if (feitas >= MAX || feitas < 0) continue;
    tentativas.set(handle, feitas + 1);
    api("testador/convidar", {metodo: "POST", corpo: {username: handle}})
      .then((r) => {
        tentativas.set(handle, -1); // convidado: não repete
        logar?.("ok", r?.nota || `convite de testador enviado para @${handle}`);
      })
      .catch((e) => {
        const mensagem = String(e?.message || e);
        if (feitas + 1 >= MAX) tentativas.set(handle, MAX);
        logar?.("warn", `convite de testador de @${handle} não saiu: ${mensagem}`);
        if (aviso && feitas + 1 >= MAX) aviso(`Convite de @${handle} não saiu: ${mensagem}`);
      });
  }
}

export function convitesFeitos() {
  return [...tentativas.entries()].filter(([, v]) => v < 0).map(([k]) => k);
}
