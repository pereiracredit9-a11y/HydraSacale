import {funilBio,funilBioAgregado,pedidosCheckout} from "./bio-funnel.mjs";
import {agregarEventos,resumoEntradaSaida} from "./bio-painel-agregado.mjs";
import {BioRegions} from "./bio-regions.mjs";
import {randomUUID,createHash} from "node:crypto";
import path from "node:path";
import {lerJSON,gravarJSON,lerTudo} from "./util.mjs";
import {tabelaAusente} from "./supabase.mjs";
import {gerarPix} from "../public/js/pix-code.mjs";
const falha=(m,s=400)=>Object.assign(Error(m),{status:s});
const texto=(v,n)=>String(v||"").trim().slice(0,n);
const uuid=v=>/^[0-9a-f-]{36}$/i.test(v||"");
const filas=new Map();
const memoPaginas=new Map();
// Cache de 10 s: eventos, leads e Pix chegam em sequência e não precisam reler a página do banco a cada chamada.
export async function paginaPublica(manager,slug){
  if(!/^[a-z0-9-]{3,60}$/.test(slug))throw falha("Página não encontrada.",404);
  const chave=(manager.cloud?"n:":"l:")+slug,hit=memoPaginas.get(chave);if(hit&&Date.now()-hit.t<10000&&hit.m===manager)return hit.row;
  const row=await paginaPublicaSemCache(manager,slug);memoPaginas.set(chave,{t:Date.now(),row,m:manager});if(memoPaginas.size>300)memoPaginas.delete(memoPaginas.keys().next().value);return row;
}
export function limparPaginasPublicas(){memoPaginas.clear();}
async function paginaPublicaSemCache(manager,slug){
  let row;if(manager.cloud){const {data,error}=await manager.db.from("estudio_bio_paginas").select("*").eq("slug",slug).eq("ativa",true).maybeSingle();if(error)throw falha("Página indisponível.",503);row=data;}else row=(await lerJSON(path.join(manager.base.dados,"bio-paginas.json"),[])).find(r=>r.slug===slug&&r.ativa);
  if(!row)throw falha("Página não encontrada.",404);return row;
}
// Janela do painel de clientes/mapa de calor, no horário de Brasília.
export const PERIODOS_PAINEL={"1h":"Última hora","24h":"Últimas 24 horas",hoje:"Hoje",ontem:"Ontem","7d":"Últimos 7 dias","30d":"Últimos 30 dias"};
export function janelaPainel(periodo,agora=Date.now()){
  // Um dia ("AAAA-MM-DD") ou um período inclusivo ("AAAA-MM-DD..AAAA-MM-DD"), com até 366 dias.
  const datas=String(periodo).split(".."),meia=d=>{const t=/^\d{4}-\d{2}-\d{2}$/.test(d)?Date.parse(d+"T03:00:00Z"):NaN;return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===d?t:NaN;};
  const desdeDia=meia(datas[0]),ateDia=meia(datas.at(-1));
  if(datas.length<=2&&ateDia>=desdeDia&&ateDia-desdeDia<=365*86400000){const br=d=>d.split("-").reverse().join("/");return{periodo,rotulo:datas.length===2?"De "+br(datas[0])+" a "+br(datas[1]):"Dia "+br(datas[0]),desde:new Date(desdeDia).toISOString(),ate:new Date(ateDia+86400000).toISOString()};}
  const p=PERIODOS_PAINEL[periodo]?periodo:"30d",fuso=3*3600000,dia=86400000,meiaNoite=Math.floor((agora-fuso)/dia)*dia+fuso;
  const [desde,ate]=p==="1h"?[agora-3600000,agora]:p==="24h"?[agora-dia,agora]:p==="hoje"?[meiaNoite,agora]:p==="ontem"?[meiaNoite-dia,meiaNoite]:p==="7d"?[agora-7*dia,agora]:[agora-30*dia,agora];
  return{periodo:p,rotulo:PERIODOS_PAINEL[p],desde:new Date(desde).toISOString(),ate:new Date(ate).toISOString()};
}
export class BioGrowth{
  constructor(manager){this.m=manager;this.file=path.join(manager.base.dados,"bio-clientes.json");}
  async local(fn){const fila=(filas.get(this.file)||Promise.resolve()).catch(()=>{}).then(async()=>{const d=await lerJSON(this.file,{leads:[],eventos:[]});const r=await fn(d);await gravarJSON(this.file,d);return r;});filas.set(this.file,fila);try{return await fila;}finally{if(filas.get(this.file)===fila)filas.delete(this.file);}}
  async banco(p){
    let data,error;
    try{({data,error}=await p);}catch(e){error=e||true;}
    if(error)throw falha(tabelaAusente(error)?"Clientes e rastreamento indisponíveis. Confira a migração 007 do banco.":"A nuvem não respondeu agora. Tente novamente em instantes.",503);
    return data;
  }
  async eventos(row,b){
    if(!uuid(b.visitante))throw falha("Visita inválida.");if(row.config.rastreamento?.ativo===false)return{ok:true};
    if(!Array.isArray(b.eventos)||b.eventos.length>20)throw falha("Lote de eventos inválido.");
    const targets=new Set(["pagina","foto-perfil","brinde","oferta-saida","pix-gerado-oferta","pix-copiado-oferta",...(row.config.botoes||[]).flatMap(x=>["pix-gerado-"+x.id,"pix-copiado-"+x.id]),...(row.config.botoes||[]).map(x=>"botao-"+x.id),...(row.config.previas||[]).map(x=>"previa-"+x.id)]);
    // Entrada e saída identificam a seção pelo alvo "secao-<algo>": só letras, números e hífen, nada de texto livre.
    // Na entrada o alvo termina em "-origem-<origem>"; na saída, em "-ultimo-<alvo clicado>".
    const SECAO=/^secao-[a-z0-9-]{1,64}$/,tipos=["visita","clique","arraste","rolagem","foto-perfil","checkout","oferta-saida","entrada","saida"];
    const alvoDe=e=>{const a=String(e.alvo??"");return SECAO.test(a)?a:targets.has(a)?a:"pagina";};
    const num=n=>Math.max(0,Math.min(100,Number(n)||0)),base=Date.now()-b.eventos.length;
    const rows=b.eventos.filter(e=>e&&tipos.includes(e.tipo)).map((e,i)=>({id:uuid(e.id)?e.id:randomUUID(),pagina_id:row.id,usuario_id:row.usuario_id,visitante:b.visitante,tipo:e.tipo,alvo:alvoDe(e),tela:e.tela==="mobile"?"mobile":"desktop",x:num(e.x),y:num(e.y),x2:num(e.x2),y2:num(e.y2),profundidade:num(e.profundidade),criado_em:new Date(base+i).toISOString()}));
    // Sem mapa de calor as coordenadas somem, mas a saída guarda a permanência em x2 e a profundidade: não zera essas medidas.
    if(row.config.rastreamento?.mapaCalor===false)rows.forEach(e=>{if(e.tipo==="saida")return;e.x=e.y=e.x2=e.y2=0;});
    if(this.m.cloud){if(rows.length)try{await this.banco(this.m.db.from("estudio_bio_eventos").upsert(rows,{onConflict:"id",ignoreDuplicates:true}));}catch(e){
      // Banco ainda com a lista antiga de tipos (check da migração 007): grava o resto para não perder cliques e checkouts.
      const resto=rows.filter(r=>!["entrada","saida"].includes(r.tipo));if(resto.length===rows.length)throw e;if(resto.length)await this.banco(this.m.db.from("estudio_bio_eventos").upsert(resto,{onConflict:"id",ignoreDuplicates:true}));
    }}
    else await this.local(d=>{for(const r of rows)if(!d.eventos.some(e=>e.id===r.id))d.eventos.push(r);d.eventos=d.eventos.slice(-20000);});
    return{ok:true};
  }
  async lead(row,b){
    const exigeContato=row.config.contato?.obrigatorio===true;if(!row.config.brinde?.ativo&&!exigeContato)throw falha("Esta página não oferece material no momento.");
    if(!uuid(b.visitante)||b.consentimento!==true)throw falha("Confirme que deseja receber contato para a entrega.");
    const nome=texto(b.nome,100),canal=b.canal,contato=canal==="whatsapp"?texto(b.contato,30).replace(/\D/g,""):texto(b.contato,40).replace(/^@/,"");
    if(nome.length<2||!["whatsapp","telegram"].includes(canal)||(exigeContato?row.config.contato[canal]===false:row.config.brinde[canal]===false)||!(canal==="whatsapp"?/^\d{10,15}$/.test(contato):/^[a-zA-Z0-9_]{5,32}$/.test(contato)))throw falha("Confira o nome e o contato informado.");
    const lead={id:randomUUID(),pagina_id:row.id,usuario_id:row.usuario_id,visitante:b.visitante,nome,canal,contato,status:row.config.brinde?.ativo&&row.config.brinde.entrega==="manual"?"a_entregar":"lead",consentimento_em:new Date().toISOString(),criado_em:new Date().toISOString()};
    if(this.m.cloud)await this.banco(this.m.db.from("estudio_bio_leads").upsert(lead,{onConflict:"pagina_id,visitante"}));
    else await this.local(d=>{const i=d.leads.findIndex(l=>l.pagina_id===row.id&&l.visitante===b.visitante);if(i>=0)d.leads[i]={...lead,id:d.leads[i].id};else d.leads.push(lead);d.leads=d.leads.slice(-10000);});
    const br=row.config.brinde?.ativo?row.config.brinde:{entrega:"aviso"};return{ok:true,entrega:br.entrega,url:br.entrega==="link"?br.link:null,mensagem:br.entrega==="manual"?"Seu pedido foi registrado. Aguarde o retorno no canal informado.":br.entrega==="aviso"?"Pronto! Você vai receber nossos avisos e ofertas no canal informado.":"Seu material está pronto para abrir."};
  }
  cupom(row){const s=row.config.saida,b=(row.config.botoes||[]).find(b=>b.id===s?.botaoId&&b.ativo!==false)||(row.config.botoes||[]).find(b=>b.ativo!==false);if(!s?.ativa||!b?.centavos)throw falha("Oferta não disponível.");const original=b.centavos,desconto=Math.max(1,Math.min(90,Math.round(s.desconto))),valor=Math.max(1,Math.round(original*(100-desconto)/100));return{original,centavos:valor,desconto,titulo:b.titulo,codigo:gerarPix({...row.config.pix,centavos:valor}),aviso:"Pix estático. A confirmação do pagamento depende do recebedor."};}
  async entregue(owner,pagina,visitante){if(!uuid(visitante))throw falha("Contato inválido.");if(this.m.cloud){const data=await this.banco(this.m.db.from("estudio_bio_leads").update({status:"entregue"}).eq("usuario_id",owner).eq("pagina_id",pagina).eq("visitante",visitante).select("id"));if(!data?.length)throw falha("Contato não encontrado.",404);}else await this.local(d=>{const l=d.leads.find(l=>l.usuario_id===owner&&l.pagina_id===pagina&&l.visitante===visitante);if(!l)throw falha("Contato não encontrado.",404);l.status="entregue";});return{ok:true};}
  async painel(owner,pagina,tela="mobile",periodo="30d",pedidos=[]){const jan=janelaPainel(periodo);
    let leads,eventos;if(this.m.cloud){leads=await this.banco(lerTudo(()=>this.m.db.from("estudio_bio_leads").select("*").eq("usuario_id",owner).eq("pagina_id",pagina).order("criado_em",{ascending:false}).order("id"),1000));eventos=await this.banco(lerTudo(()=>this.m.db.from("estudio_bio_eventos").select("pagina_id,visitante,tipo,alvo,tela,x,y,x2,y2,profundidade,criado_em").eq("usuario_id",owner).eq("pagina_id",pagina).gte("criado_em",jan.desde).lt("criado_em",jan.ate).order("criado_em",{ascending:false}).order("id"),10000));}else{const d=await lerJSON(this.file,{leads:[],eventos:[]});leads=d.leads.filter(l=>l.usuario_id===owner&&l.pagina_id===pagina);eventos=d.eventos.filter(e=>e.usuario_id===owner&&e.pagina_id===pagina&&e.criado_em>=jan.desde&&e.criado_em<jan.ate);}
    const visitantes=new Map();for(const e of eventos){const v=visitantes.get(e.visitante)||{visitante:e.visitante,criado_em:e.criado_em,status:"visitante",eventos:[]};v.eventos.push({tipo:e.tipo,alvo:e.alvo,quando:e.criado_em});visitantes.set(e.visitante,v);}for(const l of leads){const v=visitantes.get(l.visitante)||{visitante:l.visitante,eventos:[]};visitantes.set(l.visitante,{...v,...l});}
    const pix=e=>/^pix-(?:gerado|copiado)-/.test(e.alvo),pixGerados=eventos.filter(e=>e.tipo==='checkout'&&e.alvo.startsWith('pix-gerado-')),pixCopiados=eventos.filter(e=>e.tipo==='checkout'&&e.alvo.startsWith('pix-copiado-')),planos=eventos.filter(e=>e.tipo==='checkout'&&!pix(e)),unicos=xs=>new Set(xs.map(e=>e.visitante)).size;
    const grupos={};for(const e of eventos.filter(e=>["clique","checkout","foto-perfil","arraste"].includes(e.tipo)&&!pix(e)))grupos[e.alvo]=(grupos[e.alvo]||0)+1;
    return{clientes:[...visitantes.values()].sort((a,b)=>String(b.criado_em).localeCompare(String(a.criado_em))),funil:funilBio(eventos,pedidos),resumo:{pixGerados:pixGerados.length,pixCopiados:pixCopiados.length,planos:planos.length,visitantes:unicos(eventos),leads:leads.filter(l=>l.criado_em>=jan.desde&&l.criado_em<jan.ate).length,cliques:eventos.filter(e=>["clique","checkout","foto-perfil"].includes(e.tipo)&&!pix(e)).length,arrastes:eventos.filter(e=>e.tipo==="arraste").length,foto:eventos.filter(e=>e.tipo==="foto-perfil").length,profundidade:Math.round(Math.max(0,...eventos.filter(e=>e.tipo==="rolagem").map(e=>e.profundidade)))},elementos:grupos,trilhas:(()=>{const t={};for(const e of [...eventos].sort((a,b)=>String(a.criado_em).localeCompare(String(b.criado_em)))){if(e.tela!==tela||pix(e)||!["visita","clique","foto-perfil","checkout","arraste","rolagem"].includes(e.tipo))continue;const l=t[e.visitante]||(t[e.visitante]=[]);if(l.length<80)l.push({tipo:e.tipo,alvo:e.alvo,x:e.x,y:e.y,x2:e.x2,y2:e.y2,p:e.profundidade,t:e.criado_em});}const ids=Object.keys(t).slice(-200);return Object.fromEntries(ids.map(k=>[k,t[k]]));})(),calor:eventos.filter(e=>e.tela===tela&&["clique","foto-perfil","checkout","arraste"].includes(e.tipo)&&!pix(e)).slice(0,3000).map(e=>({x:e.x,y:e.y,x2:e.x2,y2:e.y2,tipo:e.tipo})),tela,limite:eventos.length>=10000,periodo:jan.periodo,periodoRotulo:jan.rotulo,...resumoEntradaSaida(eventos)};
  }

  // Painel geral da Hydra Priv: todas as páginas da conta, sem dados pessoais dos visitantes.
  async paginasResumo(owner){
    // O resumo não precisa transferir fotos/vídeos/base64 da configuração completa.
    const rows=await this.banco(this.m.db.from('estudio_bio_paginas').select('id,slug,ativa,nome:config->>nome,titulo:config->>titulo,brindeAtivo:config->brinde->>ativo').eq('usuario_id',owner))||[];
    return rows.map(({nome,titulo,brindeAtivo,...r})=>({...r,config:{nome,titulo,brinde:{ativo:brindeAtivo===true||brindeAtivo==='true'}}}));
  }
  async dashboard(owner,dias=7,pedidos=[],extras={}){
    const periodo=String(dias)==="ontem"||/^\d{4}-\d{2}-\d{2}(\.\.\d{4}-\d{2}-\d{2})?$/.test(String(dias))?String(dias):({1:"24h",7:"7d",30:"30d"}[dias]||"7d"),jan=janelaPainel(periodo),agora=Date.now(),desde=jan.desde,ate=jan.ate;dias=({"24h":1,"7d":7,"30d":30})[jan.periodo]||jan.periodo;
    // Na nuvem o banco conta os eventos (função estudio_bio_painel, migração 026): a API corta qualquer consulta em 1000 linhas.
    const paginas=this.m.cloud?await this.paginasResumo(owner):(await lerJSON(path.join(this.m.base.dados,"bio-paginas.json"),[])).filter(r=>r.usuario_id===owner);
    const ids=new Set(paginas.map(p=>p.id));
    const validos=(pedidos||[]).filter(p=>p.status!=="error"&&p.status!=="creating"&&p.ambiente!=="teste"&&ids.has(p.pagina_id)&&p.criado_em>=desde&&p.criado_em<ate),pagos=validos.filter(p=>p.status==="paid"),pendentes=validos.filter(p=>p.status!=="paid"&&["waiting","pending","created"].includes(p.status));
    const receita=pagos.reduce((n,p)=>n+(p.moeda&&p.moeda!=="BRL"?0:Number(p.centavos)||0),0);
    const pedVis=[...new Set(pedidosCheckout(validos).map(p=>p.visitante))];let A;
    if(this.m.cloud){
      let r;
      try{r=await this.m.db.rpc("estudio_bio_painel",{p_owner:owner,p_desde:desde,p_ate:ate,p_agora:new Date(agora).toISOString(),p_ped_visitantes:pedVis});}
      catch(e){throw falha("A nuvem não respondeu ao abrir o painel. Tente novamente em instantes.",503);}
      if(r?.error)throw falha(tabelaAusente(r.error)?"Clientes e rastreamento indisponíveis. Confira a migração 026 do banco.":"A nuvem não respondeu ao abrir o painel. Tente novamente em instantes.",503);
      A=r?.data;
    }else{
      const d=await lerJSON(this.file,{leads:[],eventos:[]}),meus=d.eventos.filter(e=>e.usuario_id===owner),corte24=new Date(agora-86400000).toISOString();
      A=agregarEventos(meus.filter(e=>e.criado_em>=desde&&e.criado_em<ate),{agora,pedVisitantes:pedVis,recentes:meus.filter(e=>e.criado_em>=corte24)});
    }
    if(!A||typeof A!=="object")A={visitantes:0,mobile:0,profundidadeMedia:0,ativosAgora:0,ativos24h:0,gerados:0,geradosUnicos:0,copiados:0,planos:0,planosUnicos:0,cliques:0,arrastes:0,pedNovos:0,paginas:[],serie:{},funilPlanos:0,funilPixGerados:0,funilPixCopiados:0};
    const diaLocal=s=>new Date(Date.parse(s)-3*3600000).toISOString().slice(0,10);
    const serie=[];const fim=Math.min(agora,Date.parse(ate))-1,inicio=Date.parse(desde);
    for(let t=inicio;t<=fim;t+=86400000){const dia=diaLocal(new Date(t).toISOString());if(serie.some(s=>s.dia===dia))continue;serie.push({dia,visitantes:A.serie[dia]||0,pix:validos.filter(p=>diaLocal(p.criado_em)===dia).length,pagos:pagos.filter(p=>diaLocal(p.criado_em)===dia).length});}
    const ultimo=diaLocal(new Date(fim).toISOString());if(!serie.some(s=>s.dia===ultimo)){serie.push({dia:ultimo,visitantes:A.serie[ultimo]||0,pix:validos.filter(p=>diaLocal(p.criado_em)===ultimo).length,pagos:pagos.filter(p=>diaLocal(p.criado_em)===ultimo).length});}
    
    const lista=paginas.map(p=>{const ev=A.paginas.find(x=>x.id===p.id)||{},ped=validos.filter(x=>x.pagina_id===p.id);return{id:p.id,nome:String(p.config?.nome||p.config?.titulo||p.slug||"Página").slice(0,60),slug:p.slug,ativa:!!p.ativa,visitantes:ev.visitantes||0,pixGerados:ev.pixGerados||0,pagos:ped.filter(x=>x.status==="paid").length};}).sort((a,b)=>b.visitantes-a.visitantes);
    // Último pagamento recebido: fora do período também, porque o dono quer ver a venda mais recente mesmo quando o filtro é "hoje".
    const ultimoPagamento=(()=>{const u=extras.ultimoPagamento;if(!u)return null;const quando=Date.parse(u.pago_em);if(!Number.isFinite(quando))return null;const pg=paginas.find(p=>p.id===u.pagina_id);return{em:new Date(quando).toISOString(),centavos:Number(u.centavos)||0,moeda:String(u.moeda||"BRL"),titulo:String(u.titulo||"").slice(0,80),pagina:pg?String(pg.config?.nome||pg.config?.titulo||pg.slug||"").slice(0,60):""};})();
    const regioes=await new BioRegions(this.m).resumo(owner,jan,validos);
    // Entrada e saída também no modo nuvem: consulta curta só dos eventos que interessam.
    let entradaSaida=A.entradaSaida||(A.entradasPorOrigem?{entradasPorOrigem:A.entradasPorOrigem,saidasPorSecao:A.saidasPorSecao,tempoMedio:A.tempoMedio,profundidadeSaidaMedia:A.profundidadeSaidaMedia,taxaDeSaida:A.taxaDeSaida,ultimoAlvoPorPessoa:A.ultimoAlvoPorPessoa}:null);
    if(!entradaSaida){
      let ev=null;
      if(this.m.cloud){try{ev=await this.banco(lerTudo(()=>this.m.db.from("estudio_bio_eventos").select("visitante,tipo,alvo,x2,profundidade,criado_em").eq("usuario_id",owner).in("tipo",["entrada","saida","clique","checkout","foto-perfil"]).gte("criado_em",desde).lt("criado_em",ate).order("criado_em",{ascending:true}).order("id"),10000));}catch{ev=null;}}
      else{const d=await lerJSON(this.file,{leads:[],eventos:[]});ev=d.eventos.filter(e=>e.usuario_id===owner&&e.criado_em>=desde&&e.criado_em<ate);}
      entradaSaida=resumoEntradaSaida((ev||[]).filter(e=>e.tipo==="entrada"||e.tipo==="saida"||["clique","checkout","foto-perfil"].includes(e.tipo)));
    }
    return{periodo:dias,periodoRotulo:jan.rotulo,desde,ate,regioes,atualizadoEm:new Date(agora).toISOString(),entradaSaida,ultimoPagamento,
      telas:{total:paginas.length,ativas:paginas.filter(p=>p.ativa).length,lista},
      clientes:{visitantes:A.visitantes,ativosAgora:A.ativosAgora,ativos24h:A.ativos24h,mobile:A.mobile,desktop:A.visitantes-A.mobile,profundidadeMedia:A.profundidadeMedia},
      // cliquesPlanos = toques no botão do plano (evento do navegador). checkout = Pix criados no servidor pelo checkout das páginas (o que o gateway recebeu, mesmo sem evento no navegador).
      pix:{gerados:A.gerados,unicos:A.geradosUnicos,copiados:A.copiados,planosAbertos:A.planos,cliquesPlanos:A.planos,cliquesPlanosUnicos:A.planosUnicos,checkout:validos.filter(p=>p.pagina_id).length,checkoutUnicos:new Set(validos.filter(p=>p.pagina_id).map(p=>p.visitante).filter(Boolean)).size},
      pagamentos:{pedidos:validos.length,pagos:pagos.length,pendentes:pendentes.length,receitaCentavos:receita,ticketMedioCentavos:pagos.length?Math.round(receita/pagos.length):0,taxaAprovacao:validos.length?Math.round(pagos.length/validos.length*1000)/10:null},
      funil:funilBioAgregado(A,validos),
      interacoes:{cliques:A.cliques,arrastes:A.arrastes,limite:false},
      serie};
  }

  // Painel de transações da Hydra Priv: todos os pedidos do gateway, com valor, status e trilha.
  async listarTransacoes(owner,{jan,pedidos=[]}={}){
    const janela=jan||janelaPainel("7d");
    const paginas=this.m.cloud?await this.paginasResumo(owner):(await lerJSON(path.join(this.m.base.dados,"bio-paginas.json"),[])).filter(r=>r.usuario_id===owner);
    const ids=new Set(paginas.map(p=>p.id));
    const nomeDaPagina=new Map(paginas.map(p=>[p.id,String(p.config?.nome||p.config?.titulo||p.slug||"Página").slice(0,60)]));
    const slugDaPagina=new Map(paginas.map(p=>[p.id,String(p.slug||"")]));
    const categoria=s=>s==="paid"?"pago":["waiting","pending","created","creating","processing"].includes(s)?"aguardando":["error","failed"].includes(s)?"falha":["expired","canceled","cancelled"].includes(s)?"expirado":s==="refunded"?"reembolsado":"outro";
    // Só pedidos reais: teste fica fora; cobrança avulsa do painel entra como "Cobrança avulsa".
    const linhas=(pedidos||[]).filter(p=>p.ambiente!=="teste"&&(p.pagina_id?ids.has(p.pagina_id):true)).map(p=>{
      const quando=Date.parse(p.pago_em||p.atualizado_em||p.criado_em);
      return{id:String(p.id||""),
        em:Number.isFinite(quando)?new Date(quando).toISOString():null,
        criadoEm:p.criado_em||null,pagoEm:p.pago_em||null,
        centavos:Number(p.centavos)||0,moeda:String(p.moeda||"BRL"),
        titulo:String(p.titulo||"Pagamento").slice(0,80),
        status:String(p.status||"creating"),categoria:categoria(String(p.status||"")),
        pagina:p.pagina_id?(nomeDaPagina.get(p.pagina_id)||"Página removida"):"Cobrança avulsa",
        slug:p.pagina_id?(slugDaPagina.get(p.pagina_id)||""):"",
        externo:p.transaction_id?String(p.transaction_id):""};
    }).sort((a,b)=>String(b.pagoEm||b.criadoEm||"").localeCompare(String(a.pagoEm||a.criadoEm||"")));
    const doPeriodo=linhas.filter(l=>l.em&&l.em>=janela.desde&&l.em<janela.ate);
    const soma=xs=>xs.reduce((n,p)=>n+(p.moeda&&p.moeda!=="BRL"?0:p.centavos),0);
    const pagas=doPeriodo.filter(l=>l.categoria==="pago"),aguardando=doPeriodo.filter(l=>l.categoria==="aguardando"),expiradas=doPeriodo.filter(l=>l.categoria==="expirado"),falhas=doPeriodo.filter(l=>l.categoria==="falha"||l.categoria==="outro"),reembolsadas=doPeriodo.filter(l=>l.categoria==="reembolsado");
    const receita=soma(pagas),fuso=3*3600000,diaLocal=s=>new Date(Date.parse(s)-fuso).toISOString().slice(0,10),porDia=new Map();
    for(const l of pagas){const d=diaLocal(l.em);const a=porDia.get(d)||{dia:d,pagos:0,centavos:0};a.pagos++;a.centavos+=l.centavos;porDia.set(d,a);}
    const serie=[...porDia.values()].sort((a,b)=>a.dia.localeCompare(b.dia));
    return{periodo:janela.periodo,periodoRotulo:janela.rotulo,desde:janela.desde,ate:janela.ate,atualizadoEm:new Date().toISOString(),serie,
      resumo:{total:doPeriodo.length,todas:linhas.length,pagas:pagas.length,aguardando:aguardando.length,expiradas:expiradas.length,falhas:falhas.length,reembolsadas:reembolsadas.length,
        receitaCentavos:receita,ticketMedioCentavos:pagas.length?Math.round(receita/pagas.length):0,
        aguardandoCentavos:soma(aguardando),taxaAprovacao:doPeriodo.length?Math.round(pagas.length/doPeriodo.length*1000)/10:null},
      transacoes:doPeriodo.slice(0,300)};
  }

  // Remarketing: só contatos que deram o próprio WhatsApp/Telegram e o consentimento no formulário da página.
  async remarketing(owner,pedidos=[]){
    const desde=new Date(Date.now()-90*86400000).toISOString();let leads,eventos,paginas;
    if(this.m.cloud){
      const remoto=async()=>{
        let r;
        try{r=await this.m.db.rpc("estudio_bio_remarketing",{p_owner:owner,p_desde:desde});}
        catch{throw falha("A nuvem não respondeu ao abrir o remarketing. Tente novamente em instantes.",503);}
        if(r?.error)throw falha(tabelaAusente(r.error)?"Clientes e rastreamento indisponíveis. Confira a migração 026 do banco.":"A nuvem não respondeu ao abrir o remarketing. Tente novamente em instantes.",503);
        return Array.isArray(r?.data)?r.data:[];
      };
      [leads,eventos,paginas]=await Promise.all([this.banco(lerTudo(()=>this.m.db.from("estudio_bio_leads").select("*").eq("usuario_id",owner).order("criado_em",{ascending:false}).order("id"),2000)),remoto(),this.paginasResumo(owner)]);
    }else{
      const d=await lerJSON(this.file,{leads:[],eventos:[]});leads=d.leads.filter(l=>l.usuario_id===owner);eventos=d.eventos.filter(e=>e.usuario_id===owner&&e.criado_em>=desde);
      paginas=(await lerJSON(path.join(this.m.base.dados,"bio-paginas.json"),[])).filter(r=>r.usuario_id===owner);
    }
    const porVis=new Map();if(this.m.cloud)for(const f of eventos)porVis.set(f.v,{pix:f.pix===true,plano:f.plano===true,ult:f.ult});else for(const e of eventos){const v=porVis.get(e.visitante)||{pix:false,plano:false,ult:e.criado_em};if(e.tipo==="checkout"){if(String(e.alvo).startsWith("pix-gerado-"))v.pix=true;else if(!String(e.alvo).startsWith("pix-"))v.plano=true;}if(String(e.criado_em)>String(v.ult))v.ult=e.criado_em;porVis.set(e.visitante,v);}
    const ped=new Map();for(const p of pedidos||[]){if(!p.visitante||p.status==="error")continue;const l=ped.get(p.visitante)||[];l.push(p);ped.set(p.visitante,l);}
    const pg=new Map(paginas.map(p=>[p.id,p])),contatos=[];
    for(const l of leads){
      if(!l.contato||!l.consentimento_em)continue;
      const ev=porVis.get(l.visitante)||{pix:false,plano:false,ult:l.criado_em},ps=ped.get(l.visitante)||[],pago=ps.find(p=>p.status==="paid"),aberto=ps.find(p=>p.status!=="paid");
      const segmento=pago?"cliente":(ev.pix||aberto)?"pix_abandonado":ev.plano?"plano_sem_pix":"so_lead",ref=pago||aberto,pagina=pg.get(l.pagina_id);
      contatos.push({visitante:l.visitante,nome:l.nome,canal:l.canal,contato:l.contato,segmento,plano:ref?.titulo||"",valorCentavos:ref?.centavos||0,criado_em:l.criado_em,ultimoEvento:ev.ult,slug:pagina?.slug||"",pagina:String(pagina?.config?.nome||pagina?.config?.titulo||pagina?.slug||"Página").slice(0,60),paginaAtiva:!!pagina?.ativa});
    }
    const contagem={todos:contatos.length,pix_abandonado:0,plano_sem_pix:0,so_lead:0,cliente:0};for(const c of contatos)contagem[c.segmento]++;
    return{contatos,contagem,captura:{ativa:paginas.some(p=>p.config?.brinde?.ativo&&p.ativa),paginasComCaptura:paginas.filter(p=>p.config?.brinde?.ativo).length},atualizadoEm:new Date().toISOString()};
  }
}
