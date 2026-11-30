import {canonicoEmail,provedorEmail,usuarioAutomatico,MAX_CONTAS} from './maturador-lote.mjs';

export function filaPorEmail(contas=[]){
  const grupos=[],mapa=new Map();
  for(const [indice,c] of contas.entries()){
    if(!c.email)continue;const chave=canonicoEmail(c.email);
    if(!mapa.has(chave)){const g={chave,email:c.email,contas:[],indices:[]};mapa.set(chave,g);grupos.push(g);}
    const g=mapa.get(chave);g.contas.push(c);g.indices.push(indice);
  }
  return grupos;
}

// Mantém os objetos existentes e devolve seus índices para preservar senhas só na memória do controlador.
export function ajustarFilaEmail(config,email,{quantidade,delta=0,remover=false}={}){
  const antes=config.contas||[],grupos=filaPorEmail(antes),i=grupos.findIndex(g=>g.chave===canonicoEmail(email));
  if(i<0)throw Error('Este e-mail não está na fila.');
  const grupo=grupos[i],primeira=grupo.contas[0];
  if(quantidade!==undefined){
    const n=Number(quantidade);
    if(!Number.isInteger(n)||n<1||n>5)throw Error('Escolha de 1 a 5 contas por e-mail.');
    if(!primeira.pulaLogin||primeira.hydra||primeira.tempTf||!['gmail','outlook'].includes(provedorEmail(email)))throw Error('A quantidade por e-mail é usada nas suas caixas conectadas.');
    if(antes.filter(c=>c.email).length-grupo.contas.length+n>MAX_CONTAS)throw Error('A fila aceita até '+MAX_CONTAS+' contas por vez.');
    const usados=new Set(antes.map(c=>c.username));grupo.contas=grupo.contas.slice(0,n);
    while(grupo.contas.length<n){const username=usuarioAutomatico(grupo.email,usados);usados.add(username);grupo.contas.push({...primeira,email:grupo.email,username});}
  }
  if(remover)grupos.splice(i,1);
  else if(delta){if(![-1,1].includes(delta))throw Error('Ordem inválida.');const destino=i+delta;if(destino>=0&&destino<grupos.length)[grupos[i],grupos[destino]]=[grupos[destino],grupos[i]];}
  const ordenadas=grupos.flatMap(g=>g.contas),indices=ordenadas.map(c=>antes.indexOf(c));
  config.contas=ordenadas.length?ordenadas:[{email:'',username:''}];return ordenadas.length?indices:[-1];
}

export function vFilaEmails(config,esc){
  const grupos=filaPorEmail(config.contas||[]);if(!grupos.length)return '';
  return `<section class="mt-email-queue" aria-label="Ordem dos e-mails"><div class="mt-queue-head"><div><b>Sua fila de criação</b><p>Terminamos as contas de um e-mail antes de passar ao próximo.</p></div><span>${config.contas.filter(c=>c.email).length} / ${MAX_CONTAS} contas</span></div><ol>${grupos.map((g,i)=>{const c=g.contas[0],propria=c.pulaLogin&&!c.hydra&&!c.tempTf&&['gmail','outlook'].includes(provedorEmail(c.email));return `<li><span class="mt-queue-order">${i+1}</span><div class="mt-queue-email"><b>${esc(g.email)}</b><small>${g.contas.length} conta(s) · ${i===0?'começa por este e-mail':'depois do e-mail '+i}</small></div>${propria?`<label>Contas<select name="fila-quantidade" data-fila-quantidade="${i}" aria-label="Quantidade de contas para ${esc(g.email)}">${[1,2,3,4,5].map(n=>`<option value="${n}" ${n===g.contas.length?'selected':''}>${n}</option>`).join('')}</select></label>`:`<span class="mt-queue-fixed">${g.contas.length} conta(s)</span>`}<div class="mt-queue-actions"><button type="button" class="btn sm" data-mat-auto="fila-subir" data-fila-i="${i}" aria-label="Mover ${esc(g.email)} para cima" ${i===0?'disabled':''}>↑</button><button type="button" class="btn sm" data-mat-auto="fila-descer" data-fila-i="${i}" aria-label="Mover ${esc(g.email)} para baixo" ${i===grupos.length-1?'disabled':''}>↓</button><button type="button" class="btn sm" data-mat-auto="fila-remover" data-fila-i="${i}" aria-label="Remover ${esc(g.email)} da fila">×</button></div></li>`;}).join('')}</ol><p class="mt-queue-policy">Falhas de uma conta ficam registradas e a fila segue para a próxima. Verificações de segurança e troca inesperada de sessão pedem sua atenção.</p></section>`;
}
