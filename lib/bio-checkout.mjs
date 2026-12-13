// Sessão do checkout da bio: o comprador escolhe só o plano; o servidor decide como cobrar a partir da página publicada.
// - Plano Pix com gateway automático (NxGate ou SavagePay, por plano): cria a cobrança real pela nossa API.
// - Plano Pix estático: devolve só o aviso de Pix manual (a página mostra a chave configurada).
// - Plano internacional com cobrança Revolut: cria o pedido pela API da Revolut e devolve o checkout dela.
// - Plano de link fixo (compatibilidade): devolve a URL HTTPS do gateway do vendedor para redirecionar.
// Dados de cartão nunca passam por aqui: o pedido é recusado se trouxer qualquer campo de cartão.
import {paginaDaCobranca,pagamentoDoPlano} from '../public/js/bio-plan-payment.mjs';

const falha=(m,status=400)=>Object.assign(Error(m),{status});
const MOEDAS=['BRL','USD','EUR','GBP'];
const CAMPO_CARTAO=/^(card|cards|cartao|cartão|card_?number|numero_?cartao|pan|cvv|cvc|cvv2|security_?code|expiry|exp_?(month|year)|validade|holder|titular)$/i;

// Procura campos de cartão em qualquer nível do corpo (até 4 níveis, para não percorrer objetos enormes).
export function temDadosDeCartao(corpo,nivel=0){
  if(!corpo||typeof corpo!=='object'||nivel>4)return false;
  return Object.entries(corpo).some(([k,v])=>CAMPO_CARTAO.test(k)||temDadosDeCartao(v,nivel+1));
}

export function urlGatewaySegura(valor){
  try{const u=new URL(String(valor||''));return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname.includes('.')?u:null;}catch{return null;}
}

const planoPublico=p=>({id:p.id,titulo:String(p.titulo||'').slice(0,120),subtitulo:String(p.subtitulo||'').slice(0,240),centavos:Number(p.centavos)||0,moeda:MOEDAS.includes(p.moeda)?p.moeda:'BRL'});

export async function sessaoCheckout({pagina,corpo,pagamentos,origem}){
  if(temDadosDeCartao(corpo))throw falha('Este checkout não recebe dados de cartão. O pagamento é concluído na página segura do gateway.',400);
  const plano=(pagina?.config?.botoes||[]).find(b=>b.id===corpo?.plano&&b.ativo!==false);
  if(!plano)throw falha('Plano não disponível.',404);
  const publico=planoPublico(plano),tema=['padrao','privacy','x'].includes(pagina.config.checkoutTema)?pagina.config.checkoutTema:'padrao';
  if(plano.tipo==='link'&&plano.cobranca==='revolut'){
    if(typeof pagamentos.criarRevolutNaPagina!=='function')throw falha('A cobrança internacional não está disponível agora.',503);
    const pedido=await pagamentos.criarRevolutNaPagina(pagina,corpo);
    const url=urlGatewaySegura(pedido.checkoutUrl);if(!url)throw falha('A Revolut não retornou um link de checkout válido.',502);
    return {metodo:'revolut',tema,plano:publico,url:url.href,gateway:'revolut',ambiente:pedido.ambiente,pedido:pedido.pedido,acesso:pedido.acesso,status:pedido.status,centavos:pedido.centavos,moeda:pedido.moeda};
  }
  if(plano.tipo==='link'){
    const url=urlGatewaySegura(plano.url);
    if(!url)throw falha('O link de pagamento deste plano não é um endereço HTTPS válido.',409);
    return {metodo:'redirect',tema,plano:publico,url:url.href,gateway:url.hostname};
  }
  if(plano.tipo!=='pix')throw falha('Este plano não tem cobrança configurada.',409);
  let pag=pagamentoDoPlano(pagina.config,plano);
  // Pix estático com NxGate conectada na conta: a conexão automática assume o pagamento.
  // Vale para plano, oferta de saída e mimo — quem não escolheu provedor não fica sem QR.
  if(pag.provedor!=='nxgate'&&typeof pagamentos.nxgateDaConta==='function'){
    // Só assume quando ninguém escolheu nada (nem no plano, nem na página): escolha explícita manda.
    const escolhido=plano?.pagamento?.provedor||pagina.config?.pagamento?.provedor;
    if(!escolhido){
      const nx=await pagamentos.nxgateDaConta(pagina.usuario_id).catch(()=>null);
      if(nx)pag={provedor:'nxgate',gateway:'nxgate',ambiente:nx.ambiente==='sandbox'?'sandbox':'producao'};
    }
  }
  if(pag.provedor!=='nxgate')return {metodo:'pix-estatico',tema,plano:{...publico,moeda:'BRL'},gateway:'estatico'};
  const cobranca=await pagamentos.criarNaPagina(paginaDaCobranca(pagina,corpo,pag),corpo,origem);
  return {metodo:'pix',tema,plano:{...publico,moeda:'BRL'},gateway:pag.gateway,ambiente:pag.ambiente,...cobranca};
}
