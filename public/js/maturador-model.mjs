import {somaDias} from './agenda.mjs';

export function modeloMaturador() {
  return Array.from({length:9},(_,dia)=>({dia,
    diaMin:[0,25,35,40,40,40,40,40,40][dia],
    noiteMin:[0,25,25,30,40,40,40,40,40][dia],
    carrosseis:dia<3?0:dia===3?1:2,
    reels:dia<5?0:dia<8?1:2,
    stories:dia===0?0:1,
    posts:dia===2||dia===8?1:0,
    tarefas:dia===0?'Descansar':dia===1?'Seguir 2 perfis':dia===2?'Atualizar bio\nAtualizar foto de perfil\nSeguir 5 perfis':dia<8?'Limpar o Story':'Manter a constância'
  }));
}
export function modeloRaposa(){return Array.from({length:9},(_,dia)=>({dia,diaMin:0,noiteMin:0,carrosseis:3,reels:dia<2?2:3,stories:2,posts:1,tarefas:'Revisar o conteúdo publicado\nResponder comentários e mensagens'}));}
export function validarModelo(b) {
  const fail=m=>{throw Object.assign(Error(m),{status:400});};
  if(!b||typeof b!=='object')fail('Informe a configuração do fluxo.');
  const inicio=String(b.inicio||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(inicio)||!Number.isFinite(Date.parse(inicio+'T00:00:00Z'))||somaDias(inicio,0)!==inicio)fail('Escolha uma data inicial válida.');
  const duracao=Number(b.duracao);
  if(!Number.isInteger(duracao)||duracao<(b.modelo==='raposa'?3:9)||duracao>30)fail('Escolha uma duração válida para este modelo.');
  if(!Array.isArray(b.dias)||b.dias.length!==9)fail('Configure os dias 0 a 8.');
  const dias=b.dias.map((d,dia)=>{
    const r={dia,tarefas:String(d.tarefas||'').trim().slice(0,1200)};
    for(const [k,max]of [['diaMin',180],['noiteMin',180],['carrosseis',3],['reels',3]]){
      const n=Number(d[k]);if(!Number.isInteger(n)||n<0||n>max)fail('Revise as quantidades do dia '+dia+'.');r[k]=n;
    }
    r.stories=d.stories===undefined?0:Number(d.stories);if(!Number.isInteger(r.stories)||r.stories<0||r.stories>3)fail('Escolha até três Stories por dia.');
    r.posts=d.posts===undefined?0:Number(d.posts);if(!Number.isInteger(r.posts)||r.posts<0||r.posts>2)fail('Escolha até dois posts de foto por dia.');
    return r;
  });
  const horas=b.horas||['11:30','19:00','14:00','17:00','21:00'];
  if(!Array.isArray(horas)||horas.length!==5||new Set(horas).size!==5||horas.some(h=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(h)))fail('Escolha cinco horários diferentes e válidos.');
  return {modelo:b.modelo==='raposa'?'raposa':'essencial',nome:String(b.nome||'Maturação Instagram').trim().slice(0,80),inicio,duracao,dias,horas,
    nicho:String(b.nicho||'').trim().slice(0,500),estilo:String(b.estilo||'Educativo, direto e acolhedor').trim().slice(0,500),idioma:String(b.idioma||'Português do Brasil').trim().slice(0,80)};
}
export function montarSlots(config) {
  if(config.modelo==='raposa'){
    const slots=[],indices={story:0,carrossel:0,reels:0,foto:0};
    for(let dia=0;dia<config.duracao;dia++){const data=somaDias(config.inicio,dia),d=config.dias[Math.min(dia,8)],grade=[['story','08:30'],['carrossel','10:00'],['reels','11:30'],['foto','13:00'],['carrossel','14:30'],['story','16:00'],['reels','17:30'],['carrossel','19:00'],['reels','20:30']],porTipo={story:0,carrossel:0,reels:0,foto:0},qtd={story:d.stories,carrossel:d.carrosseis,reels:d.reels,foto:d.posts};
      for(const [tipo,hora]of grade){if(porTipo[tipo]>=qtd[tipo])continue;const n=porTipo[tipo]++;slots.push({id:`d${dia}-${tipo}-${n}`,dia,tipo,quando:`${data}T${hora}`,itemId:null,estado:'pendente',assetIndex:indices[tipo]++});}
    }return slots;
  }
  const slots=[];
  for(let dia=0;dia<config.duracao;dia++){
    const d=config.dias[Math.min(dia,8)],data=somaDias(config.inicio,dia);
    for(const [tipo,total,offset]of [['carrossel',d.carrosseis,0],['reels',d.reels,2]])
      for(let n=0;n<total;n++)slots.push({id:`d${dia}-${tipo}-${n}`,dia,tipo,quando:`${data}T${config.horas[offset+n]}`,itemId:null,estado:'pendente'});
    for(let n=0;n<(d.stories||0);n++)slots.push({id:`d${dia}-story-${n}`,dia,tipo:'story',quando:`${data}T${['09:00','15:00','20:00'][n]}`,itemId:null,estado:'pendente'});
    for(let n=0;n<(d.posts||0);n++)slots.push({id:`d${dia}-foto-${n}`,dia,tipo:'foto',quando:`${data}T${['10:00','18:00'][n]}`,itemId:null,estado:'pendente'});
  }
  return slots.sort((a,b)=>a.quando.localeCompare(b.quando));
}
export function tarefasDoDia(config,dia) {
  const d=config.dias[Math.min(dia,8)];
  return [d.diaMin?`Assistir Reels · dia · ${d.diaMin} min`:null,d.noiteMin?`Assistir Reels · noite · ${d.noiteMin} min`:null,...d.tarefas.split('\n')].filter(Boolean);
}
