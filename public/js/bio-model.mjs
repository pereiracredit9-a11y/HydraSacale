export const COR_PRIV = "#f68d3d";
export function modeloBioPriv(perfil={}) {
  return {...perfil,modelo:"priv",cor:COR_PRIV,fundo:"#f9f6f2",texto:"#262626",arredondado:true,
    chamada:"Assinaturas",destaqueTitulo:"Seu acesso",destaqueEnfase:"exclusivo.",destaqueTexto:"Vem acompanhar meus conteúdos de perto. Te espero por aqui!",descricao:perfil.descricao || "Um espaço exclusivo para acompanhar meus conteúdos. Escolha seu plano e venha fazer parte.",
    saida:{ativa:true,titulo:"Antes de ir, tenho uma oferta para você",texto:"Aproveite 50% de desconto no plano mensal e venha conhecer meus conteúdos de perto.",desconto:50,botaoId:"plano-mensal",minutos:15},
    transicao:{ativa:true,segundos:5,titulo:"Falta pouco para o seu acesso",texto:"Confira o destino do seu plano. Você pode continuar agora ou cancelar."},
    rastreamento:{ativo:true,mapaCalor:true},
    botoes:[
      {id:"plano-mensal",titulo:"1 mês",subtitulo:"Acesso por 30 dias",rotulo:"Assinar agora",tipo:"link",url:"",centavos:1990,ativo:true},
      {id:"plano-trimestral",titulo:"3 meses",subtitulo:"Acesso por 90 dias",rotulo:"Assinar agora",tipo:"link",url:"",centavos:4990,ativo:true},
      {id:"plano-semestral",titulo:"6 meses",subtitulo:"Acesso por 180 dias",rotulo:"Assinar agora",tipo:"link",url:"",centavos:8990,ativo:true},
    ]};
}
