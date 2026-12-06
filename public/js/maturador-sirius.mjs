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
 const pronto={ciclo,chave,pedido:r.id,pronto:true,aguardandoDesde:null,renovacoes:salvo?.renovacoes||0,anteriores:r.preparacao.anteriores||[],precoExtraCentavos:r.preparacao.precoExtraCentavos};
 storage.setItem(nome,JSON.stringify(pronto));return pronto;
}
export function preparacaoSirius(job,storage=globalThis.localStorage){try{return JSON.parse(storage?.getItem(chavePreparacaoSirius(job))||'null');}catch{return null;}}
// Todo código extra retido pela Sirius é liberado (pago pelo preço atual do pedido), com ou sem preparação desta conta.
export async function liberarCodigoAutomaticoSirius({job,pedido,api,storage=globalThis.localStorage}){
 if(!(pedido?.lockedCodes>0))return pedido;
 if(!Number.isInteger(pedido.precoExtraCentavos))throw Error('A Sirius não informou o preço do código extra. Tentando de novo em instantes.');
 const salvo=preparacaoSirius(job,storage),p=salvo?.pedido===pedido.id?salvo:{pedido:pedido.id,ciclo:salvo?.ciclo||0,anteriores:salvo?.anteriores||[]};
 p.precoExtraCentavos=pedido.precoExtraCentavos;
 // A chave fica guardada até a Sirius responder: se a tela recarregar no meio, a mesma liberação não é cobrada duas vezes.
 p.unlockChave||=crypto.randomUUID();storage.setItem(chavePreparacaoSirius(job),JSON.stringify(p));
 const r=await api('sirius-mail/pedidos/'+pedido.id.slice(7)+'/liberar',{metodo:'POST',corpo:{chave:p.unlockChave,centavos:p.precoExtraCentavos}});
 delete p.unlockChave;p.liberado=(r.codigos?.length||0)>(pedido.codigos?.length||0)||!!r.codigo&&r.codigo!==pedido.codigo;
 storage.setItem(chavePreparacaoSirius(job),JSON.stringify(p));return r;
}

// Retry the handshake, then resend in Instagram. Never request repeatedly on
// every poll, and never replace an order/address automatically.
// O relógio só começa quando a conta já está esperando o código (cadastro enviado), não na preparação.
// 3 min: o Gmail da Sirius às vezes demora; reenviar cedo demais faz o código verdadeiro chegar retido.
export const ESPERA_REENVIO=180000;
export async function renovarEsperaSirius({job,pedido,reenviar,storage=globalThis.localStorage,agora=Date.now()}){
 if(typeof reenviar!=='function'||pedido?.final||pedido?.expirado||pedido?.lockedCodes>0)return false;
 const p=preparacaoSirius(job,storage);if(!p?.pronto||p.pedido!==pedido.id)return false;
 if(!p.aguardandoDesde){p.aguardandoDesde=agora;storage.setItem(chavePreparacaoSirius(job),JSON.stringify(p));return false;}
 if(agora-p.aguardandoDesde<ESPERA_REENVIO||(p.renovacoes||0)>=2)return false;
 await reenviar((p.ciclo||0)+1);
 // The callback may already have saved the new cycle (local auxiliary).
 const next=preparacaoSirius(job,storage)||p;next.aguardandoDesde=agora;next.renovacoes=(p.renovacoes||0)+1;storage.setItem(chavePreparacaoSirius(job),JSON.stringify(next));return true;
}
