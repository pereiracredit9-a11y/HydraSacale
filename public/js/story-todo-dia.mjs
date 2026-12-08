// Story com link › "Postar todo dia": escolhe uma campanha da Biblioteca (ou todas as contas),
// o horário, e o mesmo Story (um vídeo só, guardado neste navegador) sai em todas as contas dela todo dia.
// Quem publica é o Companion, pelo motor de story-diario.mjs (a API oficial não aceita sticker de link):
// começa pela conta logada no Chrome; as outras esperam você entrar nelas. Senha é sempre você quem digita.
import {criarCampanhaDiaria,criarStoreDiario,proximoHorario,diaLocal} from './story-diario.mjs?v=3';
import {criarRepositorioRascunhos,contextoRascunhosStory,estadoRascunhosStory} from './story-drafts.mjs';

const FUSO='America/Sao_Paulo';
const chave=c=>c.integracao+'/'+c.conta;
const HORA=/^([01]\d|2[0-3]):[0-5]\d$/;
const horaAgora=(agora=Date.now())=>{const d=new Date(agora);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
export const estadoTodoDia=d=>(d.todoDia||={escolha:'todas',hora:horaAgora(),agora:false,confirmar:false,ocupado:false,msg:'',erro:''});

// Contas da escolha: "todas" ou os destinos de uma campanha da Biblioteca (só as que ainda estão conectadas).
export function contasDaEscolha(escolha,campanhas=[],contas=[]){
  if(!escolha||escolha==='todas')return contas;
  const c=campanhas.find(x=>x.id===escolha);if(!c)return [];
  const destinos=new Set(c.destinos||[]);
  return contas.filter(x=>destinos.has(chave(x)));
}
// "hoje às 16:00" / "amanhã às 16:00" / "06/12 às 16:00", no fuso de São Paulo.
export function quandoTexto(t,agora=Date.now(),fuso=FUSO){
  const dia=diaLocal(t,fuso),hoje=diaLocal(agora,fuso),amanha=diaLocal(agora+864e5,fuso),h=new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:fuso});
  return (dia===hoje?'hoje':dia===amanha?'amanhã':dia.slice(8,10)+'/'+dia.slice(5,7))+' às '+h;
}
// Com "postar o primeiro agora", o dia de hoje fica resolvido e o próximo cai no horário de amanhã.
export function resumoTodoDia({hora,agora:primeiroAgora},n,agora=Date.now()){
  if(!HORA.test(hora||''))return 'Escolha o horário.';
  if(!n)return 'Nenhuma conta conectada nesta escolha.';
  const prox=proximoHorario(hora,FUSO,agora),amanha=diaLocal(prox,FUSO)===diaLocal(agora,FUSO)?proximoHorario(hora,FUSO,prox):prox;
  return (primeiroAgora?'Primeiro agora; próximo '+quandoTexto(amanha,agora):'Primeiro '+quandoTexto(prox,agora))+' · depois todo dia às '+hora+' em '+n+' conta'+(n>1?'s':'')+'.';
}

const ESTADO={'sem-conta':['espera','Entre nesta conta no Chrome'],procurando:['vai','Preparando…'],publicando:['vai','Publicando…'],conferir:['pronto','Pronto para postar']};
function filaDeHoje(campanhas,esc,agora){
  const ativas=campanhas.filter(c=>c.status==='ativa');if(!ativas.length)return '';
  return ativas.map(c=>{
    const ordem=[...c.contas].sort((a,b)=>(b.envio?.estado==='conferir')-(a.envio?.estado==='conferir')||a.proximo-b.proximo);
    const feitosHoje=new Set(c.historico.filter(h=>h.estado==='feito'&&h.dia===diaLocal(agora,FUSO)).map(h=>h.conta));
    return '<div class="std-fila"><div class="std-fila-topo"><b>'+esc(c.titulo)+'</b><small>todo dia às '+esc(c.hora)+' · '+feitosHoje.size+'/'+c.contas.length+' hoje</small></div><ol>'+ordem.map(x=>{
      const e=x.envio,[tom,rot]=feitosHoje.has(x.id)?['ok','Publicado hoje ✓']:e?(ESTADO[e.estado]||['vai',e.estado]):x.proximo<=agora?['espera','Na vez']:['fila','Próximo '+quandoTexto(x.proximo,agora,x.fuso)];
      return '<li class="std-'+tom+'"><span>@'+esc(x.usuario)+'</span><em>'+esc(rot)+'</em>'+(e?.estado==='conferir'?'<button type="button" class="btn sm prim" data-sd="conferido" data-id="'+esc(c.id)+'" data-conta="'+esc(x.id)+'">Postar nesta conta</button>':'')+'</li>';
    }).join('')+'</ol></div>';
  }).join('');
}

export function vPostarTodoDia(d,esc,{login='local',storage=globalThis.localStorage,agora=Date.now()}={}){
  const t=estadoTodoDia(d),contas=d.contasStory||[],campanhas=(d.campanhasStory||[]).filter(c=>(c.destinos||[]).length);
  const alvo=contasDaEscolha(t.escolha,campanhas,contas),pronto=!!d.arquivo&&/^https:\/\//.test(d.link||'');
  let diarias=[];try{diarias=storage?criarStoreDiario(storage,login).listar():[];}catch{}
  const opcoes=['<option value="todas"'+(t.escolha==='todas'?' selected':'')+'>Todas as contas conectadas ('+contas.length+')</option>']
    .concat(campanhas.map(c=>'<option value="'+esc(c.id)+'"'+(t.escolha===c.id?' selected':'')+'>'+esc(c.nome||'Campanha')+' · '+contasDaEscolha(c.id,campanhas,contas).length+' contas</option>'));
  return '<section class="story-todo-dia" data-sd-secao aria-label="Postar todo dia"><div class="std-topo"><span class="std-selo" aria-hidden="true">↻</span><div><b>Postar todo dia</b><small>Um vídeo só, distribuído em todas as contas da campanha, com o seu link.</small></div></div>'
   +'<div class="std-grade"><label class="std-campo">Campanha<select id="stdEscolha"'+(t.ocupado?' disabled':'')+'>'+opcoes.join('')+'</select></label>'
   +'<label class="std-campo std-hora">Horário<input id="stdHora" type="time" value="'+esc(t.hora)+'"'+(t.ocupado?' disabled':'')+'></label></div>'
   +'<div class="std-opcoes"><label><input id="stdAgora" type="checkbox"'+(t.agora?' checked':'')+'> Postar o primeiro agora</label><label><input id="stdConfirmar" type="checkbox"'+(t.confirmar?' checked':'')+'> Eu confirmo cada postagem</label></div>'
   +(alvo.length?'<p class="std-contas">'+alvo.slice(0,8).map(c=>'<span>@'+esc(String(c.usuario||c.conta).replace(/^@/,''))+'</span>').join('')+(alvo.length>8?'<span>+'+(alvo.length-8)+'</span>':'')+'</p>':'')
   +'<p class="std-resumo" role="status">'+esc(resumoTodoDia(t,alvo.length,agora))+'</p>'
   +(t.erro?'<p class="std-erro" role="alert">'+esc(t.erro)+'</p>':'')+(t.msg?'<p class="std-ok" role="status">'+esc(t.msg)+' <a href="#biblioteca">Ver na Biblioteca →</a></p>':'')
   +'<button type="button" class="btn prim std-botao" data-std="criar"'+(t.ocupado||!pronto||!alvo.length?' disabled':'')+'>'+(t.ocupado?'Salvando…':'Postar todo dia em '+alvo.length+' conta'+(alvo.length===1?'':'s'))+'</button>'
   +'<small class="std-ajuda">'+(!pronto?'Escolha o vídeo ou a foto e preencha o link de destino para ligar.':'Como funciona: a campanha roda uma vez a cada 24 horas, no horário escolhido. Conta no cofre do Companion publica sem aba do Instagram e sem login no Chrome; as demais precisam estar logadas neste Chrome e o Story delas sai sozinho assim que aparecerem'+(t.confirmar?'; com a confirmação ligada, o Story fica preparado e você toca em <b>Postar nesta conta</b>.':'.')+' Deixe o Chrome com o Companion e uma aba do Estúdio abertos.')+'</small>'
   +filaDeHoje(diarias,esc,agora)
   +'</section>';
}

async function miniatura(file){try{const c=document.createElement('canvas');c.width=180;c.height=320;if(file.type==='video/mp4'){const v=document.createElement('video'),url=URL.createObjectURL(file);v.muted=true;await new Promise((ok,erro)=>{v.onloadeddata=ok;v.onerror=erro;v.src=url;});c.getContext('2d').drawImage(v,0,0,180,320);URL.revokeObjectURL(url);}else{const b=await createImageBitmap(file);c.getContext('2d').drawImage(b,0,0,180,320);b.close();}return c.toDataURL('image/jpeg',.7);}catch{return '';}}

// Salva o rascunho (uma cópia da mídia, neste navegador) e cria a campanha diária nas contas escolhidas.
export async function criarTodoDia({S,d,repo=criarRepositorioRascunhos(),storage=globalThis.localStorage,agora=Date.now(),thumb=miniatura}){
  const t=estadoTodoDia(d),contas=contasDaEscolha(t.escolha,d.campanhasStory||[],d.contasStory||[]);
  if(!contas.length)throw Error('Nenhuma conta conectada nesta campanha.');
  if(!HORA.test(t.hora||''))throw Error('Escolha o horário.');
  const owner=contextoRascunhosStory(S),camp=(d.campanhasStory||[]).find(c=>c.id===t.escolha);
  const titulo=(String(d.rascunhoTitulo||'').trim()||'Story diário'+(camp?' · '+camp.nome:'')).slice(0,80);
  const r=await repo.salvar(owner,{...d,rascunhoTitulo:titulo},{id:d.rascunhoId,miniatura:await thumb(d.arquivo)});
  d.rascunhoId=r.id;d.rascunhoTitulo=r.titulo;d.rascunhoSalvoEm=r.atualizadoEm;d.rascunhoAlterado=false;
  estadoRascunhosStory(owner).carregado=false;
  const c=criarCampanhaDiaria({titulo:r.titulo,rascunho:{owner,id:r.id,tipoMidia:r.tipoMidia,link:r.link},contas,hora:t.hora,agora,primeiroAgora:t.agora,confirmar:t.confirmar});
  criarStoreDiario(storage,S.loginUsuario?.id||'local').salvar(c);
  return c;
}

export function instalarPostarTodoDia({getS,render,aviso}){
  const d=()=>getS().storyLink;
  document.addEventListener('change',e=>{const id=e.target.id;if(!['stdEscolha','stdHora','stdAgora','stdConfirmar'].includes(id))return;const t=estadoTodoDia(d());t.msg='';t.erro='';
    if(id==='stdEscolha')t.escolha=e.target.value;else if(id==='stdHora')t.hora=e.target.value;else if(id==='stdAgora')t.agora=e.target.checked;else t.confirmar=e.target.checked;render();});
  document.addEventListener('click',async e=>{const b=e.target.closest?.('[data-std="criar"]');if(!b)return;e.preventDefault();const atual=d(),t=estadoTodoDia(atual);if(t.ocupado)return;
    t.ocupado=true;t.erro='';t.msg='';render();
    try{const c=await criarTodoDia({S:getS(),d:atual});t.msg='Pronto! '+(t.agora?'Começa agora pela conta logada':'O primeiro sai '+quandoTexto(Math.min(...c.contas.map(x=>x.proximo))))+' e depois todo dia às '+c.hora+' em '+c.contas.length+' conta(s).';aviso?.('Story diário ligado em '+c.contas.length+' conta(s).');}
    catch(x){t.erro=x.message;}
    finally{t.ocupado=false;render();}
  });
}
