import {vIdentidadeAcervo,vConteudoAcervo} from './maturador-estudio-perfil-view.mjs';
import {pedirCompanion} from './story-editor.mjs';
import {aplicarIdentidadePerfil} from './profile-identity.mjs';
import {organizarPerfis} from './profile-archive.mjs';
import {lerIdentidadePacote} from './maturador-importar.mjs';
import {publicarPorRodadas} from './maturador-publicar-rodadas.mjs';
import {itensAcervo,fotosFeed,avataresEstudio,vMidiaAcervo,limparMidiasEstudio,prepararAvatares,hidratarPreviews} from './maturador-estudio-media.mjs';
import {organizarBios,variacoesPorConta,LIMITE_BIO} from './nome-perfil.mjs';
import {montarPlano,executarPlano,ajustarHorarioConta,usuarioComFinal,chaveDestino} from './profile-batch.mjs';

const clean=s=>String(s||'').trim().replace(/^@/,'').toLowerCase();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const owner=S=>[S.loginUsuario?.id||'local',S.integracaoId||'local',S.contaId||'local'].join('/');
export const novoEstudio=()=>({passo:0,contas:[],selecionadas:[],apiContas:[],identidade:true,conteudo:false,referencia:'',perfil:null,acervos:[],base:'',final:'01',trocarUsuario:true,modo:'agora',inicio:'',intervalo:3,alternarFotos:false,variarNome:false,variarBio:false,biosTexto:'',limitePosts:36,perfilArquivo:'',busy:false,mensagem:'',resultados:[],feitos:{}});
export function estudioDe(S){const key=owner(S);if(S.estudioMaturador?.key!==key){if(S.estudioMaturador)limparMidiasEstudio(S.estudioMaturador,{encerrar:true});S.estudioMaturador={key,...novoEstudio()};}return S.estudioMaturador;}
export async function importarAcervoEstudio(s,files,{identidade=true}={}){
  const pacotes=await organizarPerfis(files);if(!pacotes.length)throw Error('Nenhum perfil encontrado nos arquivos.');
  const perfil=identidade?await lerIdentidadePacote(pacotes[0],pacotes.length):null;
  limparMidiasEstudio(s);s.acervos=identidade?[pacotes[0]]:pacotes;
  for(const d of s.acervos)if(!d.perfil.usuario)d.perfil.usuario='acervo-local';
  if(identidade){s.perfisImportados=pacotes;s.pacotePerfil=pacotes[0];s.perfil=perfil;s.base=perfil.usuario;s.referencia=perfil.usuario;s.perfilArquivo=perfil.usuario?'@'+perfil.usuario:(files[0]?.webkitRelativePath||files[0]?.name||'Perfil importado').split('/')[0];}
  if(identidade)s.feitos={};s.postsFeitos={};s.limitePosts=36;s.trocarAcervo=false;s.mensagem=(perfil?'Nome, foto e bio carregados. ':'')+s.acervos.reduce((n,d)=>n+d.posts.length,0)+' posts disponíveis no mesmo acervo.';
}
export function destinosEstudio(s){return s.selecionadas.map(username=>{const c=s.contas.find(c=>clean(c.username)===username)||{username};const api=s.apiContas.find(a=>clean(a.usuario)===clean(s.usuariosFinais?.[username]||username)&&a.ativa!==false&&!a.precisaReconectar);return {...c,username,api};});}
export const biosEstudio=s=>s.variarBio?organizarBios(s.biosTexto):[];
export function identidadesEstudio(s){const ds=destinosEstudio(s),v=variacoesPorConta(ds.map(c=>c.username),{nome:s.perfil?.nome||'',bio:s.perfil?.bio||'',variarNome:s.variarNome,variarBio:s.variarBio,bios:biosEstudio(s)});return ds.map((c,i)=>({...c,nome:v[i].nome,bio:v[i].bio,bioNumero:v[i].bioNumero,novoUsuario:s.trocarUsuario?usuarioComFinal(s.base||s.perfil?.usuario||'',s.final||'01',i):''}));}
export function validarEstudio(s){
  if(!s.selecionadas.length)throw Error('Selecione pelo menos uma conta para trabalhar.');
  if(!s.identidade&&!s.conteudo)throw Error('Escolha identidade visual, conteúdo ou os dois.');
  if(s.identidade){if(!s.perfil)throw Error('Carregue o perfil de referência antes de continuar.');if(!s.perfil.foto&&!s.perfil.bio&&!s.perfil.nome)throw Error('A referência está sem foto, nome e bio.');
    if(s.trocarUsuario&&identidadesEstudio(s).some(c=>!c.novoUsuario||!/^[a-z0-9._]{3,30}$/.test(c.novoUsuario)||/^\.|\.$|\.\./.test(c.novoUsuario)))throw Error('Revise a base do @: use letras, números, ponto ou _.');}
  if(s.identidade&&s.variarBio){const bios=biosEstudio(s);if(!bios.length)throw Error('Cole as variações de bio ou desligue a opção.');const longa=bios.findIndex(b=>[...b].length>LIMITE_BIO);if(longa>=0)throw Error('A bio '+(longa+1)+' passa de '+LIMITE_BIO+' caracteres. Encurte antes de continuar.');}
  if(s.identidade&&s.alternarFotos&&!fotosFeed(s).length)throw Error('Importe um acervo com fotos ou vídeos para alternar os avatares.');
  if(s.conteudo){if(!s.acervos.some(d=>d.posts.some(p=>p.selecionado&&!p.incompleto)))throw Error('Adicione conteúdo e selecione as publicações.');
    const faltam=destinosEstudio(s).filter(c=>!c.api);if(faltam.length)throw Error('Conecte para publicar: '+faltam.map(c=>'@'+c.username).join(', ')+'. A identidade visual funciona pela extensão.');}
  return true;
}
export async function planejarEstudio(s,api){
  validarEstudio(s);if(!s.conteudo)return [];
  const contas=destinosEstudio(s).map(c=>c.api),keys=contas.map(chaveDestino),mapa=Object.fromEntries(s.acervos.map((_,i)=>[i,keys]));
  const plano=montarPlano(s.acervos,contas,mapa,{modo:s.modo,inicio:s.inicio,intervalo:Number(s.intervalo),comentarioAtivo:false,legendas:{spintax:false,sinonimos:false}}),configs=new Map();
  for(const x of plano){const key=chaveDestino(x.conta);if(!configs.has(key))configs.set(key,await api('estado',{cabecalhos:{'x-estudio-integracao':x.conta.integracao,'x-estudio-conta':x.conta.conta}}));x.config=configs.get(key);ajustarHorarioConta(x);if(x.quando&&(!x.config.agora||x.quando<=x.config.agora.slice(0,16)))throw Error('Escolha uma data futura para @'+x.conta.usuario+'.');}
  return plano;
}
const security=e=>/checkpoint|challenge|captcha|2fa|verifica[çc][aã]o de seguran[çc]a|aprov[a-zçã]* (o )?login|bloquead|atividade suspeita/i.test(e?.message||'');
// Cada identidade termina antes de começar a próxima. Publicação reutiliza o importador e sua proteção contra duplicatas.
export async function executarEstudio(s,{aplicar=aplicarIdentidadePerfil,publicar=publicarPorRodadas,converterFoto,api,confere=()=>true,atualizar=()=>{},ownerKey='local/estudio'}={}){
  const plano=await planejarEstudio(s,api),alvos=identidadesEstudio(s);s.parar=false;
  const fotos=s.identidade?await prepararAvatares(s,converterFoto?{converter:converterFoto}:{}):{};s.fotosProntas=fotos;
  const guard=()=>{if(!confere())throw Error('A conta do Estúdio mudou. Execução interrompida.');};
  if(s.identidade)for(const c of alvos){guard();if(s.parar)break;const k=c.username,done=s.feitos[k];if(done)continue;
    s.mensagem='Aplicando identidade em @'+k+'…';atualizar();
    try{const r=await aplicar({username:s.usuariosFinais?.[k]||k,novoUsuario:c.novoUsuario,bio:c.bio,foto:fotos[k]||s.perfil.foto,nome:c.nome,ownerKey},{progresso:t=>{s.mensagem=t;atualizar();}});guard();
      s.feitos[k]=true;if(r?.usuarioFinal)(s.usuariosFinais||={})[k]=r.usuarioFinal;s.resultados.push({conta:k,ok:!r?.avisoUsuario,texto:r?.avisoUsuario||'Identidade aplicada'+(r?.usuarioFinal?' · @'+r.usuarioFinal:'')});
    }catch(e){s.resultados.push({conta:k,ok:false,texto:e.message});if(security(e)||!confere())throw e;}
    atualizar();
  }
  guard();if(s.parar){s.mensagem='Pausado. As contas concluídas foram preservadas.';return;}
  if(plano.length){const r=await publicar(plano,api,{confere:()=>confere()&&!s.parar,intervalo:Number(s.intervalo),modo:s.modo,inicio:s.inicio,feitos:s.postsFeitos||={},progresso:t=>{s.mensagem=t;atualizar();}});s.resultados.push(...r.map(texto=>({conta:'Publicação',ok:!/:.*(erro|falh|confira)/i.test(texto),texto})));}
  s.mensagem='Execução encerrada. Confira os resultados de cada conta.';
}

const bot=(name,cls='')=>`<span class="me-bot ${cls}" data-maturador-bot="${name}" aria-hidden="true"></span>`;
const button=(a,text,extra='',cls='')=>`<button type="button" class="me-button ${cls}" data-estudio="${a}" ${extra}>${text}</button>`;
const avatar=c=>c.fotoUrl?`<img src="${esc(c.fotoUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:`<span>${esc((c.username||'?')[0].toUpperCase())}</span>`;
const field=(label,key,value,attrs='')=>`<label class="me-field">${label}<input data-estudio-campo="${key}" value="${esc(value)}" ${attrs}></label>`;
function vContas(s){const list=destinosEstudio(s);return `<div class="me-heading"><div><span class="me-eyebrow">01 / SEU PONTO DE PARTIDA</span><h2>Quais perfis vamos preparar?</h2><p>Selecione as contas que já estão conectadas no Instagram deste Chrome.</p></div>${button('identificar',s.busy?'Identificando…':'↻ Identificar contas',s.busy?'disabled':'')}</div>
  <div class="me-toolbar"><span>${s.contas.length} disponíveis <i>·</i> <b>${list.length} selecionadas</b></span><div>${button('todas','Selecionar todas',!s.contas.length?'disabled':'','link')}${button('nenhuma','Limpar',!list.length?'disabled':'','link')}</div></div>
  <div class="me-accounts">${s.contas.map(c=>{const chosen=s.selecionadas.includes(c.username),api=s.apiContas.some(a=>clean(a.usuario)===c.username&&a.ativa!==false&&!a.precisaReconectar);return `<label class="me-account ${chosen?'is-selected':''}"><input type="checkbox" data-estudio-conta="${esc(c.username)}" ${chosen?'checked':''}><span class="me-avatar">${avatar(c)}</span><span class="me-account-copy"><b>@${esc(c.username)}</b><small>${api?'Publicação conectada':'Identidade pela extensão'}</small></span><span class="me-check" aria-hidden="true">${chosen?'✓':'+'}</span></label>`;}).join('')||`<div class="me-empty">${bot('conta')}<h3>Seu time começa aqui.</h3><p>Abra o Instagram com suas contas conectadas.<br>Depois, clique em <b>Identificar contas</b>.</p><a href="https://www.instagram.com/" target="_blank" rel="noopener" class="me-button">Abrir Instagram ↗</a></div>`}</div><p class="me-note">O seletor “Trocar de conta” é lido pela extensão. Contas que pedirem login ou aprovação precisam ser liberadas por você.</p>`;}
function vIdentidade(s){return vIdentidadeAcervo(s);}
function vConteudo(s){return vConteudoAcervo(s);}
function vRevisao(s){const targets=identidadesEstudio(s),posts=s.acervos.flatMap(d=>d.posts.filter(p=>p.selecionado&&!p.incompleto));return `<div class="me-heading"><div><span class="me-eyebrow">03 / TUDO NO SEU LUGAR</span><h2>Confira antes de começar.</h2><p>Esta é a sequência que será executada nas suas contas.</p></div>${bot('rotina')}</div><div class="me-review-stats"><div><b>${targets.length}</b><span>perfis selecionados</span></div><div><b>${s.identidade?'01 → '+String(targets.length).padStart(2,'0'):'—'}</b><span>identidade em sequência</span></div><div><b>${s.conteudo?posts.length*targets.length:0}</b><span>publicações no plano</span></div></div><ol class="me-review-list">${targets.map((c,i)=>`<li><span class="me-order">${String(i+1).padStart(2,'0')}</span><span class="me-avatar">${s.fotosProntas?.[c.username]?'<img src="'+esc(s.fotosProntas[c.username])+'" alt="Avatar escolhido">':avatar(c)}</span><div><b>@${esc(c.username)}</b><small>${s.identidade?(c.novoUsuario?'Novo @'+esc(c.novoUsuario)+' · ':'')+(s.variarNome&&c.nome?esc(c.nome)+' · ':'')+(c.bioNumero?'bio '+c.bioNumero+' · ':'')+(s.alternarFotos?'avatar '+(avataresEstudio(s)[i]?.numero||'—')+' do feed':'foto da referência'):'Identidade atual preservada'}</small></div><span class="me-chip">${s.conteudo?posts.length+' posts · '+(s.modo==='rascunho'?'rascunhos':s.modo==='agora'?'agora + agenda':'agendados'):'Só identidade'}</span></li>`).join('')}</ol>${s.identidade?`<p class="me-note">Referência: <b>@${esc(s.perfil?.usuario)}</b>. Se um @ estiver ocupado, o resultado mostra a alternativa aplicada.</p>`:''}${s.conteudo?`<p class="me-note">${s.modo==='agendar'?'Início '+esc(s.inicio.replace('T',' às ')):s.modo==='agora'?'Primeiro post enviado agora; os demais entram na agenda.':'Os conteúdos serão salvos como rascunhos.'} · intervalo de ${Number(s.intervalo)} minutos por conta.</p>`:''}`;}
export function vEstudioMaturador(S){const s=estudioDe(S),steps=[['Contas','Quem participa','conta'],['Perfil','Identidade e conteúdo','perfil'],['Revisão','Conferir e executar','rotina']];return `<section class="me-studio" aria-label="Estúdio do Maturador"><nav class="me-steps" aria-label="Etapas do Maturador">${steps.map(([title,sub,b],i)=>`<button type="button" data-estudio="passo" data-passo="${i}" ${s.busy?'disabled':''} ${s.passo===i?'aria-current="step"':''}>${bot(b)}<span><small>0${i+1}</small><b>${title}</b><em>${sub}</em></span><i>${s.passo>i?'✓':'0'+(i+1)}</i></button>`).join('')}</nav><div class="me-layout"><div class="me-main"><fieldset class="me-fields" ${s.busy?'disabled':''}>${s.passo===0?vContas(s):s.passo===1?`<div class="me-heading"><div><span class="me-eyebrow">02 / DO SEU JEITO</span><h2>O que vamos criar juntos?</h2><p>Escolha identidade visual, conteúdo ou os dois.</p></div></div>${vIdentidade(s)}${vConteudo(s)}`:vRevisao(s)}</fieldset><div class="me-feedback" role="status" aria-live="polite" ${!s.mensagem?'hidden':''}>${esc(s.mensagem)}</div><div class="me-results" ${!s.resultados.length?'hidden':''}><h3>Resultado por conta</h3>${s.resultados.map(r=>`<article><span>${r.ok?'✓':'!'}</span><div><b>@${esc(r.conta)}</b><p>${esc(r.texto)}</p></div></article>`).join('')}</div><footer class="me-footer"><span>${s.selecionadas.length} perfis no seu time</span><div>${s.busy?button('pausar',s.parar?'Pausando após esta conta…':'Pausar após esta conta',s.parar?'disabled':''):s.passo?button('voltar','← Voltar'):''}${!s.busy?button(s.passo===2?'executar':'proximo',s.passo===2?'Aplicar e executar →':'Continuar →',s.passo===0&&!s.selecionadas.length?'disabled':'','primary'):''}</div></footer></div><aside class="me-aside"><div class="me-assistant">${bot(steps[s.passo][2])}<span class="me-eyebrow">SEU TIME MONO</span><h3>${['Tudo começa com<br>as suas contas.','Uma identidade.<br>Muitas possibilidades.','Pronto para<br>ganhar forma.'][s.passo]}</h3><p>${['Escolha os perfis. A gente organiza o restante.','Veja a referência, ajuste os detalhes e defina o ritmo.','Revise os destinos e acompanhe cada etapa por aqui.'][s.passo]}</p></div><div class="me-summary"><span class="me-eyebrow">NESTA PREPARAÇÃO</span><div><span>Contas</span><b>${s.selecionadas.length.toString().padStart(2,'0')}</b></div><div><span>Identidade visual</span><b>${s.identidade?'Sim':'—'}</b></div><div><span>Conteúdo</span><b>${s.conteudo?'Sim':'—'}</b></div></div><a class="me-download" href="/api/extensao-story/download?v=4.191.0" download>Companion · v4.191.0 <span>↓</span></a></aside></div></section>`;}

export function instalarEstudioMaturador(S,api,render,aviso,{pedir=pedirCompanion}={}){
  const update=()=>{if(S.aba==='maturador'){render();void hidratarPreviews(estudioDe(S));}};
  const work=async(s,fn)=>{if(s.busy)return;const a=S.maturador?.instagram;if(a?.busy||a?.job&&!['concluido','concluido-com-erros','cancelado'].includes(a.job.status)){aviso('Encerre a preparação avançada antes de usar este fluxo.',true);return;}s.busy=true;s.mensagem='Preparando…';update();try{await fn();}catch(e){s.mensagem=e.message;aviso(e.message,true);}finally{s.busy=false;update();}};
  let previewFrame=0;document.addEventListener('scroll',()=>{if(S.aba!=='maturador'||previewFrame||typeof requestAnimationFrame==='undefined')return;previewFrame=requestAnimationFrame(()=>{previewFrame=0;void hidratarPreviews(estudioDe(S));});},true);
  const refreshApi=async s=>{const r=await api('clonador');s.apiContas=(r.contas||[]).filter(c=>c.rede==='instagram');};
  const reference=async(s,username)=>{const r=await pedir('ESTUDIO_STORY_DIAGNOSTICAR','ESTUDIO_STORY_DIAGNOSTICO_RESULT',{perfilOrigem:username,tabId:s.tabId},60000);if(!r?.ok||!r.perfil)throw Error(r?.note||'Não foi possível ler a referência.');s.perfil=r.perfil;s.pacotePerfil=null;s.perfilArquivo='';s.referencia=r.perfil.usuario;s.base=r.perfil.usuario;s.feitos={};s.mensagem='Referência carregada. Revise nome, foto e bio.';};
  document.addEventListener('click',e=>{const el=e.target.closest?.('[data-estudio]');if(!el)return;const s=estudioDe(S),a=el.dataset.estudio;
    if(a==='pausar'){s.parar=true;s.mensagem='A execução vai pausar ao concluir a conta atual.';update();return;}if(s.busy)return;
    if(a==='todas'||a==='nenhuma'){s.fotosProntas={};s.selecionadas=a==='todas'?s.contas.map(c=>c.username):[];s.feitos={};update();return;}
    if(a==='voltar'||a==='passo'){const n=a==='voltar'?Math.max(0,s.passo-1):Number(el.dataset.passo);if(n<=s.passo){s.passo=n;update();return;}if(n!==s.passo+1)return;}
    if(a==='proximo'||a==='passo')return work(s,async()=>{if(!s.selecionadas.length)throw Error('Selecione as contas para continuar.');if(s.passo===1){if(s.conteudo)await refreshApi(s);s.plano=await planejarEstudio(s,api);if(s.identidade&&s.alternarFotos)s.fotosProntas=await prepararAvatares(s);}s.passo=Math.min(2,s.passo+1);s.mensagem='';});
    if(a==='identificar')return work(s,async()=>{const r=await pedir('ESTUDIO_STORY_DIAGNOSTICAR','ESTUDIO_STORY_DIAGNOSTICO_RESULT',{listarContas:true},30000);if(!r?.ok)throw Error(r?.note||'A extensão não identificou as contas.');s.tabId=r.tabId;s.contas=[...new Map((r.contas||[]).map(c=>[clean(c.username),{...c,username:clean(c.username)}])).values()];s.selecionadas=s.selecionadas.filter(u=>s.contas.some(c=>c.username===u));let extra='';try{await refreshApi(s);}catch{extra=' A conexão de publicação será conferida na revisão.';}s.mensagem=s.contas.length?s.contas.length+' contas identificadas. Selecione seus destinos.'+extra:'Nenhuma conta lida. Abra “Trocar de conta” no Instagram e tente novamente.';});
    if(a==='intervalo'){s.intervalo=Number(el.dataset.minutos);update();return;}
    if(a==='usar-acervo'){s.conteudo=true;update();return;}
    if(a==='trocar-acervo'){s.trocarAcervo=!s.trocarAcervo;update();return;}
    if(a==='mais-posts'){s.limitePosts=(s.limitePosts||36)+36;update();return;}
    if(a==='todos-posts'||a==='nenhum-post'){for(const {p}of itensAcervo(s))p.selecionado=a==='todos-posts'&&!p.incompleto&&p.midias.length<=20;update();return;}
    if(a==='fonte-perfil')return work(s,async()=>{const pacote=s.perfisImportados?.[Number(el.dataset.indice)];if(!pacote)throw Error('Perfil não encontrado.');const perfil=await lerIdentidadePacote(pacote);limparMidiasEstudio(s);s.pacotePerfil=pacote;s.acervos=[pacote];s.perfil=perfil;s.base=perfil.usuario;s.perfilArquivo='@'+perfil.usuario;s.feitos={};s.mensagem='Perfil de referência atualizado.';});
    if(a==='referencia'||a==='usar-referencia')return work(s,()=>reference(s,el.dataset.username||s.referencia));
    if(a==='executar')return work(s,async()=>{const key=owner(S);if(s.conteudo)await refreshApi(s);await executarEstudio(s,{api,ownerKey:key+'/estudio',confere:()=>owner(S)===key,atualizar:update});});
  });
  document.addEventListener('input',e=>{const t=e.target,s=estudioDe(S);if(s.busy)return;
    if(t.dataset.estudioCampo){const k=t.dataset.estudioCampo;if(['nome','bio'].includes(k)&&s.perfil)s.perfil[k]=t.value;else if(!['checkbox','file'].includes(t.type))s[k]=t.value;if(['nome','bio','base','final','referencia','identidade','alternarFotos','trocarUsuario','variarNome','variarBio','biosTexto'].includes(k))s.feitos={};}
    if(t.dataset.estudioLegenda){const [i,j]=t.dataset.estudioLegenda.split('/').map(Number);s.acervos[i].posts[j].legenda=t.value;}
  });
  document.addEventListener('change',e=>{const t=e.target,s=estudioDe(S);if(s.busy)return;
    if(t.dataset.estudioConta){s.fotosProntas={};const u=t.dataset.estudioConta;s.selecionadas=s.selecionadas.filter(x=>x!==u);if(t.checked)s.selecionadas.push(u);s.feitos={};update();}
    if(t.dataset.estudioCampo){const k=t.dataset.estudioCampo;if(t.type==='checkbox')s[k]=t.checked;else if(['nome','bio'].includes(k)&&s.perfil)s.perfil[k]=t.value;else s[k]=t.value;if(t.type==='checkbox'&&['identidade','alternarFotos','trocarUsuario'].includes(k)){s.feitos={};s.fotosProntas={};}if(k==='modo'||k==='intervalo'||k==='biosTexto'||k==='nome'||t.type==='checkbox')update();}
    if(t.dataset.estudioPost){const [i,j]=t.dataset.estudioPost.split('/').map(Number);s.acervos[i].posts[j].selecionado=t.checked;update();}
    if(t.matches?.('[data-estudio-arquivos],[data-estudio-origem]')&&t.files?.length){const files=[...t.files],identidade=t.hasAttribute('data-estudio-origem');return work(s,()=>importarAcervoEstudio(s,files,{identidade}));}
  });
}
