// Contra queda em massa: cada conta posta num minuto próprio, no máximo 12 por dia e nunca dois no mesmo horário.
// Só vale para rotinas novas (rotina.espalhar); campanhas que já existem continuam exatamente como estavam.
import {janelaRotina} from './library-model.mjs?v=ultimo1';
import {prepararPlanoContas,replanejar} from './library-plans.mjs?v=4.192.0-conta2';

export const POR_DIA_MAX=12,POR_DIA_PADRAO=5;
export function faixaPorDia(n){
 if(n<=3)return {tipo:'aquecimento',texto:'Bom para aquecimento'};
 if(n<=5)return {tipo:'bom',texto:'Bom'};
 if(n<=7)return {tipo:'recomendado',texto:'Razoável · recomendado'};
 return {tipo:'risco',texto:'Escala rápida · risco'};
}
// N posts distribuídos por igual entre o primeiro e o último horário.
export function rotinaPorDia(r,n){
 const q=Math.min(POR_DIA_MAX,Math.max(1,Math.round(Number(n))||1));let dur=720;
 try{dur=janelaRotina(r).duracao;}catch{}
 return {...r,ultimoFixo:false,quantidade:q,intervalo:q>1?Math.max(1,Math.floor(Math.min(dur,1439)/(q-1))):Math.min(1440,Math.max(1,dur))};
}
export const rotinaNova=base=>rotinaPorDia({data:'',proximo:true,hora:'08:00',fim:'20:00',dias:[0,1,2,3,4,5,6],...base,espalhar:true},POR_DIA_PADRAO);

const hash=s=>{let h=2166136261;for(const ch of String(s))h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;h^=h>>>15;h=Math.imul(h,2246822519)>>>0;return (h^h>>>13)>>>0;};
const rotinaDaConta=(rotina,pref={})=>({...rotina,...(pref.personalizar||pref.usarModelo?pref.rotina||{}:{})});
function conferirLimite(rotina,destinos,preferencias){
 for(const k of destinos)if(Number(rotinaDaConta(rotina,preferencias[k]).quantidade)>POR_DIA_MAX)throw Error('Use no máximo '+POR_DIA_MAX+' publicações por dia em cada conta.');
}
// Janela (em minutos) em que a conta pode cair depois do horário da grade: menos de 1 h e menos que o intervalo.
const larguras=intervalo=>{const w=Math.min(60,Math.max(1,Math.floor(Number(intervalo))||60)),dia=Math.floor(w/6);return {base:w-dia,dia};};
// Minuto fixo de cada conta (pelo identificador); na mesma campanha duas contas não repetem enquanto houver minuto livre.
// Conta acrescentada depois vai para o fim da fila e não muda o minuto das anteriores.
function minutoDaConta(key,ordem,largura){
 const usados=new Set(),lista=ordem.includes(key)?ordem:[...ordem,key];
 for(const k of lista){
  if(usados.size>=largura)usados.clear();
  let m=hash(k)%largura;while(usados.has(m))m=(m+1)%largura;
  usados.add(m);if(k===key)return m;
 }
}
// Desloca os horários de uma conta. A variação do dia é a mesma para todas, então ninguém passa a coincidir.
export function espalharLista(lista,key,ordem,rotina){
 if(!rotina.espalhar)return lista;
 const intervalo=Math.max(1,Number(rotina.intervalo)||60),l=larguras(intervalo),fixo=minutoDaConta(key,ordem,l.base);let antes=null,grade=null;
 return lista.map(p=>{const original=Date.parse(p.quando+'Z'),vez=l.dia?hash('dia/'+p.quando.slice(0,10))%(l.dia+1):0;
  let t=original+(fixo+vez)*60000;
  if(antes!==null){const folga=original>grade?Math.min(original-grade,intervalo*60000):intervalo*60000;t=Math.max(t,antes+folga);}
  antes=t;grade=original;return {...p,quando:new Date(t).toISOString().slice(0,16)};});
}
// O espalhamento substitui o "deslocamento entre contas" antigo.
const semDeslocamento=(plano,preferencias)=>[{...plano,deslocamento:0},Object.fromEntries(Object.entries(preferencias).map(([k,p])=>[k,p?.plano?{...p,plano:{...p.plano,deslocamento:0}}:p]))];

export function prepararPlanoEspalhado(posts,rotina,plano,destinos,preferencias={},inicios={},agora=new Date(),agendas={}){
 if(!rotina?.espalhar)return prepararPlanoContas(posts,rotina,plano,destinos,preferencias,inicios,agora,agendas);
 conferirLimite(rotina,destinos,preferencias);
 const [p,prefs]=semDeslocamento(plano||{},preferencias),mapa=prepararPlanoContas(posts,rotina,p,destinos,prefs,inicios,agora,agendas);
 return new Map([...mapa].map(([k,l])=>[k,agendas?.[k]?l:espalharLista(l,k,destinos,rotinaDaConta(rotina,preferencias[k]))]));
}
export function replanejarEspalhado(previstos,feitos,rotina,plano,agora=new Date(),preferencias={},ordem=null){
 if(!rotina?.espalhar)return replanejar(previstos,feitos,rotina,plano,agora,preferencias);
 const destinos=ordem||[...previstos.keys()];conferirLimite(rotina,destinos,preferencias);
 const [p,prefs]=semDeslocamento(plano||{},preferencias),mapa=replanejar(previstos,feitos,rotina,p,agora,prefs);
 return new Map([...mapa].map(([k,l])=>[k,espalharLista(l,k,destinos,rotinaDaConta(rotina,preferencias[k]))]));
}

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function vPostsPorDia(rotina){
 const n=Number(rotina.quantidade),f=faixaPorDia(n);
 return '<div class="lb-ritmos lb-escolha-dia" role="group" aria-label="Posts por dia em cada conta"><b>Posts por dia em cada conta</b>'+Array.from({length:POR_DIA_MAX},(_,i)=>'<button type="button" data-lb="por-dia" data-v="'+(i+1)+'" aria-pressed="'+(n===i+1)+'">'+(i+1)+'</button>').join('')+'<span class="lb-faixa '+f.tipo+'" role="status">'+esc(f.texto)+'</span></div>'
  +'<p class="lb-note">Cada conta posta num minuto diferente dentro da hora (por exemplo 18:03, 18:17, 18:41), com uma pequena variação de um dia para o outro. Nunca todas no mesmo minuto.</p>';
}
