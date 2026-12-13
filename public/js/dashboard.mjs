import {appearanceOwner,vAppearance} from './workspace-appearance.mjs?v=4.191.0';
import {idioma} from './idioma.mjs?v=1';

// Troca rápida de idioma, no topo da dashboard: PT/EN em um toque, sem entrar em Ajustes.
function vIdioma(){
 const pt=idioma()!=='en';
 return '<div class="dash-idioma" role="group" aria-label="Idioma da plataforma">'+
  '<button type="button" data-acao="idioma" data-l="pt" aria-pressed="'+pt+'" title="Português">PT</button>'+
  '<button type="button" data-acao="idioma" data-l="en" aria-pressed="'+(!pt)+'" title="English">EN</button></div>';
}
import {progressoCampanha,tempoRestante} from './library-plans.mjs?v=4.192.0-saidas1';
import {mascote,cenaHeroi} from './mascote.mjs?v=4.191.0';
import {pararCampanha,resumoParada,forcarCampanha,resumoForcar,reporAutomatico,removerContaCampanha,textoRemoverConta,errosPorConta} from './campaign-control.mjs?v=repor2';
import {nomeComBandeiras} from './bandeiras-nome.mjs?v=1';
import {confirmar} from './confirmar.mjs?v=1';
import {vLimitesDiarios,decidirLimiteDiario} from './campaign-daily-view.mjs?v=1';
import {avisoDeAtrasoVisivel,dispensarAtraso,guardaPadrao,atrasosDispensados} from './campaign-late.mjs?v=2';
import {lerOcultas,ocultarConta,mostrarOcultas,separarOcultas} from './dashboard-ocultas.mjs?v=1';
import {selosConta,vSelos,quandoAgenda,resumoContaCampanha,vResumoContaCampanha} from './dashboard-selos.mjs?v=5';
import {conferirMarcos} from './push-marcos.mjs?v=1';
// Tela Dashboard: contas, postagens e views no período. Cuida dos próprios cliques (data-dash).
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR'));
const diaCurto = (d) => (d ? `${d.slice(8)}/${d.slice(5, 7)}` : '');
const quando = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const PERIODOS = [['hoje','Hoje'],['24h', 'Últimas 24h'], ['ontem', 'Ontem'], ['7d', '7 dias'], ['30d', '30 dias'], ['datas', 'Escolher datas']];
const estado = { periodo: '7d', de: '', ate: '', contas: null, dados: [], carregando: false, erro: '', filtro: '', chave: '', rodada: 0,formato:'',busca:'',expandido:false,contasAbertas:false,atualizadoEm:null,campanhas:[] };
let apiAtual = null;
let desconectando = false;
export function seloContaDashboard(d) {
  if (d?.foraDoAr) return { titulo: 'Publicação recusada', dica: 'A Meta recusou a última publicação desta conta em ' + quando(d.foraDoAr.desde) + ': ' + d.foraDoAr.motivo + ' A conta pode continuar ativa no app do Instagram — a recusa é da API de publicação.', confirmada: true, foraDoAr: true };
  if (!d?.erro) return null;
  const confirmada = /suspend|suspens|disabled|desativad/i.test(d.erro);
  return { titulo: confirmada ? 'Suspensa' : 'Sem leitura', dica: confirmada ? d.erro : 'Não foi possível ler as métricas desta conta agora. A conta pode continuar ativa no Instagram — é a leitura pela API que falhou. Tente Atualizar; se continuar, reconecte em Ajustes.', confirmada };
}

export function contasComSuspensao(contas = [], dados = []) {
  const alertas = new Set(dados.filter(d => seloContaDashboard(d)?.confirmada).map(keyConta));
  const vistas = new Set();
  return contas.filter(c => { const key = keyConta(c); if (!alertas.has(key) || vistas.has(key)) return false; vistas.add(key); return true; });
}

export async function desconectarContasEmLote(contas, api, vigente = () => true) {
  const removidas = [], falhas = [];
  for (const c of contas) {
    if (!vigente()) break;
    try { await api('integracoes/conta', { metodo: 'DELETE', corpo: { id: c.integracao, conta: c.conta } }); removidas.push(c); }
    catch (e) { falhas.push({ conta: c, erro: e.message }); }
  }
  return { removidas, falhas };
}

export function somarDashboard(dados) {
  const soma=f=>{const valores=dados.map(f).filter(v=>typeof v==='number'&&Number.isFinite(v));return valores.length?valores.reduce((n,v)=>n+v,0):dados.length?null:0;},dias=new Map();
  for(const d of dados)for(const p of d.posts||[])if(p.views!=null)dias.set(p.dia,(dias.get(p.dia)||0)+p.views);
  for(const d of dados)for(const [dia,v] of d.diasArquivo||[])dias.set(dia,(dias.get(dia)||0)+v);
  return { views: soma((d) => d.totais?.views), posts: soma((d) => d.totais?.posts), curtidas: soma((d) => d.totais?.curtidas), comentarios: soma((d) => d.totais?.comentarios), seguidores: soma((d) => d.seguidores), comErro: dados.filter((d) => d.erro).length, parcial: dados.some((d) => d.parcial), dias: [...dias].sort((a, b) => a[0].localeCompare(b[0])) };
}

const FORMATO={reel:'Reels',post:'Feed',story:'Stories'},ELENCO_FORMATO=k=>k==='reel'||k==='story'?k:'post';
const percentual=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
const keyConta=c=>c.integracao+'/'+c.conta;
// Relatório do dia: views e posts nunca ficam abaixo do que o ranking guardou no período (o dia fica fechado,
// mesmo com conta desconectada, removida ou fora do ar). Só sem filtro de conta/formato.
export function comRelatorio(s,r=estado.relatorio,{filtro=estado.filtro,formato=estado.formato}={}){if(!r?.comDados||filtro||formato)return s;const views=Math.max(s.views||0,r.views||0),posts=Math.max(s.posts||0,r.posts||0);return {...s,views,posts,doRelatorio:views>(s.views||0)||posts>(s.posts||0)};}
// Totais guardados das contas que já saíram: entram só na soma do topo (sem cartão), e só sem filtro de conta/formato.
export function extrasArquivo(arquivo=estado.arquivo,{filtro=estado.filtro,formato=estado.formato}={}){return filtro||formato?[]:(arquivo||[]).map(c=>({integracao:c.integracao,conta:c.conta,usuario:c.usuario,arquivo:true,posts:[],seguidores:null,totais:c.totais,diasArquivo:c.dias||[]}));}
const todasContas=()=>[...(estado.contas||[]),...(estado.inativas||[])];
const nomeInativa=key=>(estado.inativas||[]).find(c=>keyConta(c)===key)?.usuario;
const nomeConta = (key) => { const x = todasContas().find((c) => keyConta(c) === key); return x?.usuario ? '@' + x.usuario : ''; };
// O selo acompanha a posição na lista completa, inclusive após remover contas.
const ocultasAtuais=()=>lerOcultas(estado.chave||'local'); // por dono (login); lido a cada desenho
// Selos do cartão (último post, sem post, não postou). Só usa o que já está carregado: o relógio recalcula sem API.
function selosDaConta(key,agora=Date.now()){
 const d=estado.dados.find(x=>keyConta(x)===key),conta=(estado.contas||[]).find(x=>keyConta(x)===key);
 const r=d?.ritmo,cheio=!!r&&r.publicadosHoje>=r.limite;
 const aquec=r?vSelos([{tipo:r.liberado?'ok':cheio?'atencao':'neutro',texto:r.liberado?'Liberado hoje: '+r.publicadosHoje+'/'+r.limite:cheio?'Aquecimento: pausa até amanhã':'Aquecimento '+r.publicadosHoje+'/'+r.limite+' hoje',titulo:r.liberado?'Liberação manual para hoje: até '+r.limite+' publicações. Amanhã a rampa volta sozinha.':'Conta com '+r.idadeDias+' dia(s) de uso. Nesta fase a Meta aceita até '+r.limite+' publicação(ões) por dia.'+(cheio?' O restante fica para o dia seguinte, para a conta não cair.':' Já saíram '+r.publicadosHoje+' hoje.')}],esc):'';
 if(d?.foraDoAr)return vSelos([{tipo:'atraso',texto:'Publicação recusada em '+quando(d.foraDoAr.desde),titulo:d.foraDoAr.motivo}],esc)+aquec;
 const campanhas=(estado.campanhas||[]).filter(c=>c?.agenda?.[key]?.length&&!['rascunho','parada'].includes(c.status)).map(c=>{const r=rodadaAtual({...c,agenda:{[key]:c.agenda[key]}},new Date(agora),d?[d]:[],conta?[conta]:[]);const limpos=atrasosDispensados(guardaPadrao(),estado.chave,c.id);return {lista:c.agenda[key],semPost:(r.linhas[0]?.semPost||[]).filter(h=>!limpos.has(key+'@'+h))};});
 return aquec+vSelos(selosConta(d,{agora,campanhas}),esc);
}
function numeroConta(c){return (estado.contas || []).findIndex(x=>keyConta(x)===keyConta(c))+1;}
function dadosFiltrados(todas=false){return estado.dados.filter(d=>todas||!estado.filtro||keyConta(d)===estado.filtro).map(d=>{if(!estado.formato)return d;if(estado.formato==='story'&&d.disponibilidade?.stories===false)return {...d,posts:[],totais:{posts:null,views:null,curtidas:null,comentarios:null},parcial:true};const posts=(d.posts||[]).filter(p=>(p.formato||'post')===estado.formato),soma=k=>!posts.length?0:posts.some(p=>p[k]!=null)?posts.reduce((s,p)=>s+(p[k]||0),0):null;return {...d,posts,totais:d.erro?d.totais:{posts:posts.length,views:soma('views'),curtidas:soma('curtidas'),comentarios:soma('comentarios')}};});}
// O mesmo conteúdo postado em várias contas vira um cartão só: mesmo formato e legenda, saindo até 35 min
// depois do primeiro (a campanha posta todas no mesmo minuto; atrasos de rede ficam no mesmo grupo). Uma vez por conta.
export function agruparConteudos(posts){
 const norm=t=>String(t||'').trim().toLowerCase().replace(/\s+/g,' ');
 const grupos=[];
 for(const p of [...posts].filter(p=>p.publicadoEm).sort((a,b)=>Date.parse(a.publicadoEm)-Date.parse(b.publicadoEm))){
  const t=Date.parse(p.publicadoEm),k=(p.formato||'post')+'|'+norm(p.titulo);
  const g=grupos.find(g=>g.k===k&&t-g.inicio<=35*60000&&!g.contas.some(c=>c.usuario===p.usuario));
  const conta={usuario:p.usuario,selo:p.selo,publicadoEm:p.publicadoEm,link:p.link,views:p.views,curtidas:p.curtidas};
  if(g){g.contas.push(conta);g.fim=t;if(!g.capa&&p.capa)g.capa=p.capa;if(!g.video&&p.video)g.video=p.video;}
  else grupos.push({k,formato:p.formato||'post',titulo:p.titulo,capa:p.capa||null,video:p.video||null,inicio:t,fim:t,contas:[conta]});
 }
 for(const g of grupos){const v=g.contas.filter(c=>c.views!=null);g.views=v.length?v.reduce((n,c)=>n+c.views,0):null;g.curtidas=g.contas.reduce((n,c)=>n+(c.curtidas||0),0);}
 return grupos;
}
function vDestaques(posts,dados){
 const grupos=agruparConteudos(posts);
 if(!grupos.length)return '<section class="dash-bloco dash-destaques"><header>'+mascote('media',50)+'<div><span class="dash-eyebrow">DESEMPENHO POR MÍDIA</span><h2>Conteúdos em destaque</h2></div></header><p class="dash-vazio">Nenhuma mídia publicada neste período.</p></section>';
 const ultimo=grupos.reduce((a,b)=>b.fim>a.fim?b:a),contas=(estado.filtro?dados:estado.dados).filter(d=>!d.erro).map(d=>d.usuario);
 const faltam=contas.filter(u=>!ultimo.contas.some(c=>c.usuario===u)),hora=iso=>new Date(iso).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
 const previa=(g,grande)=>g.video&&/^https:\/\//.test(g.video)?'<div class="dash-dq-previa video'+(grande?' grande':'')+'"><video src="'+esc(g.video)+'"'+(g.capa?' poster="'+esc(g.capa)+'"':'')+' controls playsinline preload="'+(g.capa?'none':'metadata')+'" aria-label="Vídeo: '+esc(g.titulo)+'"></video><span class="dash-dq-tipo">'+(FORMATO[g.formato]||'Vídeo')+'</span></div>':'<div class="dash-dq-previa'+(grande?' grande':'')+'">'+(g.capa?'<img src="'+esc(g.capa)+'" alt="Prévia do conteúdo" loading="lazy" referrerpolicy="no-referrer">':'<span class="sem-capa">'+mascote(ELENCO_FORMATO(g.formato),grande?96:56)+'</span>')+(g.formato==='reel'||g.formato==='story'?'<i class="dash-dq-play" aria-hidden="true">▶</i>':'')+'<span class="dash-dq-tipo">'+(FORMATO[g.formato]||'Feed')+'</span></div>';
 const chip=c=>'<a class="dash-dq-conta" '+(c.link?'href="'+esc(c.link)+'" target="_blank" rel="noopener noreferrer"':'')+' title="Abrir em @'+esc(c.usuario)+'"><i>'+String(c.selo||0).padStart(2,'0')+'</i><b>@'+esc(c.usuario)+'</b><small>'+hora(c.publicadoEm)+' · '+num(c.views)+' views</small>'+(c.link?'<em>↗</em>':'')+'</a>';
 const outros=grupos.filter(g=>g!==ultimo).sort((a,b)=>(b.views??-1)-(a.views??-1)||b.fim-a.fim),lim=estado.expandido?48:6;
 return '<section class="dash-bloco dash-destaques"><header>'+mascote('media',50)+'<div><span class="dash-eyebrow">DESEMPENHO POR MÍDIA</span><h2>Conteúdos em destaque</h2></div><small>'+grupos.length+' conteúdos · '+posts.length+' publicações</small></header>'+
  '<article class="dash-dq-ultimo">'+previa(ultimo,true)+'<div class="dash-dq-info"><span class="dash-eyebrow">ÚLTIMO CONTEÚDO POSTADO</span><h3>'+esc(ultimo.titulo)+'</h3><p class="dash-dq-resumo"><b>'+quando(new Date(ultimo.inicio).toISOString())+'</b> · saiu em <b>'+ultimo.contas.length+(contas.length?' de '+contas.length:'')+'</b> conta'+(ultimo.contas.length===1?'':'s')+' · <b>'+num(ultimo.views)+'</b> views</p><div class="dash-dq-contas">'+ultimo.contas.map(chip).join('')+'</div>'+(faltam.length?'<p class="dash-dq-faltam">Ainda não saiu em '+faltam.map(u=>'@'+esc(u)).join(', ')+'</p>':'')+'</div></article>'+
  (outros.length?'<h3 class="dash-dq-titulo">Mais vistos no período</h3><div class="dash-dq-grade">'+outros.slice(0,lim).map(g=>'<article class="dash-dq-card">'+previa(g,false)+'<div><b class="dash-dq-legenda">'+esc(g.titulo)+'</b><p><strong>'+num(g.views)+'</strong> views · '+num(g.curtidas)+' curtidas</p><small>'+quando(new Date(g.inicio).toISOString())+' · '+g.contas.length+' conta'+(g.contas.length===1?'':'s')+'</small><div class="dash-dq-contas mini">'+g.contas.map(chip).join('')+'</div></div></article>').join('')+'</div>'+(outros.length>6?'<button class="dash-more" data-dash="mais">'+(estado.expandido?'Mostrar menos':'Ver mais conteúdos')+'</button>':''):'')+
 '</section>';
}
// Faixa compacta (celular): avatar, @ e status de cada conta. Toque filtra a conta; a lista completa abre embaixo.
// Corrige o @ de uma conta que trocou de nome no Instagram (o provedor às vezes continua mandando o antigo).
function vEditarUsuario(c,key){return '<form class="dash-edit-user-form" data-dash-usuario="'+esc(key)+'"><label>Novo @ desta conta<span><i aria-hidden="true">@</i><input name="usuario" value="'+esc(c.usuario)+'" maxlength="31" autocomplete="off" spellcheck="false" required></span></label><div><button type="submit" '+(estado.salvandoUsuario?'disabled':'')+'>'+(estado.salvandoUsuario?'Salvando…':'Salvar')+'</button><button type="button" data-dash="cancelar-usuario">Cancelar</button></div>'+(estado.erroUsuario?'<p class="dash-account-error">'+esc(estado.erroUsuario)+'</p>':'<small>Muda o @ no painel e nos links. As publicações continuam indo para a mesma conta.</small>')+'</form>';}
export function trocarUsuarioLocal(listas,key,usuario){for(const l of listas)for(const c of l||[])if(keyConta(c)===key)c.usuario=usuario;}
export function diasRestantes(ms){const d=Math.ceil(Math.max(0,ms)/86400000);return ms<=0?'':d<=1?'menos de 1 dia · ':'faltam '+d+' dias · ';}
function vContasMini(total){
 const st=d=>!d?['carregando','Consultando']:d.erro?[seloContaDashboard(d)?.confirmada?'erro':'atencao','Verifique a conexão']:['ativa','Conectada'];
 return '<div class="dash-contas-mini" role="group" aria-label="Contas">'+separarOcultas(estado.contas,ocultasAtuais(),keyConta).visiveis.map(c=>{const key=keyConta(c),d=dadosFiltrados(true).find(x=>keyConta(x)===key),sel=estado.filtro===key,[cls,txt]=st(d),selo=numeroConta(c);return '<button type="button" class="dash-mini-conta'+(sel?' sel':'')+'" data-dash="conta" data-v="'+esc(key)+'" aria-pressed="'+sel+'" title="@'+esc(c.usuario)+' · '+txt+'"><span class="dash-mini-av '+cls+'">'+(c.foto?'<img src="'+esc(c.foto)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':mascote(['contas','posts','seguidores','curtidas','comentarios','media'][(selo-1)%6],34))+'<i class="dash-mini-st '+cls+'" aria-label="'+txt+'"></i></span><small>@'+esc(c.usuario)+'</small></button>';}).join('')+'</div><button type="button" class="dash-contas-expandir" data-dash="contas-lista" aria-expanded="'+!!estado.contasAbertas+'">'+(estado.contasAbertas?'Recolher lista':'Ver lista completa ('+total+')')+'</button>';
}
function corpo() {
 if(estado.erro)return '<div class="dash-aviso erro" role="alert">'+esc(estado.erro)+'</div>';
 if(!estado.contas)return '<div class="dash-aviso">Carregando suas contas…</div>';
 // Sem contas conectadas, o relatório guardado do período continua aparecendo (contas desconectadas não apagam o dia).
 if(!estado.contas.length&&!estado.carregando&&!estado.arquivo?.length&&!estado.relatorio?.comDados)return '<section class="dash-empty">'+mascote('contas',96)+'<h2>Sua operação começa com uma conta.</h2><p>Crie a primeira conta no Criador. Ela já nasce com proxy, perfil e Story prontos e aparece aqui sozinha.</p><a href="#criador">Criar primeira conta ↗</a></section>';
 const dados=dadosFiltrados(),s=comRelatorio(somarDashboard(dados.concat(extrasArquivo()))),posts=dados.flatMap(d=>(d.posts||[]).map(p=>({...p,usuario:d.usuario,selo:numeroConta(d)}))).sort((a,b)=>(b.views??-1)-(a.views??-1)),vazio=estado.carregando&&!estado.dados.length;
 const known=posts.filter(p=>p.views!=null),totalViews=known.reduce((n,p)=>n+p.views,0),media=known.length?Math.round(totalViews/known.length):null,temDados=dados.some(d=>!d.erro)||!!s.doRelatorio||extrasArquivo().length>0,v=n=>vazio?'…':!temDados?'—':num(n);
 const metricas=[['Views',s.views,'views',''+(s.doRelatorio?'Relatório do dia · inclui contas que saíram':'Visualizações das mídias')+''],['Publicações',s.posts,'posts',s.doRelatorio?'Relatório do dia · inclui contas que saíram':'Conteúdos no período'],['Média por mídia',media,'media','Só mídias com views disponíveis'],['Curtidas',s.curtidas,'curtidas','Interações no conteúdo'],['Comentários',s.comentarios,'comentarios','Conversas geradas'],['Seguidores',s.seguidores,'seguidores','Total atual das contas']];
 const maior=Math.max(1,...s.dias.map(([,n])=>n)),rank=dados.filter(d=>!d.erro&&d.totais?.views!=null).sort((a,b)=>b.totais.views-a.totais.views),rankMax=Math.max(1,...rank.map(d=>d.totais.views));
 const formatos=Object.entries(FORMATO).map(([k,nome])=>{const ps=estado.dados.filter(d=>!estado.filtro||keyConta(d)===estado.filtro).flatMap(d=>d.posts||[]).filter(p=>(p.formato||'post')===k),comViews=ps.filter(p=>p.views!=null),views=comViews.reduce((s,p)=>s+p.views,0);const disponivel=k!=='story'||estado.dados.some(d=>(!estado.filtro||keyConta(d)===estado.filtro)&&d.disponibilidade?.stories!==false);return {k,nome,posts:disponivel?ps.length:null,views:!disponivel||ps.length&&!comViews.length?null:views,media:comViews.length?Math.round(views/comViews.length):null,disponiveis:comViews.length};});
 // Contas ocultas saem só desta lista de cartões; KPIs, ranking e totais continuam contando todas.
 const {visiveis:contasVisiveis,escondidas:contasOcultas}=separarOcultas(estado.contas,ocultasAtuais(),keyConta);
 const contasBuscadas=contasVisiveis.filter(c=>!estado.busca||String(c.usuario||'').toLowerCase().includes(estado.busca.toLowerCase().replace(/^@/,'')));
 const atualizadas=estado.dados.length,total=estado.contas.length,ativas=dados.filter(d=>d.totais?.posts>0).length,avisos=[...new Set(dados.flatMap(d=>d.avisos||[]))];
 return (estado.carregando?'<div class="dash-progresso" role="status"><i style="width:'+Math.round(atualizadas/total*100)+'%"></i><span>Atualizando sua operação · '+atualizadas+' de '+total+' contas</span></div>':'')+
 (dados.some(d=>d.demo)?'<div class="dash-aviso">Demonstração: estes números são exemplos.</div>':'')+
 '<div class="dash-format-filter" role="group" aria-label="Formato de conteúdo">'+[['','Todos os formatos'],...Object.entries(FORMATO)].map(([k,n])=>'<button type="button" data-dash="formato" data-v="'+k+'" aria-pressed="'+(estado.formato===k)+'">'+n+'</button>').join('')+'<span>'+(estado.filtro?'Uma conta selecionada':num(total)+' contas conectadas')+'</span></div>'+
 vCampanhas()+'<div class="dash-kpis">'+metricas.map(([n,x,icon,sub],i)=>'<article class="'+(!i?'destaque':'')+'"><div class="dash-kpi-head"><span>'+n+'</span>'+mascote(icon,52)+'</div><b>'+v(x)+'</b><small>'+sub+'</small></article>').join('')+'</div>'+
 (s.comErro||s.parcial?'<div class="dash-aviso"><b>'+(s.comErro?num(s.comErro)+' conta(s) com leitura pendente. ':'')+'</b>'+(s.parcial?'Parte das métricas ainda não está disponível. Os totais mostram apenas os valores recebidos.':'')+'</div>':'')+
 '<section class="dash-bloco dash-contas-bloco'+(estado.contasAbertas?' aberto':'')+'"><header>'+mascote('contas',50)+'<div><span class="dash-eyebrow">SEUS PERFIS, NO MESMO LUGAR</span><h2>Contas <span class="dash-count">'+total+'</span></h2></div><div class="dash-account-tools">'+(contasComSuspensao(estado.contas,estado.dados).length?'<button type="button" class="dash-disconnect" data-dash="desconectar-suspensas" '+(desconectando||estado.carregando?'disabled':'')+'>'+(desconectando?'Desconectando…':'Desconectar contas com recusa ('+contasComSuspensao(estado.contas,estado.dados).length+')')+'</button>':'')+'<input type="search" data-dash-search placeholder="Buscar @ da conta" value="'+esc(estado.busca)+'" aria-label="Buscar conta">'+(estado.filtro?'<button data-dash="conta" data-v="">Ver todas</button>':'')+'</div></header>'+vContasMini(total)+'<div class="dash-contas">'+contasBuscadas.map(c=>{const key=keyConta(c),d=dadosFiltrados(true).find(x=>keyConta(x)===key),selo=numeroConta(c),selected=estado.filtro===key,alerta=seloContaDashboard(d);return '<article class="dash-account-card '+(selected?'sel ':'')+'conta-'+(!d?'carregando':d.erro?'erro':d.totais?.posts?'ativa':'parada')+'"><button type="button" class="dash-account-hide" data-dash="ocultar" data-v="'+esc(key)+'" title="Ocultar desta lista" aria-label="Ocultar @'+esc(c.usuario)+' desta lista">×</button><button type="button" class="dash-account-select" data-dash="conta" data-v="'+esc(key)+'" aria-pressed="'+selected+'"><div class="dash-avatar '+(!d?'carregando':d.erro?(alerta?.confirmada?'erro':'atencao'):'ativa')+'">'+(c.foto?'<img src="'+esc(c.foto)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':mascote(['contas','posts','seguidores','curtidas','comentarios','media'][(selo-1)%6],48))+'<i class="dash-account-seal" title="Conta '+selo+'" aria-label="Conta '+selo+'">'+String(selo).padStart(2,'0')+'</i></div><span class="dash-account-name"><b>@'+esc(c.usuario)+'</b><small>'+esc(c.rede)+' · '+num(d?.seguidores)+' seguidores</small></span><span class="dash-select-dot" aria-hidden="true">'+(selected?'✓':'')+'</span></button><div class="dash-account-metrics"><div><b>'+num(d?.totais?.views)+'</b><small>views</small></div><div><b>'+num(d?.totais?.posts)+'</b><small>publicações</small></div><div><b>'+num(d?.posts?.some(p=>p.views!=null)?Math.round(d.posts.reduce((n,p)=>n+(p.views||0),0)/d.posts.filter(p=>p.views!=null).length):null)+'</b><small>média / mídia</small></div></div><div class="dash-account-selos" data-dash-selos="'+esc(key)+'">'+selosDaConta(key)+'</div><footer><span title="'+esc(alerta?.dica||'')+'" class="dash-account-status '+(alerta?'warn dash-suspension-badge':'')+'">'+(d?alerta?alerta.titulo:d.totais.posts?'Com publicações':'Sem posts no período':'Consultando…')+'</span><span class="dash-account-acoes"><button type="button" class="dash-edit-user" data-dash="editar-usuario" data-v="'+esc(key)+'" title="O perfil mudou de @? Corrija aqui" aria-label="Editar o @ de '+esc(c.usuario)+'">Editar @</button><a href="https://www.instagram.com/'+encodeURIComponent(c.usuario||'')+'/" target="_blank" rel="noopener noreferrer" aria-label="Abrir perfil de '+esc(c.usuario)+'">Ver perfil ↗</a>'+'<button type="button" class="dash-disconnect'+(alerta?'':' discreto')+'" data-dash="desconectar" data-v="'+esc(key)+'" '+(desconectando?'disabled':'')+' aria-label="Desconectar @'+esc(c.usuario)+'">Desconectar</button></span></footer>'+(estado.editandoUsuario===key?vEditarUsuario(c,key):'')+(d?.erro?'<p class="dash-account-error">'+esc(alerta.dica)+'</p>':'')+'</article>';}).join('')+'</div>'+(!contasBuscadas.length&&contasVisiveis.length?'<p class="dash-vazio">Nenhuma conta corresponde à busca.</p>':'')+(contasOcultas.length?'<button type="button" class="dash-mostrar-ocultas" data-dash="mostrar-ocultas">Mostrar contas ocultas ('+contasOcultas.length+')</button>':'')+'</section>'+
 '<div class="dash-overview-grid"><section class="dash-bloco dash-chart"><header>'+mascote('views',50)+'<div><span class="dash-eyebrow">ALCANCE DO CONTEÚDO</span><h2>Views por dia de publicação</h2></div><span class="dash-small-pill">'+v(s.views)+' views</span></header>'+
 (s.dias.length?'<div class="dash-grafico">'+s.dias.map(([d,n])=>'<div title="'+diaCurto(d)+': '+num(n)+' views"><b>'+num(n)+'</b><i style="height:'+Math.max(2,Math.round(n/maior*62))+'%"></i><span>'+diaCurto(d)+'</span></div>').join('')+'</div>':'<div class="dash-chart-empty">'+mascote('views',84)+'<b>'+(vazio?'Buscando os primeiros resultados…':'Seu próximo resultado começa com um post.')+'</b><p>Os conteúdos publicados no período aparecem aqui.</p></div>')+
 '<p class="dash-caption">Views acumuladas das mídias, agrupadas pela data em que foram publicadas.</p></section>'+
 '<section class="dash-bloco dash-health"><header>'+mascote('tracker',50)+'<div><span class="dash-eyebrow">TRACKER DA OPERAÇÃO</span><h2>O que está acontecendo</h2></div></header><div class="dash-health-row"><span>Contas consultadas</span><b>'+atualizadas+' / '+total+'</b></div><div class="dash-meter"><i style="width:'+atualizadas/total*100+'%"></i></div><div class="dash-health-row"><span>Com publicações no período</span><b>'+ativas+' / '+dados.length+'</b></div><div class="dash-meter subtle"><i style="width:'+(dados.length?ativas/dados.length*100:0)+'%"></i></div><div class="dash-health-stats"><div><b>'+known.length+' / '+posts.length+'</b><span>Mídias com views</span></div><div><b>'+s.comErro+'</b><span>Leituras pendentes</span></div></div><a class="dash-cta" href="#biblioteca">Planejar próximas publicações <span>↗</span></a></section></div>'+
 '<section class="dash-bloco"><header>'+mascote('reel',50)+'<div><span class="dash-eyebrow">COMPARE O QUE RENDE</span><h2>Reels, Feed e Stories</h2></div><small>Views reais disponíveis por formato</small></header><div class="dash-format-cards">'+formatos.map(f=>'<button data-dash="formato" data-v="'+f.k+'" class="'+(estado.formato===f.k?'sel':'')+'"><div>'+mascote(ELENCO_FORMATO(f.k),48)+'<b>'+f.nome+'</b><span class="dash-small-pill">'+f.posts+' mídias</span></div><strong>'+num(f.views)+'</strong><small>views acumuladas</small><footer><span>Média por mídia <b>'+num(f.media)+'</b></span><span>'+f.disponiveis+' / '+f.posts+' com views</span></footer></button>').join('')+'</div><p class="dash-caption">Stories antigos aparecem a partir das leituras salvas pelo Estúdio ou do histórico disponível na integração.</p></section>'+
 '<div class="dash-overview-grid"><section class="dash-bloco dash-ranking"><header>'+mascote('ranking',50)+'<div><span class="dash-eyebrow">QUEM ESTÁ RENDENDO</span><h2>Ranking '+(estado.periodo==='hoje'?'do dia':'do período')+'</h2></div><button data-dash="periodo" data-v="hoje">Ver hoje ↗</button></header>'+(rank.length?'<ol class="dash-rank-lista">'+rank.slice(0,estado.rankTodos?rank.length:5).map((d,i)=>{const conta=(estado.contas||[]).find(c=>keyConta(c)===keyConta(d)),foto=conta?.foto||d.foto,pub=d.totais.posts;return '<li class="dash-rank-linha'+(i<3?' top'+(i+1):'')+'"><span class="dash-rank-pos">'+(i+1)+'</span><span class="dash-rank-av">'+(foto?'<img src="'+esc(foto)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':mascote('contas',30))+'</span><span class="dash-rank-quem"><b>@'+esc(d.usuario)+'</b><small>'+num(pub)+(pub===1?' publicação':' publicações')+'</small></span><span class="dash-rank-barra" aria-hidden="true"><i style="width:'+Math.max(2,d.totais.views/rankMax*100)+'%"></i></span><strong>'+num(d.totais.views)+'<small> views</small></strong></li>';}).join('')+'</ol>'+(rank.length>5?'<button type="button" class="dash-rank-mais" data-dash="rank-todos">'+(estado.rankTodos?'Mostrar só o top 5':'Ver todas ('+rank.length+')')+'</button>':''):'<p class="dash-vazio">O ranking aparece quando as views estiverem disponíveis.</p>')+'<p class="dash-caption">Ordenado pelas views acumuladas dos conteúdos publicados no período selecionado.</p></section><section class="dash-bloco dash-highlights"><header>'+mascote('ideia',50)+'<div><span class="dash-eyebrow">PRÓXIMO PASSO</span><h2>Do resultado ao próximo post</h2></div></header><a href="#biblioteca">'+mascote('colecao',44)+'<div><b>Monte um plano de postagem</b><p>Organize seu acervo e escolha o ritmo de cada conta.</p></div><i>↗</i></a><a href="#campanhas">'+mascote('campanha',44)+'<div><b>Distribua seu conteúdo</b><p>Prepare campanhas para os seus perfis conectados.</p></div><i>↗</i></a><a href="#ajustes">'+mascote('contas',44)+'<div><b>Mantenha as contas conectadas</b><p>Revise conexões e permissões para atualizar as métricas.</p></div><i>↗</i></a></section></div>'+
 vDestaques(posts,dados)+
 (avisos.length?'<details class="dash-aviso"><summary>Sobre a disponibilidade dos dados</summary>'+avisos.map(a=>'<p>'+esc(a)+'</p>').join('')+'</details>':'');
}
export function vDashboard() {
 const hoje=new Date().toLocaleDateString('en-CA');
 return '<div class="dash" id="dashRaiz"><header class="dash-topo"><div><span class="dash-eyebrow">WORKSPACE / ANALYTICS</span><h1>Visão geral<span class="dash-title-dot">.</span></h1><p>Seu conteúdo, suas contas e os resultados de hoje.</p></div><div class="dash-top-actions">'+vAppearance()+'<a href="#biblioteca">＋ Nova campanha</a><button class="dash-atualizar" data-dash="atualizar" '+(estado.carregando?'disabled':'')+'>↻ Atualizar</button></div>'+cenaHeroi('heroi','sombra','Seus números num lugar só.')+'</header><div class="dash-toolbar"><div class="dash-periodos" role="group" aria-label="Período">'+PERIODOS.map(([k,n])=>'<button data-dash="periodo" data-v="'+k+'" aria-pressed="'+(estado.periodo===k)+'">'+n+'</button>').join('')+'</div><span class="dash-updated">'+(estado.carregando?'Consultando dados…':estado.atualizadoEm?'Atualizado às '+new Date(estado.atualizadoEm).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'Aguardando atualização')+'</span></div>'+(estado.periodo==='datas'?'<div class="dash-datas"><label>Início<input type="date" id="dashDe" max="'+hoje+'" value="'+esc(estado.de)+'"></label><label>Fim<input type="date" id="dashAte" max="'+hoje+'" value="'+esc(estado.ate)+'"></label><button data-dash="aplicar">Ver período</button></div>':'')+'<div id="dashCorpo">'+corpo()+'</div><p class="dash-nota">“—” significa dado indisponível. Views representam os valores acumulados informados pela integração para cada mídia, e não novas views recebidas a cada dia.</p></div>';
}

function pintar(tudo = false) {
  const raiz = globalThis.document?.getElementById('dashRaiz'); if (!raiz) return;
  if (tudo) raiz.outerHTML = vDashboard(); else raiz.querySelector('#dashCorpo').innerHTML = corpo();
}

// Campanhas da Biblioteca: o que já saiu, o que falta e quanto tempo resta.
const CORES_CAMPANHA={postadas:'linear-gradient(135deg,#1f9d4c,#0f6b33)',restantes:'linear-gradient(135deg,#f07a1a,#b34d00)',tempo:'linear-gradient(135deg,#d63a86,#8f1d57)'};
// Bonequinhos de cada cartão de campanha (varia por posição para não repetir a mesma cor).
const CAMPANHA_BOTS=['campanha','posts','reel'];
function vCampanhaItem(c,p,agora,i=0){
 const editando=estado.editandoCampanha===c.id,valores=estado.edicaoValores||{},ocupado=!!(estado.ajustandoHorario||estado.parando||estado.ajustandoDiario),pendente=c.reagendamentoGeral?.estado==='ajustando';
 const temProximo=!!p.proximo;
 const pct=p.total?Math.round(p.postadas/p.total*100):0;
 const editar=editando?'<form class="dash-camp-edicao" data-dash-camp-form="'+esc(c.id)+'"><label>Nome da campanha<input name="nome" maxlength="100" required value="'+esc(valores.nome??c.nome)+'"></label>'+(temProximo?'<label>Próximo post<input name="proximo" type="datetime-local" required value="'+esc(valores.proximo??p.proximo)+'"></label>':'')+'<p>Os demais posts mantêm os intervalos já configurados para cada conta.'+(pendente?' Há um ajuste pendente; salve para concluí-lo.':'')+'</p><div><button type="submit" '+(ocupado?'disabled':'')+'>'+(pendente?'Concluir ajuste':'Salvar alterações')+'</button><button type="button" data-dash-editar-fechar="'+esc(c.id)+'" '+(ocupado?'disabled':'')+'>Cancelar</button></div></form>':'';
 return '<div class="dash-camp-item"><div class="dash-camp-linha"><div><div class="dash-camp-titulo"><span class="dash-camp-mascote">'+mascote(CAMPANHA_BOTS[i%CAMPANHA_BOTS.length],46)+'</span><b>'+nomeComBandeiras(c.nome,esc,{tamanho:15})+'</b><button type="button" class="dash-camp-editar" data-dash-editar="'+esc(c.id)+'" aria-label="Editar nome e próximo horário de '+esc(c.nome)+'" title="Editar campanha" '+(ocupado?'disabled':'')+'>✎</button></div><small>'+(temProximo?'Próximo post '+p.proximo.slice(8,10)+'/'+p.proximo.slice(5,7)+' às '+p.proximo.slice(11):'Concluída em '+p.fim.slice(8,10)+'/'+p.fim.slice(5,7)+' às '+p.fim.slice(11))+(c.status==='parcial'?' · '+num((c.total||0)-(c.agendados||0))+' não foram agendadas':'')+(c.status==='agendando'&&Date.now()-Date.parse(c.atualizadoEm)>600000?' · pausada: abra a Biblioteca e toque em Continuar':'')+'</small><div class="dash-camp-barra"><i style="width:'+pct+'%"></i><span class="dash-camp-barra-bot" style="left:'+pct+'%">'+mascote('tracker',24)+'</span></div>'+(p.restantes?vRodada(rodadaAtual(c,agora,estado.dados||[],estado.contas||[]),c.id):'')+'</div><span><b>'+num(p.postadas)+'</b><small>postadas</small></span><span><b>'+num(p.restantes)+'</b><small>faltam</small></span><span class="dash-camp-tempo"><b data-dash-fim="'+esc(p.fim)+'">'+tempoRestante(p.faltaMs)+'</b><small>para acabar</small></span></div>'+editar+detalheCampanha(c,agora)+'</div>';
}
function vCampanhas(){const agora=new Date(),lista=(estado.campanhas||[]).map(c=>({c,p:progressoReal(c,progressoCampanha(c,agora),estado.dados,agora)})).filter(x=>x.p).sort((a,b)=>(b.p.restantes>0)-(a.p.restantes>0)||b.p.fim.localeCompare(a.p.fim));
 if(!lista.length)return '';
 const ativas=lista.filter(x=>x.p.restantes),base=ativas.length?ativas:lista.slice(0,1),soma=k=>base.reduce((n,x)=>n+x.p[k],0),fim=base.map(x=>x.p.fim).sort().at(-1),data=t=>t.slice(8,10)+'/'+t.slice(5,7)+' às '+t.slice(11);
 const cartao=(cor,quem,titulo,valor,sub)=>'<article style="background:'+CORES_CAMPANHA[cor]+'"><div class="dash-kpi-head"><span>'+titulo+'</span>'+mascote(quem,52)+'</div>'+valor+'<small>'+sub+'</small></article>';
 return '<section class="dash-campanhas" aria-label="Campanhas em andamento"><div class="dash-camp-numeros">'+cartao('postadas','ideia','Já postadas','<b>'+num(soma('postadas'))+'</b><div class="dash-kpi-prog" aria-hidden="true"><i style="width:'+(soma('total')?Math.round(soma('postadas')/soma('total')*100):0)+'%"></i></div>','de '+num(soma('total'))+' publicações'+(()=>{const k=base.reduce((n,x)=>n+(x.p.restantes?rodadaAtual(x.c,agora,estado.dados||[],estado.contas||[]).postando:0),0);return k?' · '+num(k)+' postando agora…':'';})())+cartao('restantes','views','Faltam postar','<b>'+num(soma('restantes'))+'</b>',ativas.length+(ativas.length===1?' campanha em andamento':' campanhas em andamento'))+cartao('tempo','media','Tempo para acabar','<b data-dash-fim="'+esc(fim)+'">'+tempoRestante(Date.parse(fim)-agora)+'</b>',diasRestantes(Date.parse(fim)-agora)+'termina '+data(fim))+'</div>'+
 '<div class="dash-camp-lista">'+lista.slice(0,6).map(({c,p},i)=>vCampanhaItem(c,p,agora,i)).join('')+'</div><p class="dash-caption">'+(lista.some(x=>x.p.real)?'Contado pelo que o Instagram já mostra em cada conta (atualiza sozinho). Ainda carregando alguma conta? Usa o horário marcado até chegar.':'Contado pelo horário marcado de cada publicação até as contas carregarem.')+'</p></section>';
}
// Onde e quando: por conta, os horários que já passaram (postadas pela agenda), o próximo e o que o Instagram confirmou no período.
// Já postadas de verdade: por conta, quantas publicações o Instagram mostra desde o 1º horário da campanha
// (limitado ao que já devia ter saído). Conta sem leitura ainda usa o horário marcado.
// Início da campanha (ou da rodada nova, quando foi reprocessada do início). A agenda guardada pode ter horários
// refeitos depois de uma pausa, então ela sozinha não diz desde quando contar.
export function inicioCampanha(c){let t=Date.parse(c?.criadoEm);const r=Number(c?.rodada)||1;for(const h of c?.historico||[])if((Number(h?.rodada)||1)<r){const p=Date.parse(h.paradaEm);if(Number.isFinite(p)&&!(p<=t))t=p;}return Number.isFinite(t)?t:NaN;}
// Horários já passados sem publicação no perfil. Cada publicação cobre um único horário (o mais recente que já tinha
// chegado): post antes do horário, dois no mesmo horário ou Story não escondem um horário que ficou sem post.
export function horariosSemPost(lista,d,agora=new Date(),desde=NaN,comStories=false){
 const horas=[...(lista||[])].sort(),primeiro=Date.parse(horas[0])-5*60000,inicio=Number.isFinite(desde)?Math.min(desde,primeiro):primeiro;
 if(!d||d.erro||!Array.isArray(d.posts)||!Number.isFinite(inicio))return null;
 // dias anteriores ao período consultado não dá para julgar
 const livres=horas.filter(h=>Date.parse(h)<=+agora&&!(d.de&&h.slice(0,10)<d.de));
 for(const t of d.posts.filter(p=>comStories||p.formato!=='story').map(p=>Date.parse(p.publicadoEm)).filter(t=>t>=inicio&&t<=+agora+60000).sort((a,b)=>a-b)){const i=livres.findLastIndex(h=>Date.parse(h)<=t+5*60000);if(i>=0)livres.splice(i,1);}
 return livres;
}
export function postadasReais(lista,d,agora=new Date(),desde=NaN){
 const faltam=horariosSemPost(lista,d,agora,desde);
 if(!faltam)return null;
 // somam-se as publicações da campanha anteriores ao 1º horário guardado (a agenda é refeita depois de uma pausa)
 const horas=[...(lista||[])].sort(),primeiro=Date.parse(horas[0])-5*60000,antes=d.posts.filter(p=>{const t=Date.parse(p.publicadoEm);return p.formato!=='story'&&t>=desde&&t<primeiro;}).length;
 return Math.min(horas.length,horas.filter(t=>Date.parse(t)<=+agora).length-faltam.length+antes);
}
export function progressoReal(c,p,dados=[],agora=new Date()){
 if(!p)return p;let postadas=0,todas=true;
 const desde=inicioCampanha(c);for(const [key,lista]of Object.entries(c.agenda||{})){const r=postadasReais(lista,dados.find(x=>keyConta(x)===key),agora,desde);if(r==null){todas=false;postadas+=(lista||[]).filter(t=>Date.parse(t)<=+agora).length;}else postadas+=r;}
 postadas+=p.saidas||0;
 return {...p,postadas,restantes:Math.max(0,p.total-postadas),real:todas};
}
// Último horário que passou, conta a conta. O Instagram leva alguns minutos para mostrar o post (Reels demoram mais):
// até PRAZO_POSTANDO minutos depois do horário a conta aparece como "postando"; depois disso, "atrasado" (vale conferir em Posts).
export const PRAZO_POSTANDO=10;
export const idsAtrasados=r=>r.linhas.flatMap(l=>(l.semPost||[]).map(h=>l.key+'@'+h)).sort();
export function rodadaAtual(c,agora=new Date(),dados=[],contas=[]){
 const desde=inicioCampanha(c),linhas=[];
 for(const [key,lista] of Object.entries(c?.agenda||{})){
  const horas=[...(lista||[])].sort(),feitas=horas.filter(t=>Date.parse(t)<=+agora);if(!feitas.length)continue;
  const ultimo=feitas.at(-1),d=dados.find(x=>keyConta(x)===key),conta=contas.find(x=>keyConta(x)===key),faltam=horariosSemPost(lista,d,agora,desde),falhouUltimo=!!faltam?.includes(ultimo),vencidos=falhouUltimo&&(+agora-Date.parse(ultimo))/60000>PRAZO_POSTANDO?[ultimo]:[];
  // Só o horário mais recente conta: um horário antigo sem post deixa de aparecer quando passa o próximo.
  // Conta fora do ar (Meta recusou por restrição/suspensão): não é atraso, nenhum Forçar resolve.
  const fora=!!d?.foraDoAr;
  const situacao=fora?'foradoar':faltam==null?'conferindo':!falhouUltimo?'postado':vencidos.length?'atrasado':'postando';
  linhas.push({key,usuario:conta?.usuario||d?.usuario||nomeInativa(key)||key.split('/').pop(),ultimo,situacao,faltam:faltam?.length||0,semPost:fora?[]:vencidos});
 }
 const n=k=>linhas.filter(l=>l.situacao===k).length;
 return {ultimo:linhas.map(l=>l.ultimo).sort().at(-1)||'',total:linhas.length,postado:n('postado'),postando:n('postando'),atrasado:n('atrasado'),conferindo:n('conferindo'),foradoar:n('foradoar'),linhas};
}
const SITUACAO={postado:['ok','postado'],postando:['andamento','postando…'],atrasado:['atrasado','atrasado'],conferindo:['conferindo','conferindo…'],foradoar:['atrasado','recusada']};
export function vRodada(r,campanha='',dono=estado.chave,guarda=guardaPadrao()){
 const avisar=r.atrasado&&avisoDeAtrasoVisivel(guarda,dono,campanha,idsAtrasados(r));
 if(!r.total)return '';
 const h=t=>t.slice(11,16),chip=(k,txt)=>r[k]?'<span class="dash-rodada-chip '+SITUACAO[k][0]+'">'+txt+'</span>':'';
 return '<div class="dash-rodada" role="status"><b>Horário das '+h(r.ultimo)+'</b><span>'+num(r.postado)+' de '+num(r.total)+' contas postadas</span>'+chip('postando',num(r.postando)+' postando agora…')+(avisar?'<span class="dash-rodada-aviso">'+chip('atrasado',num(r.atrasado)+' atrasada'+(r.atrasado>1?'s':'')+' · confira em Posts')+'<button type="button" class="dash-rodada-dispensar" data-dash-dispensar="'+esc(campanha)+'" aria-label="Dispensar aviso de atrasadas" title="Dispensar: só volta se houver atraso novo">×</button></span>':'')+chip('conferindo',num(r.conferindo)+' conferindo no Instagram')+chip('foradoar',num(r.foradoar)+' com publicação recusada · veja em Contas')+'</div>';
}
export function porContaCampanha(c,agora=new Date(),contas=[],dados=[]){
 return Object.entries(c?.agenda||{}).map(([key,lista])=>{const horas=[...(lista||[])].sort(),feitas=horas.filter(t=>Date.parse(t)<=+agora),conta=contas.find(x=>keyConta(x)===key),d=dados.find(x=>keyConta(x)===key);
  const reais=postadasReais(lista,d,agora,inicioCampanha(c));return {key,reais,usuario:conta?.usuario||d?.usuario||nomeInativa(key)||key.split('/').pop(),total:horas.length,horasPassadas:feitas.length,postadas:reais??feitas.length,ultimos:feitas.slice(-5).reverse(),passadas:feitas,erroTexto:d?.erro?String(d.erro):'',proximo:horas.find(t=>Date.parse(t)>+agora)||'',confirmadas:d&&!d.erro?(Array.isArray(d.posts)?d.posts.filter(p=>p.formato!=='story').length:d.totais?.posts??null):null,erro:d?.erro?true:false};}).sort((a,b)=>b.postadas-a.postadas||a.usuario.localeCompare(b.usuario));
}
// Uma conta em "Ver onde e quando foi postado": em dia = um selo verde + "Próximo · hoje 17:00";
// só com atraso ou erro aparecem os horários que faltaram, o erro guardado e o botão de forçar.
export function vContaCampanha(c,l,r,agora=new Date(),varias=false,limpos=new Set()){
 if(r?.semPost?.length){const resta=r.semPost.filter(h=>!limpos.has(l.key+'@'+h));if(!resta.length)r={...r,semPost:[],situacao:'postado'};}
 const t=+agora,s=resumoContaCampanha(l,r,t),problema=s.estado==='atraso'||s.estado==='erro',marca=c.id+' '+l.key,aviso=estado.avisoConta?.[marca];
 const consulta=l.erro?'Leitura do Instagram pendente.':l.confirmadas==null?'Conferindo no Instagram…':'A consulta ao Instagram lista '+num(l.confirmadas)+' publicação(ões) no período, sem Stories.';
 // Ações em texto discreto; o nome completo fica no aria-label/title.
 const acao=(cls,attrs,txt,rotulo,extra='')=>'<button type="button" class="dash-camp-acao '+cls+'" '+attrs+' aria-label="'+esc(rotulo)+'" title="'+esc(rotulo)+'"'+extra+'>'+txt+'</button>';
 const alvo='data-conta="'+esc(l.key)+'"';
 const forcar=s.estado==='atraso'?acao('forcar','data-dash-forcar-conta="'+esc(c.id)+'" '+alvo,estado.forcando===marca?'Forçando…':'Forçar','Forçar só esta conta',estado.forcando?' disabled':''):'';
 const limpar=s.estado==='atraso'&&s.faltaram?.length?acao('limpar','data-dash-limpar-horas="'+esc(c.id)+'" '+alvo,'Limpar','Limpar horários sem post (só tira do aviso; não mexe no Instagram)'):'';
 const remover=varias?acao('remover dash-camp-remover','data-dash-remover="'+esc(c.id)+'" '+alvo+' data-usuario="'+esc(l.usuario)+'"','Remover','Remover conta da campanha'):'';
 return '<div class="dash-camp-conta min'+(problema?' problema':'')+'"><div class="dash-camp-conta-topo"><a class="dc-nome" href="https://www.instagram.com/'+encodeURIComponent(l.usuario)+'/" target="_blank" rel="noopener noreferrer" title="Ver perfil no Instagram"><b>@'+esc(l.usuario)+'</b><span aria-hidden="true">↗</span></a><span class="dc-num" title="'+(l.reais!=null?'publicadas':'pelo horário')+'">'+num(l.postadas)+'<small>/'+num(l.total)+'</small></span></div>'+
  vResumoContaCampanha(s,esc,t)+
  (problema&&l.erroTexto?'<p class="dash-camp-erro" title="'+esc(l.erroTexto)+'">'+esc(l.erroTexto)+'</p>':'')+
  (aviso?'<small class="dc-aviso" role="status">'+esc(aviso)+'</small>':'')+
  '<div class="dash-camp-conta-pe"><small class="dash-camp-prox" title="'+esc(consulta)+'">'+(l.proximo?'Próximo · '+esc(quandoAgenda(l.proximo,t)):'Sem próximos horários')+'</small>'+(forcar||limpar||remover?'<span class="dash-camp-conta-acoes">'+forcar+limpar+remover+'</span>':'')+'</div></div>';
}
function detalheCampanha(c,agora){
 const linhas=porContaCampanha(c,agora,estado.contas||[],estado.dados||[]).filter(l=>!estado.removendo?.has(c.id+' '+l.key)&&(!Array.isArray(c.destinos)||c.destinos.includes(l.key)));if(!linhas.length)return '';const limpos=atrasosDispensados(guardaPadrao(),estado.chave,c.id);const rod=new Map(rodadaAtual(c,agora,estado.dados||[],estado.contas||[]).linhas.map(l=>[l.key,l]));
 const acoes='<div class="dash-camp-acoes">'+(estado.parando===c.id?'<span>Parando em todas as contas…</span>':'<button type="button" class="dash-camp-parar" data-dash-parar="'+esc(c.id)+'">Parar campanha</button><a href="#biblioteca" title="Na Biblioteca você retoma de onde parou ou reprocessa a campanha do início">Retomar na Biblioteca →</a><a href="#biblioteca" title="Na Biblioteca, toque em Adicionar contas nesta campanha">+ Adicionar contas</a>')+'<div class="dash-camp-forcar"><label class="dash-switch" title="10 minutos depois de cada horário, publica de novo nas contas onde deu erro (até 3 tentativas)"><input type="checkbox" data-dash-forcar-auto="'+esc(c.id)+'" '+(c.forcarFalhas?'checked':'')+' '+(estado.forcando?'disabled':'')+'><i aria-hidden="true"></i><span>Forçar falhas</span></label><label class="dash-switch" title="Quando um post não sai, o último da fila é publicado no lugar, depois de conferir no perfil"><input type="checkbox" data-dash-repor="'+esc(c.id)+'" '+(c.compensarPerdidos?'checked':'')+' '+(estado.forcando?'disabled':'')+'><i aria-hidden="true"></i><span>Repor horário</span></label><button type="button" class="dash-camp-forcar-btn" data-dash-forcar="'+esc(c.id)+'" '+(estado.forcando?'disabled':'')+'>'+(estado.forcando===c.id?'Forçando…':'Forçar publicação agora')+'</button><span class="dash-camp-forcar-bot">'+mascote('sombra',32)+'</span></div>'+(estado.avisoCampanha?.[c.id]?'<small>'+esc(estado.avisoCampanha[c.id])+'</small>':'')+'</div>';
 return acoes+vLimitesDiarios(c,estado.limitesDiarios?.[c.id],todasContas(),!!(estado.ajustandoDiario||estado.ajustandoHorario||estado.parando))+'<details class="dash-camp-detalhe" data-dash-detalhe="'+esc(c.id)+'"'+(estado.detalhesAbertos?.has(c.id)?' open':'')+'><summary>Ver onde e quando foi postado</summary><div class="dash-camp-contas">'+linhas.map(l=>vContaCampanha(c,l,rod.get(l.key),agora,linhas.length>1,limpos)).join('')+'</div><p class="dash-caption">“Pelo horário” conta os posts cuja hora marcada já passou. O número do Instagram vem da própria conta, no período escolhido acima. Se ficar menor, confira o post em Posts.</p></details>';
}
async function carregarCampanhas(){const dono=estado.chave;estado.campanhasEm=Date.now();try{const r=await apiAtual('biblioteca');if(dono!==estado.chave)return;estado.campanhas=r?.campanhas||[];pintar();if(!estado.ajustandoDiario)await carregarLimitesDiarios(dono);}catch{}}
async function carregarLimitesDiarios(dono=estado.chave){
 const api=apiAtual,lista=(estado.campanhas||[]).filter(c=>['agendada','parcial'].includes(c.status)).slice(0,6);
 for(const c of lista){let r;try{r=await api('biblioteca/campanhas/'+encodeURIComponent(c.id)+'/limite-diario');}catch(x){r={erro:x.message};}
  if(dono!==estado.chave||estado.ajustandoDiario)return;estado.limitesDiarios={...estado.limitesDiarios,[c.id]:r};pintar();}
}
globalThis.document?.addEventListener('click',e=>{
 const abrir=e.target.closest?.('[data-dash-editar]'),fechar=e.target.closest?.('[data-dash-editar-fechar]');
 if(abrir?.closest('#dashRaiz')){const c=estado.campanhas.find(x=>x.id===abrir.dataset.dashEditar),p=progressoCampanha(c,new Date());if(!c||!p)return;estado.editandoCampanha=c.id;estado.edicaoValores={nome:c.nome,proximo:c.reagendamentoGeral?.estado==='ajustando'?c.reagendamentoGeral.alvo:p.proximo};pintar();}
 if(fechar?.closest('#dashRaiz')){estado.editandoCampanha=null;estado.edicaoValores=null;pintar();}
});
globalThis.document?.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-dash-dispensar]');if(!b?.closest('#dashRaiz'))return;const c=estado.campanhas.find(x=>x.id===b.dataset.dashDispensar);if(!c)return;
 dispensarAtraso(guardaPadrao(),estado.chave,c.id,idsAtrasados(rodadaAtual(c,new Date(),estado.dados||[],estado.contas||[])));pintar();
});
// Limpar horários sem post de uma conta: só tira do aviso (guardado neste aparelho); não mexe na agenda nem no Instagram.
globalThis.document?.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-dash-limpar-horas]');if(!b?.closest('#dashRaiz'))return;const c=estado.campanhas.find(x=>x.id===b.dataset.dashLimparHoras);if(!c)return;
 const key=b.dataset.conta,l=rodadaAtual(c,new Date(),estado.dados||[],estado.contas||[]).linhas.find(x=>x.key===key);if(!l?.semPost?.length)return;
 dispensarAtraso(guardaPadrao(),estado.chave,c.id,l.semPost.map(h=>key+'@'+h));pintar();
});
globalThis.document?.addEventListener('click',async e=>{
 const b=e.target.closest?.('[data-dash-remover]');if(!b?.closest('#dashRaiz')||b.disabled||!apiAtual)return;const c=estado.campanhas.find(x=>x.id===b.dataset.dashRemover);if(!c)return;
 const dono=estado.chave,key=b.dataset.conta,usuario=b.dataset.usuario;
 if(!await confirmar({titulo:'Remover conta da campanha?',texto:textoRemoverConta(usuario,c.nome),ok:'Remover conta',perigo:true})||dono!==estado.chave)return;
 // some na hora; se não der para cancelar tudo, pergunta se tira da campanha mesmo assim
 const marca=c.id+' '+key;estado.removendo=new Set([...(estado.removendo||[]),marca]);pintar();let aviso;
 try{const r=await removerContaCampanha(c,key,apiAtual);aviso='@'+usuario+' removida: '+r.cancelados+' agendamento(s) cancelado(s).';}
 catch(x){
  if(dono===estado.chave&&await confirmar({titulo:'Tirar @'+usuario+' mesmo assim?',texto:x.message+'\n\nA conta sai da campanha agora. O que não foi cancelado pode continuar agendado nela (confira em Posts).',ok:'Tirar da campanha',perigo:true})){
   try{await apiAtual('biblioteca/campanhas/'+encodeURIComponent(c.id)+'/remover-conta',{metodo:'POST',corpo:{destino:key}});aviso='@'+usuario+' saiu da campanha. Confira em Posts se ficou algo agendado nela.';}catch(y){aviso=y.message;}
  }else aviso=x.message;
 }
 if(dono!==estado.chave){estado.removendo.delete(marca);return;}estado.avisoCampanha={...estado.avisoCampanha,[c.id]:aviso};await carregarCampanhas();estado.removendo.delete(marca);pintar();
});
globalThis.document?.addEventListener('input',e=>{const form=e.target.closest?.('[data-dash-camp-form]');if(form&&estado.editandoCampanha===form.dataset.dashCampForm)estado.edicaoValores={...estado.edicaoValores,[e.target.name]:e.target.value};});
// O servidor retoma de onde parou; se uma chamada demorar demais, libera a tela em vez de ficar em "Salvando…" para sempre.
const comLimite=(promessa,ms=75000)=>{let t;return Promise.race([promessa,new Promise((_,rej)=>{t=setTimeout(()=>rej(Error('O servidor demorou para responder. Toque em Concluir ajuste para continuar de onde parou.')),ms);})]).finally(()=>clearTimeout(t));};
globalThis.document?.addEventListener('submit',async e=>{
 const form=e.target.closest?.('[data-dash-camp-form]');if(!form)return;e.preventDefault();if(estado.ajustandoHorario||estado.parando||estado.ajustandoDiario)return;
 let c=estado.campanhas.find(x=>x.id===form.dataset.dashCampForm);if(!c)return;
 const dono=estado.chave,nome=String(form.elements.nome.value||'').trim(),alvo=form.elements.proximo?.value||'',proximo=progressoCampanha(c,new Date())?.proximo||'';
 if(!nome||nome.length>100){estado.avisoCampanha={...estado.avisoCampanha,[c.id]:'Escreva um nome de até 100 caracteres.'};return pintar();}
 estado.ajustandoHorario=c.id;estado.avisoCampanha={...estado.avisoCampanha,[c.id]:'Salvando a campanha…'};pintar();
 try{
  if(nome!==c.nome){const r=await apiAtual('biblioteca/campanhas/'+encodeURIComponent(c.id)+'/nome',{metodo:'PUT',corpo:{nome}});c=r.campanha;estado.campanhas=estado.campanhas.map(x=>x.id===c.id?c:x);}
  const ativo=c.reagendamentoGeral?.estado==='ajustando';
  if((alvo&&alvo!==proximo)||ativo){
   const escolhido=alvo||(ativo?c.reagendamentoGeral.alvo:''),de=ativo?c.reagendamentoGeral.de:proximo;
   const inicio=await comLimite(apiAtual('biblioteca/campanhas/'+encodeURIComponent(c.id)+'/horario/iniciar',{metodo:'POST',corpo:{alvo:escolhido,de}}));c=inicio.campanha;estado.campanhas=estado.campanhas.map(x=>x.id===c.id?c:x);
   for(const plano of inicio.plano){if(c.reagendamentos?.[plano.destino]?.estado==='concluido')continue;
    let r,parados=0,falhas=0;for(let n=0;n<300;n++){
     if(dono!==estado.chave)throw Error('A sessão mudou. Atualize o painel para continuar.');
     estado.avisoCampanha[c.id]='Ajustando próximos horários: '+plano.destino.split('/').pop()+(r?.pendentes?' — faltam '+r.pendentes+' posts':'…');pintar();
     try{r=await comLimite(apiAtual('biblioteca/campanhas/'+encodeURIComponent(c.id)+'/horario',{metodo:'POST',corpo:{destino:plano.destino}}),70000);falhas=0;}
     catch(x){if(dono!==estado.chave||++falhas>=4)throw x;estado.avisoCampanha[c.id]='Servidor lento, tentando de novo ('+falhas+'/3)…';pintar();continue;}
     c=r.campanha;estado.campanhas=estado.campanhas.map(x=>x.id===c.id?c:x);if(r.erro)throw Error(r.erro);if(!r.pendentes)break;parados=r.alterados?0:parados+1;if(parados>=3)throw Error(r.motivo||'O ajuste não avançou. Toque em Cancelar e tente de novo.');
    }
    if(r?.pendentes)throw Error('O ajuste foi salvo, mas ainda há posts pendentes. Toque em Concluir ajuste.');
   }
  }
  estado.avisoCampanha[c.id]=alvo?'Campanha atualizada. Os intervalos originais foram mantidos.':'Nome da campanha atualizado.';estado.editandoCampanha=null;estado.edicaoValores=null;
 }catch(error){if(dono===estado.chave)estado.avisoCampanha[c.id]='Não foi possível concluir: '+error.message;}
 finally{if(dono===estado.chave){estado.ajustandoHorario=null;pintar();try{await comLimite(carregarCampanhas(),20000);}catch{}pintar();}}
});
globalThis.document?.addEventListener('click',async e=>{
  const b=e.target.closest?.('[data-dash-diario]');if(!b||!b.closest('#dashRaiz')||estado.ajustandoDiario||estado.ajustandoHorario||estado.parando)return;
 const c=estado.campanhas.find(c=>c.id===b.dataset.dashDiario);if(!c)return;
 const dono=estado.chave,api=apiAtual,decisao={destino:b.dataset.destino,dia:b.dataset.dia,marco:Number(b.dataset.marco),modo:b.dataset.modo};
 estado.ajustandoDiario=c.id;estado.avisoCampanha={...estado.avisoCampanha,[c.id]:'Ajustando os próximos horários desta conta…'};pintar();
 try{await decidirLimiteDiario(c,decisao,api,{vigente:()=>estado.chave===dono,progresso:r=>{if(estado.chave!==dono)return;if(r.campanha)estado.campanhas=estado.campanhas.map(x=>x.id===c.id?r.campanha:x);estado.avisoCampanha[c.id]=r.pendentes?'Ajustando horários: '+r.pendentes+' pendente(s)…':'Horários ajustados. Os posts publicados continuam no ar.';pintar();}});}
 catch(x){if(estado.chave===dono)estado.avisoCampanha[c.id]='Não foi possível concluir: '+x.message;}
 finally{if(estado.chave===dono){estado.ajustandoDiario=null;await carregarCampanhas();pintar();}}
});
globalThis.document?.addEventListener('click',async e=>{const b=e.target.closest?.('[data-dash-parar]');if(!b||!b.closest('#dashRaiz'))return;const c=(estado.campanhas||[]).find(x=>x.id===b.dataset.dashParar);if(!c||estado.parando||estado.ajustandoDiario||estado.ajustandoHorario)return;
 if(!await confirmar({titulo:'Parar "'+c.nome+'"?',texto:'Os posts que ainda não saíram serão cancelados em todas as contas. O que já foi publicado continua no ar.',ok:'Parar campanha',perigo:true}))return;
 estado.parando=c.id;estado.avisoCampanha={...(estado.avisoCampanha||{})};pintar();
 try{const r=await pararCampanha(c,apiAtual);estado.avisoCampanha[c.id]='Parada: '+resumoParada(r,nomeConta)+' Para relançar, abra a Biblioteca.';}catch(x){estado.avisoCampanha[c.id]='Não deu para parar: '+(x.message||x);}
 finally{estado.parando=null;await carregarCampanhas();pintar();}});
// Forçar publicação: botão (agora) e chave (nova tentativa automática nas contas da campanha).
globalThis.document?.addEventListener('click',async e=>{const b=e.target.closest?.('[data-dash-forcar]');if(!b||!b.closest('#dashRaiz'))return;const c=(estado.campanhas||[]).find(x=>x.id===b.dataset.dashForcar);if(!c||estado.forcando)return;
 if(!await confirmar({titulo:'Forçar publicação agora?',texto:'Os posts de "'+c.nome+'" que deram erro nas contas serão publicados de novo agora. Só vai o que falhou antes de chegar ao Instagram, então nada é duplicado.',ok:'Forçar agora'}))return;
 estado.forcando=c.id;estado.avisoCampanha={...(estado.avisoCampanha||{})};pintar();
 try{const r=await forcarCampanha(c,apiAtual,{agora:true});estado.avisoCampanha[c.id]=resumoForcar(r,nomeConta)+(r.forcados?' Em alguns minutos aparecem no Instagram.':'');}catch(x){estado.avisoCampanha[c.id]='Não deu para forçar: '+(x.message||x);}
 finally{estado.forcando=null;await carregarCampanhas();pintar();setTimeout(()=>atualizarSilencioso(),120000);}});
// O painel se atualiza sozinho: lembra quais "Ver onde e quando foi postado" estavam abertos para não fechar no redesenho.
globalThis.document?.addEventListener('toggle',e=>{const d=e.target;if(!d?.matches?.('details[data-dash-detalhe]'))return;estado.detalhesAbertos||=new Set();if(d.open)estado.detalhesAbertos.add(d.dataset.dashDetalhe);else estado.detalhesAbertos.delete(d.dataset.dashDetalhe);},true);
globalThis.document?.addEventListener('click',async e=>{const b=e.target.closest?.('[data-dash-forcar-conta]');if(!b||!b.closest('#dashRaiz'))return;const c=(estado.campanhas||[]).find(x=>x.id===b.dataset.dashForcarConta);if(!c||estado.forcando)return;
 const key=b.dataset.conta,marca=c.id+' '+key;estado.forcando=marca;estado.avisoConta={...(estado.avisoConta||{}),[marca]:'Conferindo e publicando…'};pintar();
 try{const r=await forcarCampanha({...c,destinos:[key]},apiAtual,{agora:true});estado.avisoConta[marca]=resumoForcar(r,nomeConta);}catch(x){estado.avisoConta[marca]='Não deu para forçar: '+(x.message||x);}
 finally{estado.forcando=null;await carregarCampanhas();pintar();setTimeout(()=>atualizarSilencioso(),120000);}});
globalThis.document?.addEventListener('change',async e=>{const n=e.target.closest?.('[data-dash-repor]');if(!n||!n.closest('#dashRaiz'))return;const c=(estado.campanhas||[]).find(x=>x.id===n.dataset.dashRepor);if(!c||estado.forcando)return;
 const ligar=n.checked;estado.forcando=c.id;estado.avisoCampanha={...(estado.avisoCampanha||{})};pintar();
 try{const r=await forcarCampanha(c,apiAtual,{compensar:ligar});c.compensarPerdidos=ligar;estado.avisoCampanha[c.id]=(ligar?'Reposição ligada: se um horário não sair, o último post da fila é publicado no lugar, um por vez e só depois de conferir no perfil.':'Reposição desligada.')+(r.erros.length?' Atenção: '+r.erros.length+' conta(s) não aceitaram: '+errosPorConta(r.erros,nomeConta):'');}
 catch(x){estado.avisoCampanha[c.id]='Não deu para mudar a chave: '+(x.message||x);}
 finally{estado.forcando=null;await carregarCampanhas();pintar();}});
globalThis.document?.addEventListener('change',async e=>{const n=e.target.closest?.('[data-dash-forcar-auto]');if(!n||!n.closest('#dashRaiz'))return;const c=(estado.campanhas||[]).find(x=>x.id===n.dataset.dashForcarAuto);if(!c||estado.forcando)return;
 const ligar=n.checked;estado.forcando=c.id;estado.avisoCampanha={...(estado.avisoCampanha||{})};pintar();
 try{const r=await forcarCampanha(c,apiAtual,{ligar});c.forcarFalhas=ligar;estado.avisoCampanha[c.id]=(ligar?'Forçar postagem ligado: 10 minutos depois de cada horário, as contas com erro publicam de novo sozinhas (até 3 tentativas).':'Forçar postagem desligado.')+(r.erros.length?' Atenção: '+r.erros.length+' conta(s) não aceitaram: '+errosPorConta(r.erros,nomeConta):'');}
 catch(x){estado.avisoCampanha[c.id]='Não deu para mudar a chave: '+(x.message||x);}
 finally{estado.forcando=null;await carregarCampanhas();pintar();}});
// Relógio dos selos: "há N min" sobe sozinho; nada de chamar a API só para isso.
export function atualizarSelos(raiz=globalThis.document,agora=Date.now()){for(const el of raiz?.querySelectorAll?.('[data-dash-selos]')||[]){const html=selosDaConta(el.dataset.dashSelos,agora);if(el.innerHTML!==html)el.innerHTML=html;}}
globalThis.document&&setInterval(()=>{if(document.getElementById('dashRaiz')&&document.visibilityState!=='hidden')atualizarSelos();},30000);
globalThis.document&&setInterval(()=>{const agora=Date.now();let acabou=false;for(const el of document.querySelectorAll('[data-dash-fim]')){const falta=Date.parse(el.dataset.dashFim)-agora,texto=tempoRestante(falta);if(el.textContent!==texto){el.textContent=texto;acabou||=falta<=0;}}if(acabou)pintar();},1000);
// Atualiza campanhas e contas sem limpar a tela: ~2 min depois de cada horário de post e, com campanha ativa, a cada 5 min.
async function atualizarSilencioso(){
 if(estado.carregando||estado.silencioso||estado.ajustandoDiario||estado.ajustandoHorario||!estado.contas?.length)return;estado.silencioso=true;const rodada=estado.rodada,api=apiAtual;
 try{await carregarCampanhas();for(const c of [...estado.contas]){let d;try{d=await api('dashboard/conta',{metodo:'POST',corpo:{integracao:c.integracao,conta:c.conta,periodo:estado.periodo,de:estado.de,ate:estado.ate}});}catch{continue;}
  if(rodada!==estado.rodada)return;const i=estado.dados.findIndex(x=>keyConta(x)===keyConta(c));if(i>=0)estado.dados[i]=d;else estado.dados.push(d);pintar();}
  reporSozinho();estado.atualizadoEm=new Date().toISOString();const r=globalThis.document?.querySelector('#dashRaiz .dash-updated');if(r)r.textContent='Atualizado às '+new Date(estado.atualizadoEm).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});}
 finally{estado.silencioso=false;}
}
async function reporSozinho(){
 if(estado.repondo||estado.forcando||!globalThis.localStorage)return;estado.repondo=true;
 try{const feitos=await reporAutomatico(estado.campanhas,c=>porContaCampanha(c,new Date(),estado.contas,estado.dados),apiAtual,{guarda:localStorage});
  for(const f of feitos){estado.avisoConta={...(estado.avisoConta||{}),[f.campanha+' '+f.key]:resumoForcar(f.resultado,nomeConta)};}if(feitos.length)pintar();}
 catch(x){console.error('[repor]',x.message);}finally{estado.repondo=false;}
}
export function precisaAtualizar(campanhas,ultima,agora=Date.now()){
 const horas=(campanhas||[]).filter(c=>c.status!=='rascunho').flatMap(c=>Object.values(c.agenda||{}).flat()).map(t=>Date.parse(t)+120000).filter(Number.isFinite);
 if(horas.some(t=>t>ultima&&t<=agora))return true;
 return horas.some(t=>t>agora)&&agora-ultima>=300000;
}
globalThis.document&&setInterval(()=>{if(!document.getElementById('dashRaiz')||document.visibilityState==='hidden'||!estado.atualizadoEm)return;if(precisaAtualizar(estado.campanhas,Date.parse(estado.atualizadoEm)))atualizarSilencioso();},30000);
async function carregar() {
  const rodada = ++estado.rodada, api = apiAtual;
  Object.assign(estado, { carregando: true, erro: '', dados: [], arquivo: [], relatorio: null }); pintar(true); carregarCampanhas();
  try {
    const { contas, inativas } = await api('dashboard/contas'); if (rodada !== estado.rodada) return;
    estado.inativas = inativas || [];
    estado.contas = contas || []; pintar();
    const fila = [...estado.contas];
    // duas contas por vez, para respeitar o limite do provedor
    await Promise.all([0, 1].map(async () => {
      for (let c = fila.shift(); c; c = fila.shift()) {
        let d;
        try { d = await api('dashboard/conta', { metodo: 'POST', corpo: { integracao: c.integracao, conta: c.conta, periodo: estado.periodo, de: estado.de, ate: estado.ate } }); }
        catch (e) { d = { ...c, erro: e.message, posts: [], totais: { posts: null, views: null, curtidas: null, comentarios: null }, seguidores: null }; }
        if (rodada !== estado.rodada) return;
        estado.dados.push(d); pintar();
      }
    }));
    // Contas que saíram (desconectadas ou removidas): os números do período continuam no total do topo.
    try { const a = await api('dashboard/arquivo', { metodo: 'POST', corpo: { periodo: estado.periodo, de: estado.de, ate: estado.ate } }); if (rodada !== estado.rodada) return; const ativas = new Set(estado.contas.map(keyConta)); estado.arquivo = (a?.contas || []).filter(c => !ativas.has(keyConta(c))); estado.relatorio = a?.relatorio || null; } catch { estado.arquivo = []; estado.relatorio = null; }
  } catch (e) { if (rodada !== estado.rodada) return; estado.erro = e.message; }
  estado.carregando = false;estado.atualizadoEm=new Date().toISOString(); pintar(true);
   conferirMarcos(apiAtual);reporSozinho();
}
// Com o app aberto, os marcos de views são conferidos mesmo sem cron (e mesmo fora desta aba).
globalThis.document&&setInterval(()=>conferirMarcos(apiAtual),60000);

// Chamado a cada desenho da aba: só busca de novo quando muda o usuário.
export function montarDashboard(S, api) {
  apiAtual = api;
  const chave = S.loginUsuario?.id || 'local';
  appearanceOwner(chave);
  if (estado.chave === chave) { if (Date.now() - (estado.campanhasEm || 0) > 15000) carregarCampanhas(); return; }
   Object.assign(estado,{chave,contas:null,dados:[],filtro:'',formato:'',busca:'',expandido:false,contasAbertas:false,atualizadoEm:null,campanhas:[],limitesDiarios:{},ajustandoDiario:null,ajustandoHorario:null,editandoCampanha:null,edicaoValores:null,avisoCampanha:{}});carregar();
}

globalThis.document?.addEventListener('submit', async (ev) => {
  const form = ev.target.closest?.('[data-dash-usuario]'); if (!form || !apiAtual) return; ev.preventDefault();
  if (estado.salvandoUsuario) return;
  const key = form.dataset.dashUsuario, [integracao, conta] = key.split('/'), valor = form.usuario.value, dono = estado.chave;
  estado.salvandoUsuario = true; estado.erroUsuario = ''; pintar();
  try {
    const r = await apiAtual('integracoes/usuario', { metodo: 'POST', corpo: { id: integracao, conta, usuario: valor } });
    if (dono !== estado.chave) return;
    trocarUsuarioLocal([estado.contas, estado.dados, estado.inativas], key, r.usuario); estado.editandoUsuario = null;
  } catch (e) { if (dono === estado.chave) estado.erroUsuario = e.message || 'Não foi possível salvar.'; }
  finally { estado.salvandoUsuario = false; pintar(); }
});
// datas digitadas sobrevivem a um redesenho da tela
globalThis.document?.addEventListener('change', (ev) => { if (ev.target.id === 'dashDe') estado.de = ev.target.value; if (ev.target.id === 'dashAte') estado.ate = ev.target.value; });

globalThis.document?.addEventListener('click', async (ev) => {
  const el = ev.target.closest?.('[data-dash]'); if (!el || !apiAtual) return;
  const a = el.dataset.dash;
  if (a === 'editar-usuario') { estado.editandoUsuario = el.dataset.v; estado.erroUsuario = ''; pintar(); document.querySelector('[data-dash-usuario] input')?.select(); return; }
  if (a === 'cancelar-usuario') { estado.editandoUsuario = null; estado.erroUsuario = ''; pintar(); return; }
  if (a === 'desconectar-suspensas') {
    if (desconectando || estado.carregando) return;
    const contas = contasComSuspensao(estado.contas || [], estado.dados);
    if (!contas.length) return;
    const lista = contas.map(c => '@' + c.usuario).join(', ');
    if (!await confirmar({ titulo: 'Desconectar contas com recusa?', ok: 'Desconectar', perigo: true, texto: 'Desconectar ' + contas.length + ' conta(s) marcadas com publicação recusada?\n\n' + lista + '\n\nA recusa é da API de publicação e pode ser só restrição temporária: a conta pode continuar ativa no app do Instagram. Essas contas deixarão de publicar e atualizar dados pela integração. Para voltar, será necessário reconectar.' })) return;
    const dono = estado.chave, api = apiAtual;
    desconectando = true; pintar();
    try {
      const resultado = await desconectarContasEmLote(contas, api, () => dono === estado.chave);
      if (dono !== estado.chave) return;
      if (resultado.removidas.some(c => keyConta(c) === estado.filtro)) estado.filtro = '';
      await carregar();
      if (dono === estado.chave) globalThis.alert(resultado.removidas.length + ' conta(s) desconectada(s).' + (resultado.falhas.length ? '\n\nNão foi possível desconectar:\n' + resultado.falhas.map(f => '@' + f.conta.usuario + ': ' + f.erro).join('\n') : ''));
    } finally { desconectando = false; pintar(); }
    return;
  }
  if (a === 'desconectar') {
    if (desconectando) return;
    const c = estado.contas?.find(c => keyConta(c) === el.dataset.v);
    if (!c || !await confirmar({ titulo: 'Desconectar @' + c.usuario + '?', ok: 'Desconectar', perigo: true, texto: 'Esta conta deixará de publicar e atualizar dados pela integração. As outras contas continuam conectadas. Os números que ela já fez no período continuam no total do painel. Para voltar, será necessário reconectar.' })) return;
    const dono = estado.chave, api = apiAtual;
    desconectando = true; pintar();
    try {
      await api('integracoes/conta', { metodo: 'DELETE', corpo: { id: c.integracao, conta: c.conta } });
      if (dono !== estado.chave) return;
      if (estado.filtro === keyConta(c)) estado.filtro = '';
      await carregar();
    } catch (e) { if (dono === estado.chave) globalThis.alert('Não foi possível desconectar @' + c.usuario + ': ' + e.message); }
    finally { desconectando = false; pintar(); }
    return;
  }
  // Ocultar só esconde o cartão desta lista (não desconecta nem apaga). Confirmação obrigatória.
  if (a === 'ocultar') {
    const c = estado.contas?.find(c => keyConta(c) === el.dataset.v), dono = estado.chave;
    if (!c || !await ocultarConta(c, keyConta(c), { dono, ocultas: ocultasAtuais(), confirmar })) return;
    if (dono !== estado.chave) return;
    if (estado.filtro === keyConta(c)) estado.filtro = '';
    return pintar();
  }
  if (a === 'mostrar-ocultas') { mostrarOcultas(estado.chave, ocultasAtuais()); return pintar(); }
  if(a==='formato'){estado.formato=estado.formato===el.dataset.v?'':el.dataset.v;return pintar();}
  if(a==='mais'){estado.expandido=!estado.expandido;return pintar();}
  if(a==='rank-todos'){estado.rankTodos=!estado.rankTodos;return pintar();}
  if(a==='contas-lista'){estado.contasAbertas=!estado.contasAbertas;return pintar();}
  if (a === 'conta') { estado.filtro = estado.filtro === el.dataset.v ? '' : el.dataset.v; return pintar(); }
  if (a === 'periodo') { estado.periodo = el.dataset.v; estado.erro = ''; if (estado.periodo !== 'datas') return carregar(); return pintar(true); }
  if (a === 'aplicar') {
    estado.de = document.getElementById('dashDe').value; estado.ate = document.getElementById('dashAte').value;
    if (!estado.de || !estado.ate || estado.de > estado.ate) { estado.erro = 'Escolha a data de início e a data de fim, nessa ordem.'; return pintar(); }
    return carregar();
  }
  if (a === 'atualizar') carregar();
});

globalThis.document?.addEventListener('input',e=>{if(!e.target.matches?.('[data-dash-search]'))return;estado.busca=e.target.value;const position=e.target.selectionStart;pintar();const next=document.querySelector('[data-dash-search]');next?.focus();try{next?.setSelectionRange(position,position);}catch{}});
