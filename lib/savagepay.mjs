// Referência: documentação da API SavagePay v1 (https://api.savagepays.com.br/api/v1). Valor em reais no POST; centavos no GET.
export class ErroSavage extends Error{constructor(message,status=502){super(message);this.status=status;}}
export function cpfValido(valor){
  const d=String(valor||"").replace(/\D/g,"");if(d.length!==11||/^(\d)\1{10}$/.test(d))return false;
  const dig=n=>{let s=0;for(let i=0;i<n;i++)s+=Number(d[i])*(n+1-i);const r=(s*10)%11;return r===10?0:r;};
  return dig(9)===Number(d[9])&&dig(10)===Number(d[10]);
}
export function validarCliente(c={}){
  const nome=String(c.nome||"").trim().replace(/\s+/g," ").slice(0,100),email=String(c.email||"").trim().toLowerCase().slice(0,160),telefone=String(c.telefone||"").replace(/\D/g,"").slice(0,13),cpf=String(c.cpf||"").replace(/\D/g,"");
  if(nome.length<3||!nome.includes(" "))throw Object.assign(new Error("Informe seu nome completo."),{status:400});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))throw Object.assign(new Error("Confira o e-mail informado."),{status:400});
  if(telefone.length<10)throw Object.assign(new Error("Informe o celular com DDD."),{status:400});
  if(!cpfValido(cpf))throw Object.assign(new Error("Confira o CPF informado."),{status:400});
  return {nome,email,telefone,cpf};
}
// O pixel do Live View só pode apontar para os hosts da SavagePay, com HTTPS e o caminho documentado.
export function liveViewSeguro(url){
  try{const u=new URL(String(url||""));return u.protocol==="https:"&&["api.savagepays.com.br","api-production-eb1e.up.railway.app"].includes(u.hostname)&&!u.username&&!u.password&&!u.port&&u.pathname.startsWith("/api/public/live-view-pixel/")&&u.href.length<=1000?u.href:null;}catch{return null;}
}
const ERROS={401:"A SavagePay recusou as credenciais. Confira a chave pública, o secret e a conta aprovada.",404:"Cobrança não encontrada nesta conta SavagePay.",429:"A SavagePay limitou as requisições. Aguarde um minuto."};
export class SavagePay{
  constructor(chave,segredo,{base="https://api.savagepays.com.br/api/v1",fetcher=fetch}={}){this.chave=chave;this.segredo=segredo;this.base=base;this.fetcher=fetcher;}
  async pedir(metodo,rota,corpo,idempotencia){
    let r,j;
    try{r=await this.fetcher(this.base+rota,{method:metodo,headers:{"X-API-Key":this.chave,"X-API-Secret":this.segredo,"Content-Type":"application/json",...(idempotencia?{"Idempotency-Key":idempotencia}:{})},...(corpo?{body:JSON.stringify(corpo)}:{}),signal:AbortSignal.timeout(10000),redirect:"error"});j=await r.json();}
    catch{throw new ErroSavage("A SavagePay não respondeu a tempo. Tente de novo; a mesma cobrança não será duplicada.",503);}
    if(!r.ok||j?.success===false){
      const detalhe=Array.isArray(j?.error)?j.error.join(" "):typeof j?.error==="string"?j.error:"";
      const msg=r.status===400&&detalhe?detalhe:ERROS[r.status]||(r.status>=500?"A SavagePay está indisponível agora. Tente novamente.":detalhe||"A SavagePay recusou o pedido.");
      throw new ErroSavage(msg,r.status===401?401:r.status);
    }
    return j.data;
  }
  criar({centavos,descricao,cliente,idem,tracking}){
    return this.pedir("POST","/pix",{amount:Number((centavos/100).toFixed(2)),description:String(descricao||"").slice(0,140)||undefined,customer:{name:cliente.nome,email:cliente.email,phone:cliente.telefone,document:{type:"CPF",number:cliente.cpf}},...(tracking?{tracking}:{})},idem);
  }
  consultar(id){return this.pedir("GET","/pix/"+encodeURIComponent(id));}
  async testar(){try{await this.consultar("c"+"0".repeat(24));}catch(e){if(e.status===404)return{ok:true};throw e;}return{ok:true};}
}
export function classificarEventoSavage(body){
  const known={"pix.paid":["pix-pago","Venda paga"],"pix.waiting_payment":["pix-gerado","Pix gerado"],"pix.expired":["pix-expirado","Pix expirado"],"pix.cancelled":["pix-cancelado","Cobrança cancelada"],"pix.refunded":["estorno","Estorno"],"pix.chargeback":["disputa","Disputa (MED)"],"pix.dispute_won":["disputa-ganha","Disputa ganha"],"cart.abandoned":["carrinho","Carrinho abandonado"]};
  const [tipo,nome]=known[body?.event]||["desconhecido",body?.event?"Evento "+String(body.event).replace(/[^a-zA-Z0-9_. -]/g,"").slice(0,60):"Evento não reconhecido"];
  return{tipo,nome,referencia:String(body?.data?.id||body?.data?.lead_id||"").slice(0,200)};
}
