import {normalizarLinks} from "./bio-redirect-links.mjs";
import {segundosPreviaX} from '../public/js/bio-x-config.mjs';
import {normalizarPagamento,pagamentoDoPlano} from '../public/js/bio-plan-payment.mjs';
import {moedaCheckout,temaCheckout} from '../public/js/bio-checkout-view.mjs';
import {normalizarBoasVindas} from "../public/js/bio-welcome.mjs";
import {normalizarAvaliacoes} from "../public/js/bio-reviews.mjs";
import {modeloBioPriv,COR_PRIV} from "../public/js/bio-model.mjs";
import {normalizarCrescimento} from "../public/js/bio-growth-config.mjs";
import path from "node:path";
import {randomUUID,createHash} from "node:crypto";
// Código neutro dos links /r/ (sem o @ do dono). Fixo para cada página: o mesmo id sempre gera o mesmo código.
export const codigoRedir=id=>"r"+BigInt("0x"+createHash("sha256").update("hydra-redir|"+id).digest("hex").slice(0,16)).toString(36).padStart(13,"0").slice(0,9);
import {lerJSON,gravarJSON,slug} from "./util.mjs";
import {tabelaAusente} from "./supabase.mjs";
import {gerarPix} from "../public/js/pix-code.mjs";
const falha=(m,s=400)=>Object.assign(Error(m),{status:s});
// Tabela ausente é migração; qualquer outro erro é a nuvem que não respondeu. A mensagem muda para a pessoa saber o que fazer.
const erroNuvem=(e,acao,arquivo,migracao)=>tabelaAusente(e)
  ? `Para ${acao} suas páginas, aplique a migração ${migracao} (supabase/${arquivo}) no Supabase.`
  : 'A nuvem não respondeu agora. Tente novamente em instantes — nada foi apagado.';
const texto=(v,n)=>String(v || "").trim().slice(0,n);
// Nome curto do link criado pelo Criador a partir do próprio destino (vira o endereço /r/).
const nomeDoDestino=(destino)=>{
  try{
    const u=new URL(destino),limpar=s=>String(s||"").replace(/[^0-9a-zA-Z]+/g," ").trim();
    const nome=limpar([u.hostname.replace(/^www\./,""),...u.pathname.split("/").filter(Boolean)].slice(0,2).join(" ")).slice(0,50);
    return nome.length>=2?nome:"link do story";
  }catch{return "link do story";}
};
const pos=(v,min,max,d)=>{const n=Number(v);return Number.isFinite(n)?Math.min(max,Math.max(min,Math.round(n*10)/10)):d;};
const cor=(v,p)=>/^#[0-9a-f]{6}$/i.test(v || "")?v:p;
export function urlBio(v,{imagem=false}={}){const s=String(v || "").trim();if(s.length>(imagem?500000:2000))throw falha("Imagem ou link muito grande. Use uma imagem menor.");if(!s)return "";if(imagem && /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(s))return s;try{const u=new URL(s);if(u.protocol==="https:" && !u.username && !u.password)return u.href;}catch{}throw falha(imagem?"Use uma imagem enviada pela plataforma ou um endereço HTTPS.":"Use um link HTTPS válido, sem usuário ou senha.");}
export function validarBio(v={}){
  const crescimento=normalizarCrescimento(v);
  const id=/^[a-z0-9-]{3,64}$/.test(v.id || "")?v.id:randomUUID();
  const handle=texto(v.usuario,40).replace(/^@/,"").replace(/[^a-zA-Z0-9._]/g,"");
  const endereco=slug(v.slug || handle || "minha-bio").slice(0,60);if(endereco.length<3)throw falha("Escolha um endereço de pelo menos 3 caracteres para sua bio.");
  const botoes=(Array.isArray(v.botoes)?v.botoes:[]).slice(0,20).map((b,i)=>({id:/^[a-z0-9-]{3,64}$/.test(b.id || "")?b.id:randomUUID(),titulo:texto(b.titulo,80)||`Botão ${i+1}`,subtitulo:texto(b.subtitulo,160),rotulo:texto(b.rotulo,50)||(b.tipo==="pix"?"Pagar com Pix":"Assinar agora"),tipo:b.tipo==="pix"?"pix":"link",url:urlBio(b.url),centavos:Number.isInteger(b.centavos)?b.centavos:0,moeda:b.tipo==='pix'?'BRL':moedaCheckout(b.moeda),ativo:b.ativo!==false,...(b.tipo!=="pix"&&b.cobranca==="revolut"&&moedaCheckout(b.moeda)!=="BRL"?{cobranca:"revolut",ambienteCobranca:b.ambienteCobranca==="sandbox"?"sandbox":"producao"}:{}),grupo:b.grupo==="extra"?"extra":"plano",...(b.pagamento?{pagamento:normalizarPagamento(b.pagamento)}:{})}));
  const pix={chave:texto(v.pix?.chave,77),nome:texto(v.pix?.nome,70),cidade:texto(v.pix?.cidade,40)};
  const previas=(Array.isArray(v.previas)?v.previas:[]).slice(0,8).map(p=>({id:/^[a-z0-9-]{3,64}$/.test(p.id||"")?p.id:randomUUID(),url:/^\/bio-midia\/[0-9a-f-]{36}\.(jpg|png|webm|mp4)$/.test(p.url||"")?p.url:urlBio(p.url),tipo:p.tipo==="video"?"video":"imagem",curtidas:texto(p.curtidas,8),ofuscacao:Math.max(0,Math.min(100,Math.round(Number(p.ofuscacao)||0))),processada:p.processada===true}));if(previas.some(p=>!p.url||!p.processada))throw falha("Prepare as previas antes de salvar.");
  const sociais=Object.fromEntries(["instagram","x","tiktok","telegram"].map(k=>{const valor=texto(v.sociais?.[k],2000);return [k,valor?urlBio(valor):""];}));
  const promocao={ativo:v.promocao?.ativo!==false,mensagem:texto(v.promocao?.mensagem,180)||"Gravo um vídeo exclusivo chamando seu nome"};
  const traducoes=Object.fromEntries(["es","en"].map(l=>[l,{descricao:texto(v.traducoes?.[l]?.descricao,800),promocao:texto(v.traducoes?.[l]?.promocao,180),botoes:Object.fromEntries(botoes.map(b=>[b.id,texto(v.traducoes?.[l]?.botoes?.[b.id],80)]))}]));
  const r={boasVindas:normalizarBoasVindas(v.boasVindas),avaliacoes:normalizarAvaliacoes(v.avaliacoes),promocao,traducoes,sociais,previas,id,slug:endereco,nome:texto(v.nome,80)||handle||"Minha página",usuario:handle,descricao:texto(v.descricao,800),avatar:urlBio(v.avatar,{imagem:true}),capa:urlBio(v.capa,{imagem:true}),capaX:pos(v.capaX,0,100,50),capaY:pos(v.capaY,0,100,50),capaZoom:pos(v.capaZoom,100,300,100),avatarX:pos(v.avatarX,0,100,50),avatarY:pos(v.avatarY,0,100,50),avatarZoom:pos(v.avatarZoom,100,300,100),modelo:v.modelo==="links"?"links":"priv",chamada:texto(v.chamada,100)||"Assinaturas",chamadaExtras:texto(v.chamadaExtras,100)||"Packs e extras",marca:v.marca==="privacy"?"privacy":"hydra",entrada:{ativa:v.entrada?.ativa===true,segundos:[5,10,15].includes(Number(v.entrada?.segundos))?Number(v.entrada.segundos):5,titulo:texto(v.entrada?.titulo,60)||"Preparando seu acesso exclusivo",texto:texto(v.entrada?.texto,160)||"Só um instante, estamos organizando tudo para você.",pular:v.entrada?.pular===true},mimo:{ativo:v.mimo?.ativo===true,titulo:texto(v.mimo?.titulo,60)||"Deixe um mimo",texto:texto(v.mimo?.texto,200)||"Quer me agradecer? Mande uma mensagem ou grave um áudio para mim.",minimo:Number.isInteger(v.mimo?.minimo)&&v.mimo.minimo>=100&&v.mimo.minimo<=1000000?v.mimo.minimo:499,audio:v.mimo?.audio!==false},destaqueTitulo:texto(v.destaqueTitulo,60)||"Seu acesso",destaqueEnfase:texto(v.destaqueEnfase,60)||"exclusivo.",destaqueTexto:texto(v.destaqueTexto,180)||"Vem acompanhar meus conteúdos de perto. Te espero por aqui!",cor:cor(v.cor,COR_PRIV),fundo:cor(v.fundo,"#000000"),texto:cor(v.texto,"#f5f5f5"),arredondado:v.arredondado!==false,tema:v.tema==="claro"?"claro":"escuro",protecao:v.protecao!==false,botoes,pix};
  Object.assign(r,crescimento);r.checkoutTema=temaCheckout(v.checkoutTema);
  r.modelo=v.modelo==="links"?"links":v.modelo==="x"?"x":"priv";
  const xa=v.x||{};
  r.x={ativo:r.modelo==="x"||xa.ativo===true,titulo:texto(textoPadraoX(xa.titulo),140)||"Atenção: este perfil pode incluir conteúdo sensível",texto:texto(textoPadraoX(xa.texto),300)||"Você está vendo este aviso porque as publicações podem conter imagens ou linguagem sensível. Deseja continuar e ver o perfil?",botao:texto(textoPadraoX(xa.botao),60)||"Sim, ver perfil",nivel:["sensitive","adult","explicit"].includes(xa.nivel)?xa.nivel:"sensitive",posicao:xa.posicao==="perfil"?"perfil":"antes",seguidores:texto(xa.seguidores,14),seguindo:texto(xa.seguindo,14),posts:texto(xa.posts,14),entrou:texto(xa.entrou,40),local:texto(xa.local,40),link:texto(xa.link,60),legenda:texto(xa.legenda,280),fixado:texto(xa.fixado,280),botaoSeguir:texto(xa.botaoSeguir,24),bloquearMidia:xa.bloquearMidia!==false,previaSegundos:segundosPreviaX(xa.previaSegundos),abas:Object.fromEntries(["posts","respostas","reposts","midias"].map(k=>[k,xa.abas?.[k]!==false]))};
  r.pagamento={provedor:v.pagamento?.provedor==='nxgate'?'nxgate':'estatico',gateway:v.pagamento?.gateway==='savagepay'?'savagepay':'nxgate',ambiente:v.pagamento?.ambiente==='sandbox'?'sandbox':'producao'};
  // Pix automático escolhido nos Ajustes vale para todos os botões que ainda não têm link próprio.
  if(r.pagamento.provedor==='nxgate')for(const b of r.botoes)if(b.tipo==='link'&&!b.url&&!b.pagamento&&!b.cobranca)b.tipo='pix';
  if(new Set(botoes.map(b=>b.id)).size!==botoes.length)throw falha("Cada botão precisa ter um identificador diferente.");
  if(JSON.stringify(r).length>1_100_000)throw falha("As imagens da bio ficaram grandes demais. Envie arquivos menores.");return r;
}
export function validarPublicacaoBio(config){
  if(config.brinde?.ativo && (!config.brinde.whatsapp&&!config.brinde.telegram || config.brinde.entrega==="link"&&!config.brinde.link))throw falha("Configure o canal e o link da entrega do brinde, ou escolha atendimento personalizado.");
  if(config.saida?.ativa){const b=config.botoes.find(b=>b.id===config.saida.botaoId&&b.ativo)||config.botoes.find(b=>b.ativo);if(!b?.centavos)throw falha("Defina o preço do plano da oferta de saída.");if(b.moeda&&b.moeda!=='BRL')throw falha('A oferta de saída com Pix precisa usar um plano em reais. Escolha outro plano ou desative esta oferta.');if(pagamentoDoPlano(config,b).provedor!=='nxgate')gerarPix({...config.pix,centavos:b.centavos});else if(Math.round(b.centavos*(100-config.saida.desconto)/100)<100)throw falha('O Pix NxGate com desconto precisa ter pelo menos R$ 1,00.');}
  const ativos=config.botoes.filter(b=>b.ativo);if(!ativos.length)throw falha("Adicione pelo menos um botão ativo.");
  for(const b of ativos){if(b.cobranca==="revolut"){if(!Number.isInteger(b.centavos)||b.centavos<100||b.centavos>10000000)throw falha(`O plano “${b.titulo}” cobra pela Revolut: use um valor entre 1,00 e 100.000,00.`);}else if(b.tipo==="link"&&!b.url)throw falha(`Preencha o link do botão “${b.titulo}”.`);if(b.tipo==="pix"){if(pagamentoDoPlano(config,b).provedor!=='nxgate')gerarPix({...config.pix,centavos:b.centavos});else if(b.centavos<100||b.centavos>10000000)throw falha('Planos Pix NxGate precisam ter valor entre R$ 1,00 e R$ 100.000,00.');}}
  return config;
}
const filas=new Map(),travas=new Map();
// A bio não precisa (nem deve) receber os destinos do redirecionador.
const semRedirecionadores=config=>{if(!config)return null;const {redirecionadores,...resto}=config;return resto;};
export class BioPriv {
  constructor(estudio,manager,owner,pagina=null){this.pagina=/^[a-z0-9-]{3,64}$/.test(pagina||'')?pagina:null;this.e=estudio;this.m=manager;this.owner=owner;this.file=path.join(estudio.p.dados,"bio-priv.json");this.publicas=path.join(manager.base.dados,"bio-paginas.json");}
  async perfilInstagram(){
    const cfg=await this.e.config();
    let a=cfg.contas?.find(c=>c._id===this.e.scopeContext?.accountId)||cfg.contas?.find(c=>c.platform==="instagram")||{};
    if(a.platform && a.platform!=="instagram")return {};
    if(cfg.chave && a._id && !a.profilePicture){try{a=(await this.e.cliente(cfg).contas()).find(c=>c._id===a._id && c.platform==="instagram")||a;}catch{}}
    return a;
  }
  // Os rascunhos ficam na conta da pessoa (nuvem), sem depender de nenhuma rede conectada. Toda escrita é serializada por pessoa
  // e relê o que está salvo antes de gravar, para que uma página nunca apague as outras.
  normalizarStore(s){
    if(s&&Array.isArray(s.paginas)&&s.paginas.length)return s;
    if(s&&s.rascunho)return {paginas:[{rascunho:s.rascunho,publicada:s.publicada||null}],atual:s.rascunho.id};
    return null;
  }
  async travar(fn){
    const k=String(this.owner),anterior=travas.get(k)||Promise.resolve(),run=anterior.catch(()=>{}).then(fn);
    travas.set(k,run.catch(()=>{}));if(travas.size>3000)travas.delete(travas.keys().next().value);
    return run;
  }
  async lerStore(){
    if(this.m.cloud&&this.m.db){
      let erro=null,data=null;
      try{const r=await this.m.db.from("estudio_bio_rascunhos").select("dados").eq("usuario_id",this.owner).maybeSingle();erro=r.error;data=r.data;}catch(e){erro=e||true;}
      if(!erro){if(data?.dados)return data.dados;const legado=await lerJSON(this.file,null);if(legado)return legado;return this.recuperarPublicadas();}
      if(!this.e.scopeContext)throw falha(erroNuvem(erro,"guardar","migracao-019-bio-rascunhos.sql","019"),503);
    }
    return lerJSON(this.file,null);
  }
  // Se o rascunho sumiu (versões antigas guardavam em arquivo temporário), as páginas já publicadas voltam como rascunho.
  async recuperarPublicadas(){
    try{
      const {data}=await this.m.db.from("estudio_bio_paginas").select("config,slug,ativa,atualizado_em").eq("usuario_id",this.owner).order("atualizado_em",{ascending:true});
      const paginas=(data||[]).filter(r=>r.config?.id).map(r=>({rascunho:r.config,publicada:r.ativa?{slug:r.slug,em:r.atualizado_em}:null}));
      for(const p of paginas){const {redirecionadores,...r}=p.rascunho;if(redirecionadores){p.rascunho=r;p.redirecionadores=redirecionadores;}}
      return paginas.length?{paginas,atual:paginas[0].rascunho.id}:null;
    }catch{return null;}
  }
  async salvarStore(s){
    if(this.m.cloud){
      if(!this.m.db)throw falha('O armazenamento na nuvem não está configurado. Avise o administrador para conferir o Supabase.',503);
      let erro=null;
      try{const r=await this.m.db.from("estudio_bio_rascunhos").upsert({usuario_id:this.owner,dados:s,atualizado_em:new Date().toISOString()},{onConflict:"usuario_id"});erro=r.error;}catch(e){erro=e||true;}
      // Na nuvem o arquivo local é uma pasta temporária: gravar ali daria “salvo” e a página sumiria no próximo acesso.
      if(erro)throw falha(erroNuvem(erro,"salvar","migracao-019-bio-rascunhos.sql","019"),503);
      return;
    }
    await gravarJSON(this.file,s);
  }
  async inicial(slug){const marca=await this.e.marca(),a=await this.perfilInstagram();return {rascunho:validarBio(modeloBioPriv({nome:a.displayName||marca.nome,usuario:a.username||marca.usuario,descricao:a.biography||marca.nicho,avatar:a.profilePicture||marca.foto||"",slug:slug||a.username||marca.usuario})),publicada:null};}
  async iniciarStore(){const p=await this.inicial(),novo={paginas:[p],atual:p.rascunho.id};await this.salvarStore(novo);return novo;}
  async carregar(){
    const s=this.normalizarStore(await this.lerStore());if(s)return s;
    return this.travar(async()=>this.normalizarStore(await this.lerStore())||await this.iniciarStore());
  }
  async config(){
    const s=await this.carregar(),alvo=this.pagina||s.atual,salvo=s.paginas.find(p=>p.rascunho.id===alvo)||s.paginas[0];
    if(!salvo.rascunho.brinde||!salvo.rascunho.transicao)Object.assign(salvo.rascunho,normalizarCrescimento(salvo.rascunho));
    if(!salvo.rascunho.modelo && !salvo.rascunho.botoes?.length)salvo.rascunho=validarBio(modeloBioPriv(salvo.rascunho));
    if(!salvo.rascunho.avatar){const a=await this.perfilInstagram();if(a.profilePicture)salvo.rascunho.avatar=urlBio(a.profilePicture,{imagem:true});}
    return salvo;
  }
  async gravarPagina(cfg){
    return this.travar(async()=>{
      const s=this.normalizarStore(await this.lerStore())||{paginas:[],atual:cfg.rascunho.id},i=s.paginas.findIndex(p=>p.rascunho.id===cfg.rascunho.id);
      // Os links do redirecionador só mudam por salvarRedirecionadores: um salvamento do editor não os apaga.
      if(i>=0){if(s.paginas[i].redirecionadores)cfg.redirecionadores=s.paginas[i].redirecionadores;else delete cfg.redirecionadores;s.paginas[i]=cfg;}else s.paginas.push(cfg);
      await this.salvarStore(s);return cfg;
    });
  }
  async lista(){const s=await this.carregar();return s.paginas.map(p=>({id:p.rascunho.id,nome:p.rascunho.nome,slug:p.rascunho.slug,publicada:!!p.publicada}));}
  async criar({duplicarDe}={}){
    return this.travar(async()=>{
      const s=this.normalizarStore(await this.lerStore())||await this.iniciarStore(),usados=new Set(s.paginas.map(p=>p.rascunho.slug)),origem=duplicarDe?s.paginas.find(p=>p.rascunho.id===duplicarDe):null;
      if(duplicarDe&&!origem)throw falha("Página não encontrada.",404);
      const base=(origem?origem.rascunho.slug:(await this.inicial()).rascunho.slug).replace(/-\d+$/,"").slice(0,54);let n=2;while(usados.has(base+"-"+n))n++;
      const slug=base+"-"+n,pagina=origem?{rascunho:validarBio({...structuredClone(origem.rascunho),id:undefined,slug,nome:(origem.rascunho.nome||"Página")}),publicada:null}:await this.inicial(slug);
      s.paginas.push(pagina);s.atual=pagina.rascunho.id;await this.salvarStore(s);return pagina;
    });
  }
  async remover(id){
    const s0=await this.carregar(),p=s0.paginas.find(p=>p.rascunho.id===id);if(!p)throw falha("Página não encontrada.",404);
    if(s0.paginas.length<2)throw falha("Mantenha ao menos uma página.",409);
    if(p.publicada)await new BioPriv(this.e,this.m,this.owner,id).despublicar();
    return this.travar(async()=>{
      const novo=this.normalizarStore(await this.lerStore())||s0;novo.paginas=novo.paginas.filter(x=>x.rascunho.id!==id);
      if(!novo.paginas.length)throw falha("Mantenha ao menos uma página.",409);
      if(novo.atual===id)novo.atual=novo.paginas[0].rascunho.id;await this.salvarStore(novo);return novo.paginas[0];
    });
  }
  async banco(q){
    if(!this.m.db)throw falha("Configure o Supabase do servidor.",503);
    let data,error;
    try{({data,error}=await q);}catch(e){error=e||true;}
    if(error){
      if(error.code==="23505")throw falha("Esse endereço de bio já está em uso. Escolha outro.",409);
      if(tabelaAusente(error))throw falha("Não foi possível salvar a bio na nuvem. Aplique supabase/migracao-006-bio-priv.sql no projeto do Estúdio.",503);
      throw falha("A nuvem não respondeu ao gravar a página. Tente novamente em instantes.",503);
    }
    return data;
  }
  async salvar(v){const cfg=await this.config();cfg.rascunho=validarBio({...v,id:cfg.rascunho.id});await this.gravarPagina(cfg);return cfg;}
  async importarInstagram(){const cfg=await this.config(),c=await this.e.config(),marca=await this.e.marca();let a=c.contas?.find(a=>a._id===this.e.scopeContext?.accountId)||c.contas?.[0]||{};
    if(c.chave){const atuais=await this.e.cliente(c).contas();a=atuais.find(x=>x._id===a._id)||a;}
    return this.salvar({...cfg.rascunho,nome:a.displayName||marca.nome||a.username,usuario:a.username||marca.usuario,descricao:a.biography||marca.nicho||cfg.rascunho.descricao,avatar:a.profilePicture||marca.foto||cfg.rascunho.avatar});}
  async local(fn){const run=(filas.get(this.publicas)||Promise.resolve()).catch(()=>{}).then(async()=>{const d=await lerJSON(this.publicas,[]);const r=await fn(d);await gravarJSON(this.publicas,d);return r;});filas.set(this.publicas,run);try{return await run;}finally{if(filas.get(this.publicas)===run)filas.delete(this.publicas);}}
  async publicar(){const cfg=await this.config(),config=validarPublicacaoBio(validarBio(cfg.rascunho)),sc=this.e.scopeContext;
    const row={id:config.id,usuario_id:this.owner,integracao_id:sc?.integracao||null,conta_id:sc?.accountId||"local",slug:config.slug,config:{...config,codigoRedir:codigoRedir(config.id),...(cfg.redirecionadores?.length?{redirecionadores:cfg.redirecionadores}:{})},ativa:true,atualizado_em:new Date().toISOString()};
    if(this.m.cloud){const existente=await this.banco(this.m.db.from("estudio_bio_paginas").select("id,usuario_id").eq("id",row.id).maybeSingle());if(existente && existente.usuario_id!==this.owner)throw falha("Página não encontrada nesta conta.",404);await this.banco(this.m.db.from("estudio_bio_paginas").upsert(row,{onConflict:"id"}));}
    else await this.local(d=>{if(d.some(r=>r.slug===row.slug&&r.id!==row.id))throw falha("Esse endereço de bio já está em uso.",409);const i=d.findIndex(r=>r.id===row.id);if(i>=0&&d[i].usuario_id!==this.owner)throw falha("Página não encontrada nesta conta.",404);if(i>=0)d[i]=row;else d.push(row);});
    cfg.publicada={slug:row.slug,em:row.atualizado_em};await this.gravarPagina(cfg);return cfg;
  }
  // O link cloakado do Criador precisa do /r/ no ar, não da bio pronta. Quando a página
  // não pode ser publicada (Pix sem chave, botão faltando), publica só o redirecionador,
  // sem mexer no rascunho que o dono está montando.
  async publicarSoRedirecionador(){
    const cfg=await this.config(),r=cfg.rascunho,links=Array.isArray(cfg.redirecionadores)?cfg.redirecionadores:[];
    const destino=links.find(l=>l.ativo!==false)?.destino||"https://example.com";
    const config=validarPublicacaoBio(validarBio({id:r.id,slug:r.slug,nome:r.nome||"Minha página",usuario:r.usuario||"",descricao:r.descricao||"",avatar:r.avatar||"",cor:r.cor,botoes:[{titulo:"Meu link",tipo:"link",url:destino,ativo:true}]}));
    const sc=this.e.scopeContext,agora=new Date().toISOString();
    const row={id:config.id,usuario_id:this.owner,integracao_id:sc?.integracao||null,conta_id:sc?.accountId||"local",slug:config.slug,config:{...config,codigoRedir:codigoRedir(config.id),...(links.length?{redirecionadores:links}:{})},ativa:true,atualizado_em:agora};
    if(this.m.cloud){const existente=await this.banco(this.m.db.from("estudio_bio_paginas").select("id,usuario_id").eq("id",row.id).maybeSingle());if(existente&&existente.usuario_id!==this.owner)throw falha("Página não encontrada nesta conta.",404);await this.banco(this.m.db.from("estudio_bio_paginas").upsert(row,{onConflict:"id"}));}
    else await this.local(d=>{const i=d.findIndex(x=>x.id===row.id);if(i>=0&&d[i].usuario_id!==this.owner)throw falha("Página não encontrada nesta conta.",404);if(i>=0)d[i]=row;else d.push(row);});
    cfg.publicada={slug:row.slug,em:agora};await this.gravarPagina(cfg);return cfg;
  }
  async salvarRedirecionadores(lista){
    const links=normalizarLinks(lista),id=(await this.config()).rascunho.id;
    if(links.some(l=>[l.foto,l.video,l.poster].some(u=>u.startsWith("/r/_m/")&&!u.startsWith("/r/_m/"+this.owner+"/"))))throw falha("Envie o arquivo pela sua própria conta.");
    return this.travar(async()=>{
      const s=this.normalizarStore(await this.lerStore()),p=s?.paginas.find(p=>p.rascunho.id===id);if(!p)throw falha("Página não encontrada.",404);
      if(p.publicada)await this.espelharRedirecionadores(id,links);
      p.redirecionadores=links;await this.salvarStore(s);return p;
    });
  }
  // Criador com cloaker: o destino entra sozinho no redirecionador, já com o cloaker ligado,
  // em vez de parar o lote pedindo para o dono salvar o link na mão.
  async garantirLinkRedirecionador(destino){
    const normal=u=>String(u||"").trim().replace(/#.*$/,"").replace(/\/+$/,"").toLowerCase();
    const alvo=normal(destino);
    if(!alvo)throw falha("Informe o link do Story antes de usar o cloaker.",400);
    const id=(await this.config()).rascunho.id;
    return this.travar(async()=>{
      const s=this.normalizarStore(await this.lerStore()),p=s?.paginas.find(p=>p.rascunho.id===id);
      if(!p)throw falha("Página não encontrada.",404);
      const atuais=normalizarLinks(p.redirecionadores||[]);
      const achado=atuais.find(l=>l.ativo!==false&&normal(l.destino)===alvo);
      if(achado)return {link:achado,criado:false};
      const lista=normalizarLinks([...atuais,{nome:nomeDoDestino(destino),destino,ativo:true,cloaker:{ativo:true}}]);
      if(p.publicada)await this.espelharRedirecionadores(id,lista);
      p.redirecionadores=lista;await this.salvarStore(s);
      return {link:lista.find(l=>normal(l.destino)===alvo)||lista[lista.length-1],criado:true};
    });
  }
  // A página pública lê só a linha publicada, então os links vão para ela na hora, sem publicar o rascunho.
  async espelharRedirecionadores(id,links){
    if(this.m.cloud){
      const linha=await this.banco(this.m.db.from("estudio_bio_paginas").select("config").eq("id",id).eq("usuario_id",this.owner).maybeSingle());
      if(linha)await this.banco(this.m.db.from("estudio_bio_paginas").update({config:{...linha.config,redirecionadores:links,codigoRedir:codigoRedir(id)}}).eq("id",id).eq("usuario_id",this.owner));
    }else await this.local(d=>{const r=d.find(r=>r.id===id&&r.usuario_id===this.owner);if(r)r.config={...r.config,redirecionadores:links,codigoRedir:codigoRedir(id)};});
  }
  static async redirecionadoresPublicos(manager,endereco){
    if(!/^[a-z0-9-]{3,60}$/.test(endereco))return null;let r;
    // Primeiro o código neutro (r + 9 letras/números); depois o endereço da bio, para os links antigos continuarem abrindo.
    const porCodigo=/^r[a-z0-9]{9}$/.test(endereco);
    if(manager.cloud){const buscar=async(campo)=>{const {data,error}=await manager.db.from("estudio_bio_paginas").select("id,atualizado_em,nome:config->>nome,usuario:config->>usuario,redirecionadores:config->redirecionadores").eq(campo,endereco).eq("ativa",true).maybeSingle();if(error)throw falha("Página temporariamente indisponível.",503);return data;};r=(porCodigo&&await buscar("config->>codigoRedir"))||await buscar("slug");}
    else{const todas=await lerJSON(path.join(manager.base.dados,"bio-paginas.json"),[]),l=(porCodigo&&todas.find(r=>r.config?.codigoRedir===endereco&&r.ativa))||todas.find(r=>r.slug===endereco&&r.ativa);r=l&&{id:l.id,atualizado_em:l.atualizado_em,nome:l.config.nome,usuario:l.config.usuario,redirecionadores:l.config.redirecionadores};}
    return r?{id:r.id,em:r.atualizado_em,nome:r.nome||"",usuario:r.usuario||"",links:Array.isArray(r.redirecionadores)?r.redirecionadores:[]}:null;
  }
  static async avatarPublico(manager,id){
    if(manager.cloud){const {data,error}=await manager.db.from("estudio_bio_paginas").select("avatar:config->>avatar").eq("id",id).maybeSingle();if(error)throw falha("Página temporariamente indisponível.",503);return data?.avatar||"";}
    return (await lerJSON(path.join(manager.base.dados,"bio-paginas.json"),[])).find(r=>r.id===id)?.config.avatar||"";
  }
  async despublicar(){const cfg=await this.config();if(this.m.cloud)await this.banco(this.m.db.from("estudio_bio_paginas").update({ativa:false}).eq("id",cfg.rascunho.id).eq("usuario_id",this.owner));else await this.local(d=>{const r=d.find(r=>r.id===cfg.rascunho.id&&r.usuario_id===this.owner);if(r)r.ativa=false;});cfg.publicada=null;await this.gravarPagina(cfg);return cfg;}
  static async publicada(manager,endereco){if(!/^[a-z0-9-]{3,60}$/.test(endereco))return null;if(manager.cloud){const {data,error}=await manager.db.from("estudio_bio_paginas").select("config").eq("slug",endereco).eq("ativa",true).maybeSingle();if(error)throw falha("Página temporariamente indisponível.",503);return semRedirecionadores(data?.config);}return semRedirecionadores((await lerJSON(path.join(manager.base.dados,"bio-paginas.json"),[])).find(r=>r.slug===endereco&&r.ativa)?.config);}
}
import {textoPadraoX} from '../public/js/bio-x-texts.mjs';
