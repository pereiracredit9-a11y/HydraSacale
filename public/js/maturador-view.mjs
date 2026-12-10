import {lembrarPainelAvancado} from './maturador-painel-estado.mjs';
import {vPreparacaoInstagram,instalarPreparacaoInstagram} from './maturador-instagram.mjs?v=1.2.0';
import {vContaPublicacao} from './maturador-dashboard.mjs';
import {vCriador, montarCriador} from './criador.mjs?v=17';
import {arquivosDoRoteiro} from './maturador-media.mjs';
import {uploadDireto,tipoArquivo} from './media-upload.mjs';
const chave=S=>[S.loginUsuario?.id||'local',S.integracaoId||'local',S.contaId||'local'].join('/');
const state=S=>{if(S.maturador?.chave!==chave(S))S.maturador={chave:chave(S),carregando:false,dados:null,selecionado:null,novo:false,busy:false,mensagem:''};return S.maturador;};
export async function carregarMaturador(S,api,render){const u=state(S);if(u.carregando)return;u.carregando=true;u.erro=null;try{const d=await api('maturador');if(state(S)===u)u.dados=d;}catch(e){if(state(S)===u)u.erro=e.message;}finally{u.carregando=false;if(S.aba==='maturador')render();}}
export function vMaturador(S,esc){
  // A criação guiada é a tela inteira: Proxy → Perfil → Story → Rotina → Revisão.
  // A preparação pela extensão continua existindo, mas atrás de um toque — nunca
  // como um bloco empilhado abaixo do palco.
  const u = state(S);
  const preparacao = u.verPreparacao === true;
  return `<div class="matp" data-maturador>
    <header class="matp-cabeca">
      <div class="matp-cabeca-texto">
        <span class="eyebrow">Maturador · ${preparacao ? "preparação pela extensão" : "criação guiada"}</span>
        <h1>${preparacao ? "Preparar Instagram<span>.</span>" : "Criar conta<span>.</span>"}</h1>
        <p>${
          preparacao
            ? "Conecte a extensão, escolha a aba do Instagram e conduza o cadastro conta por conta. A receita do criador continua salva."
            : "Proxy, perfil, Story e rotina na mesma receita. Tudo limpa metadados, nasce 18+ e sai pronto para o Companion."
        }</p>
        <div class="matp-atalhos">
          <a class="btn prim" href="#criador">Tela cheia do criador</a>
          <button type="button" class="btn fant" data-toque="preparacao">${preparacao ? "Voltar à criação guiada" : "Preparação pela extensão"}</button>
          <a class="btn fant" href="#proxies">Pool de proxies</a>
          <a class="btn fant" href="#storylink">Story com link</a>
        </div>
      </div>
      <div class="matp-cabeca-lado">
        ${vContaPublicacao(S, u, esc)}
        <div class="matp-cabeca-cena" aria-hidden="true">
          <span class="matp-cabeca-bot" data-maturador-bot="hero"></span>
          <span class="matp-cabeca-bot-sombra" data-maturador-bot="sombra"></span>
        </div>
      </div>
    </header>

    ${
      preparacao
        ? `<div class="matp-preparacao">${vPreparacaoInstagram(S, u, esc)}</div>`
        : `<nav class="matp-trilha" aria-label="Etapas da criação">
      ${[
        ["proxy", "01", "Proxy", "Saída, aparelho e lote", "proxy"],
        ["perfil", "02", "Perfil", "Identidade e avatares", "perfil"],
        ["story", "03", "Story", "Foto, figurinha e link", "story"],
        ["rotina", "04", "Rotina", "Ações depois do cadastro", "story"],
        ["lote", "05", "Revisão", "Conferir e executar", "lote"],
      ]
        .map(
          ([passo, num, titulo, sub, bot]) =>
            `<button type="button" class="matp-etapa" data-passo-hero="${passo}" aria-controls="matp-receita">
              <span class="matp-etapa-bot" data-maturador-bot="${bot}" aria-hidden="true"></span>
              <span class="matp-etapa-texto"><b>${titulo}</b><small>${sub}</small></span>
              <span class="matp-etapa-num">${num}</span>
            </button>`
        )
        .join("")}
    </nav>

    <div class="matp-grade">
      <section class="matp-palco" id="matp-receita" aria-label="Receita da conta">
        ${vCriador({ embutido: true })}
        <footer class="matp-rodape">
          <button type="button" class="btn fant" data-passo-anterior>Voltar</button>
          <span class="matp-rodape-dica">A receita é salva sozinha enquanto você monta.</span>
          <button type="button" class="btn prim" data-passo-proximo>Continuar</button>
        </footer>
      </section>

      <aside class="matp-lateral">
        <div class="matp-lateral-cena" aria-hidden="true">
          <span class="matp-lateral-bot" data-maturador-bot="hero"></span>
        </div>
        <span class="eyebrow">Seu time mono</span>
        <h2>Tudo começa com as suas contas.</h2>
        <p>Escolha a saída, desenhe o perfil e deixe o Story pronto. A gente organiza o resto.</p>
        <div class="matp-resumo">
          <span class="eyebrow">Nesta preparação</span>
          <dl>
            <div><dt>Contas no lote</dt><dd data-resumo="contas">0</dd></div>
            <div><dt>Proxy</dt><dd data-resumo="proxies">—</dd></div>
            <div><dt>Figurinha</dt><dd data-resumo="figurinha">—</dd></div>
            <div><dt>Story</dt><dd data-resumo="story">—</dd></div>
            <div><dt>Destaque</dt><dd data-resumo="destaque">—</dd></div>
            <div><dt>Simultâneas</dt><dd data-resumo="simultaneas">1×</dd></div>
            <div><dt>Variações</dt><dd data-resumo="variacoes">1</dd></div>
          </dl>
        </div>
        <a class="matp-lateral-link" href="#criador">Abrir em tela cheia <span aria-hidden="true">→</span></a>
      </aside>
    </div>`
    }
  </div>`;
}
export function instalarMaturador(S,api,render,aviso,trocarConta){
  instalarPreparacaoInstagram(S,render,aviso,api);
  const reload=()=>carregarMaturador(S,api,render),get=id=>document.getElementById(id);
  document.addEventListener("click",(e)=>{
    const toque=e.target.closest?.("[data-toque]");
    if(!toque)return;
    const u=state(S);
    if(toque.dataset.toque==="preparacao")u.verPreparacao=!u.verPreparacao;
    render();
    document.querySelector("[data-maturador]")?.scrollIntoView?.({block:"start",behavior:"smooth"});
  });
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
  document.addEventListener('toggle',e=>{if(e.target.matches?.('[data-mat-painel]')){lembrarPainelAvancado(state(S),e.target);return;}if(!e.target.matches?.('[data-mat-dia]'))return;const u=state(S),dia=Number(e.target.dataset.matDia);u.diasAbertos=(u.diasAbertos||[0]).filter(n=>n!==dia);if(e.target.open)u.diasAbertos.push(dia);},true);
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
