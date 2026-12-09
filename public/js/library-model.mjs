import {organizarPerfil,organizarPerfis,abrirEntradas} from './profile-archive.mjs';
// Várias partes ZIP viram um acervo só. O nome de cada mídia ganha o número do grupo para não colidir.
async function juntarPartes(files){const grupos=await organizarPerfis(files),posts=[],avisos=[],origem=new Map();grupos.forEach((g,n)=>{avisos.push(...g.avisos);for(const p of g.posts)posts.push({...p,midias:p.midias.map(m=>{const chave=grupos.length>1?n+'/'+m:m;origem.set(chave,[g,m]);return chave;})});});return {avisos,posts,abrir:async chave=>{const o=origem.get(chave);if(!o)throw Error('Mídia ausente: '+chave);return o[0].abrir(o[1]);}};}
export const rotinaPadrao=()=>({data:new Date().toLocaleDateString('sv-SE'),proximo:true,hora:'08:00',fim:'20:00',ultimoFixo:true,quantidade:5,intervalo:180,dias:[0,1,2,3,4,5,6]});
const doisDigitos=n=>String(n).padStart(2,'0');
const relogio=(d,fuso)=>{if(!fuso)return d.getFullYear()+'-'+doisDigitos(d.getMonth()+1)+'-'+doisDigitos(d.getDate())+'T'+doisDigitos(d.getHours())+':'+doisDigitos(d.getMinutes());const p=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:fuso,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute;};
const minutos=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
export function janelaRotina(r){
 const hora=/^([01]\d|2[0-3]):[0-5]\d$/;if(!hora.test(r.hora))throw Error('Escolha o primeiro horário.');
 const fim=r.fim||'23:59';if(!hora.test(fim))throw Error('Escolha o fim da janela de publicação.');
 const inicio=minutos(r.hora),final=minutos(fim),duracao=final-inicio+(final<=inicio?1440:0);
 return {inicio,duracao,noturna:final<=inicio};
}
// Minutos de cada post depois do primeiro horário do dia.
// Com "último post do dia" (ultimoFixo): do primeiro ao último a cada intervalo, e o último é sempre o horário escolhido
// (08:00 a 21:00 a cada 2 h → 08, 10, …, 20 e 21:00). Sem ele (campanhas antigas): quantidade × intervalo.
export function minutosDoDia(r){
 const i=Number(r.intervalo);if(!Number.isInteger(i)||i<1||i>1440)throw Error('Escolha um intervalo válido.');
 if(!r.ultimoFixo){const q=Number(r.quantidade);if(!Number.isInteger(q)||q<1||q>1440)throw Error('Escolha uma quantidade e um intervalo válidos.');return Array.from({length:q},(_,n)=>n*i);}
 const janela=janelaRotina(r),dur=minutos(r.hora)===minutos(r.fim||'23:59')?0:janela.duracao,out=[];
 for(let t=0;t<dur;t+=i)out.push(t);out.push(dur);return out;
}
export const postsPorDia=r=>minutosDoDia(r).length;
// A janela pode passar da meia-noite. Os dias da semana indicam o dia em que ela começa.
export function horariosRotina(total,r,agora=new Date(),limiteDias=0){
 const offs=minutosDoDia(r),q=offs.length,i=Number(r.intervalo),dias=[...new Set(r.dias||[])],janela=janelaRotina(r);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(r.data))throw Error('Escolha a data e o primeiro horário.');
 const validar=new Date(r.data+'T12:00:00Z');if(!Number.isFinite(+validar)||validar.toISOString().slice(0,10)!==r.data)throw Error('Data inválida.');
 if(!dias.length||dias.some(d=>!Number.isInteger(d)||d<0||d>6))throw Error('Selecione pelo menos um dia da semana.');
 if(!r.ultimoFixo&&((q-1)*i>janela.duracao||(q-1)*i>=1440))throw Error('Os horários ultrapassam a janela. Reduza a quantidade ou o intervalo, ou ajuste o fim da janela.');
 if(!Number.isInteger(total)||total<0||total>20000)throw Error('Quantidade de posts inválida.');
 let data=r.data,corte='';if(r.proximo){const hoje=relogio(agora,r.fuso).slice(0,10);corte=relogio(new Date(+agora+5*60000),r.fuso);data=r.inicioEm>hoje?r.inicioEm:hoje;
  if(data===hoje&&janela.noturna&&minutos(relogio(agora,r.fuso).slice(11))<minutos(r.fim||'23:59'))data=new Date(Date.parse(hoje+'T12:00:00Z')-86400000).toISOString().slice(0,10);
 }
 const base=new Date(data+'T'+r.hora+':00Z'),out=[];let dia=0;
 while(out.length<total&&(!limiteDias||dia<limiteDias)){if(dias.includes(base.getUTCDay()))for(let n=0;n<q&&out.length<total;n++){const t=new Date(+base+offs[n]*60000).toISOString().slice(0,16);if(t>=corte)out.push(t);}base.setUTCDate(base.getUTCDate()+1);dia++;}return out;
}
export async function importarBiblioteca(files){
 const varias=files.length>1&&Array.from(files).every(f=>/\.zip$/i.test(f.name));
 const entries=varias?[]:await abrirEntradas(files),manifest=entries.find(e=>/(^|\/)(posts|publicacoes|manifest)\.json$/i.test(e.nome));let d;
 if(manifest){if(manifest.bytes>2*1024**2)throw Error('O índice de publicações é grande demais.');const raw=JSON.parse(await(await manifest.blob()).text()),posts=Array.isArray(raw)?raw:raw.posts||raw.publicacoes;if(!Array.isArray(posts))throw Error('O índice precisa conter uma lista de posts.');const prefix=manifest.nome.slice(0,manifest.nome.lastIndexOf('/')+1),index=new Map(entries.map(e=>[e.nome,e]));d={avisos:[],posts:posts.map((p,i)=>({...p,id:String(p.id||i+1),legenda:String(p.legenda||p.caption||''),midias:(p.midias||p.media||[]).map(n=>prefix+String(n))})),abrir:async n=>{const e=index.get(n);if(!e)throw Error('Mídia ausente: '+n);const ext=n.split('.').pop().toLowerCase(),type={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',mp4:'video/mp4',mov:'video/quicktime'}[ext];if(!type)throw Error('Formato não aceito: '+n);return new File([await e.blob()],n.split('/').pop(),{type});}};for(const p of d.posts){if(!p.midias.length||p.midias.some(n=>!index.has(n)))throw Error('Há mídias ausentes no índice de publicações.');}}
 else d=varias?await juntarPartes(files):await organizarPerfil(files);if(!d.posts.length)throw Error('Nenhuma publicação encontrada. Inclua JPG, PNG, MP4 ou MOV no ZIP.');
 if(d.posts.length>500)throw Error('Divida o ZIP em coleções de até 500 publicações.');
 if(d.posts.some(p=>p.incompleto||p.midias.length>20))throw Error('Há publicações incompletas ou com mais de 20 mídias. Confira os arquivos antes de importar.');
 d.posts=d.posts.map((p,i)=>({...p,id:'post-'+(i+1),tipo:p.tipo==='destaque'?'story':p.tipo,selecionado:true}));return d;
}
export function validarConteudo(posts){if(!posts.length)throw Error('Selecione pelo menos uma publicação.');for(const p of posts){if(!p.midias?.length||p.midias.length>20)throw Error('Cada publicação precisa de 1 a 20 mídias.');if(String(p.legenda||'').length>2200)throw Error('A legenda de '+p.id+' ultrapassa 2.200 caracteres.');}return posts;}

export function erroDeEnvio(arquivo,status,resposta=''){
 if(status===413||/maximum allowed size|payload too large/i.test(resposta))return 'O arquivo '+arquivo.name+' tem '+Math.ceil(arquivo.size/1024**2)+' MB e passa do limite do armazenamento. Use um arquivo menor (no plano gratuito do Supabase são 50 MB) ou aumente o limite em Supabase → Storage → Settings.';
 return 'Não foi possível guardar '+arquivo.name+'. Tente importar novamente.';
}
