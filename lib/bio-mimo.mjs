// Mimo: o visitante escolhe o valor (a partir do mínimo), escreve uma mensagem e/ou grava um áudio e paga por Pix.
import path from "node:path";
import {lerJSON,gravarJSON} from "./util.mjs";
import {gerarPix} from "../public/js/pix-code.mjs";
const falha=(m,s=400)=>Object.assign(Error(m),{status:s});
const texto=(v,n)=>String(v||"").trim().slice(0,n);
const uuid=v=>/^[0-9a-f-]{36}$/i.test(v||"");
const AUDIO=/^audio\/(webm|ogg|mp4|mpeg|wav|x-m4a)$/;
const filas=new Map();
export const MIMO_MINIMO=499;
export function minimoMimo(c){const n=Number(c?.mimo?.minimo);return Number.isInteger(n)&&n>=100&&n<=1000000?n:MIMO_MINIMO;}
export function validarMimo(c,b){
  if(!c?.mimo?.ativo)throw falha("Esta página não recebe mimos.",404);
  const centavos=Math.round(Number(b.centavos)),min=minimoMimo(c);
  if(!Number.isSafeInteger(centavos)||centavos<min)throw falha(`O mimo começa em ${(min/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}.`);
  if(centavos>10000000)throw falha("O valor máximo é R$ 100.000,00.");
  const mensagem=texto(b.mensagem,500);if(/^000201/.test(mensagem))throw falha("O campo recado não aceita código Pix. Escreva uma mensagem.");let audio=null,audioTipo=null;
  if(b.audio){
    if(c.mimo.audio===false)throw falha("Esta página não recebe áudio.");
    audioTipo=String(b.audioTipo||"").split(";")[0];
    if(!AUDIO.test(audioTipo)||typeof b.audio!=="string"||!/^[A-Za-z0-9+/]+={0,2}$/.test(b.audio)||b.audio.length>900000)throw falha("Áudio inválido ou muito longo. Grave até 60 segundos.");
    audio=b.audio;
  }
  if(!mensagem&&!audio)throw falha("Escreva uma mensagem ou grave um áudio.");
  return {centavos,mensagem,audio,audioTipo};
}
export class BioMimos{
  constructor(manager,pagamentos){this.m=manager;this.p=pagamentos;this.file=path.join(manager.base.dados,"bio-mimos.json");}
  async local(fn){const fila=(filas.get(this.file)||Promise.resolve()).catch(()=>{}).then(async()=>{const d=await lerJSON(this.file,{mimos:[]});const r=await fn(d);await gravarJSON(this.file,d);return r;});filas.set(this.file,fila);try{return await fila;}finally{if(filas.get(this.file)===fila)filas.delete(this.file);}}
  async banco(p){const {data,error}=await p;if(error)throw falha("Mimos indisponíveis. Aplique a migração 014 do banco.",503);return data;}
  async guardar(m){
    if(this.m.cloud)return this.banco(this.m.db.from("estudio_bio_mimos").upsert(m,{onConflict:"id",ignoreDuplicates:true}));
    return this.local(d=>{if(!d.mimos.some(x=>x.id===m.id))d.mimos.push(m);d.mimos=d.mimos.slice(-3000);});
  }
  async criar(row,b,origin){
    if(!uuid(b.requestId)||!uuid(b.visitante))throw falha("Requisição inválida.");
    const c=row.config,v=validarMimo(c,b);let dto=null,codigo="";
    if(c.pagamento?.provedor==="nxgate")dto=await this.p.criarNaPagina(row,{requestId:b.requestId,visitante:b.visitante,mimo:true,centavos:v.centavos,cliente:b.cliente},origin);
    else{try{codigo=gerarPix({...c.pix,centavos:v.centavos});}catch{throw falha("O criador ainda não configurou a chave Pix.",409);}}
    await this.guardar({id:b.requestId,pagina_id:row.id,usuario_id:row.usuario_id,pedido_id:dto?.pedido||null,centavos:v.centavos,mensagem:v.mensagem,audio:v.audio,audio_tipo:v.audioTipo,estatico:!dto,status:"novo",criado_em:new Date().toISOString()});
    return dto?{...dto,mimo:b.requestId}:{mimo:b.requestId,estatico:true,codigo,centavos:v.centavos,titulo:"Mimo",status:"waiting"};
  }
  async listar(owner,pagina){
    const rows=this.m.cloud?await this.banco(this.m.db.from("estudio_bio_mimos").select("*").eq("usuario_id",owner).eq("pagina_id",pagina).order("criado_em",{ascending:false}).limit(200)):await this.local(d=>d.mimos.filter(x=>x.usuario_id===owner&&x.pagina_id===pagina).sort((a,b)=>b.criado_em.localeCompare(a.criado_em)).slice(0,200));
    return Promise.all(rows.map(async m=>{const pedido=m.pedido_id?await this.p.store.pedido(m.pedido_id).catch(()=>null):null;return{id:m.id,centavos:m.centavos,mensagem:m.mensagem||"",audio:m.audio||null,audioTipo:m.audio_tipo||null,criadoEm:m.criado_em,status:m.status,confirmado:pedido?.status==="paid",verificavel:!m.estatico};}));
  }
  async lido(owner,id){
    if(!uuid(id))throw falha("Mimo inválido.");
    if(this.m.cloud)return this.banco(this.m.db.from("estudio_bio_mimos").update({status:"lido"}).eq("id",id).eq("usuario_id",owner));
    return this.local(d=>{const m=d.mimos.find(x=>x.id===id&&x.usuario_id===owner);if(m)m.status="lido";return {ok:true};});
  }
}
