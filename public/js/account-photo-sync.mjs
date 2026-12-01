const registros=new Map(),ouvintes=new Set();
const clean=v=>String(v||'').replace(/^@/,'').toLowerCase();
export function registrarFotoMaturador(ownerKey,jobId,foto,{username='',usuarios=[],fotos=[]}={}){
 if(!jobId||(!foto&&!fotos.length))return;const key=ownerKey+'/'+jobId;if(registros.has(key))return;
 registros.set(key,{foto,fotos:[...fotos],username,usuarios:[...usuarios],feitos:new Set(),pendentes:new Set()});
 if(registros.size>100)registros.delete(registros.keys().next().value);
}
export async function acompanharFotoMaturador(ownerKey,job){
 const reg=registros.get(ownerKey+'/'+job?.id);if(!reg)return;
 const lista=job.lote?.contas||[{username:reg.username||job.username,etapas:job.etapas}];
 await Promise.all(lista.map(async(c,i)=>{const etapas=c.etapas||(i===job.lote?.indice?job.etapas:[]),username=reg.usuarios[i]||reg.username||c.username;if(!username||!etapas?.some(e=>e.id==='foto'&&e.status==='concluido')||reg.feitos.has(i)||reg.pendentes.has(i))return;
 reg.pendentes.add(i);try{const resultados=await Promise.all([...ouvintes].map(fn=>fn({ownerKey,jobId:job.id,username,foto:reg.fotos.length?reg.fotos[i%reg.fotos.length]:reg.foto})));if(resultados.length&&resultados.every(r=>r!==false))reg.feitos.add(i);}finally{reg.pendentes.delete(i);}
 }));
}
export function observarFotosPerfil(fn){ouvintes.add(fn);return()=>ouvintes.delete(fn);}
export async function miniaturaFotoPerfil(foto){
 if(!/^data:image\/(jpeg|png);base64,/i.test(foto))throw Error('Foto de perfil inválida.');
 const blob=await(await fetch(foto)).blob(),img=await createImageBitmap(blob);
 try{const canvas=document.createElement('canvas'),r=Math.min(1,256/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*r));canvas.height=Math.max(1,Math.round(img.height*r));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.82);}finally{img.close();}
}
export function instalarSincronizacaoFotos(S,api,{converter=miniaturaFotoPerfil,atualizar=()=>{},aviso=()=>{}}={}){
 let fila=Promise.resolve();const falhas=new Map();
 return observarFotosPerfil(d=>{
 const run=async()=>{const owner=String(S.loginUsuario?.id||'local');if(d.ownerKey.split('/')[0]!==owner)return false;const chave=d.ownerKey+'/'+d.jobId+'/'+clean(d.username);if(Date.now()<(falhas.get(chave)||0))return false;
 const alvos=(S.integracoes||[]).flatMap(i=>(i.contas||[]).filter(c=>c.rede==='instagram'&&clean(c.usuario)===clean(d.username)).map(c=>({integracao:i.id,conta:c.id,usuario:c.usuario})));
 if(!alvos.length)return false;
 try{const foto=await converter(d.foto);if(String(S.loginUsuario?.id||'local')!==owner)return false;
 for(const alvo of alvos){if(String(S.loginUsuario?.id||'local')!==owner)return false;const r=await api('integracoes/foto',{metodo:'POST',corpo:{id:alvo.integracao,conta:alvo.conta,usuario:alvo.usuario,foto}});if(String(S.loginUsuario?.id||'local')!==owner)return false;const i=S.integracoes.findIndex(i=>i.id===alvo.integracao);if(i>=0&&r.integracao)S.integracoes[i]=r.integracao;const atual=r.integracao?.contas?.find(c=>c.id===alvo.conta);if(S.integracaoId===alvo.integracao&&atual)for(const c of S.estado?.contas||[])if(c.id===atual.id)c.foto=atual.foto;}
 falhas.delete(chave);atualizar();return true;
 }catch(e){falhas.set(chave,Date.now()+15000);aviso('A foto foi aplicada no Instagram, mas o painel ainda não sincronizou: '+e.message,true);return false;}
 };
 const p=fila.then(run,run);fila=p.catch(()=>{});return p;
 });
}
