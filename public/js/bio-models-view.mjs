import {modeloBioPriv} from './bio-model.mjs';
import {prepararModelo,gerarCodigoModelo,lerCodigoModelo,aplicarModelo} from './bio-model-share.mjs';
const estados=new WeakMap();
const NOME='Priv Premium · Recuperação 50%';
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function estado(s){if(!estados.has(s))estados.set(s,{nome:'Meu modelo Hydra Priv',codigo:'',entrada:'',modelo:null,anterior:null,aberto:false,mensagem:'',erro:false});return estados.get(s);}
export function vModelosBio(s,esc){
 const u=estado(s),m=u.modelo,p=m?.pagina;
 return `<section class="bio-modelos" id="bioEditorModelos" aria-labelledby="bioModelosTitulo"><div class="bio-modelo-intro"><span class="rotulo">COMECE COM UMA ESTRUTURA PRONTA</span><h2 id="bioModelosTitulo">Seu modelo, pronto para ganhar a sua identidade.</h2><p>Use o modelo incluído, ajuste os planos e compartilhe sua configuração por código.</p></div><div class="bio-modelo-card"><div class="bio-modelo-mini" aria-hidden="true"><span></span><b>Seu acesso.<em>Exclusivo.</em></b><i>1 mês <strong>R$ 19,90</strong></i><i>3 meses <strong>R$ 49,90</strong></i><i>6 meses <strong>R$ 89,90</strong></i><small>POPUP · 50% OFF</small></div><div class="bio-modelo-resumo"><span class="bio-modelo-tag">MODELO INCLUÍDO</span><h3>Priv Premium</h3><p>Três planos organizados, visual laranja, oferta de saída com 50%, transição de 5 segundos e mapa de calor ativado.</p><div class="bio-modelo-badges"><span>3 planos</span><span>Popup pronto</span><span>Mobile</span></div><button type="button" class="btn prim" data-bio-model-action="preset">Usar este modelo</button><button type="button" class="btn" data-bio-model-action="preset-code">Código deste modelo</button><small>Preços de exemplo. Configure seus links e dados Pix antes de publicar. A aplicação altera somente o rascunho.</small></div></div><div class="bio-modelo-ferramentas"><span>Seus dados de perfil e Pix continuam sendo os da sua conta.</span><button type="button" class="btn sm" data-bio-model-action="undo" ${u.anterior?'':'disabled'}>Desfazer aplicação</button></div>${u.mensagem?`<p class="bio-modelo-mensagem ${u.erro?'erro':''}" role="${u.erro?'alert':'status'}">${esc(u.mensagem)}</p>`:''}<details class="bio-model-share" data-bio-model-share ${u.aberto?'open':''}><summary><span>Compartilhar ou importar por código</span><small>Layout, planos e popup em um só código</small><b aria-hidden="true">+</b></summary><div class="bio-model-share-grid"><section><h3>Compartilhar meu modelo</h3><p>Gera um código com textos, cores, planos e configurações. Dados Pix, perfil, mídias e links de pagamento ficam fora.</p><label class="bio-campo">Nome do modelo<input data-bio-model-name maxlength="60" value="${esc(u.nome)}"></label><div class="acoes"><button type="button" class="btn" data-bio-model-action="generate">Gerar código</button><button type="button" class="btn" data-bio-model-action="copy" ${u.codigo?'':'disabled'}>Copiar código</button></div>${u.codigo?`<label class="bio-campo">Código para compartilhar<textarea data-bio-model-output readonly rows="4" spellcheck="false">${esc(u.codigo)}</textarea></label>`:''}</section><section><h3>Importar um modelo</h3><p>Cole um código Hydra Priv, confira os planos e aplique no seu rascunho. Seus pagamentos serão configurados por você.</p><label class="bio-campo">Código recebido<textarea data-bio-model-input rows="5" maxlength="24000" spellcheck="false" placeholder="BIOPRIV1.…">${esc(u.entrada)}</textarea></label><button type="button" class="btn" data-bio-model-action="analyze">Conferir modelo</button>${m?`<div class="bio-model-import-review"><span class="rotulo">CONFIRA ANTES DE APLICAR</span><h4>${esc(m.nome)}</h4><ul>${p.botoes.map(b=>`<li><span>${esc(b.titulo)}${b.ativo?'':' · oculto'}</span><b>${esc(money(b.centavos))}</b></li>`).join('')}</ul><p>Oferta de saída: ${p.saida.ativa?p.saida.desconto+'% de desconto':'desativada'} · Transição: ${p.transicao.ativa?p.transicao.segundos+' segundos':'desativada'}</p><small>Seus dados de perfil, endereço público e Pix são mantidos. Os links dos planos ficam vazios para configurar seus próprios checkouts.</small><button type="button" class="btn prim" data-bio-model-action="import">Aplicar no rascunho</button></div>`:''}</section></div></details></section>`;
}
export function instalarModelosBio(get,onAlterado,render){
 document.addEventListener('click',e=>{const b=e.target.closest('[data-bio-editor-alvo]');if(b)document.getElementById(b.dataset.bioEditorAlvo)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'start'});});
 document.addEventListener('toggle',e=>{if(e.target.matches?.('[data-bio-model-share]')){const s=get();if(s)estado(s).aberto=e.target.open;}},true);
 document.addEventListener('input',e=>{const s=get();if(!s)return;const u=estado(s);
  if(e.target.matches('[data-bio-model-name]'))u.nome=e.target.value;
  if(e.target.matches('[data-bio-model-input]')){u.entrada=e.target.value;u.modelo=null;const preview=document.querySelector('.bio-model-import-review');if(preview)preview.hidden=true;}
 });
 document.addEventListener('click',async e=>{
  const button=e.target.closest('[data-bio-model-action]');if(!button)return;
  const s=get();if(!s?.rascunho)return;const u=estado(s);u.erro=false;u.mensagem='';
  try{
   const acao=button.dataset.bioModelAction;
   if(acao==='preset'||acao==='import'){
    const m=acao==='preset'?prepararModelo(modeloBioPriv(),NOME):lerCodigoModelo(u.entrada);
    u.anterior=structuredClone(s.rascunho);s.rascunho=aplicarModelo(s.rascunho,m);u.nome=m.nome;
    u.mensagem='Modelo aplicado ao rascunho. Revise os preços e configure seus links e Pix. A página publicada não foi alterada.';onAlterado();
   }
   if(acao==='undo'&&u.anterior){s.rascunho=u.anterior;u.anterior=null;u.mensagem='A aplicação do modelo foi desfeita no rascunho.';onAlterado();}
   if(acao==='generate'){u.codigo=gerarCodigoModelo(s.rascunho,u.nome);u.aberto=true;u.mensagem='Código gerado. Compartilhe somente com quem você escolher.';}
   if(acao==='preset-code'){u.codigo=gerarCodigoModelo(modeloBioPriv(),NOME);u.aberto=true;u.mensagem='Código do modelo Priv Premium pronto para copiar. Seu rascunho não foi alterado.';}
   if(acao==='analyze'){u.modelo=lerCodigoModelo(u.entrada);u.aberto=true;u.mensagem='Código conferido. Revise os planos abaixo antes de aplicar.';}
   if(acao==='copy'){
    if(!u.codigo)throw Error('Gere o código antes de copiar.');
    try{await navigator.clipboard.writeText(u.codigo);if(get()!==s)return;u.mensagem='Código copiado. Você já pode compartilhá-lo.';}
    catch{if(get()!==s)return;document.querySelector('[data-bio-model-output]')?.select();u.mensagem='Selecione e copie o código exibido.';}
   }
  }catch(err){u.erro=true;u.mensagem=err.message;u.aberto=true;}
  if(get()===s)render();
 });
}
