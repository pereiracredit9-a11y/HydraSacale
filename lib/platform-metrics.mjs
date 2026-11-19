import {contasDoDono} from './clonador.mjs';
import {agoraNoFuso} from '../public/js/agenda.mjs';
import {rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const falha=(m,status=400)=>Object.assign(Error(m),{status});
export async function prepararMetricas(manager,workspace,owner,principal){
  const contas=(await contasDoDono(manager,owner,principal,null)).filter(c=>c.rede==='instagram'),dia=agoraNoFuso('America/Sao_Paulo').slice(0,10),salvo=await workspace.minhasMetricas(owner),chaves=new Set(contas.map(c=>c.integracao+'/'+c.conta));
  await workspace.salvarMetricas(owner,salvo.dia===dia?salvo.contas.filter(c=>chaves.has(c.chave)):[],dia,contas.length);return contas;
}
export async function atualizarMetricaConta(manager,workspace,owner,principal,b){
  const contas=await contasDoDono(manager,owner,principal,null),conta=contas.find(c=>c.integracao===b.integracao&&c.conta===b.conta&&c.rede==='instagram');
  if(!conta)throw falha('Esta conta não pertence ao seu perfil ou está desconectada.',403);
  const ctx=await manager.contexto(owner,conta.integracao,conta.conta,principal),dia=agoraNoFuso('America/Sao_Paulo').slice(0,10);
  const resultado={chave:conta.integracao+'/'+conta.conta,usuario:conta.usuario,viewsHoje:null,viewsPeriodo:null,posts:null,erro:null,atualizadoEm:new Date().toISOString()};
  try{const r=await ctx.estudio.resultados(30,{novo:true});if(r.demo)throw falha('Métricas de demonstração não entram no ranking.');const hoje=r.metricasRanking?.viewsDiarias?.find(x=>x.data===dia);if(hoje&&Number.isFinite(hoje.views))resultado.viewsHoje=Math.max(0,hoje.views);if(!r.falhas?.numeros&&Number.isFinite(r.totais?.views))resultado.viewsPeriodo=Math.max(0,r.totais.views);if(Number.isFinite(r.metricasRanking?.posts))resultado.posts=r.metricasRanking.posts;if(resultado.viewsHoje===null)resultado.erro='O provedor ainda não disponibilizou as views de hoje.';}
  catch(e){resultado.erro=e.message;}
  finally{if(ctx.cloud&&ctx.raiz){const alvo=path.resolve(ctx.raiz),temp=path.resolve(os.tmpdir());if(path.dirname(alvo)===temp&&path.basename(alvo).startsWith('estudio-contexto-'))await rm(alvo,{recursive:true,force:true});}}
  const chaves=new Set(contas.filter(c=>c.rede==='instagram').map(c=>c.integracao+'/'+c.conta)),salvo=await workspace.minhasMetricas(owner),lista=salvo.dia===dia?salvo.contas.filter(c=>chaves.has(c.chave)):[];const n=lista.findIndex(c=>c.chave===resultado.chave);if(n<0)lista.push(resultado);else lista[n]=resultado;
  await workspace.salvarMetricas(owner,lista,dia,chaves.size);return resultado;
}
