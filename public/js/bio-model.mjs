export const COR_PRIV = "#7464ec";
export const EXTRAS_PADRAO=()=>[
  {id:"pack-fotos",grupo:"extra",titulo:"Pack de fotos",subtitulo:"10 fotos + 1 vídeo exclusivo com o seu nome",rotulo:"Quero meu pack",tipo:"link",url:"",centavos:3990,ativo:true},
  {id:"ligacao-video",grupo:"extra",titulo:"Ligação de vídeo · 15 min",subtitulo:"Um papo só nosso, ao vivo, só com você",rotulo:"Quero a ligação",tipo:"link",url:"",centavos:9990,ativo:true},
];
export function modeloBioPriv(perfil={}) {
  return {...perfil,modelo:perfil.modelo==="x"?"x":"priv",cor:COR_PRIV,fundo:"#000000",texto:"#f5f5f5",tema:"escuro",protecao:true,arredondado:true,
    x:{ativo:perfil.modelo==="x",titulo:"Caution: This profile may include potentially sensitive content",texto:"You’re seeing this warning because the posts may contain sensitive images or language. Do you still want to view it?",botao:"Yes, view profile",nivel:"sensitive",posicao:"antes"},
    chamada:"Assinaturas",destaqueTitulo:"Seu acesso",destaqueEnfase:"exclusivo.",destaqueTexto:"Vem acompanhar meus conteúdos de perto. Te espero por aqui!",descricao:perfil.descricao || "Um espaço exclusivo para acompanhar meus conteúdos. Escolha seu plano e venha fazer parte.",
    saida:{ativa:true,titulo:"Antes de ir, tenho uma oferta para você",texto:"Aproveite 50% de desconto no plano mensal e venha conhecer meus conteúdos de perto.",desconto:50,botaoId:"plano-mensal",minutos:15},
    transicao:{ativa:true,segundos:5,titulo:"Falta pouco para o seu acesso",texto:"Confira o destino do seu plano. Você pode continuar agora ou cancelar."},
    rastreamento:{ativo:true,mapaCalor:true},
    entregavel:{tipo:"nenhum",titulo:"Obrigado pela compra!",texto:"Seu pagamento foi confirmado. Muito obrigado pela confiança!",botId:"",grupoId:"vip",validadeHoras:24,areaTitulo:"Área de membros",itens:[]},
    upsell:{ativa:true,titulo:"Quer levar mais tempo de acesso?",texto:"Seu pagamento foi confirmado! Aproveite agora uma condição especial para ficar mais tempo comigo.",desconto:20,botaoId:"plano-semestral"},
    downsell:{ativa:true,titulo:"Espera! Que tal começar mais leve?",texto:"Se o valor pesou, leve o plano mensal agora com um desconto só para você.",desconto:30,botaoId:"plano-mensal"},
    marca:"hydra",
    entrada:{ativa:false,segundos:5,titulo:"Preparando seu acesso exclusivo",texto:"Só um instante, estamos organizando tudo para você.",pular:false},
    mimo:{ativo:true,titulo:"Deixe um mimo",texto:"Quer me agradecer? Mande uma mensagem ou grave um áudio para mim.",minimo:499,audio:true},
    botoes:[
      {id:"plano-mensal",titulo:"1 mês",subtitulo:"Acesso por 30 dias",rotulo:"Assinar agora",tipo:"link",url:"",centavos:1990,ativo:true},
      {id:"plano-trimestral",titulo:"3 meses",subtitulo:"Acesso por 90 dias",rotulo:"Assinar agora",tipo:"link",url:"",centavos:4990,ativo:true},
      {id:"plano-semestral",titulo:"6 meses",subtitulo:"Acesso por 180 dias",rotulo:"Assinar agora",tipo:"link",url:"",centavos:8990,ativo:true},
      ...EXTRAS_PADRAO(),
    ]};
}
