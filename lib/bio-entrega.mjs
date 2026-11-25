// Entregáveis da Hydra Priv: o que a pessoa recebe depois de pagar.
//  - telegram_bot: tela de obrigado e redirecionamento para o bot do fluxo (/start com o código do pedido)
//  - telegram_grupo: convite de uso único gerado por compra (o mesmo pedido sempre devolve o mesmo convite)
//  - area: usuário e senha gerados na hora + login numa área de membros no site
// Nada fica guardado em texto: a senha é recalculada a partir do pedido pago e do segredo do servidor.
import {gruposTelegram} from "../public/js/bio-telegram-links.mjs";
import {createHmac,timingSafeEqual} from "node:crypto";
const falha=(m,s=400)=>Object.assign(new Error(m),{status:s});
const B32="23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const uuid=v=>/^[0-9a-f-]{36}$/i.test(v||"");
const igual=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y);};
const b64=(o)=>Buffer.from(JSON.stringify(o)).toString("base64url");
// Traduz o erro do Telegram em um motivo que o criador consegue resolver sozinho.
const motivoConvite=e=>{const d=String(e?.descricao||e?.message||"").toLowerCase();
  if(/not enough rights|admin|rights|permission/.test(d))return"O bot não tem permissão no grupo. Torne o bot administrador e ligue «Convidar usuários por link».";
  if(/chat not found|kicked|not a member|forbidden|blocked/.test(d))return"O bot não está nesse grupo (foi removido ou o grupo mudou). Adicione o bot como administrador e envie /vincular de novo no grupo.";
  return e?.message||"O Telegram recusou o convite.";};
export class BioEntrega{
  constructor({pagamentos,telegram,agora=()=>Date.now()}){this.pg=pagamentos;this.tg=telegram;this.agora=agora;this.tentativas=new Map();}
  async segredo(){return "entrega-v1/"+await this.pg.m.segredo();}
  usuarioDe(pedidoId){return String(pedidoId).replace(/-/g,"").slice(0,8).toLowerCase();}
  async senhaDe(pedidoId){const h=createHmac("sha256",await this.segredo()).update("senha/"+pedidoId).digest();let s="";for(let i=0;i<10;i++)s+=B32[h[i]%B32.length];return s.slice(0,5)+"-"+s.slice(5);}
  async assinar(payload){const corpo=b64(payload);return corpo+"."+createHmac("sha256",await this.segredo()).update("sessao/"+corpo).digest("base64url");}
  async ler(token){const [corpo,sig]=String(token||"").split(".");if(!corpo||!sig)return null;const esperado=createHmac("sha256",await this.segredo()).update("sessao/"+corpo).digest("base64url");if(!igual(sig,esperado))return null;try{const p=JSON.parse(Buffer.from(corpo,"base64url").toString("utf8"));return p.e>this.agora()?p:null;}catch{return null;}}
  async botDe(row,id){const b=uuid(id)?await this.tg.store.bot(id):null;if(!b||b.usuario_id!==row.usuario_id||!b.username)throw falha("O Telegram desta entrega ainda não foi configurado. Avise o criador: seu pagamento está confirmado.",503);return b;}
  async entregar(row,b){
    const e=row.config.entregavel;if(!e||e.tipo==="nenhum")return{tipo:"nenhum"};
    const st=await this.pg.statusNaPagina(row,b);if(st.status!=="paid")throw falha("O pagamento ainda não foi confirmado.",409);
    const pedidoId=String(b.pedido);
    if(e.tipo==="area")return{tipo:"area",usuario:this.usuarioDe(pedidoId),senha:await this.senhaDe(pedidoId),url:"/area/"+row.slug,telegram:gruposTelegram(e.itens)};
    const bot=await this.botDe(row,e.botId);
    if(e.tipo==="telegram_bot")return{tipo:"telegram",rotulo:"Abrir o bot no Telegram",url:"https://t.me/"+bot.username+"?start=pv"+pedidoId.replace(/-/g,"").slice(0,24)};
    if(e.tipo==="telegram_grupo"){
      const pedido=await this.pg.store.pedido(pedidoId);let estado={};try{estado=pedido?.provider_state?JSON.parse(pedido.provider_state):{};}catch{}
      if(estado.entrega?.link)return{tipo:"telegram",rotulo:"Entrar no grupo VIP",url:estado.entrega.link,unico:true};
      const chat=e.grupoId==="vip"?bot.vip_chat_id:(Array.isArray(bot.grupos)?bot.grupos.find(g=>g.id===String(e.grupoId))?.id:null);
      if(!chat)throw falha("O grupo VIP desta entrega ainda não foi configurado. Avise o criador: seu pagamento está confirmado.",503);
      let convite;try{convite=await(await this.tg.api(bot)).criarConvite(chat,{horas:e.validadeHoras||24,nome:"Pedido "+pedidoId.slice(0,8)});}catch{throw falha("Não consegui gerar o seu convite agora. Tente de novo em instantes ou avise o criador.",502);}
      const link=typeof convite==="string"?convite:convite?.invite_link;if(!/^https:\/\/t\.me\//.test(link||""))throw falha("O Telegram não devolveu o convite. Avise o criador.",502);
      await this.pg.store.atualizarPedido(pedidoId,{provider_state:JSON.stringify({...estado,entrega:{link,em:new Date(this.agora()).toISOString()}})}).catch(()=>{});
      return{tipo:"telegram",rotulo:"Entrar no grupo VIP",url:link,unico:true};
    }
    return{tipo:"nenhum"};
  }
  // Teste sem pagar: gera um convite real (1 hora, 1 pessoa) e diz, passo a passo, o que está certo ou o que falta.
  async testarConvite(owner,b={}){
    const passos=[],passo=(ok,txt)=>{passos.push({ok,txt});return ok;},fim=()=>({ok:false,passos});
    if(!uuid(b.botId)){passo(false,"Escolha o bot do Telegram acima.");return fim();}
    const bot=await this.tg.store.bot(b.botId);
    if(!bot||bot.usuario_id!==owner)throw falha("Bot não encontrado nesta conta.",404);
    if(!passo(!!bot.username,bot.username?"Bot @"+bot.username+" conectado.":"Este bot ainda não foi configurado."))return fim();
    const grupoId=String(b.grupoId||"vip"),chat=grupoId==="vip"?bot.vip_chat_id:(Array.isArray(bot.grupos)?bot.grupos.find(g=>g.id===grupoId)?.id:null);
    if(!passo(!!chat,chat?"Grupo VIP vinculado ao bot.":"Nenhum grupo VIP está vinculado a este bot. Entre no grupo e envie /vincular."))return fim();
    let convite;try{convite=await(await this.tg.api(bot)).criarConvite(chat,{horas:1,nome:"Teste do painel"});}catch(e){passo(false,motivoConvite(e));return fim();}
    const link=typeof convite==="string"?convite:convite?.invite_link;
    if(!passo(/^https:\/\/t\.me\//.test(link||""),"O Telegram devolveu um convite válido."))return fim();
    passo(true,"Convite de teste criado: vale 1 hora e só uma pessoa entra.");
    return{ok:true,passos,link};
  }
  limite(ip){const t=this.agora(),l=(this.tentativas.get(ip)||[]).filter(x=>t-x<60000);if(l.length>=10)throw falha("Muitas tentativas. Aguarde um minuto.",429);l.push(t);this.tentativas.set(ip,l);if(this.tentativas.size>2000)this.tentativas.delete(this.tentativas.keys().next().value);}
  async login(row,b,ip="?"){
    this.limite(ip);const e=row.config.entregavel;if(e?.tipo!=="area")throw falha("Esta página não tem área de membros.",404);
    const usuario=String(b.usuario||"").trim().toLowerCase(),senha=String(b.senha||"").trim().toUpperCase().replace(/\s/g,"");
    if(!/^[0-9a-f]{8}$/.test(usuario))throw falha("Usuário ou senha incorretos.",401);
    const candidatos=await this.pg.store.pedidosPorPrefixo(row.id,usuario);
    for(const p of candidatos){
      if(p.status!=="paid")continue;
      const esperada=await this.senhaDe(p.id),informada=senha.length===10?senha.slice(0,5)+"-"+senha.slice(5):senha;
      if(igual(informada,esperada))return{token:await this.assinar({p:p.id,g:row.id,e:this.agora()+30*86400000}),titulo:e.areaTitulo};
    }
    throw falha("Usuário ou senha incorretos.",401);
  }
  async area(row,b){
    const e=row.config.entregavel;if(e?.tipo!=="area")throw falha("Esta página não tem área de membros.",404);
    const s=await this.ler(b.token);if(!s||s.g!==row.id)throw falha("Sua sessão expirou. Entre de novo.",401);
    const p=await this.pg.store.pedido(s.p);if(!p||p.status!=="paid"||p.pagina_id!==row.id)throw falha("Seu acesso não está mais ativo.",403);
    return{titulo:e.areaTitulo,nome:row.config.nome||"",itens:(e.itens||[]).map(i=>({id:i.id,tipo:i.tipo,titulo:i.titulo,valor:i.valor}))};
  }
}
