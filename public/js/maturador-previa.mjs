import {usuarioAutomatico} from './maturador-lote.mjs';
// O que a conta vai receber no envio. A prévia e o envio usam a mesma função.
import {contasParaComprar,temLista,comprasPendentes,usaMesmoSirius} from './maturador-hydra.mjs';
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
  const contas=lista?c.contas.map(x=>({...x})):contasParaComprar(c.quantas,base||c.nome,rnd);
  if(lista&&usaMesmoSirius(c)&&contas.length===1&&contas[0].hydra){
    const n=Math.min(5,Math.max(1,Math.trunc(Number(c.quantas))||1)),usados=new Set(contas.map(x=>x.username));
    while(contas.length<n){const username=usuarioAutomatico(contas[0].email,usados,rnd);usados.add(username);contas.push({...contas[0],username});}
  }
  if(lista&&!usaMesmoSirius(c)&&comprasPendentes(c)){const usados=new Set(contas.map(x=>x.username));for(const x of contasParaComprar(comprasPendentes(c),base||c.nome,rnd)){let n=1,u=x.username;while(usados.has(u))u=x.username.slice(0,26)+String(n++);usados.add(u);contas.push({...x,username:u});}}
  if(!base)return contas.map(x=>({...x}));
  if(contas.length===1&&!c.continuarSequencia)return [{...contas[0],username:base}];
  const inicio=Math.min(99999,Math.max(0,Math.floor(Number(c.inicioSequencia??8)||0)));
  return contas.map((x,i)=>({...x,username:base+String(inicio+i).padStart(2,'0')}));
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

export function configParaMaisUma(c,email,pedido,usados=new Set()){
 const anterior=c.contas?.find(x=>x.email===email)||{},base=baseDigitada(c.usuarioBase);
 let username=usuarioAutomatico(email,usados);
 if(base){let n=Math.max(0,Math.floor(Number(c.inicioSequencia??8)||0));while(usados.has(base+String(n).padStart(2,'0')))n++;username=base+String(n).padStart(2,'0');}
 return {...c,modo:'nova',usuarioBase:base,continuarSequencia:!!base,inicioSequencia:base?Number(username.slice(base.length)):c.inicioSequencia,quantas:1,simultaneas:1,email,username,contas:[{...anterior,email,username,pulaLogin:true,...(pedido?{hydra:true}:{})}],...(pedido?.provedor==='sirius'?{dominioCompra:'sirius-gmail',fonteEmail:'comprar'}:{fonteEmail:'proprio',dominioCompra:'mail.com'})};
}
