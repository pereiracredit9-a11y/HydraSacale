const limpar = (v) => String(v || "").trim();

export function montarVariacoes({ palavra = "", mensagem = "", link = "" } = {}) {
  const base = limpar(mensagem) || "Oi! Aqui está o que eu prometi.";
  const palavraTexto = limpar(palavra) ? ` ${limpar(palavra)}` : "";
  return [
    { titulo: "Direta", mensagem: base },
    { titulo: "Acolhedora", mensagem: `Oi! Que bom${palavraTexto} 😊\n\n${base}` },
    { titulo: "Com convite", mensagem: `${base}\n\nQuando puder, me conta o que achou.` },
  ];
}

export function textoPreview({ mensagem = "", link = "", textoBotao = "" } = {}) {
  const limpo = limpar(mensagem) || "Sua mensagem aparece aqui.";
  if (limpar(link) && limpar(textoBotao)) return limpo;
  if (limpar(link) && !limpar(textoBotao)) return `${limpo}\n${limpar(link)}`;
  return limpo;
}

export function passosPreviewDirect({ exigirSeguir = false, mensagemSeguir = "", textoBotaoSeguir = "", mensagem = "", link = "", textoBotao = "" } = {}) {
  const passos = [];
  if (exigirSeguir) {
    passos.push({ tipo: "mensagem-seguir", mensagem: limpar(mensagemSeguir) || "Pra eu te mandar, é só seguir o perfil e tocar no botão aqui embaixo.", botao: { texto: limpar(textoBotaoSeguir) || "Já sigo", acao: "confirmar-seguindo" } });
    passos.push({ tipo: "confirmacao-seguir", mensagem: "Ainda não achei seu follow. Segue o perfil e toca no botão de novo que eu te mando na hora." });
  }
  passos.push({
    tipo: "resposta-final",
    mensagem: limpar(mensagem) || "Sua mensagem aparece aqui.",
    ...(limpar(link) && limpar(textoBotao) ? { botao: { texto: limpar(textoBotao), url: limpar(link) } } : {}),
  });
  return passos;
}
