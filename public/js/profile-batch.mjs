import {uploadDireto,tipoArquivo} from './media-upload.mjs';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const chaveDestino=c=>c.integracao+'/'+c.conta;
export function identidadesPlano(plano){
  const destinos=new Map();for(const x of plano){const key=chaveDestino(x.conta),old=destinos.get(key);if(old&&old.d.perfil.usuario.toLowerCase()!==x.d.perfil.usuario.toLowerCase())throw Error('Mais de uma origem para a foto e bio de @'+x.conta.usuario+'. Escolha uma origem ou desmarque o preparo da identidade.');destinos.set(key,x);}return [...destinos.values()];
}
export function montarPlano(perfis,contas,mapa,{modo='rascunho',inicio='',intervalo=1440}={}){
  const agenda=modo==='agendar';
  if(agenda&&(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(inicio)||!Number.isInteger(Number(intervalo))||Number(intervalo)<15))throw Error('Escolha uma data e um intervalo de pelo menos 15 minutos.');
  const base=Date.parse(inicio+'Z');if(agenda&&!Number.isFinite(base))throw Error('Data inválida.');
  const plano=[],contadores=new Map(),vistos=new Set();
  for(const [index,d]of perfis.entries())for(const key of mapa[index]||[]){
    const conta=contas.find(c=>chaveDestino(c)===key&&c.rede==='instagram');if(!conta)throw Error('Destino indisponível. Atualize a lista de contas.');
    for(const p of d.posts.filter(p=>p.selecionado&&!p.incompleto)){
      const unique=key+'/'+d.perfil.usuario.toLowerCase()+'/'+p.tipo+'/'+p.id;if(vistos.has(unique))continue;vistos.add(unique);
      const n=contadores.get(key)||0;contadores.set(key,n+1);
      plano.push({d,p,conta,quando:agenda?new Date(base+n*Number(intervalo)*60000).toISOString().slice(0,16):null});
    }
  }
  if(!plano.length)throw Error('Selecione publicações e pelo menos um destino para cada origem desejada.');
  return plano;
}
export function vLotePerfil(s){
  const b=s.lote||(s.lote={contas:[],mapa:{},modo:'rascunho',inicio:'',intervalo:1440});
  const perfis=s.perfis||[s.dados],disabled=s.busy?'disabled':'';
  return `<section class="cartao secao perfil-lote"><span class="rotulo">DISTRIBUIR ACERVO</span><h2>Perfis e calendário</h2><p>Marque os destinos de cada origem. Um mesmo acervo pode ir para vários perfis. A bio e a foto ficam disponíveis no preparo de cada conta.</p><button class="btn sm" data-perfil-acao="destinos" ${disabled}>Atualizar meus perfis</button>
  ${b.erro?`<p role="alert">${esc(b.erro)}</p>`:''}
  ${perfis.map((d,i)=>`<fieldset ${disabled}><legend>@${esc(d.perfil.usuario)} · ${d.posts.filter(p=>p.selecionado).length} post(s)</legend><div class="perfil-lote-destinos">${b.contas.map(c=>`<label><input type="checkbox" data-perfil-destino="${i}" value="${esc(chaveDestino(c))}" ${(b.mapa[i]||[]).includes(chaveDestino(c))?'checked':''}> @${esc(c.usuario)} <small>${esc(c.integracaoNome)}</small></label>`).join('')||'<p>Atualize a lista para escolher as suas contas conectadas.</p>'}</div></fieldset>`).join('')}
  <div class="perfil-import-entradas"><label>Organização<select data-perfil-lote="modo" ${disabled}><option value="rascunho" ${b.modo==='rascunho'?'selected':''}>Criar rascunhos</option><option value="agendar" ${b.modo==='agendar'?'selected':''}>Programar publicações</option></select></label><label>Primeiro horário local de cada destino<input type="datetime-local" data-perfil-lote="inicio" value="${esc(b.inicio)}" ${disabled}></label><label>Intervalo em minutos<input type="number" min="15" step="1" data-perfil-lote="intervalo" value="${esc(b.intervalo)}" ${disabled}></label></div>
  <label class="perfil-lote-identidade"><input type="checkbox" data-perfil-lote="identidades" ${b.identidades?'checked':''} ${disabled}> Guardar foto e bio para preparar os destinos no Maturador</label><p>A foto e a bio ficam preparadas neste navegador. Para aplicá-las no Instagram, conecte cada destino no Maturador e confirme as etapas. O calendário usa o fuso de cada conta. Posts existentes são preservados.</p><button class="btn prim" data-perfil-acao="revisarLote" ${disabled}>Revisar distribuição</button>
  ${b.plano?`<div class="perfil-lote-revisao"><h3>Confira antes de confirmar · ${b.plano.length} publicação(ões)</h3><div class="perfil-lote-tabela"><table><thead><tr><th>Origem</th><th>Destino</th><th>Publicação</th><th>Horário / fuso</th></tr></thead><tbody>${b.plano.map(x=>`<tr><td>@${esc(x.d.perfil.usuario)}</td><td>@${esc(x.conta.usuario)}</td><td>${esc(x.p.legenda.slice(0,70)||x.p.id)}</td><td>${esc(x.quando?x.quando.replace('T',' ')+' · '+x.config.fuso:'Rascunho')}</td></tr>`).join('')}</tbody></table></div><button class="btn prim" data-perfil-acao="confirmarLote" ${disabled}>Confirmar ${b.modo==='agendar'?'programação':'rascunhos'}</button></div>`:''}
  ${b.resultados?.length?`<ul role="status">${b.resultados.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>`:''}</section>`;
}
export async function executarPlano(plano,api,{confere=()=>true,progresso=()=>{}}={}){
  const resultados=[];
  for(const [n,x]of plano.entries()){
    if(!confere())throw Error('A conta mudou. Operação interrompida.');
    const cabecalhos={'x-estudio-integracao':x.conta.integracao,'x-estudio-conta':x.conta.conta};
    const send=(path,o={})=>{if(!confere())throw Error('A conta mudou.');return api(path,{...o,cabecalhos:{...o.cabecalhos,...cabecalhos}});};
    const prefix=`@${x.d.perfil.usuario} → @${x.conta.usuario} · ${x.p.id}`;
    progresso(`${n+1}/${plano.length}: ${prefix}`);
    let agendando=false;
    try{
      const p=x.p,r=await send('importacao-perfil/rascunho',{metodo:'POST',corpo:{fonte:x.d.perfil.usuario,origemId:p.id,tipo:p.tipo,grupo:p.destaque,data:p.data,titulo:p.legenda.split('\n')[0]||p.id,legenda:p.legenda,quantidade:p.midias.length}});
      if(r.duplicado){resultados.push(prefix+': já existente; preservado.');continue;}
      const remotas=[];
      for(const [i,nome]of p.midias.entries()){
        if(!x.config.uploadDireto&&i<r.midias)continue;
        const arquivo=await x.d.abrir(nome);if(arquivo.size>400*1024**2)throw Error('Mídia acima de 400 MB.');
        if(x.config.uploadDireto){const url=URL.createObjectURL(arquivo);try{remotas.push(await uploadDireto({nome:arquivo.name,arquivo,urlLocal:url},send));}finally{URL.revokeObjectURL(url);}}
        else await send(`importacao-perfil/${r.id}/midia?indice=${i}`,{metodo:'POST',bruto:await arquivo.arrayBuffer(),tipo:tipoArquivo(arquivo)});
      }
      await send(`importacao-perfil/${r.id}/finalizar`,{metodo:'POST',corpo:x.config.uploadDireto?{midias:remotas}:{}});
      if(x.quando){agendando=true;await send(`itens/${r.id}/agendar`,{metodo:'POST',corpo:{quando:x.quando,agora:false,clonar:false}});}
      resultados.push(prefix+(x.quando?': programado para '+x.quando.replace('T',' ')+'.':': rascunho criado.'));
    }catch(e){resultados.push(prefix+': '+e.message+(agendando?' Confira o status em Posts antes de tentar programar novamente.':''));if(agendando||!confere())break;}
  }
  return resultados;
}
