import {limiteContas} from './sirius-lote.mjs';
import {filaPorEmail,vFilaEmails} from './maturador-fila.mjs';
import {canonicoEmail,provedorEmail,usuarioAutomatico,MAX_CONTAS} from './maturador-lote.mjs';

export function adicionarContaConectada(config,conta){
  const email=String(conta?.email||'').trim().toLowerCase();
  if(!['gmail','outlook'].includes(provedorEmail(email)))throw Error('Escolha um Gmail ou Outlook identificado pela extensão.');
  const anteriores=(config.contas||[]).map((c,i)=>({c,i})).filter(({c})=>c.email||c.username);
  if(anteriores.some(({c})=>canonicoEmail(c.email)===canonicoEmail(email)))throw Error('Este e-mail já está na lista.');
  const max=Math.min(MAX_CONTAS,limiteContas());if(anteriores.length>=max)throw Error('A lista aceita até '+max+' contas por vez.');
  const nova={email,username:usuarioAutomatico(email,new Set(anteriores.map(({c})=>c.username))),pulaLogin:true};
  config.contas=[...anteriores.map(({c})=>c),nova];config.modo='nova';
  return anteriores.map(({i})=>i);
}

export function vContasConectadas(a,esc){
 const contas=a.contasConectadas||[],lista=a.config.contas||[],fila=filaPorEmail(lista);
 const permissao=(id,nome,permitido)=>`<div class="mt-provider ${permitido?'is-ready':''}"><span class="mt-provider-icon ${id}" data-maturador-bot="${id}" aria-hidden="true">${id==='gmail'?'G':'O'}</span><div><b>${nome}</b><small>${permitido?'Acesso permitido':'Autorize a leitura dos códigos'}</small></div><button type="button" class="btn sm" data-mat-auto="permitir-email" data-provedor="${id}">${permitido?'Ver acesso':'Permitir acesso'} ↗</button></div>`;
 return `<section class="mt-mailbox mat-full" aria-label="Usar minhas contas"><div class="mt-section-head"><div><span class="mt-eyebrow">SEUS E-MAILS</span><h4>Sua caixa, seus códigos.</h4><p>Use uma conta sua. O código de confirmação será lido na caixa escolhida.</p></div><span class="mt-badge">Sem compra de e-mail</span></div><div class="mt-providers">${permissao('gmail','Gmail',a.gmailPermitido)}${permissao('outlook','Outlook',a.outlookPermitido)}</div><div class="mt-discovery"><div><b>Encontre suas contas</b><p>Abra o Gmail ou Outlook neste perfil do Chrome. Depois, identifique as caixas abertas.</p></div><button type="button" class="btn prim" data-mat-auto="identificar-emails" ${a.busy?'disabled':''}>${contas.length?'Atualizar contas':'Identificar contas'} ↻</button></div>${a.notaContasConectadas?`<p class="mt-mail-note" role="status">${esc(a.notaContasConectadas)}</p>`:''}<div class="mt-mail-accounts">${contas.length?contas.map((c,i)=>{const ordem=fila.findIndex(g=>g.chave===canonicoEmail(c.email)),usada=ordem>=0;return `<button type="button" class="mt-mail-account ${usada?'selected':''}" data-mat-auto="usar-email-conectado" data-i="${i}" aria-pressed="${usada}" ${usada?'disabled':''}><span class="mt-mail-avatar" aria-hidden="true">${esc(c.email.charAt(0).toUpperCase())}</span><span class="mt-mail-identity"><b>${esc(c.email)}</b><small>${c.provedor==='gmail'?'Gmail':'Outlook'} · ${usada?'Selecionada para o cadastro · E-mail '+(ordem+1):c.origem==='seletor'?'Reconhecida pela Microsoft · pode pedir login':'Disponível para selecionar'}</small></span><span class="mt-mail-check" aria-hidden="true">${usada?String(ordem+1).padStart(2,'0'):'＋'}</span></button>`;}).join(''):'<div class="mt-mail-empty"><span aria-hidden="true">＠</span><div><b>Suas contas aparecem aqui</b><p>Permita o acesso e clique em Identificar contas.</p></div></div>'}</div>${vFilaEmails(a.config,esc)}<p class="mt-privacy"><span aria-hidden="true">◇</span> A senha do seu e-mail não é necessária. Login e verificações adicionais são feitos por você no provedor.</p></section>`;
}
