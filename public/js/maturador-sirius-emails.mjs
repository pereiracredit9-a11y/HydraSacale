import {canonicoEmail} from './maturador-lote.mjs';
export function emailsSiriusSalvos(pedidos=[],usos={},agora=Date.now()){
 const mapa=new Map();
 for(const p of pedidos){if(!p.email)continue;const k=canonicoEmail(p.email),expirado=p.expirado||p.final||['canceled','failed','refund'].includes(p.status)||!!p.expiraEm&&Date.parse(p.expiraEm)<=agora;
 const contas=[...new Map([...(p.uso?.contas||[]),...(usos[k]?.contas||[])].map(c=>[c.username,c])).values()],criadas=Math.max(p.uso?.criadas||0,contas.length),item={...p,expirado:!!expirado,uso:{limite:5,criadas,restantes:Math.max(0,5-criadas),contas}};
 const anterior=mapa.get(k);if(!anterior||anterior.expirado&&!item.expirado)mapa.set(k,item);
 }
 return [...mapa.values()];
}
export function vEmailsSirius(a,esc){
 const lista=emailsSiriusSalvos(a.pedidosSirius||[],a.usosEmail);
 return '<section class="mat-sirius-salvos" aria-label="E-mails Sirius salvos"><div class="mat-bulk-head"><div><b>E-mails Sirius salvos</b><small>Até 5 contas Instagram por Gmail. Cadastros confirmados e contas informadas por você ficam registrados na sua conta Hydra.</small></div><button type="button" class="btn sm" data-mat-auto="sirius-emails-atualizar">Atualizar e-mails</button></div>'+(a.siriusErro?'<p role="alert">'+esc(a.siriusErro)+'</p>':'')+(lista.length?'<div class="mat-sirius-lista">'+lista.map(p=>'<article><div><b>'+esc(p.email)+'</b><span class="mat-sirius-uso">'+p.uso.criadas+'/5 contas criadas · '+p.uso.restantes+' uso(s) restante(s)</span><small>'+(p.expirado?'Recebimento encerrado no fornecedor':p.uso.restantes?(p.expiraEm?'Recebe códigos até '+new Date(p.expiraEm).toLocaleString('pt-BR'):'Disponível para reutilizar · prazo definido pela Sirius'):'Limite de 5 contas atingido')+'</small></div>'+(p.uso.contas.length?'<p class="mat-sirius-contas">'+p.uso.contas.map(c=>'@'+esc(c.username)).join(' · ')+'</p>':'')+(p.codigo?'<p>Último código recebido: <code>'+esc(p.codigo)+'</code>'+(p.codigos?.at(-1)?.recebidoEm?' · '+esc(new Date(p.codigos.at(-1).recebidoEm).toLocaleString('pt-BR')):'')+'</p>':'')+(p.lockedCodes>0?'<p role="status">Novo código recebido e retido como extra pago.</p>':'')+'<div class="mat-actions"><button type="button" class="btn sm prim" data-mat-auto="sirius-email-usar" data-id="'+esc(p.id)+'" '+(p.expirado||!p.uso.restantes?'disabled':'')+'>Usar este e-mail</button><button type="button" class="btn sm" data-mat-auto="sirius-email-codigo" data-id="'+esc(p.id)+'" '+(p.expirado?'disabled':'')+'>Pedir novo código</button><button type="button" class="btn sm" data-mat-auto="sirius-email-verificar" data-id="'+esc(p.id)+'">Verificar código</button>'+(p.lockedCodes>0?'<button type="button" class="btn sm" data-mat-auto="sirius-email-liberar" data-id="'+esc(p.id)+'">Liberar código extra'+(Number.isInteger(p.precoExtraCentavos)?' · R$ '+(p.precoExtraCentavos/100).toFixed(2).replace('.',','):'')+'</button>':'')+'<button type="button" class="btn sm" data-mat-auto="sirius-email-registrar" data-id="'+esc(p.id)+'" '+(!p.uso.restantes?'disabled':'')+'>Registrar conta já criada</button></div></article>').join('')+'</div>':'<p class="mat-ig-hint">As compras feitas pelo Hydra aparecem aqui para você reutilizar depois.</p>')+'</section>';
}
export async function sincronizarContasSirius({api,pedidos,contas,sincronizados=new Set(),contexto=''}){
 const resultados=[];
 for(const c of contas){if(!c.email||!c.username)continue;const chave=contexto+'|'+canonicoEmail(c.email)+'|'+c.username;if(sincronizados.has(chave))continue;const p=pedidos.find(p=>canonicoEmail(p.email)===canonicoEmail(c.email));if(!p)continue;
 const r=await api('sirius-mail/pedidos/'+p.id.slice(7)+'/uso',{metodo:'POST',corpo:{username:c.username,registro:c.registro||'instagram:'+c.username}});sincronizados.add(chave);resultados.push(r);
 }
 return resultados;
}
