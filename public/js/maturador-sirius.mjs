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
 const pronto={ciclo,chave,pedido:r.id,pronto:true,aguardandoDesde:Date.now(),renovacoes:salvo?.renovacoes||0,anteriores:r.preparacao.anteriores||[],precoExtraCentavos:r.preparacao.precoExtraCentavos};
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
 p.liberado=(r.codigos?.length||0)>(pedido.codigos?.length||0)||!!r.codigo&&r.codigo!==pedido.codigo;if(!p.liberado)return r;storage.setItem(chavePreparacaoSirius(job),JSON.stringify(p));return r;
}

// Retry the handshake, then resend in Instagram. Never request repeatedly on
// every poll, and never replace an order/address automatically.
export async function renovarEsperaSirius({job,pedido,reenviar,storage=globalThis.localStorage,agora=Date.now()}){
 if(typeof reenviar!=='function'||pedido?.final||pedido?.expirado||pedido?.lockedCodes>0)return false;
 const p=preparacaoSirius(job,storage);if(!p?.pronto||p.pedido!==pedido.id)return false;
 if(!p.aguardandoDesde){p.aguardandoDesde=agora;storage.setItem(chavePreparacaoSirius(job),JSON.stringify(p));return false;}
 if(agora-p.aguardandoDesde<75000||(p.renovacoes||0)>=2)return false;
 await reenviar((p.ciclo||0)+1);
 // The callback may already have saved the new cycle (local auxiliary).
 const next=preparacaoSirius(job,storage)||p;next.aguardandoDesde=agora;next.renovacoes=(p.renovacoes||0)+1;storage.setItem(chavePreparacaoSirius(job),JSON.stringify(next));return true;
}
