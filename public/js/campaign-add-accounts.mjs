// Adicionar contas a uma campanha que já está rodando.
// As contas que já estão na campanha não mudam; as novas recebem o conteúdo inteiro,
// no mesmo ritmo da rotina, a partir do próximo horário livre.
import {prepararPlanoEspalhado,replanejarEspalhado} from './campaign-spread.mjs?v=1';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Agenda só das contas novas. `destinos` são as contas atuais (ficam na frente para manter o deslocamento delas).
export function planoAdicionarContas({posts,rotina,plano,destinos=[],novos=[],preferencias={},inicios={},agenda={},agora=new Date()}){
 const repetidas=novos.filter(k=>destinos.includes(k));
 if(repetidas.length)throw Error('Essa conta já faz parte da campanha.');
 if(!novos.length)return new Map();
 const mapa=prepararPlanoEspalhado(posts,rotina,plano,[...destinos,...novos],preferencias,inicios,agora,agenda);
 const originais=new Map(novos.map(k=>[k,mapa.get(k)||[]]));
 return replanejarEspalhado(originais,new Set(),rotina,plano,agora,preferencias,[...destinos,...novos]);
}

// Contas conectadas que ainda não estão na campanha.
export const contasLivres=(contas,destinos,chave)=>contas.filter(c=>!destinos.includes(chave(c)));

const CSS=`
.hy-addc{position:fixed;inset:0;z-index:2000;display:grid;place-items:center;padding:20px;background:rgb(0 0 0 / .62);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.hy-addc-caixa{width:min(460px,100%);max-height:min(640px,92vh);display:flex;flex-direction:column;padding:22px;border:1px solid #2c2c31;border-radius:18px;background:#0e0e10;color:#f2f2f2;box-shadow:0 24px 70px rgb(0 0 0 / .6);font-family:inherit}
.hy-addc-caixa h2{margin:0 0 8px;font-size:18px;line-height:1.3}
.hy-addc-caixa>p{margin:0 0 14px;color:#b4b4bb;font-size:14px;line-height:1.55}
.hy-addc-todas{align-self:flex-start;margin-bottom:8px;border:0;background:none;color:#e4e4e7;font:inherit;font-size:13px;text-decoration:underline;cursor:pointer;padding:0}
.hy-addc-lista{overflow:auto;display:grid;gap:6px;padding-right:4px}
.hy-addc-lista label{display:flex;align-items:center;gap:10px;padding:9px 12px;border:1px solid #26262b;border-radius:12px;background:#141416;cursor:pointer;font-size:14px}
.hy-addc-lista label:has(input:checked){border-color:#e4e4e7}
.hy-addc-lista img,.hy-addc-lista i{width:30px;height:30px;border-radius:50%;object-fit:cover;background:#26262b;flex:none}
.hy-addc-lista input{width:17px;height:17px;accent-color:#fff;flex:none}
.hy-addc-acoes{display:flex;justify-content:flex-end;gap:10px;margin-top:18px}
.hy-addc-acoes button{min-height:40px;padding:0 18px;border-radius:10px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.hy-addc-nao{border:1px solid #34343a;background:#151517;color:#e4e4e7}
.hy-addc-sim{border:0;background:#fff;color:#111}
.hy-addc-sim:disabled{opacity:.4;cursor:not-allowed}
.hy-addc button:focus-visible{outline:2px solid #fff;outline-offset:2px}
@media (max-width:480px){.hy-addc-acoes{flex-direction:column-reverse}.hy-addc-acoes button{width:100%}}`;

// Caixa para escolher as contas. Resolve com a lista de chaves marcadas (vazia se cancelar).
export function escolherContas({titulo='Adicionar contas',texto='',contas=[]}={}){
 const doc=globalThis.document;if(!doc?.body)return Promise.resolve([]);
 if(!doc.getElementById('hyAddContasCSS')){const st=doc.createElement('style');st.id='hyAddContasCSS';st.textContent=CSS;doc.head.append(st);}
 const anterior=doc.activeElement,fundo=doc.createElement('div');fundo.className='hy-addc';
 const linhas=contas.map(c=>'<label><input type="checkbox" value="'+esc(c.chave)+'">'+(c.foto?'<img src="'+esc(c.foto)+'" alt="" loading="lazy">':'<i aria-hidden="true"></i>')+'<span>@'+esc(c.usuario||c.chave)+'</span></label>').join('');
 fundo.innerHTML='<div class="hy-addc-caixa" role="dialog" aria-modal="true" aria-labelledby="hyAddcTit"><h2 id="hyAddcTit">'+esc(titulo)+'</h2>'+(texto?'<p>'+esc(texto)+'</p>':'')+'<button type="button" class="hy-addc-todas">Marcar todas</button><div class="hy-addc-lista">'+linhas+'</div><div class="hy-addc-acoes"><button type="button" class="hy-addc-nao">Cancelar</button><button type="button" class="hy-addc-sim" disabled>Adicionar e agendar</button></div></div>';
 doc.body.append(fundo);
 const sim=fundo.querySelector('.hy-addc-sim'),caixas=[...fundo.querySelectorAll('.hy-addc-lista input')];
 const marcadas=()=>caixas.filter(x=>x.checked).map(x=>x.value);
 const atualizar=()=>{const n=marcadas().length;sim.disabled=!n;sim.textContent=n?'Adicionar '+n+(n===1?' conta':' contas')+' e agendar':'Adicionar e agendar';};
 return new Promise(resolve=>{
  const fechar=v=>{doc.removeEventListener('keydown',tecla,true);fundo.remove();anterior?.focus?.();resolve(v);};
  const tecla=e=>{if(e.key==='Escape'){e.preventDefault();fechar([]);}};
  doc.addEventListener('keydown',tecla,true);
  fundo.addEventListener('change',atualizar);
  fundo.querySelector('.hy-addc-todas').onclick=()=>{const todas=caixas.every(x=>x.checked);for(const x of caixas)x.checked=!todas;atualizar();};
  fundo.querySelector('.hy-addc-nao').onclick=()=>fechar([]);
  fundo.addEventListener('click',e=>{if(e.target===fundo)fechar([]);});
  sim.onclick=()=>fechar(marcadas());
  (caixas[0]||fundo.querySelector('.hy-addc-nao')).focus();
 });
}
