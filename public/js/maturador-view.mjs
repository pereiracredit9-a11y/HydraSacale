import {instalarPreparacaoInstagram} from './maturador-instagram.mjs?v=4.119.0-r2';
import {vDashboard} from './maturador-dashboard.mjs';
import {arquivosDoRoteiro} from './maturador-media.mjs';
import {uploadDireto,tipoArquivo} from './media-upload.mjs';
const chave=S=>[S.loginUsuario?.id||'local',S.integracaoId||'local',S.contaId||'local'].join('/');
const state=S=>{if(S.maturador?.chave!==chave(S))S.maturador={chave:chave(S),carregando:false,dados:null,selecionado:null,novo:false,busy:false,mensagem:''};return S.maturador;};
export async function carregarMaturador(S,api,render){const u=state(S);if(u.carregando)return;u.carregando=true;u.erro=null;try{const d=await api('maturador');if(state(S)===u)u.dados=d;}catch(e){if(state(S)===u)u.erro=e.message;}finally{u.carregando=false;if(S.aba==='maturador')render();}}
export function vMaturador(S,esc){return vDashboard(S,state(S),esc);}
export function instalarMaturador(S,api,render,aviso,trocarConta){
  instalarPreparacaoInstagram(S,render,aviso,api);
  const reload=()=>carregarMaturador(S,api,render),get=id=>document.getElementById(id);
  const atual=(u)=>{if(state(S)!==u)throw Error('A conta mudou. Volte à conta de origem para continuar.');};
  async function trabalho(u,fn){if(u.busy)return;u.busy=true;try{await fn();}catch(e){if(state(S)===u){u.mensagem=e.message;aviso(e.message,true);}}finally{u.busy=false;if(state(S)===u)await reload();}}
  const post=(path,corpo={})=>api('maturador/'+path,{metodo:'POST',corpo});
  async function enviar(u,f,s,files,legenda){
    if((s.tipo==='carrossel'&&(files.length<2||files.length>10||files.some(f=>!['image/jpeg','image/png'].includes(tipoArquivo(f)))))||(s.tipo==='foto'&&(files.length!==1||!['image/jpeg','image/png'].includes(tipoArquivo(files[0]))))||(s.tipo==='story'&&(files.length!==1||!['image/jpeg','image/png','video/mp4','video/quicktime'].includes(tipoArquivo(files[0]))))||(s.tipo==='reels'&&(files.length!==1||!['video/mp4','video/quicktime'].includes(tipoArquivo(files[0])))))throw Error('Escolha 2 a 10 fotos PNG/JPG para carrossel ou um vídeo MP4/MOV para Reel.');
    if(files.some(f=>f.size>300*1024**2))throw Error('Cada mídia precisa ter até 300 MB.');
    const send=(...args)=>{atual(u);return api(...args);};atual(u);const prefix='importacao-perfil',r=await send(prefix+'/rascunho',{metodo:'POST',corpo:{fonte:'maturador-'+f.id,origemId:s.id+'-'+crypto.randomUUID(),tipo:s.tipo,quantidade:files.length,legenda,titulo:`Dia ${s.dia} · ${s.tipo} · ${f.nome}`}}),remotas=[];
    for(const [i,file]of files.entries()){atual(u);u.mensagem=`Enviando mídia ${i+1}/${files.length} do dia ${s.dia}…`;render();if(S.estado.uploadDireto){const url=URL.createObjectURL(file);try{remotas.push(await uploadDireto({arquivo:file,nome:file.name,urlLocal:url},send));}finally{URL.revokeObjectURL(url);}}else await send(`${prefix}/${r.id}/midia?indice=${i}`,{metodo:'POST',bruto:await file.arrayBuffer(),tipo:tipoArquivo(file)});}
    atual(u);await send(`${prefix}/${r.id}/finalizar`,{metodo:'POST',corpo:S.estado.uploadDireto?{midias:remotas}:{}});await post(`${f.id}/slots/${s.id}/vincular`,{itemId:r.id,legenda});const result=await send('itens/'+r.id);atual(u);S.itens=[...S.itens.filter(i=>i.id!==r.id),result.item];u.mensagem='Conteúdo preparado. Abra a prévia para conferir.';
  }
  async function gerar(u,f,s){u.mensagem=`Criando roteiro e mídia do dia ${s.dia} com IA… mantenha esta aba visível.`;render();const r=await post(`${f.id}/slots/${s.id}/ia`);atual(u);const files=await arquivosDoRoteiro(r,s.tipo,u.dados.conta||'Hydra Scale',()=>atual(u));await enviar(u,f,s,files,r.legenda);}
  document.addEventListener('toggle',e=>{if(!e.target.matches?.('[data-mat-dia]'))return;const u=state(S),dia=Number(e.target.dataset.matDia);u.diasAbertos=(u.diasAbertos||[0]).filter(n=>n!==dia);if(e.target.open)u.diasAbertos.push(dia);},true);
  document.addEventListener('submit',e=>{if(e.target.id!=='matPacote')return;e.preventDefault();const u=state(S),corpo=Object.fromEntries(new FormData(e.target));trabalho(u,async()=>{const r=await post('pacote',corpo);atual(u);u.selecionado=r.fluxo.id;u.dia=r.fluxo.modelo==='raposa'?0:1;u.pacote=false;u.mensagem=r.fluxo.nome+' preparado: '+r.fluxo.slots.length+' publicações. Confira as prévias e inicie quando quiser.';});});
  document.addEventListener('change',async e=>{if(e.target.id!=='matConta')return;const u=state(S);if(u.busy){aviso('Aguarde a preparação terminar antes de trocar de conta.',true);render();return;}const [integracao,conta]=e.target.value.split('/');if(trocarConta)await trocarConta(integracao,conta);});
  document.addEventListener('cancel',e=>{if(e.target.id==='matPreview'){state(S).preview=null;}} ,true);
  setInterval(()=>{if(S.aba!=='maturador'||document.hidden)return;const u=state(S),f=u.dados?.fluxos.find(f=>f.id===u.selecionado);if(u.busy||u.preview||!f||!['ativo','preparando','preparando-dia'].includes(f.status))return;trabalho(u,async()=>{const d=await post('sincronizar');if(state(S)===u)u.dados=d;});},60000);
  document.addEventListener('submit',e=>{if(e.target.id!=='matConfig')return;e.preventDefault();const u=state(S),form=new FormData(e.target),b=Object.fromEntries(form);b.horas=Array.from({length:5},(_,i)=>b['hora'+i]);b.dias=Array.from({length:9},(_,i)=>Object.fromEntries(['diaMin','noiteMin','carrosseis','reels','stories','posts','tarefas'].map(k=>[k,b[`dia${i}-${k}`]])));u.rascunho=b;trabalho(u,async()=>{const r=await api('maturador'+(u.editando?'/'+u.selecionado:''),{metodo:u.editando?'PATCH':'POST',corpo:b});atual(u);u.selecionado=r.fluxo.id;u.novo=false;u.editando=false;u.rascunho=null;u.mensagem='Roteiro salvo. Prepare as mídias ou use um pacote pronto.';});});
  document.addEventListener('change',e=>{const u=state(S),f=u.dados?.fluxos.find(f=>f.id===u.selecionado);if(!f||u.busy)return;
    if(e.target.matches('[data-mat-tarefa]')){const chave=e.target.dataset.matTarefa,feita=e.target.checked;trabalho(u,()=>post(f.id+'/tarefa',{chave,feita}));}
    if(e.target.id==='matArquivos'){const files=[...e.target.files],s=f.slots.find(s=>s.id===u.slot),legenda=get('matLegenda').value;if(files.length&&s)trabalho(u,()=>enviar(u,f,s,files,legenda));}
  });
  document.addEventListener('click',e=>{const b=e.target.closest('[data-mat]');if(!b)return;const u=state(S);if(b.dataset.mat==='parar'){u.parar=true;u.mensagem='Parando após concluir a mídia atual…';render();return;}if(u.busy)return;const acao=b.dataset.mat,f=u.dados?.fluxos.find(f=>f.id===u.selecionado),s=f?.slots.find(s=>s.id===u.slot);
    if(acao==='atualizar')return reload();
    if(acao==='pacote'){u.modelo=b.dataset.modelo||'essencial';u.pacote=true;u.mensagem='';return render();}
    if(acao==='fechar-pacote'){u.pacote=false;return render();}
    if(acao==='dia'){u.dia=Number(b.dataset.dia);u.slot=null;return render();}
    if(acao==='preview'){u.preview=b.dataset.slot;render();get('matPreview')?.showModal();return;}
    if(acao==='fechar-preview'){get('matPreview')?.close();u.preview=null;return render();}
    if(acao==='revisar-inicio'){u.revisando=true;render();return;}
    if(acao==='fechar-revisao'){u.revisando=false;return render();}
    if(acao==='sincronizar')return trabalho(u,async()=>{u.dados=await post('sincronizar');u.mensagem='Status conferido com o provedor.';});
    if(acao==='novo'){u.rascunho=null;u.novo=true;u.mensagem='';return render();}
    if(acao==='abrir'){u.selecionado=b.dataset.id;u.slot=null;u.dia=undefined;u.revisando=false;return render();}
    if(acao==='lista'){u.selecionado=null;u.slot=null;return render();}
    if(acao==='editar'){u.rascunho=null;u.editando=true;return render();}
    if(acao==='fechar-editor'){u.novo=false;u.editando=false;return render();}
    if(acao==='midia'){u.slot=b.dataset.slot;render();get('matItem')?.scrollIntoView({block:'center',behavior:'smooth'});return;}
    if(acao==='fechar-midia'){u.slot=null;return render();}
    if(!f)return;
    if(acao==='revisar'){if(!window.confirm('Confira no provedor e em Posts se NÃO existe uma publicação pendente desta etapa. Você já conferiu e deseja liberar uma nova tentativa?'))return;return trabalho(u,()=>post(`${f.id}/slots/${b.dataset.slot}/revisar`,{semPendencia:true}));}
    if(acao==='vincular'&&s){const itemId=get('matItem').value,legenda=get('matLegenda').value;return trabalho(u,async()=>{await post(`${f.id}/slots/${s.id}/vincular`,{itemId,legenda});u.mensagem='Post vinculado a esta etapa.';});}
    if(acao==='ia'&&s)return trabalho(u,()=>gerar(u,f,s));
    if(acao==='ia-tout')return trabalho(u,async()=>{u.gerando=true;u.parar=false;try{const pendentes=f.slots.filter(s=>!s.itemId);for(const slot of pendentes){atual(u);if(u.parar)break;await gerar(u,f,slot);}u.mensagem=u.parar?'Geração interrompida. As mídias já preparadas foram preservadas.':'Mídias preparadas. Revise os posts antes de iniciar o fluxo.';}finally{u.gerando=false;}});
    if(acao==='iniciar'){if(!get('matRevisado')?.checked)return aviso('Confirme a revisão antes de iniciar.',true);const modo=get('matModo')?.value||'automatico',continuo=!!get('matContinuo')?.checked;return trabalho(u,async()=>{await post(f.id+'/iniciar-dia',{modo,continuo});atual(u);u.revisando=false;u.mensagem=modo==='manual'?'Fluxo pronto. Use Rodar próximo dia quando quiser.':'Fluxo ativo. Um dia será preparado por vez, até você pausar ou cancelar.';});}
    if(acao==='proximo-dia')return trabalho(u,async()=>{const r=await post(f.id+'/proximo-dia');u.mensagem=r.concluido?'Agenda deste ciclo concluída.':r.ok?'Dia '+r.dia+' preparado: '+r.publicacoes+' publicações no agendador.':'Este fluxo está aguardando ou pausado.';});
    if(acao==='cancelar')return trabalho(u,async()=>{const r=await post(f.id+'/cancelar');u.mensagem=r.ok?'Fluxo cancelado. Novas etapas não serão executadas.':'Cancelamento incompleto: '+r.avisos.join(' ');});
    if(acao==='pausar')return trabalho(u,async()=>{u.mensagem='Cancelando as publicações futuras deste fluxo…';render();const r=await post(f.id+'/pausar');u.mensagem=r.ok?'Fluxo pausado. Publicações que já saíram permanecem no Instagram.':'Pausa incompleta: '+r.avisos.join(' ');});
  });
}
