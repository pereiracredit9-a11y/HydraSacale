import {bumpsSelecionados,aplicarBumps} from './bio-bumps.mjs';
import {randomUUID,randomBytes,createHash,timingSafeEqual} from "node:crypto";
import {MerchantPayments} from "./revolut-payments.mjs";
import {cifrarSessaoMeta} from "./meta-session.mjs";
import {SavagePay,classificarEventoSavage,validarCliente,liveViewSeguro} from "./savagepay.mjs";
const falha=(m,status=400)=>Object.assign(Error(m),{status});
const uuid=s=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s||"");
const digest=s=>createHash("sha256").update(String(s)).digest("hex");
const igual=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y);};
export class GatewayPayments extends MerchantPayments{
  constructor(manager,options={}){super(manager,options);this.makeSavage=options.makeSavage||((pk,sk)=>new SavagePay(pk,sk));}
  async publica(row,origin){
    if(row.provedor!=="savagepay")return super.publica(row,origin);
    const d=await this.abrir(row);
    return{id:row.id,provedor:"savagepay",nome:row.nome,ambiente:"producao",mascara:row.mascara,ativa:row.ativa,verificadaEm:row.verificada_em,criadaEm:row.criado_em,chaveIlegivel:!d,webhook:d?origin.replace(/\/$/,"")+"/api/webhooks/savagepay/"+row.id+"/"+d.webhook:""};
  }
  async salvarSavage(owner,b,origin){
    const antes=(await this.store.integracoes(owner)).find(r=>r.provedor==="savagepay"),old=antes?await this.abrir(antes):null;
    const pk=String(b.chave||old?.chave||"").trim(),sk=String(b.segredo||old?.segredo||"").trim();
    if(!/^pk_[A-Za-z0-9_-]{8,200}$/.test(pk)||!/^sk_[A-Za-z0-9_-]{8,300}$/.test(sk))throw falha("Informe a chave pública (pk_) e o secret (sk_) da SavagePay.");
    const id=antes?.id||randomUUID(),agora=new Date().toISOString(),iguais=old&&old.chave===pk&&old.segredo===sk;
    const row={id,usuario_id:owner,provedor:"savagepay",ambiente:"producao",nome:String(b.nome||"SavagePay").trim().slice(0,80),mascara:pk.slice(0,7)+"…"+pk.slice(-4),ativa:b.ativa!==false,verificada_em:iguais?antes.verificada_em:null,criado_em:antes?.criado_em||agora,atualizado_em:agora,token_ciphertext:cifrarSessaoMeta({owner,id,chave:pk,segredo:sk,webhook:old?.webhook||randomBytes(24).toString("base64url")},await this.segredo())};
    await this.store.salvarIntegracao(row);return{integracao:await this.publica(row,origin)};
  }
  async testar(owner,id){
    const r=await this.propria(owner,id);if(r.provedor!=="savagepay")return super.testar(owner,id);
    const d=await this.credenciais(r);await this.makeSavage(d.chave,d.segredo).testar();r.verificada_em=new Date().toISOString();await this.store.salvarIntegracao(r);
    return{ok:true,verificadaEm:r.verificada_em,mensagem:"Credenciais da SavagePay confirmadas. Nenhuma cobrança foi criada."};
  }
  async dto(p){const d=await super.dto(p);try{const s=p.provider_state?JSON.parse(p.provider_state):null;const live=liveViewSeguro(s?.live);return live?{...d,liveView:live}:d;}catch{return d;}}
  async criarNaPagina(page,b,origin){
    const c=page.config;
    if(c.pagamento?.provedor!=="nxgate"||c.pagamento?.gateway!=="savagepay")return super.criarNaPagina(page,b,origin);
    if(!uuid(b.requestId)||!uuid(b.visitante))throw falha("Requisição de pagamento inválida.");
    const pPed=this.store.m?.cloud?this.store.pedirPorChave(page.id,b.requestId):null;pPed?.catch(()=>{}); // em nuvem a leitura corre em paralelo; local segue em sequência (gravação em arquivo)
    const r=(await this.integracoesRapido(page.usuario_id)).find(r=>r.provedor==="savagepay"&&r.ativa);
    if(!r)throw falha("O recebedor ainda não conectou a SavagePay.",409);
    const oferta=b.oferta===true||b.oferta==="upsell"||b.oferta==="downsell",mimo=b.mimo===true,cfgOferta=b.oferta==="upsell"||b.oferta==="downsell"?c[b.oferta]:c.saida;
    let plano=mimo?(c.mimo?.ativo?{id:"mimo",titulo:"Mimo",centavos:Math.round(Number(b.centavos))}:null):oferta?(c.botoes.find(x=>x.id===cfgOferta?.botaoId&&x.ativo!==false)||(b.oferta===true?c.botoes.find(x=>x.ativo!==false):null)):c.botoes.find(x=>x.id===b.plano&&x.ativo!==false&&x.tipo==="pix");
    if(!plano||oferta&&!cfgOferta?.ativa)throw falha("Plano não disponível.",404);
    const valorBase=oferta?Math.max(1,Math.round(plano.centavos*(100-cfgOferta.desconto)/100)):plano.centavos,extras=oferta||mimo?[]:bumpsSelecionados(c,b.bumps),ap=aplicarBumps(plano,valorBase,extras),centavos=ap.centavos;plano=ap.plano;
    if(!Number.isSafeInteger(centavos)||centavos<100||centavos>10000000)throw falha("O valor desta cobrança deve ficar entre R$ 1,00 e R$ 100.000,00.");
    let p=pPed?await pPed:await this.store.pedirPorChave(page.id,b.requestId);
    if(p&&(p.visitante!==b.visitante||p.plano_id!==plano.id||p.centavos!==centavos||p.desconto!==oferta||p.integracao_id!==r.id))throw falha("O plano ou os dados mudaram. Recarregue a página antes de gerar outro Pix.",409);
    if(p&&(p.transaction_id||p.status==="paid"))return this.dto(p);
    const cliente=validarCliente(b.cliente||{});
    if(!p){const agora=new Date().toISOString();p={id:randomUUID(),usuario_id:page.usuario_id,integracao_id:r.id,pagina_id:page.id,request_id:b.requestId,visitante:b.visitante,plano_id:plano.id,titulo:plano.titulo,centavos,original_centavos:plano.centavos,desconto:oferta,ambiente:r.ambiente,status:"creating",transaction_id:null,codigo:null,acesso_hash:"",criado_em:agora,atualizado_em:agora,pago_em:null};p.acesso_hash=digest(await this.tokenPedido(p));if(!await this.store.inserirPedido(p))return this.criarNaPagina(page,b,origin);}
    const d=await this.credenciais(r),base=String(origin||"").replace(/\/$/,"");
    try{
      const j=await this.makeSavage(d.chave,d.segredo).criar({centavos,descricao:plano.titulo,cliente,idem:p.id,tracking:base?{landingPageUrl:base+"/bio/"+page.slug,checkoutUrl:base+"/bio/"+page.slug}:undefined});
      const codigo=String(j.pixCode||j.pixCopyPaste||"").slice(0,4096),live=liveViewSeguro(j.liveViewPixelUrl);
      if(!j.id||!codigo.startsWith("000201"))throw falha("A SavagePay não retornou um código Pix válido.",502);
      const agoraIso=new Date().toISOString(),patch={transaction_id:String(j.id).slice(0,200),codigo,status:"waiting",provider_state:live?JSON.stringify({live}):null,atualizado_em:agoraIso};
      await Promise.all([this.store.atualizarPedido(p.id,patch),this.log(r,{origem:"api",tipo:"cobranca-criada",nome:"Cobrança criada",referencia:String(j.id),resposta:200,verificacao:"API SavagePay",duracao_ms:0})]);
      return this.dto({...p,...patch});
    }catch(e){await this.store.atualizarPedido(p.id,{status:"error",atualizado_em:new Date().toISOString()});throw e;}
  }
  async consultarPedido(p,r){
    if(r?.provedor!=="savagepay")return super.consultarPedido(p,r);
    if(p.status==="paid"||!p.transaction_id)return p;
    const d=await this.credenciais(r),j=await this.makeSavage(d.chave,d.segredo).consultar(p.transaction_id);
    if(j.id!==p.transaction_id||j.amountCents!==p.centavos)throw falha("A confirmação da SavagePay não corresponde ao valor desta cobrança.",409);
    const patch={atualizado_em:new Date().toISOString()};
    if(j.status==="PAID"){patch.status="paid";patch.pago_em=patch.atualizado_em;await this.store.confirmarPedido(p.id,patch);}
    else if(["EXPIRED","CANCELLED"].includes(j.status)){patch.status="error";await this.store.atualizarPedido(p.id,patch);}
    else{if(typeof j.pixCode==="string"&&j.pixCode)patch.codigo=j.pixCode.slice(0,4096);await this.store.atualizarPedido(p.id,patch);}
    return this.store.pedido(p.id);
  }
  async webhookSavage(id,token,body){
    const inicio=Date.now(),r=uuid(id)?await this.store.integracao(id):null;
    if(!r||r.provedor!=="savagepay")throw falha("Destino não encontrado.",404);
    const cred=await this.credenciais(r);if(!igual(token,cred.webhook))throw falha("Destino não autorizado.",401);
    const e=classificarEventoSavage(body);let verificacao="Informativo",resposta=200;
    try{
      if(e.tipo==="pix-pago"){
        if(!e.referencia)throw falha("Evento sem referência de cobrança.",400);
        const p=await this.store.pedidoTransacao(r.id,e.referencia);
        if(p){await this.consultarPedido(p,r);verificacao=(await this.store.pedido(p.id)).status==="paid"?"Confirmado por consulta":"Aguardando confirmação";}
        else{
          const j=await this.makeSavage(cred.chave,cred.segredo).consultar(e.referencia);
          if(j.status==="PAID"&&j.id===e.referencia&&Number.isSafeInteger(j.amountCents)&&j.amountCents>=100&&j.amountCents<=10000000){const agora=new Date().toISOString();await this.store.inserirPedido({id:randomUUID(),usuario_id:r.usuario_id,integracao_id:r.id,pagina_id:null,request_id:null,visitante:null,plano_id:null,titulo:"Cobrança externa · SavagePay",centavos:j.amountCents,original_centavos:j.amountCents,desconto:false,ambiente:r.ambiente,status:"paid",transaction_id:e.referencia,codigo:null,acesso_hash:randomBytes(32).toString("hex"),criado_em:agora,atualizado_em:agora,pago_em:agora});verificacao="Confirmado por consulta";}
          else verificacao="Aguardando confirmação";
        }
      }
    }catch(err){resposta=err.status===404?200:err.status||503;verificacao=err.status===404?"Referência não localizada nesta conta":"Falha na consulta";if(resposta!==200){await this.log(r,{origem:"webhook",...e,resposta,verificacao,duracao_ms:Date.now()-inicio});throw err;}}
    await this.log(r,{origem:"webhook",...e,resposta,verificacao,duracao_ms:Date.now()-inicio});return{ok:true};
  }
}
