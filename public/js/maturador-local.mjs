import {responderSiriusLocal} from './maturador-sirius-local.mjs';
import {ehNumeroSms,responderSmsLocal} from './maturador-sms-local.mjs';
import {vProgressoLocal} from './maturador-local-progresso.mjs';
export {vProgressoLocal} from './maturador-local-progresso.mjs';
import {pedirMaturador} from './companion-request.mjs';
import {convidarConforme} from './convite-testador.mjs';
const finais=['concluido','concluido-com-erros','cancelado'];
export function vSessoesLocais(a,esc){const sirius=a.config.dominioCompra==='sirius-gmail'&&a.config.fonteEmail!=='proprio';return `<div class="mt-setup-block"><div class="mt-block-title"><span data-maturador-bot="conta" aria-hidden="true"></span><div><h4>Trabalhe em paralelo</h4><p>Um painel, sessões separadas para cada Instagram.</p></div></div><label>Sessões simultâneas<select name="simultaneas">${[1,2,3,4,5].map(n=>`<option value="${n}" ${Number(a.config.simultaneas||1)===n?'selected':''}>${n===1?'1 · neste Chrome':n+' · com auxiliar local'}</option>`).join('')}</select></label><p class="mat-ig-hint">${sirius?'Com 1 sessão, termina toda a rotina antes de trocar a conta. Com 2 a 5 sessões no auxiliar, a conta criada continua perfil e maturação enquanto a próxima é cadastrada. A Sirius é preparada antes de solicitar cada novo código.':'Todos os formulários são preenchidos em paralelo. Com o mesmo e-mail, uma conta confirma o código por vez; o próximo envio começa 3 segundos após a confirmação anterior. As outras etapas continuam em paralelo. Verificações do Instagram aguardam você.'}</p><details><summary>Conectar auxiliar local · uma vez por sessão</summary><p><a href="/HydraScale-Maturador-Local-4.196.0.zip?v=2" download>Baixar auxiliar local</a> · Extraia e abra “Iniciar auxiliar do Maturador.cmd”. O auxiliar abre cada conta com cloaker (impressão digital do aparelho) e o proxy do pool. Cole o código de conexão exibido na janela.</p><label>Código do auxiliar<input data-local-pair inputmode="numeric" maxlength="8" autocomplete="off" placeholder="8 dígitos"></label><button type="button" class="btn" data-local-action="parear">Conectar auxiliar</button><p role="status">${esc(a.localMensagem||'O modo de 1 sessão continua funcionando sem auxiliar.')}</p></details></div>`;}
export function jobDaFila(f){const itens=f.itens;return {id:f.id,status:f.status,username:itens[0]?.username,email:itens[0]?.email,etapas:[],criadoEm:itens[0]?.job?.criadoEm||f.atualizadoEm,atualizadoEm:f.atualizadoEm,lote:{indice:0,total:itens.length,contas:itens.map(i=>({...i,...(i.job?.lote?.contas?.[0]||{}),email:i.email,username:i.job?.usuarioFinal||i.job?.username||i.username,status:i.status,etapas:i.job?.etapas||[],eventos:i.job?.eventos||[]}))}};}
export function atualizarProgressoLocal(fila,esc,root=document){const box=root.querySelector('[data-local-progress]');if(!box)return false;const html=vProgressoLocal(fila,esc);if(box._matLocalHtml===html)return true;const abertos=new Map([...box.querySelectorAll('[data-local-item]')].map(card=>[card.dataset.localItem,card.querySelector('details')?.open]));box.innerHTML=html;box._matLocalHtml=html;for(const card of box.querySelectorAll('[data-local-item]')){const d=card.querySelector('details');if(d&&abertos.has(card.dataset.localItem))d.open=abertos.get(card.dataset.localItem);}return true;}
export function instalarLocal({estado,owner,render,aviso,esc,aoAtualizar,api}){
  let busy=false;const respostasSirius=new Map();
  const pedir=(tipo,p={})=>pedirMaturador('ESTUDIO_MAT_LOCAL_'+tipo,{ownerKey:owner(),...p},60000);
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-local-action]');if(!b?.dataset.localAction||busy)return;const a=estado();if(!a)return;e.preventDefault();e.stopPropagation();const key=owner();busy=true;b.disabled=true;
    try{
      if(b.dataset.localAction==='parear'){await pedir('PAIR',{codigo:document.querySelector('[data-local-pair]')?.value||''});if(owner()!==key)return;a.localMensagem='Auxiliar conectado. Escolha as contas e inicie pela revisão.';}
      else{const r=await pedir('CONTROL',{acao:b.dataset.localAction,filaId:a.localFila?.id});if(owner()!==key)return;a.localFila=r.fila;}
      if(!atualizarProgressoLocal(a.localFila,esc))render();
    }catch(e){if(owner()===key){a.localMensagem=e.message;aviso(e.message,true);}}finally{busy=false;b.disabled=false;}
  });
  setInterval(async()=>{
    const a=estado();if(busy||!a||a.busy||Number(a.config.simultaneas||1)<2&&(!a.localFila||finais.includes(a.localFila.status)))return;const key=owner();busy=true;
    try{let r=await pedir('STATUS');if(owner()!==key)return;
       if(r.apiPedidos?.length&&api){
         const respostasApi=[];
         for(const p of r.apiPedidos){
           let resultado=respostasSirius.get(p.id);
           if(!resultado){resultado=ehNumeroSms(p.email)?await responderSmsLocal(p,{api}):await responderSiriusLocal(p,{api});respostasSirius.set(p.id,resultado);}
           respostasApi.push({id:p.id,resultado});
         }
         if(owner()!==key)return;r=await pedir('STATUS',{respostasApi});
         for(const p of respostasApi)respostasSirius.delete(p.id);
         if(owner()!==key)return;
       }
const status=document.querySelector('[data-local-status]');if(status){status.hidden=true;status.textContent='';}if(r.fila){a.localFila=r.fila;aoAtualizar?.(jobDaFila(r.fila));atualizarProgressoLocal(r.fila,esc);
         // Convite de testador: cada conta do auxiliar é convidada quando o próprio cadastro confirma.
         convidarConforme((r.fila.itens||[]).map(it=>({username:it.job?.usuarioFinal||it.job?.username||it.username,cadastroConcluido:it.job?.etapas?.some(e=>e.id==='cadastro'&&e.status==='concluido')})),{api,aviso});}}
    catch(e){if(owner()===key){a.localMensagem=e.message;const status=document.querySelector('[data-local-status]');if(status){status.textContent=e.message;status.hidden=false;}}}finally{busy=false;}
  },2500);
}
