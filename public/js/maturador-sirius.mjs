// Uma preparação por conta/reenvio. A confirmação da extensão só ocorre após a Sirius responder.
export const chavePreparacaoSirius=job=>'sirius-preparacao:'+job.id+':'+job.lote.indice;
export async function prepararCodigoSirius({job,pedido,api,storage=globalThis.localStorage}){
 const nome=chavePreparacaoSirius(job),ciclo=job.precisaEmail?.ciclo||0;
 let salvo;try{salvo=JSON.parse(storage.getItem(nome)||'null');}catch{}
 if(salvo?.ciclo===ciclo&&salvo.pronto&&salvo.pedido===pedido.id)return salvo;
 const chave=salvo?.ciclo===ciclo&&salvo.chave||crypto.randomUUID();
 storage.setItem(nome,JSON.stringify({ciclo,chave,pedido:pedido.id}));
 const r=await api('sirius-mail/pedidos/'+pedido.id.slice(7)+'/next-code',{metodo:'POST',corpo:{chave,novaConta:job.precisaEmail?.reenvio!==true}});
 if(r.email!==pedido.email||!r.preparacao?.pronto)throw Error('A Sirius ainda não confirmou a preparação deste e-mail.');
 const pronto={ciclo,chave,pedido:r.id,pronto:true,anteriores:r.preparacao.anteriores||[],precoExtraCentavos:r.preparacao.precoExtraCentavos};
 storage.setItem(nome,JSON.stringify(pronto));return pronto;
}
export function preparacaoSirius(job,storage=globalThis.localStorage){try{return JSON.parse(storage?.getItem(chavePreparacaoSirius(job))||'null');}catch{return null;}}
export async function liberarCodigoAutomaticoSirius({job,pedido,api,storage=globalThis.localStorage}){
 const p=preparacaoSirius(job,storage);
 if(!p?.pronto||p.pedido!==pedido.id)throw Error('Prepare o novo código na Sirius antes de continuar.');
 if(pedido.precoExtraCentavos!==p.precoExtraCentavos)throw Error('O preço do código Sirius mudou. Confira o pedido antes de continuar.');
 if(p.liberado)return pedido;
 p.unlockChave||=crypto.randomUUID();storage.setItem(chavePreparacaoSirius(job),JSON.stringify(p));
 const r=await api('sirius-mail/pedidos/'+pedido.id.slice(7)+'/liberar',{metodo:'POST',corpo:{chave:p.unlockChave,centavos:p.precoExtraCentavos}});
 p.liberado=true;storage.setItem(chavePreparacaoSirius(job),JSON.stringify(p));return r;
}
