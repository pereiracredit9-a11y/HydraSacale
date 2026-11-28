// O que a conta vai receber no envio. A prévia e o envio usam a mesma função.
import {contasParaComprar,temLista} from './maturador-hydra.mjs';
const arroba=s=>String(s||'').trim().replace(/^@/,'').toLowerCase();
const texto=s=>String(s||'').trim();
// @usuário base digitado pelo dono: só sai o que o Instagram não aceita.
export const baseDigitada=s=>arroba(s).normalize('NFD').replace(/[^a-z0-9._]/g,'').replace(/\.{2,}/g,'.').replace(/^\.+/,'').slice(0,20).replace(/\.+$/,'');

// Sorteio guardado em memória: os números vistos na prévia são os enviados.
export const novoSorteio=()=>Array.from({length:200},()=>Math.random());
export const sorteioDe=a=>a.sorteio||=novoSorteio();
const leitor=sorteio=>{let i=0;return ()=>i<(sorteio?.length||0)?sorteio[i++]:Math.random();};

// Base digitada vale sempre; ganha números só com várias contas. Sem base: @ da lista, ou o nome com números.
export function contasParaEnvio(c,sorteio){
  const base=baseDigitada(c.usuarioBase),rnd=leitor(sorteio),lista=temLista(c);
  const contas=lista?c.contas:contasParaComprar(c.quantas,base||c.nome,rnd);
  if(!base)return contas.map(x=>({...x}));
  if(contas.length===1)return [{...contas[0],username:base}];
  const usados=new Set();
  return contas.map(x=>{let username;do username=base+Math.floor(rnd()*900+100);while(usados.has(username));usados.add(username);return {...x,username};});
}

export function previaPerfil(c,verificado,sorteio){
  if(c.modo!=='nova'){
    const atual=arroba(c.username),novo=arroba(c.novoUsuario);
    return {nome:texto(c.nomePerfil)||(verificado&&arroba(verificado.username)===atual?texto(verificado.nome):''),usuario:novo||atual||'seuusuario',nota:novo&&novo!==atual?'Se este @ estiver ocupado, o envio tenta variações parecidas.':''};
  }
  const nome=texto(c.nome),base=baseDigitada(c.usuarioBase),lista=temLista(c);
  if(!lista&&!base&&!nome)return {nome,usuario:'seuusuario',nota:''};
  const contas=contasParaEnvio(c,sorteio),nota=[];
  if(lista&&base)nota.push('O @usuário base substitui o @ da lista.');
  if(contas.length>1)nota.push(contas.length+' contas com o mesmo nome. As outras: '+contas.slice(1).map(x=>'@'+(x.username||'seuusuario')).join(', ')+'.');
  return {nome,usuario:contas[0]?.username||'seuusuario',nota:nota.join(' ')};
}
