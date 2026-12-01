import {prepararCodigoSirius} from './maturador-sirius.mjs';
import {entregarCodigoHydra,escolherPedido} from './maturador-hydra.mjs';
// O auxiliar só recebe prontidão/código. A API e sua autenticação permanecem no painel.
export async function responderSiriusLocal(p,{api,storage=globalThis.localStorage}={}){
 const job={id:'local:'+p.filaId+':'+p.itemId,sirius:true,status:'aguardando',codigoHydra:!!p.buscar,precisaEmail:{indice:0,ciclo:p.ciclo||0,reenvio:(p.ciclo||0)>0},lote:{indice:0,contas:[{email:p.email,hydra:true}]}};
 if(!p.buscar){
  const pedido=escolherPedido((await api('hydrasms/pedidos')).pedidos,p.email);
  if(pedido?.provedor!=='sirius')throw Error('Pedido Sirius não encontrado para esta conta.');
  await prepararCodigoSirius({job,pedido,api,storage});return {pronto:true,nota:'Sirius pronta. Pode solicitar o código no Instagram.'};
 }
 let codigo,reenvio;const nota=await entregarCodigoHydra({job,api,storage,enviados:new Set(),reenviar:async ciclo=>{const pedido=escolherPedido((await api('hydrasms/pedidos')).pedidos,p.email);const novo={...job,precisaEmail:{...job.precisaEmail,ciclo,reenvio:true}};await prepararCodigoSirius({job:novo,pedido,api,storage});reenvio=ciclo;},enviar:async c=>{codigo=c;}});
 return codigo?{codigo}:reenvio?{reenvio:true,ciclo:reenvio,nota:'Sirius preparada. Reenviando o código no Instagram.'}:{esperar:true,nota:nota||'Aguardando o código Sirius desta conta.'};
}
