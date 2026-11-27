import {pedirMaturador} from './companion-request.mjs';
import {vWizardInstagram,vAndamentoInstagram} from './maturador-instagram-wizard.mjs';
import {adicionarAoCofre} from './cofre.mjs';
import {carregarConfigMaturador,salvarConfigMaturador,configPublicaMaturador} from './maturador-autosave.mjs';
import {criarRepositorioRascunhos,contextoRascunhosStory} from './story-drafts.mjs';
import {estiloSticker,estiloMencao} from './story-editor.mjs';
import {relatorioInstagram} from './maturador-rotina.mjs';
import {STORY_PADRAO_ID,STORY_PADRAO,imagemPretaDataUrl,PRESETS,MENCAO_OBRIGATORIA} from './maturador-padroes.mjs';
import {registrosDoJob,salvarRegistros,listarRegistros,limparHistorico,planoRefazer,aplicarPlano,finalizado,contasCriadasDoJob,registroCriado} from './maturador-historico.mjs';
import {vHistoricoInstagram} from './maturador-historico-view.mjs';
import {atualizarChecklist} from './maturador-checklist.mjs';
import {analisarLista,validarLote,sugerirUsuario,usuarioAutomatico,contasPublicas,canonicoEmail,provedorEmail,limparUsuario as usuarioLimpo,MAX_CONTAS} from './maturador-lote.mjs';
import {adicionarContaHydra,codigosEnviados,conferirEmailHydra,emailHydra,emailsExpirados,entregarCodigoHydra,escolherPedido,comprarEmailDaVez,contasParaComprar,resumoCompra,temLista,semProvisorios} from './maturador-hydra.mjs';
import {linhasResumo,vResumo,vConferencia,conferenciaDe,tituloStory,buscarFinanceiro,impedimento} from './maturador-resumo.mjs';
const VERSION='4.127.0';
// Instagram password of the running list: memory only (never state/storage/HTML), used for the final "Contas criadas" card and file.
let entrega=null;
const owner=S=>[S.loginUsuario?.id||'local',S.integracaoId||'local',S.contaId||'local'].join('/');
const terminal=j=>!j || ['concluido','concluido-com-erros','cancelado'].includes(j.status);
const limparUsuario=s=>String(s||'').trim().replace(/^@/,'').toLowerCase();
const usuarioSelecionado=S=>limparUsuario(S.integracoes?.find(i=>i.id===S.integracaoId)?.contas.find(c=>c.id===S.contaId)?.usuario||S.maturador?.dados?.conta);
// Escolha automática: só aba da conta pedida. Escolha explícita (aceitarOutraConta): qualquer aba logada serve, porque a extensão troca de conta sozinha ao iniciar.
export function selecionarAbaInstagram(abas,username,tabId,{aceitarOutraConta=false}={}){const esperado=limparUsuario(username),compativeis=abas.filter(t=>t.sessionLooksActive&&t.username&&(!esperado||limparUsuario(t.username)===esperado)),achada=compativeis.find(t=>t.id===Number(tabId))||(compativeis.length===1?compativeis[0]:null);if(achada||!aceitarOutraConta)return achada;return abas.find(t=>t.id===Number(tabId)&&t.sessionLooksActive&&t.username)||null;}
// Perfil "verificado" para uma aba escolhida: se a aba está em outra conta, vale a conta pedida e a extensão troca ao iniciar.
export function perfilDaAba(tab,username){const esperado=limparUsuario(username),igual=!esperado||limparUsuario(tab.username)===esperado;return igual?{username:tab.username,tabId:tab.id,fotoUrl:tab.fotoUrl,nome:tab.nome}:{username:esperado,tabId:tab.id,trocar:true,abaConta:tab.username};}
const defaults=()=>({modo:'existente',conectarZernio:true,username:'',bio:'',profissional:true,tipo:'creator',categoria:'Blog pessoal',navegar:true,destino:'feed',minutos:1,intervalo:3,email:'',contas:[{email:'',username:''}],nome:'',nascimento:'2005-03-30',segundoPlano:true,ritmoHumano:true,curtir:true,salvarPosts:true,limiteCurtidas:3,limiteSalvos:3,comentar:false,padraoComentario:1,comentariosTexto:'ME SIGAM QUE EU SIGO DE VOLTA AMOR',limiteComentarios:2,seguir:false,perfisSeguir:'virginia\nmetropoles\nneymarjr\nonlyfans',dm:false,dmTexto:'Olá! Esta é uma mensagem de teste para minha própria conta.',quantas:1,usuarioBase:'',nomePerfil:'',novoUsuario:'',publicarStory:true,storyId:STORY_PADRAO_ID});
export async function prepararAcervoInstagram(S,{bio='',foto=''}={}){
  const a=estadoInstagram(S);if(!a||a.busy||!terminal(a.job))throw Error('Termine a preparação atual antes de trocar foto e bio.');
  a.config={...defaults(),modo:'existente',username:usuarioSelecionado(S),bio:String(bio),profissional:false,navegar:false};
  a.foto=foto;a.aberto=true;a.passo=1;a.editouConfig=true;a.configCarregada=true;a.tabId=null;a.perfilVerificado=null;
  a.mensagem='Foto e bio vieram do acervo. Confira o perfil de destino e revise as etapas antes de iniciar.';
  await salvarConfigMaturador(owner(S),configPublicaMaturador(a.config),foto,1);
}
export async function guardarIdentidadeAcervo(owner,username,{bio='',foto=''}={}){
  const config={...defaults(),modo:'existente',username:limparUsuario(username),bio:String(bio),profissional:false,navegar:false};
  if(!config.username)throw Error('O destino precisa ter um usuário Instagram identificado.');
  await salvarConfigMaturador(owner,config,foto,1);
}
export function estadoInstagram(S){const u=S.maturador;if(!u)return null;if(!u.instagram)u.instagram={aberto:false,config:{...defaults(),username:usuarioSelecionado(S)},passo:0,job:null,abas:[],mensagem:'',conectado:false,busy:false};if(u.instagram.config.modo==='existente'&&!u.instagram.config.username&&!u.instagram.editouUsuario)u.instagram.config.username=usuarioSelecionado(S);return u.instagram;}
const botao=(a,label,attrs='',cls='')=>`<button type="button" class="btn ${cls}" data-mat-auto="${a}" ${attrs}>${label}</button>`;
// Cada conta criada vai sozinha para o Cofre assim que o cadastro dela é confirmado (sem esperar a rotina
// terminar, e mesmo que só 1, 3 ou 4 das 5 saiam). Sem PIN: só a chave pública é usada. Id = usuário (nunca duplica).
const noCofre=new Set();
const idCofre=usuario=>'ig:'+usuario;
function guardarNoCofre(S,j,a){
  if(!entrega||!j?.id||!j.lote||!(entrega.owner===owner(S)||entrega.jobId===j.id))return;
  const novas=contasCriadasDoJob(j).filter(c=>c.username&&!noCofre.has(idCofre(c.username)));
  if(!novas.length)return;
  const chaves=novas.map(c=>idCofre(c.username));chaves.forEach(k=>noCofre.add(k));
  const itens=novas.map(c=>{const x=entrega.contas.find(y=>y.username===c.username)||{};return {id:idCofre(c.username),dados:{usuario:c.username,email:x.email||c.email||'',senha:x.senha||entrega.senha,rede:'Instagram',status:'Criada',criadaEm:Date.now()}};});
  adicionarAoCofre(S.loginUsuario?.id||'local',itens).then(feito=>{if(!feito){chaves.forEach(k=>noCofre.delete(k));if(a&&!a.avisouCofre){a.avisouCofre=true;a.mensagem='Para guardar estas contas e senhas, crie o PIN do Cofre no menu lateral. Depois elas aparecem lá.';}}}).catch(()=>chaves.forEach(k=>noCofre.delete(k)));
}
export function vPreparacaoInstagram(S,u,esc){
  const a=estadoInstagram(S),j=a.job,c=a.config,_cofre=guardarNoCofre(S,j,a),ocupado=!terminal(j),download=`<a class="btn sm" href="/api/extensao-story/download?v=${VERSION}" download>Baixar extensão · v${VERSION}</a>`;
  if(!a.aberto)return `<section class="mat-instagram-intro mat-panel"><span class="mat-instagram-icon" aria-hidden="true">↗</span><div><span class="mat-kicker">CONTA E ROTINA</span><h2>Seu perfil, pronto para começar.</h2><p>Foto, bio, conta profissional e navegação no Instagram. Tudo acompanhado pela extensão.</p></div>${botao('abrir',ocupado?'Acompanhar preparação →':'Preparar Instagram →','','prim')}</section>`;
  return `<section class="mat-instagram mat-panel" aria-label="Preparar Instagram"><div class="mat-title"><div><span class="mat-kicker">PREPARAR INSTAGRAM / EXTENSÃO</span><h2>${ocupado?'Acompanhe cada etapa.':'Do cadastro à primeira rotina.'}</h2><p>Use o mesmo perfil do Chrome para o Hydra Scale e o Instagram.</p></div>${botao('fechar','Recolher','','sm')}</div><div class="mat-instagram-connection"><span class="mat-connection-dot ${a.conectado?'on':''}"></span><span>${a.conectado?'Companion '+VERSION+' conectado':'Conecte a extensão para executar as etapas'}</span><span class="mat-ig-verified ${a.perfilVerificado?'verified':''}">${a.perfilVerificado?'@'+esc(a.perfilVerificado.username)+' / aba '+a.perfilVerificado.tabId:c.modo==='nova'&&a.conectado?'Pronto para criar nova conta':'Perfil não verificado'}</span>${botao('conectar','Testar conexão',a.busy?'disabled':'','sm')}${download}</div>${a.mensagem?`<p class="mat-instagram-message" role="status">${esc(a.mensagem)}</p>`:''}
  ${j?vAndamentoInstagram({...a,senhaEntrega:entrega&&(entrega.owner===owner(S)||(j.id&&entrega.jobId===j.id))?entrega.senha:'',revelarSenha:!!a.revelarSenha},esc):''}
  ${!ocupado?vWizardInstagram(S,a,esc):''}${vHistoricoInstagram(a,esc)}</section>`;
}
export function instalarPreparacaoInstagram(S,renderBase,aviso,api){
  const a=()=>estadoInstagram(S), get=id=>document.getElementById(id);let pending=0;
  const repo=criarRepositorioRascunhos();let saveTimer;
  function salvarAutomatico(){const state=a();if(!state)return;state.editouConfig=true;const key=owner(S),config=configPublicaMaturador(state.config),foto=state.foto||'',passo=state.passo||0;clearTimeout(saveTimer);saveTimer=setTimeout(async()=>{try{await salvarConfigMaturador(key,config,foto,passo);if(owner(S)===key){state.configSalvoEm=Date.now();const label=document.querySelector('[data-mat-config-save]');if(label)label.textContent='Configuração salva às '+new Date(state.configSalvoEm).toLocaleTimeString('pt-BR');}}catch(e){if(owner(S)===key){state.erroAutosave=e.message;const label=document.querySelector('[data-mat-config-save]');if(label)label.textContent='Não foi possível salvar automaticamente. '+e.message;}}},400);}
  async function carregarConfiguracao(state,key){if(state.configCarregada)return;try{const r=await carregarConfigMaturador(key);if(owner(S)!==key)return;if(r&&!state.editouConfig){state.config={...defaults(),...r.config};if(!r.config.padraoComentario)state.config.comentar=false;/* Story com link + menção é obrigatório em toda rotina */if(!state.config.publicarStory||!state.config.storyId){state.config.publicarStory=true;state.config.storyId=state.config.storyId||STORY_PADRAO_ID;}state.foto=r.foto||'';state.passo=Math.min(2,r.passo||0);state.configSalvoEm=r.em;}state.configCarregada=true;}catch(e){state.erroAutosave=e.message;state.configCarregada=true;}}
  async function carregarStories(state,key){const lista=await repo.listar(contextoRascunhosStory(S));if(owner(S)===key)state.stories=lista;}
  async function storyDaRotina(state,key){if(state.config.storyId===STORY_PADRAO_ID){const imageDataUrl=await imagemPretaDataUrl();if(owner(S)!==key)throw Error('A conta mudou durante a revisão.');return {imageDataUrl,link:STORY_PADRAO.link,buttonText:STORY_PADRAO.textoBotao,style:estiloSticker({}),mention:{username:MENCAO_OBRIGATORIA,...estiloMencao({})}};}const registro=await repo.abrir(contextoRascunhosStory(S),state.config.storyId);if(owner(S)!==key)throw Error('A conta mudou durante a revisão.');const meta=state.stories?.find(s=>s.id===registro.id);if(!meta||meta.atualizadoEm!==registro.atualizadoEm){await carregarStories(state,key);throw Error('O Story foi alterado. Revise o rascunho selecionado e confirme novamente.');}const imageDataUrl=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Não foi possível ler a imagem do Story.'));r.readAsDataURL(registro.arquivo);});if(owner(S)!==key)throw Error('A conta mudou durante a revisão.');const d=registro.dados;return {imageDataUrl,link:d.link,buttonText:d.textoBotao||'Ver mais',style:estiloSticker(d),mention:{username:String(d.mencao||MENCAO_OBRIGATORIA).replace(/^@/,''),...estiloMencao(d)}};}
  // Passwords live only in this closure (and in the password inputs): never in state, autosave, HTML or events.
  // They are restored into freshly drawn inputs, wiped after a successful start, on cancel/new routine and on context change.
  const seg={key:'',senhas:[],padrao:''};
  // Only in memory: the Instagram password of the running list, used solely for the "contas criadas" file the user asks for.
  // The extension never receives it back and it is dropped on reload.
  function contasCriadasTxt(job){
    if(!entrega||(entrega.owner!==owner(S)&&!(job?.id&&entrega.jobId===job.id)))return null;
    const ok=(job?.lote?.contas||[]).filter(c=>(c.etapas||[]).some(e=>e.id==='cadastro'&&e.status==='concluido')||(c.status==='concluido'));
    const linhas=ok.map(c=>{const mail=(entrega.contas.find(x=>x.username===c.username)||{}).email||c.email||'';return 'Usuário: @'+c.username+'\nSenha: '+entrega.senha+'\nE-mail: '+mail;});
    return 'Contas criadas pelo Hydra Scale · '+new Date().toLocaleString('pt-BR')+'\n(guarde em local seguro e apague este arquivo depois)\n\n'+(linhas.length?linhas.join('\n\n'):'Nenhuma conta foi criada nesta execução.')+'\n';
  }
  function segredos(){const k=owner(S);if(seg.key!==k){seg.key=k;seg.senhas=[];seg.padrao='';}return seg;}
  function limparSegredos(){seg.senhas=[];seg.padrao='';for(const el of document.querySelectorAll('#matInstagramForm input[name="conta-senha"],#matInstagramForm input[name="senhaPadrao"],#matIgColar,#matIgSenhaRetomar,[data-retomar-conta]'))el.value='';}
  function restaurarSenhas(){const form=get('matInstagramForm');if(!form||form.dataset.context!==owner(S))return;const s=segredos();for(const el of form.querySelectorAll('input[name="conta-senha"]')){const v=s.senhas[Number(el.dataset.i)];if(v&&!el.value)el.value=v;}const p=form.elements.senhaPadrao;if(p&&s.padrao&&!p.value)p.value=s.padrao;}
  if(globalThis.MutationObserver&&document.body)new MutationObserver(()=>{restaurarSenhas();atualizarChecklist(get('matInstagramForm'));const s=a();if(s&&s.passo===2&&!s.financeiroEm&&s.config.modo==='nova'&&typeof api==='function'&&get('matInstagramForm'))revisar();}).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('input',()=>atualizarChecklist(get('matInstagramForm')));document.addEventListener('change',()=>atualizarChecklist(get('matInstagramForm')));
  function adicionarDoPool(st,contas){
    const c=st.config,list=c.contas||=[{email:'',username:''}],s=segredos();let n=0;
    const existentes=new Set(list.map(x=>canonicoEmail(x.email)).filter(Boolean)),usados=new Set(list.map(x=>x.username).filter(Boolean));
    for(const conta of contas){
      if(!conta||conta.criadas>=5||existentes.has(canonicoEmail(conta.email)))continue;
      const vazio=list.length===1&&!list[0].email;if(!vazio&&list.length>=MAX_CONTAS)break;
      const i=vazio?0:list.length,username=usuarioAutomatico(conta.email,usados);usados.add(username);existentes.add(canonicoEmail(conta.email));
      list[i]={email:conta.email,username};s.senhas[i]=conta.senha;n++;
    }
    if(n){c.modo='nova';if(!c.nascimento)c.nascimento='2005-03-30';if(!String(c.nome||'').trim())c.nome=usuarioAutomatico((contas[0]||{}).email||'conta',new Set());}
    return n;
  }
  const render=()=>{renderBase();restaurarSenhas();};
  const escHtml=s=>String(s??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';');
  // Resumo e conferência são redesenhados juntos; o saldo é consultado de novo no máximo a cada 15 s.
  function atualizarResumo(state,form){
    const lista=form.querySelector('[data-review-lista]'),box=form.querySelector('[data-conferencia]');
    if(lista)lista.innerHTML=vResumo(linhasResumo(state.config,{foto:state.foto,story:tituloStory(state.config,state.stories)}),escHtml);
    if(box)box.innerHTML=vConferencia(conferenciaDe(state),escHtml);
    if(state.passo===2&&state.config.modo==='nova'&&typeof api==='function'&&Date.now()-(state.financeiroEm||0)>15000){state.financeiroEm=Date.now();const key=owner(S);buscarFinanceiro(api).then(f=>{if(owner(S)!==key)return;state.financeiro=f;const atual=get('matInstagramForm')?.querySelector('[data-conferencia]');if(atual)atual.innerHTML=vConferencia(conferenciaDe(state),escHtml);});}
  }
  function revisar(){const state=a(),c=state.config,form=get('matInstagramForm');if(!form)return;const set=(selector,text)=>{const e=form.querySelector(selector);if(e)e.textContent=text;};if(c.modo==='nova'){c.username=c.contas?.[0]?.username||'';c.email=c.contas?.[0]?.email||'';for(const row of form.querySelectorAll('[data-conta-row]')){const mail=row.querySelector('[name="conta-email"]'),user=row.querySelector('[name="conta-user"]'),i=Number(row.dataset.contaRow),dupMail=c.contas.filter(x=>x.email&&canonicoEmail(x.email)===canonicoEmail(c.contas[i]?.email)).length+Math.max(state.usosEmail?.[canonicoEmail(c.contas[i]?.email)]?.contas?.length||0,state.pool?.meus?.find(x=>canonicoEmail(x.email)===canonicoEmail(c.contas[i]?.email))?.criadas||0)>5,dupUser=c.contas.some((x,j)=>j!==i&&x.username&&x.username===c.contas[i]?.username);mail.setCustomValidity(dupMail?'Este e-mail excede o limite de 5 cadastros.':'');user.setCustomValidity(dupUser?'Este @usuário já está na lista.':(c.contas[i]?.username&&!/^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/.test(c.contas[i].username)?'Confira o @usuário do Instagram.':''));}}
  
  set('[data-preview-username]','@'+String(c.username||'seuusuario').replace(/^@/,''));set('[data-preview-bio]',c.bio||'Sua apresentação aparece aqui.');set('[data-bio-count]',[...c.bio].length+' / 150');if(form.elements.bio)form.elements.bio.setCustomValidity([...c.bio].length>150?'A bio deve ter até 150 caracteres.':'');set('[data-review-username]','@'+String(c.username||'seuusuario').replace(/^@/,''));set('[data-review-mode]',c.modo!=='nova'?'Preparação de conta existente':temLista(c)?'Cadastro com a sua lista de e-mails':'Cadastro com e-mail comprado na hora');if(c.modo==='nova')set('[data-review-username]',temLista(c)?c.contas.length+' conta(s) na lista':Math.min(5,Math.max(1,Number(c.quantas)||1))+' conta(s) nova(s)');const pf=form.querySelector('[data-profissional-fields]'),nf=form.querySelector('[data-navegacao-fields]');if(pf)pf.hidden=!c.profissional;if(nf)nf.hidden=!c.navegar;for(const [key,sel]of [['publicarStory','[data-story-fields]'],['dm','[data-dm-fields]'],['curtir','[data-like-fields]'],['salvarPosts','[data-save-fields]'],['comentar','[data-comment-fields]'],['seguir','[data-follow-fields]']]){const el=form.querySelector(sel);if(el)el.hidden=!c[key];}if(c.publicarStory&&!c.storyId&&form.elements.storyId){c.storyId=STORY_PADRAO_ID;form.elements.storyId.value=STORY_PADRAO_ID;}if(form.elements.storyId)form.elements.storyId.required=c.publicarStory;const confirm=form.querySelector('[data-story-confirm]');if(confirm)confirm.hidden=!c.publicarStory;if(form.elements.confirmarStory)form.elements.confirmarStory.required=c.publicarStory;if(form.elements.comentariosTexto)form.elements.comentariosTexto.required=!!c.comentar;if(form.elements.perfisSeguir)form.elements.perfisSeguir.required=!!c.seguir;atualizarResumo(state,form);}
  function mostrarPasso(passo){const form=get('matInstagramForm');if(!form)return;a().passo=passo;for(const pane of form.querySelectorAll('[data-mat-pane]'))pane.hidden=Number(pane.dataset.matPane)!==passo;for(const b of form.querySelectorAll('.mat-ig-rail-step')){const n=Number(b.dataset.passo);b.classList.toggle('active',n===passo);b.classList.toggle('visited',n<passo);if(n===passo)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');}form.querySelector('[data-wizard-page]').textContent='Etapa '+(passo+1)+' de 3';const bar=form.querySelector('[data-progress-bar]');if(bar)bar.style.width=Math.round((passo+1)*100/3)+'%';form.querySelector('[data-mat-auto="anterior"]').hidden=passo===0;form.querySelector('[data-mat-auto="proximo"]').hidden=passo===2;form.querySelector('[type="submit"]').hidden=passo!==2;revisar();form.querySelector('[data-mat-pane="'+passo+'"] h3')?.focus({preventScroll:true});salvarAutomatico();if(passo>=2){const state=a(),key=owner(S),antes=(state.stories||[]).map(s=>s.id+s.atualizadoEm).join('/');carregarStories(state,key).then(()=>{if(owner(S)===key&&antes!==(state.stories||[]).map(s=>s.id+s.atualizadoEm).join('/'))render();}).catch(()=>{});}}
  function validarAte(limite){const form=get('matInstagramForm');if(!form)return false;revisar();for(let i=0;i<limite;i++)for(const input of form.querySelectorAll('[data-mat-pane="'+i+'"] input,[data-mat-pane="'+i+'"] select,[data-mat-pane="'+i+'"] textarea')){if(input.closest('[data-profissional-fields][hidden],[data-navegacao-fields][hidden],[data-story-fields][hidden],[data-dm-fields][hidden],[data-like-fields][hidden],[data-save-fields][hidden],[data-comment-fields][hidden],[data-follow-fields][hidden],[data-story-confirm][hidden]'))continue;if(!input.checkValidity()){mostrarPasso(i);input.reportValidity();return false;}}return true;}
  const request=(tipo,payload={},timeout)=>pedirMaturador(tipo,{ownerKey:owner(S),...payload},timeout);
  async function trabalhar(fn){const state=a(),key=owner(S);if(!state || state.busy)return;state.busy=true;const form=get('matInstagramForm');if(form?.querySelector('fieldset'))form.querySelector('fieldset').disabled=true;try{await fn(state,key);}catch(e){if(owner(S)===key){if(e.codigo==='COMPANION_TIMEOUT')state.conectado=false;state.mensagem=e.message;aviso(e.message,true);}}finally{state.busy=false;if(owner(S)===key)render();}}
  function sincronizarLista(form){const c=a().config,rows=[...form.querySelectorAll('[data-conta-row]')];if(!rows.length)return;c.contas=rows.map(r=>({email:r.querySelector('[name="conta-email"]').value.trim().toLowerCase(),username:usuarioLimpo(r.querySelector('[name="conta-user"]').value),...(r.querySelector('[name="conta-pula"]')?.checked?{pulaLogin:true}:{})}));if(c.modo==='nova'){c.username=c.contas[0]?.username||'';c.email=c.contas[0]?.email||'';}}
  function preservar(form){if(!form)return;const c=a().config;for(const [k,v]of new FormData(form))if(k in c&&k!=='foto'&&k!=='senha'&&k!=='contas')c[k]=v;sincronizarLista(form);for(const k of ['conectarZernio','profissional','navegar','segundoPlano','ritmoHumano','curtir','salvarPosts','comentar','seguir','dm','publicarStory'])c[k]=!!form.elements[k]?.checked;if(!c.navegar){c.curtir=false;c.salvarPosts=false;c.comentar=false;if(form.elements.curtir)form.elements.curtir.checked=false;if(form.elements.salvarPosts)form.elements.salvarPosts.checked=false;if(form.elements.comentar)form.elements.comentar.checked=false;}a().tabId=form.elements.tabId?.value||a().tabId;}
  async function carregarHistorico(state,key){try{const l=await listarRegistros(key);if(owner(S)===key)state.historico=l;}catch{}}
  let assinaturaHist='';
  // Saves a safe copy of each run (no passwords) so the accounts panel survives reloads.
  function registrarHistorico(state,key,job){try{const regs=registrosDoJob(job),sig=key+JSON.stringify(regs);if(!regs.length||sig===assinaturaHist)return;assinaturaHist=sig;salvarRegistros(key,regs).then(()=>carregarHistorico(state,key)).then(()=>{if(owner(S)===key&&state.aberto&&(!state.job||finalizado(state.job.status)))render();}).catch(()=>{});}catch{}}
  const baixarTxt=(texto,nome)=>{const url=URL.createObjectURL(new Blob([texto],{type:'text/plain;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download=nome;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);};
  async function carregarPool(state,key){if(typeof api!=='function')return;try{const p=await api('email-pool');if(owner(S)===key){state.pool=p;state.poolErro='';}}catch(e){if(owner(S)===key)state.poolErro=e.message;}}
  const usosSincronizados=new Set();
  async function sincronizarPool(state,key,job){if(typeof api!=='function'||!job)return;const contas=job.lote?.contas||[{email:job.email,username:job.username,etapas:job.etapas}];for(const [i,c]of contas.entries()){if(!state.pool?.meus?.some(m=>m.email===c.email))continue;const etapas=c.etapas||(job.lote?.indice===i?job.etapas:[])||[];if(!etapas.some(e=>e.id==='cadastro'&&e.status==='concluido'))continue;const registro=job.id+':'+i;if(usosSincronizados.has(registro))continue;try{await api('email-pool/confirmar',{metodo:'POST',corpo:{email:c.email,username:c.username,registro}});usosSincronizados.add(registro);}catch(e){if(owner(S)===key)state.poolErro='Não consegui atualizar o contador do pool: '+e.message;}}}
  async function status(state,key){const r=await request('ESTUDIO_MAT_STATUS');if(owner(S)!==key)return;if(r.versao!==VERSION){state.conectado=false;throw Error('Companion v'+(r.versao||'não informada')+' respondeu; o painel precisa da v'+VERSION+'. Atualize a extensão.');}state.job=r.job;state.conectado=true;state.gmailPermitido=r.gmail;state.outlookPermitido=r.outlook;state.usosEmail=r.usosEmail||{};registrarHistorico(state,key,r.job);await sincronizarPool(state,key,r.job);return r;}
  async function diagnosticar(state,key){
    // 1º passo, rápido: só identifica a extensão e as abas do Instagram (e marca a aba com o selo "● Estúdio"). 2º passo, só se preciso: trocar de conta.
    const pedir=(extra,limite,erro)=>new Promise((resolve,reject)=>{const requestId='diag-'+crypto.randomUUID();const timer=setTimeout(()=>{window.removeEventListener('message',cb);reject(Error(erro));},limite);function cb(e){if(e.source!==window||e.origin!==location.origin||e.data?.tipo!=='ESTUDIO_STORY_DIAGNOSTICO_RESULT'||e.data.requestId!==requestId)return;clearTimeout(timer);window.removeEventListener('message',cb);resolve(e.data.resultado);}window.addEventListener('message',cb);window.postMessage({tipo:'ESTUDIO_STORY_DIAGNOSTICAR',requestId,marcar:true,...extra},location.origin);});
    const esperado=state.config.modo==='nova'?undefined:limparUsuario(state.config.username)||undefined;
    const resumoAbas=(r,alvo)=>{const abas=r?.abas||[],v=r?.versao?'v'+r.versao+' ':'';if(!abas.length)return 'Extensão '+v+'respondeu, mas não há aba do Instagram aberta neste perfil do Chrome. Abra instagram.com e teste de novo.';return 'Extensão '+v+'respondeu · '+abas.length+' aba(s) do Instagram: '+abas.map(t=>'#'+t.id+(t.username?' @'+t.username:' (conta não lida)')+(t.ativa?' (ativa)':'')).join(' · ')+(alvo?'. Procurando @'+alvo+'…':'.');};
    let r=await pedir({},10000,'A extensão não respondeu em 10 segundos. Abra chrome://extensions, recarregue a extensão do Estúdio e depois recarregue esta página e as abas do Instagram.');
    if(owner(S)!==key)return;
    state.abas=r?.abas||[];state.versaoExtensao=r?.versao||'';state.mensagem=resumoAbas(r,esperado);render();
    if(esperado&&state.abas.length&&!state.abas.some(t=>t.sessionLooksActive&&limparUsuario(t.username)===esperado)){state.mensagem='Abas encontradas. Trocando a conta do Instagram para @'+esperado+'…';render();r=await pedir({expectedUsername:esperado},65000,'A troca para @'+esperado+' não terminou em 65 segundos. Confira a aba do Instagram marcada com ● Estúdio.');}
    if(owner(S)!==key)return;state.abas=r?.abas||[];const tab=state.config.modo==='nova'?(state.abas.find(t=>t.id===state.tabId)||state.abas.find(t=>t.ativa)||state.abas[0]):selecionarAbaInstagram(state.abas,state.config.username,state.tabId);state.tabId=tab?.id||null;state.perfilVerificado=tab?.username&&tab?.sessionLooksActive?{username:tab.username,tabId:tab.id,fotoUrl:tab.fotoUrl,nome:tab.nome}:null;if(state.config.modo!=='nova'&&!state.config.username&&tab?.username)state.config.username=tab.username;state.tentouDiagnostico=true;
    if(state.config.modo==='nova'){state.mensagem='Companion conectado. '+(tab?'A aba do Instagram será usada para criar as contas da lista.':'O Instagram será aberto ao iniciar o cadastro.');return;}
    state.mensagem=tab?'Perfil @'+tab.username+' identificado na aba '+tab.id+'.':state.abas.length?(r?.erroTroca?r.erroTroca+' ':'')+'Selecione uma aba conectada em @'+(limparUsuario(state.config.username)||'seuusuario')+'. Abas com outra conta não serão usadas.':'Não encontrei o Instagram neste perfil do Chrome. Abra o Instagram e teste novamente.';
  }
  document.addEventListener('change',async e=>{if(!e.target.closest('#matInstagramForm'))return;const state=a();preservar(get('matInstagramForm'));if(e.target.name==='foto'){const file=e.target.files[0];if(!file)return;if(!['image/jpeg','image/png'].includes(file.type)||file.size>5*1024*1024){e.target.value='';return aviso('Escolha uma foto JPG ou PNG de até 5 MB.',true);}const key=owner(S);try{const value=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});if(owner(S)===key){state.foto=value;salvarAutomatico();render();}}catch{aviso('Não foi possível ler a foto.',true);}}else if(e.target.name==='publicarStory'){if(e.target.checked&&!state.config.storyId)state.config.storyId=STORY_PADRAO_ID;salvarAutomatico();render();}else if(['modo','storyId'].includes(e.target.name)){salvarAutomatico();render();}else if(e.target.name==='conta-email'){const user=e.target.closest('[data-conta-row]')?.querySelector('[name="conta-user"]');if(user&&!user.value.trim()&&provedorEmail(e.target.value)){user.value=sugerirUsuario(e.target.value,new Set(state.config.contas.map(x=>x.username).filter(Boolean)));preservar(get('matInstagramForm'));}salvarAutomatico();revisar();}});
  function importarTexto(){
    const state=a(),area=get('matIgColar'),r=analisarLista(area?.value||'');
    if(!r.itens.length)return aviso(r.erros[0]||'Cole ao menos uma linha com Gmail e senha.',true);
    const c=state.config,s=segredos(),atual=(c.contas||[]).map((x,i)=>({...x,senha:s.senhas[i]||''})).filter(x=>x.email||x.username||x.senha);
    if(atual.length+r.itens.length>MAX_CONTAS)return aviso('A lista aceita até '+MAX_CONTAS+' contas por vez.',true);
    const usados=new Set(atual.map(x=>x.username).filter(Boolean)),novos=r.itens.map(x=>{const base=x.username&&/^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/.test(x.username)?x.username:usuarioAutomatico(x.email,usados);const username=usados.has(base)?usuarioAutomatico(base+'@x',usados):base;usados.add(username);return {email:x.email,username,senha:x.senha};}),todos=[...atual,...novos];
    c.contas=contasPublicas(todos);s.senhas=todos.map(x=>x.senha);if(area)area.value='';
    salvarAutomatico();render();
    aviso(novos.length+' conta(s) organizadas'+(r.erros.length?' · '+r.erros.length+' linha(s) com problema: '+r.erros[0]:'')+(r.ignoradas?' · '+r.ignoradas+' linha(s) ignoradas':''),r.erros.length>0);
  }
  // A profile photo that fails to load falls back to the initial letter.
  document.addEventListener('error',e=>{const im=e.target;if(im?.matches?.('img[data-avatar]')){const s=document.createElement('span');s.className='mat-avatar-fallback';s.textContent=im.dataset.inicial||'@';im.replaceWith(s);}},true);
  document.addEventListener('paste',e=>{if(e.target?.id!=='matIgColar')return;setTimeout(()=>{if(analisarLista(e.target.value).itens.length>=2)importarTexto();},0);});  document.addEventListener('toggle',e=>{if(e.target.matches?.('[data-mat-history]'))a().historicoAberto=e.target.open;if(e.target.matches?.('[data-mat-colar]'))a().colarAberto=e.target.open;if(e.target.matches?.('[data-mat-hist]'))a().histAberto=e.target.open;},true);
  document.addEventListener('input',e=>{if(!e.target.closest('#matInstagramForm'))return;
    // Passwords go straight to the in-memory closure; they are never copied into state.
    if(e.target.id==='matIgColar'){const r=analisarLista(e.target.value),el=document.querySelector('[data-bulk-preview]');if(el)el.textContent=e.target.value.trim()?(r.itens.length+' conta(s) reconhecida(s)'+(r.erros.length?' · '+r.erros.length+' com problema':'')):'Cole sua lista: o Estúdio separa Gmail, senha e @usuário sozinho.';return;}
    if(e.target.name==='conta-senha'){segredos().senhas[Number(e.target.dataset.i)]=e.target.value;return;}
    if(e.target.name==='senhaPadrao'){segredos().padrao=e.target.value;return;}
    preservar(get('matInstagramForm'));if(e.target.name==='username'){a().editouUsuario=true;a().perfilVerificado=null;a().tabId=null;const select=get('matIgTab');if(select)select.value='';const badge=document.querySelector('.mat-ig-verified');if(badge){badge.textContent='Perfil não verificado';badge.classList.remove('verified');}}revisar();salvarAutomatico();});
  document.addEventListener('change',e=>{if(!e.target.closest('#matInstagramForm'))return;if(e.target.name==='conta-pula'){const i=Number(e.target.dataset.i),c=a().config.contas?.[i];if(c){c.pulaLogin=e.target.checked;if(e.target.checked)segredos().senhas[i]='';salvarAutomatico();render();}return;}if(e.target.name==='tabId'){const tab=selecionarAbaInstagram(a().abas,a().config.username,e.target.value,{aceitarOutraConta:true});a().tabId=tab?.id||null;a().perfilVerificado=tab?perfilDaAba(tab,a().config.username):null;if(tab&&a().perfilVerificado.trocar)a().mensagem='A aba está em @'+tab.username+'. Ao iniciar, a extensão troca sozinha para @'+a().perfilVerificado.username+'.';render();return;}revisar();});
  document.addEventListener('submit',e=>{if(e.target.id!=='matInstagramForm')return;e.preventDefault();const form=e.target;preservar(form);if((a().passo||0)<2){if(validarAte((a().passo||0)+1))mostrarPasso((a().passo||0)+1);return;}if(!validarAte(3))return;const confirmarStory=!!form.elements.confirmarStory?.checked;let lista=null;
    if(a().config.modo==='nova'){const s=segredos(),c=a().config,auto=!temLista(c);if(auto)c.conectarZernio=false;const contas=auto?contasParaComprar(c.quantas,c.usuarioBase||c.nome):c.contas,padrao=s.padrao||form.elements.senhaPadrao?.value||'',senhas=contas.map((_,i)=>s.senhas[i]||form.querySelector('[name="conta-senha"][data-i="'+i+'"]')?.value||'');const erros=validarLote(contas,{senhaPadrao:padrao,senhas});if(erros.length){mostrarPasso(0);return aviso(erros[0],true);}if(!form.elements.confirmarLista?.checked)return aviso('Confirme a autorização antes de iniciar.',true);lista={contas:contas.map((x,i)=>({email:x.email,username:x.username,senha:senhas[i],pulaLogin:!!x.pulaLogin})),senha:padrao};if(auto){c.nascimento=c.nascimento||form.elements.nascimento?.value||'';}}
    salvarAutomatico();trabalhar(async(state,key)=>{try{const {contas:_lista,quantas:_q,usuarioBase:_u,...resto}=state.config;const config={...resto,foto:state.foto||'',confirmarStory};if(config.publicarStory)config.story=await storyDaRotina(state,key);if(owner(S)!==key)return;if(lista&&!temLista(state.config)){state.financeiro=await buscarFinanceiro(api);const falta=impedimento(conferenciaDe(state));if(falta)throw Error(falta);}const vencidos=lista?await emailsExpirados(lista.contas,api):[];if(vencidos.length)throw Error('O e-mail '+vencidos[0]+' expirou e o valor voltou para o saldo. Remova esta conta e compre outro.');/* E-mail já conectado neste Chrome não precisa ser do pool: só confere no pool os que dependem dele */const doPool=lista?lista.contas.filter(c=>!c.pulaLogin).map(c=>c.email):[];if(doPool.length&&typeof api==='function')await api('email-pool/verificar',{metodo:'POST',corpo:{emails:doPool}});const zernioPlan=lista&&config.conectarZernio?(await api('maturador-zernio/preparar',{metodo:'POST',corpo:{contas:lista.contas.map(({email,username})=>({email,username}))}})).grupos:undefined;if(owner(S)!==key)return;const enviar=(extra={})=>request('ESTUDIO_MAT_START',lista?{config,zernioPlan,confirmarLista:true,contas:lista.contas,senha:lista.senha,emailSeguranca:String(document.querySelector('#matInstagramForm [name="emailSeguranca"]')?.value||'').trim().toLowerCase(),...extra}:{config,tabId:Number(state.tabId),...extra});const r=await enviar();if(owner(S)===key){state.job=r.job;if(lista){entrega={owner:key,jobId:r.job?.id||'',senha:lista.senha,contas:lista.contas.map(x=>({email:x.email,username:x.username,senha:x.senha}))};/* senhas ficam só na memória desta aba (nunca salvas) para não sumirem do formulário; somem ao recarregar a página */}state.mensagem='Rotina iniciada. Acompanhe o console.';}}finally{lista=null;}});});
  document.addEventListener('change',e=>{if(!e.target.matches('[data-mat-auto-continuar]'))return;const state=a(),key=owner(S);if(!state?.job)return;const ativo=e.target.checked;request('ESTUDIO_MAT_AUTO',{jobId:state.job.id,ativo}).then(r=>{if(owner(S)===key)state.job=r.job;}).catch(()=>{e.target.checked=!ativo;});});
  document.addEventListener('click',e=>{const b=e.target.closest('[data-mat-auto]');if(!b)return;const state=a();if(!state)return;const acao=b.dataset.matAuto;preservar(get('matInstagramForm'));if(['passo','proximo','anterior','remover-foto','fechar'].includes(acao))salvarAutomatico();
    if(['pool-atualizar','pool-reservar','pool-usar','pool-copiar','pool-devolver','pool-excluir','pool-usar-todos'].includes(acao)){const quantidade=Number(get('matPoolQuantidade')?.value),id=b.dataset.id;if(acao==='pool-excluir'&&!confirm('Excluir este e-mail de vez? Ele sai do seu pool e nunca volta ao pool geral.'))return;return trabalhar(async(st,key)=>{
      if(acao==='pool-devolver'){const r=await api('email-pool/devolver',{metodo:'POST',corpo:id?{ids:[id]}:{}});st.mensagem=r.devolvidos?r.devolvidos+' e-mail(s) devolvido(s) ao pool geral.':'Nenhum e-mail sem uso para devolver.';}
      if(acao==='pool-excluir'){const r=await api('email-pool/descartar',{metodo:'POST',corpo:{ids:[id]}});st.mensagem=r.excluidos?'E-mail excluído. Ele não volta ao pool geral.':'Este e-mail já não estava no seu pool.';}
      if(acao==='pool-usar-todos'){const ids=(st.pool?.meus||[]).filter(x=>(x.criadas||0)<5).map(x=>x.id).slice(0,10);if(ids.length){const cr=await api('email-pool/credenciais',{metodo:'POST',corpo:{ids}});if(owner(S)!==key)return;const n=adicionarDoPool(st,cr.contas||[]);salvarAutomatico();st.mensagem=n+' e-mail(s) do seu pool colocados na lista, com senha.';}}
      if(acao==='pool-reservar'){const rr=await api('email-pool/reservar',{metodo:'POST',corpo:{quantidade}});const ids=(rr.reservados||[]).map(x=>x.id).filter(Boolean);if(ids.length){const cr=await api('email-pool/credenciais',{metodo:'POST',corpo:{ids}});if(owner(S)!==key)return;const n=adicionarDoPool(st,cr.contas||[]);salvarAutomatico();st.mensagem=n+' e-mail(s) pegos e adicionados à lista de cadastro.';}}
      if(acao==='pool-usar'||acao==='pool-copiar'){const r=await api('email-pool/credenciais',{metodo:'POST',corpo:{ids:[id]}});if(owner(S)!==key)return;const conta=r.contas[0];if(!conta||acao==='pool-usar'&&conta.criadas>=5)throw Error('Este e-mail já chegou a 5 cadastros confirmados.');
        if(acao==='pool-copiar'){await navigator.clipboard.writeText(conta.email+':'+conta.senha);st.mensagem='Credencial copiada do seu pool privado.';}
        else{
          const list=st.config.contas||=[];
          // Se este e-mail já está na lista (ex.: foi devolvido e pego de novo), só repõe a senha
          // na mesma linha, em vez de duplicar a conta.
          const existente=list.findIndex(c=>canonicoEmail(c.email)===canonicoEmail(conta.email));
          if(existente>=0){segredos().senhas[existente]=conta.senha;st.mensagem='Senha deste e-mail reposta na lista.';}
          else{
            if(list.length>=20)throw Error('A lista aceita até 20 cadastros.');
            const i=list.length===1&&!list[0].email?0:list.length,username=usuarioAutomatico(conta.email,new Set(list.map(c=>c.username)));
            list[i]={email:conta.email,username};segredos().senhas[i]=conta.senha;st.mensagem='E-mail adicionado à lista de cadastro.';
          }
          st.config.modo='nova';salvarAutomatico();
        }}
      await carregarPool(st,key);
    });}
    if(acao==='fechar'){state.aberto=false;return render();}
    if(acao==='revelar-senha'){const st=a();if(!(entrega&&(entrega.owner===owner(S)||(st.job?.id&&entrega.jobId===st.job.id)))){st.mensagem='A senha não está mais nesta aba (a página foi recarregada depois de iniciar). Ela é a senha padrão que você digitou na lista; se não lembra, use "Esqueci a senha" no Instagram.';return render();}st.revelarSenha=!st.revelarSenha;return render();}
    if(acao==='copiar-senha'){const st=a();if(!(entrega&&(entrega.owner===owner(S)||(st.job?.id&&entrega.jobId===st.job.id))))return;navigator.clipboard.writeText(entrega.senha).then(()=>{st.mensagem='Senha copiada. Cole onde precisar e limpe a área de transferência depois.';render();},()=>{st.mensagem='Não consegui copiar automaticamente. Use "Revelar senha" e copie na mão.';render();});return;}
    if(acao==='contas-criadas'){const txt=contasCriadasTxt(a().job);if(!txt){state.mensagem='A senha só fica nesta aba enquanto ela não for recarregada. Veja as contas no Instagram ou refaça a lista.';return render();}return baixarTxt(txt,'Contas-criadas-'+new Date().toISOString().slice(0,10)+'.txt');}
    if(acao==='hist-relatorio'){const reg=state.historico?.find(r=>r.chave===b.dataset.chave);if(!reg)return;return baixarTxt(relatorioInstagram(reg),'Relatorio-'+reg.username+'-'+new Date(reg.atualizadoEm).toISOString().slice(0,10)+'.txt');}
    if(acao==='hist-cofre'){
      const porUsuario=new Map();for(const r of [...(state.historico||[]).filter(registroCriado),...contasCriadasDoJob(state.job)])if(r.username&&!porUsuario.has(r.username))porUsuario.set(r.username,r);
      if(!porUsuario.size)return aviso('Não encontrei contas criadas neste navegador e nesta conta. Confira a conta selecionada no topo (o histórico é separado por conta).',true);
      let senha=entrega?.senha||'';
      if(!senha){const resp=prompt('Senha do Instagram usada nessas contas (ela vai só para o Cofre, nunca fica no histórico).'+String.fromCharCode(10)+'Deixe em branco para guardar só o @ e o e-mail agora; depois clique no botão de novo para completar a senha.');if(resp===null)return;senha=String(resp);}
      const itens=[...porUsuario.values()].map(r=>({id:idCofre(r.username),dados:{usuario:r.username,email:r.email||'',senha,rede:'Instagram',status:senha?'Criada':'Criada · senha pendente',criadaEm:r.atualizadoEm||Date.now()}}));
      return adicionarAoCofre(S.loginUsuario?.id||'local',itens).then(feito=>{state.mensagem=feito?itens.length+' conta(s) enviada(s) ao Cofre'+(senha?'. As que já estavam lá não foram repetidas.':' só com @ e e-mail. Clique no botão de novo e digite a senha para completar.'):'Crie o PIN do Cofre no menu lateral e tente de novo.';render();}).catch(()=>aviso('Não foi possível guardar no Cofre.',true));
    }
    if(acao==='hist-limpar'){if(!confirm('Apagar o histórico de execuções deste navegador?'))return;return limparHistorico(owner(S)).then(()=>{state.historico=[];render();}).catch(()=>aviso('Não foi possível limpar o histórico.',true));}
    if(acao==='hist-refazer'||acao==='refazer-falhas'){
      if(state.job&&!finalizado(state.job.status))return aviso('Conclua ou cancele a rotina atual antes de refazer.',true);
      const regs=acao==='refazer-falhas'?registrosDoJob(state.job):[state.historico?.find(r=>r.chave===b.dataset.chave)].filter(Boolean),plano=planoRefazer(regs);
      if(!plano)return aviso('Não há etapas com falha para refazer.',true);
      const r=aplicarPlano(state.config,plano,state.foto);state.config=r.config;state.foto=r.foto;state.job=null;state.passo=0;state.tabId=null;state.perfilVerificado=null;
      if(plano.modo==='nova')semProvisorios(state.config);
      if(plano.modo==='nova'){const s=segredos();s.senhas=plano.contas.map(()=>'');s.padrao='';state.mensagem='Contas que não foram criadas voltaram para a lista. Digite as senhas de novo e inicie.'+(plano.restantes?' Outras '+plano.restantes+' conta(s) com etapas pendentes ficam no histórico.':'');}
      else state.mensagem='Pronto para refazer só o que falhou em @'+plano.username+'. Entre nessa conta no Instagram, teste a conexão e inicie.';
      salvarAutomatico();render();return;
    }
    if(acao==='preset'){const p=PRESETS.find(x=>x.id===b.dataset.preset);if(!p)return;Object.assign(state.config,p.valores);salvarAutomatico();return render();}
    if(acao==='hydra-comprar'){if((state.config.contas?.filter(c=>c.email).length||0)>=MAX_CONTAS)return aviso('A lista aceita até '+MAX_CONTAS+' contas por vez.',true);return trabalhar(async(st,key)=>{
      let r;try{r=await api('hydrasms/email/comprar',{metodo:'POST',corpo:{uso:'cadastro'}});}catch(e){throw /saldo insuficiente/i.test(e.message)?Error('Saldo insuficiente. Abra a aba Hydra SMS, recarregue por Pix e volte aqui.'):e;}
      if(owner(S)!==key)return;if(!r.email){st.mensagem='A compra ainda está sendo confirmada. Confira em instantes na aba Hydra SMS.';return;}
      const usados=new Set((st.config.contas||[]).map(c=>c.username).filter(Boolean)),antes=st.config.modo==='nova'?(st.config.contas||[]).map((c,i)=>({c,senha:segredos().senhas[i]||''})).filter(x=>x.c.email):[];
      adicionarContaHydra(st.config,r.email,usuarioAutomatico(r.email,usados));const s=segredos();s.senhas.length=0;s.senhas.push(...antes.map(x=>x.senha),'');
      if(!st.config.nascimento)st.config.nascimento='2005-03-30';if(!String(st.config.nome||'').trim())st.config.nome=usuarioAutomatico(r.email,new Set());
      st.mensagem='E-mail '+r.email+' comprado e adicionado à lista.';salvarAutomatico();});}
    if(acao==='hydra-novo-codigo')return trabalhar(async st=>{const email=st.job?.lote?.contas?.[st.job.lote.indice]?.email,p=escolherPedido((await api('hydrasms/pedidos')).pedidos,email);if(!p)throw Error('Não achei a compra deste e-mail no Hydra SMS.');await api('hydrasms/email/reutilizar/'+encodeURIComponent(p.id),{metodo:'POST'});st.mensagem='Novo código pedido. No Instagram, toque em reenviar o código; ele entra aqui sozinho.';});
    if(acao==='adicionar-conta'){const c=state.config;if((c.contas?.length||0)>=MAX_CONTAS)return;c.contas=[...(c.contas||[]),{email:'',username:''}];segredos().senhas.length=c.contas.length-1;segredos().senhas.push('');salvarAutomatico();return render();}
    if(acao==='conectadas-identificar'){return trabalhar(async(st,key)=>{const r=await request('ESTUDIO_MAT_CONTAS_CONECTADAS');if(owner(S)!==key)return;st.conectadas=r.contas||[];st.conectadasNota=r.nota||'';st.mensagem=st.conectadas.length?st.conectadas.length+' conta(s) conectada(s) identificada(s).':'Nenhuma conta conectada encontrada.';});}
    if(acao==='conectada-usar'){
      const bloco=b.closest('.mat-conectada'),qtd=Math.min(5,Math.max(1,Number(bloco?.querySelector('select')?.value)||1)),email=String(b.dataset.email||'').trim().toLowerCase(),c=state.config,s=segredos();
      if(!provedorEmail(email))return aviso('Escolha um Gmail ou Outlook identificado.',true);
      const usados=new Set(),lista=[];
      for(let i=0;i<qtd;i++){const u=usuarioAutomatico(email,usados);usados.add(u);lista.push({email,username:u,pulaLogin:true});}
      c.modo='nova';c.contas=lista;if(!c.nascimento)c.nascimento='2005-03-30';if(!String(c.nome||'').trim())c.nome=usuarioAutomatico(email,new Set());
      s.senhas.length=0;s.senhas.push(...lista.map(()=>''));
      state.mensagem=qtd+' conta(s) com '+email+' (já conectado). Confira os @usuários e inicie.';salvarAutomatico();return render();
    }
    if(acao==='multiplicar'){
      const form=get('matInstagramForm'),c=state.config,n=Math.min(5,Math.max(1,Number(form?.elements.porEmail?.value)||1)),estilo=form?.elements.estiloUser?.value||'numero',s=segredos();
      const base=(c.contas||[]).map((x,i)=>({...x,senha:s.senhas[i]||form?.querySelector(`input[name="conta-senha"][data-i="${i}"]`)?.value||'',pulaLogin:!!x.pulaLogin}));
      const usados=new Set(base.map(x=>usuarioLimpo(x.username)).filter(Boolean)),cont=new Map(),feitos=new Set(),novos=[];
      for(const x of base)if(provedorEmail(x.email)){const k=canonicoEmail(x.email);cont.set(k,(cont.get(k)||0)+1);}
      for(const x of base){
        if(!provedorEmail(x.email))continue;const k=canonicoEmail(x.email);if(feitos.has(k))continue;feitos.add(k);
        const raiz=(usuarioLimpo(x.username)||sugerirUsuario(x.email,usados)).slice(0,24);usados.add(raiz);let t=2;
        while((cont.get(k)||0)<n&&base.length+novos.length<MAX_CONTAS){
          let nome;
          for(let g=0;g<80;g++,t++){nome=estilo==='letra'?raiz+String.fromCharCode(97+((t-2)%26)):estilo==='mistura'?raiz+Math.floor(Math.random()*90+10)+'abcdefghjkmnpqrstuvwxyz'[Math.floor(Math.random()*23)]:raiz+t;if(!usados.has(nome))break;nome=null;}
          if(!nome)break;usados.add(nome);cont.set(k,(cont.get(k)||0)+1);novos.push({email:x.email,username:nome,senha:x.senha,pulaLogin:x.pulaLogin});
        }
      }
      if(novos.length){
        // Agrupa por e-mail: loga no 1º e cria todas as contas dele, depois segue para o 2º e assim por diante.
        const todas=[...base,...novos],ordem=[],grupos=new Map();
        for(const x of todas){const k=provedorEmail(x.email)?canonicoEmail(x.email):'_'+ordem.length;if(!grupos.has(k)){grupos.set(k,[]);ordem.push(k);}grupos.get(k).push(x);}
        const final=ordem.flatMap(k=>grupos.get(k));
        c.contas=final.map(({email,username,pulaLogin})=>({email,username,...(pulaLogin?{pulaLogin:true}:{})}));s.senhas.length=0;s.senhas.push(...final.map(x=>x.senha));state.mensagem=novos.length+' conta(s) adicionada(s). Confira os @usuários antes de iniciar.';}
      else state.mensagem='Nada a gerar: preencha o e-mail e a senha (ou marque "já conectado") na primeira linha, ou o limite de contas já foi atingido.';
      salvarAutomatico();return render();
    }
    if(acao==='remover-conta'){const c=state.config,i=Number(b.dataset.i);if(!Number.isInteger(i)||i<0||i>=(c.contas?.length||0))return;c.contas.splice(i,1);segredos().senhas.splice(i,1);if(!c.contas.length){c.contas=[{email:'',username:''}];segredos().senhas.length=0;}salvarAutomatico();return render();}
    if(acao==='importar-lista')return importarTexto();
    if(acao==='gmail-abrir')return trabalhar(async(s,k)=>{const r=await request('ESTUDIO_MAT_GMAIL_OPEN',{jobId:s.job.id});if(owner(S)===k)s.job=r.job;});
    if(acao==='stories')return trabalhar(async(s,k)=>{await carregarStories(s,k);s.mensagem='Rascunhos desta conta atualizados.';});
    if(acao==='relatorio'){const text=relatorioInstagram(state.job),url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='Relatorio-'+state.job.username+'-'+new Date().toISOString().slice(0,10)+'.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);return;}
    if(acao==='aba'){const tab=selecionarAbaInstagram(state.abas,state.config.username,Number(b.dataset.tabId),{aceitarOutraConta:true});if(!tab||tab.id!==Number(b.dataset.tabId))return;state.tabId=tab.id;state.perfilVerificado=perfilDaAba(tab,state.config.username);state.mensagem=state.perfilVerificado.trocar?'A aba está em @'+tab.username+'. Ao iniciar, a extensão troca sozinha para @'+state.perfilVerificado.username+'.':'Perfil @'+tab.username+' selecionado na aba '+tab.id+'.';return render();}
    if(acao==='modo'){const form=get('matInstagramForm');if(!form)return;form.elements.modo.value=b.dataset.modo;form.elements.modo.dispatchEvent(new Event('change',{bubbles:true}));return;}
    if(['proximo','anterior','passo'].includes(acao)){const atual=state.passo||0,nova=state.config.modo==='nova';let proximo=acao==='passo'?Number(b.dataset.passo):atual+(acao==='proximo'?1:-1);if(nova&&acao==='proximo'&&atual===0)proximo=3;if(nova&&acao==='anterior'&&atual===3)proximo=0;if(proximo<0||proximo>3)return;if(proximo>atual&&!validarAte(proximo))return;mostrarPasso(proximo);return;}
    if(acao==='remover-foto'){state.foto='';salvarAutomatico();return render();}
    if(acao==='novo'){limparSegredos();state.job=null;state.config={...defaults(),username:usuarioSelecionado(S)};state.passo=0;state.foto='';state.tabId=null;state.perfilVerificado=null;state.mensagem='';salvarAutomatico();return render();}
    if(acao==='zernio'){return trabalhar(async()=>{await request('ESTUDIO_MAT_ZERNIO_OPEN',{jobId:state.job.id});});}
    if(acao==='instagram'){window.postMessage({tipo:'ESTUDIO_MAT_OPEN',requestId:crypto.randomUUID(),ownerKey:owner(S),jobId:state.job.id},location.origin);return;}
    if(acao==='abrir'){state.aberto=true;render();return trabalhar(async(s,k)=>{await carregarConfiguracao(s,k);await status(s,k);if(owner(S)===k&&terminal(s.job))await diagnosticar(s,k);await Promise.allSettled([carregarStories(s,k),carregarHistorico(s,k),carregarPool(s,k)]);});}
    if(acao==='conectar')return trabalhar(async(s,k)=>{await carregarConfiguracao(s,k);await status(s,k);if(owner(S)===k)await diagnosticar(s,k);await carregarStories(s,k).catch(e=>{s.storiesErro=e.message;});});
    const types={pausar:'ESTUDIO_MAT_PAUSE',cancelar:'ESTUDIO_MAT_CANCEL',continuar:'ESTUDIO_MAT_RESUME',gmail:'ESTUDIO_MAT_GMAIL',confirmar:'ESTUDIO_MAT_CONFIRM'};
    if(types[acao]){const codigo=get('matIgCodigo')?.value||'',senha=get('matIgSenhaRetomar')?.value||'',confirmado=!!get('matIgConferido')?.checked;if(acao==='confirmar'&&!confirmado)return aviso('Confira a alteração e marque a confirmação da etapa.',true);
      let contas;const retomar=[...document.querySelectorAll('[data-retomar-conta]')];if(acao==='continuar'&&retomar.length&&state.job?.lote){const l=state.job.lote;contas=retomar.map(el=>{const i=Number(el.dataset.retomarConta);return {email:l.contas[i].email,username:l.contas[i].username,senha:el.value};});}
      if(get('matIgSenhaRetomar'))get('matIgSenhaRetomar').value='';for(const el of retomar)el.value='';if(acao==='cancelar')limparSegredos();
      return trabalhar(async(s,k)=>{const zernioPlan=acao==='continuar'&&s.job.conectarZernio?(await api('maturador-zernio/preparar',{metodo:'POST',corpo:{contas:s.job.lote.contas.map(({email,username})=>({email,username}))}})).grupos:undefined;if(owner(S)!==k)return;const r=await request(types[acao],{jobId:s.job.id,codigo,senha,confirmado,zernioPlan,...(contas?{contas}:{})});if(owner(S)===k){s.job=r.job;s.mensagem='';}});}
  });
  let reconectando=false;
  async function conectarAutomatico(){
    const state=a();if(reconectando||S.aba!=='maturador'||!state?.aberto||state.busy)return;reconectando=true;const key=owner(S);
    try{await status(state,key);if(owner(S)!==key)return;const dot=document.querySelector('.mat-instagram-connection .mat-connection-dot');dot?.classList.add('on');if(dot?.nextElementSibling)dot.nextElementSibling.textContent='Companion '+VERSION+' conectado';}catch{}finally{reconectando=false;}
  }
  // E-mail do Hydra SMS: busca o código e retoma o cadastro. Roda mesmo com a aba escondida (o Instagram fica na frente).
  const codigosHydra=codigosEnviados();let entregando=false,avisoHydra='',esperaCompra=0;
  setInterval(async()=>{const state=a();if(entregando||!state?.conectado||state.busy||pending||!state.job||terminal(state.job)||!state.job.lote?.contas?.some(c=>emailHydra(c.email)))return;entregando=true;const key=owner(S);
    try{if(document.hidden||!state.job.codigoHydra)await status(state,key);if(owner(S)!==key)return;const parado=await conferirEmailHydra({job:state.job,api,pausar:async()=>{const r=await request('ESTUDIO_MAT_PAUSE',{jobId:state.job.id});if(owner(S)===key)state.job=r.job;}});const compra=Date.now()<esperaCompra?null:await comprarEmailDaVez({job:state.job,api,enviar:async(indice,email)=>{if(owner(S)!==key)throw Error('A conta mudou.');const r=await request('ESTUDIO_MAT_EMAIL',{jobId:state.job.id,indice,email});if(owner(S)===key)state.job=r.job;}});if(/^(Saldo|Não consegui|A compra)/.test(compra||''))esperaCompra=Date.now()+30000;const texto=parado||compra||await entregarCodigoHydra({job:state.job,api,enviados:codigosHydra,enviar:async codigo=>{if(owner(S)!==key)throw Error('A conta mudou.');const zernioPlan=state.job.conectarZernio?(await api('maturador-zernio/preparar',{metodo:'POST',corpo:{contas:state.job.lote.contas.map(({email,username})=>({email,username}))}})).grupos:undefined;const r=await request('ESTUDIO_MAT_RESUME',{jobId:state.job.id,codigo,zernioPlan});if(owner(S)===key)state.job=r.job;}});
      if(texto&&texto!==avisoHydra&&owner(S)===key&&S.aba==='maturador'){avisoHydra=texto;state.mensagem=texto;if(!get('matIgCodigo')?.matches(':focus'))render();}
    }catch(e){if(owner(S)===key)state.mensagem=e.message;}finally{entregando=false;}},6000);
  window.addEventListener('estudio-companion-ready',conectarAutomatico);
  setInterval(async()=>{const state=a();if(S.aba!=='maturador'||!state?.aberto||!state.conectado||state.busy||pending||document.hidden||terminal(state.job))return;const key=owner(S);pending++;try{const before=JSON.stringify(state.job);await status(state,key);if(owner(S)===key&&JSON.stringify(state.job)!==before&&!get('matIgCodigo')?.matches(':focus')&&!get('matIgSenhaRetomar')?.matches(':focus')&&![...document.querySelectorAll('[data-retomar-conta],#matIgSenhaRetomar')].some(el=>el.value))render();}catch{}finally{pending--; }},3000);
}
