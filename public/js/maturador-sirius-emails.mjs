import {planoGmails,totalPlano,quantidadeSirius,textoAutorizacao,limiteContas,OPCOES_CONTAS,USOS_POR_GMAIL} from './sirius-lote.mjs';
import {precoEmail,reais} from './maturador-hydra.mjs';
import {servidorSirius} from './sirius-mail.mjs';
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
 return '<section class="mat-sirius-salvos" aria-label="E-mails Sirius salvos"><div class="mat-bulk-head"><div><b>E-mails Sirius salvos</b><small>Até 5 contas Instagram por Gmail. Cadastros confirmados e contas informadas por você ficam registrados na sua conta Hydra.</small></div><button type="button" class="btn sm" data-mat-auto="sirius-emails-atualizar">Atualizar e-mails</button></div>'+(a.siriusErro?'<p role="alert">'+esc(a.siriusErro)+'</p>':'')+(lista.length?'<div class="mat-sirius-lista">'+lista.map(p=>'<article><div><b>'+esc(p.email)+'</b><span class="mat-sirius-uso">'+p.uso.criadas+'/5 contas criadas · '+p.uso.restantes+' uso(s) restante(s)</span><small>'+(p.expirado?'Recebimento encerrado no fornecedor':p.uso.restantes?(p.expiraEm?'Recebe códigos até '+new Date(p.expiraEm).toLocaleString('pt-BR'):'Disponível para reutilizar · prazo definido pela Sirius'):'Limite de 5 contas atingido')+'</small></div>'+(p.uso.contas.length?'<p class="mat-sirius-contas">'+p.uso.contas.map(c=>'@'+esc(c.username)).join(' · ')+'</p>':'')+(p.codigo?'<p>Último código recebido: <code>'+esc(p.codigo)+'</code>'+(p.codigos?.at(-1)?.recebidoEm?' · '+esc(new Date(p.codigos.at(-1).recebidoEm).toLocaleString('pt-BR')):'')+'</p>':'')+(p.lockedCodes>0?'<p role="status">Novo código recebido e retido como extra pago.</p>':'')+'<div class="mat-actions"><button type="button" class="btn sm prim" data-mat-auto="sirius-email-usar" data-id="'+esc(p.id)+'" '+(p.expirado||!p.uso.restantes?'disabled':'')+'>Usar este e-mail</button><button type="button" class="btn sm" data-mat-auto="sirius-email-codigo" data-id="'+esc(p.id)+'" '+(p.expirado?'disabled':'')+'>Pedir novo código</button><button type="button" class="btn sm" data-mat-auto="sirius-email-verificar" data-id="'+esc(p.id)+'">Verificar código</button>'+(p.lockedCodes>0?'<button type="button" class="btn sm" data-mat-auto="sirius-email-liberar" data-id="'+esc(p.id)+'">Liberar código extra'+(Number.isInteger(p.precoExtraCentavos)?' · R$ '+(p.precoExtraCentavos/100).toFixed(2).replace('.',','):'')+'</button>':'')+'<button type="button" class="btn sm" data-mat-auto="sirius-email-registrar" data-id="'+esc(p.id)+'" '+(!p.uso.restantes?'disabled':'')+'>Registrar conta já criada</button><button type="button" class="btn sm perigo" data-mat-auto="sirius-email-excluir" data-id="'+esc(p.id)+'" aria-label="Excluir '+esc(p.email)+' da lista">Excluir e-mail</button></div></article>').join('')+'</div>':'<p class="mat-ig-hint">As compras feitas pelo Hydra aparecem aqui para você reutilizar depois.</p>')+'</section>';
}
export async function sincronizarContasSirius({api,pedidos,contas,sincronizados=new Set(),contexto=''}){
 const resultados=[];
 for(const c of contas){if(!c.email||!c.username)continue;const chave=contexto+'|'+canonicoEmail(c.email)+'|'+c.username;if(sincronizados.has(chave))continue;const p=pedidos.find(p=>canonicoEmail(p.email)===canonicoEmail(c.email));if(!p)continue;
 const r=await api('sirius-mail/pedidos/'+p.id.slice(7)+'/uso',{metodo:'POST',corpo:{username:c.username,registro:c.registro||'instagram:'+c.username}});sincronizados.add(chave);resultados.push(r);
 }
 return resultados;
}

// Plano do lote Sirius na tela: quantas contas, Gmails salvos aproveitados, quantos comprar, preço e total.
export function planoSiriusTela(a){
 const c=a.config||{},q=quantidadeSirius(c.quantas),plano=planoGmails(q,emailsSiriusSalvos(a.pedidosSirius||[],a.usosEmail)),preco=precoEmail('sirius-gmail',a.financeiro,servidorSirius(c));
 return {q,plano,preco,total:totalPlano(plano,preco),botao:textoAutorizacao(plano,preco,reais)};
}
// Escolha rápida 5/10/20/30/40/50 + campo para outro número (até o limite que a extensão aceita).
export function vQuantidadeSirius(a,esc){
 const {q,plano,preco,total}=planoSiriusTela(a),limite=limiteContas(),salvas=plano.aproveitar.reduce((n,x)=>n+x.usar,0);
 const chips=OPCOES_CONTAS.map(n=>'<button type="button" class="btn sm'+(n===q?' primary':'')+'" data-mat-auto="quantas-rapida" data-n="'+n+'" aria-pressed="'+(n===q)+'"'+(n>limite?' disabled title="Lotes acima de '+limite+' contas precisam da versão nova do Companion"':'')+'>'+n+'</button>').join('');
 const plano_='<b>'+q+' conta'+(q===1?'':'s')+'</b>: '+(salvas?salvas+' no'+(plano.aproveitar.length>1?'s':'')+' Gmail'+(plano.aproveitar.length>1?'s':'')+' salvo'+(plano.aproveitar.length>1?'s':'')+' e ':'')+(plano.comprar?'compra '+plano.comprar+' Gmail'+(plano.comprar===1?'':'s')+(preco===null?' (preço indisponível agora)':' × '+reais(preco)+' = <b>'+reais(total)+'</b>'):'nenhuma compra')+'. Cada Gmail faz '+USOS_POR_GMAIL+' contas; quando acaba, o próximo é comprado sozinho, sem passar do total autorizado.';
 return '<div class="mat-quantas"><span>Quantidade de contas</span><div class="mat-quantas-chips" role="group" aria-label="Quantidade de contas">'+chips+'<label class="mat-quantas-outro">Outro<input name="quantas" type="number" min="1" max="'+limite+'" step="1" inputmode="numeric" value="'+esc(String(q))+'"></label></div><p class="mat-ig-hint" data-sirius-plano>'+plano_+'</p></div>';
}
