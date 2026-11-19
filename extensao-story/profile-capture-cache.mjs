// Somente metadados da listagem; nenhum arquivo de mídia ou credencial.
export function criarCacheCaptura({pedir,ator=()=>'',parou=()=>false,progresso=()=>{},esperar=ms=>new Promise(r=>setTimeout(r,ms)),guardar=async()=>{},carregar=async()=>null,agora=()=>Date.now()}={}){
  const memoria=new Map(),ttl=30*60*1000;
  const chave=f=>String(ator())+'/'+f.id+'/'+f.usuario;
  const snapshot=s=>({posts:[...s.posts.values()].sort((a,b)=>a.data-b.data),parcial:Object.values(s.secoes).some(x=>!x.fim),avisos:[...Object.entries(s.secoes).filter(([,v])=>v.erro).map(([k,v])=>k+': '+v.erro),...(Object.values(s.secoes).some(x=>!x.fim)?['Listagem parcial: o ZIP contém somente as publicações já encontradas.']:[])]});
  async function obter(f){const k=chave(f);let s=memoria.get(k);if(!s){const saved=await carregar(k).catch(()=>null);if(saved&&agora()-saved.em<ttl&&Array.isArray(saved.posts)&&saved.secoes)s={...saved,posts:new Map(saved.posts.map(p=>[p.id,p]))};}if(s&&agora()-s.em<ttl){memoria.set(k,s);return s;}return null;}
  async function salvar(f,s){s.em=agora();memoria.set(chave(f),s);await guardar(chave(f),{...s,posts:[...s.posts.values()]}).catch(()=>{});}
  async function listar(f,{reutilizar=false,limite=null,tipo='ambos'}={}){
    const combina=p=>tipo==='reels'?p.reel:tipo==='video'?p.midias.some(m=>m.tipo==='video'):tipo==='image'?p.midias.some(m=>m.tipo==='image'):true;
    const saida=s=>{const r=snapshot(s);if(limite&&r.posts.filter(combina).length>=limite&&!Object.values(s.secoes).some(x=>x.erro)){r.avisos=[];r.limitada=true;}return r;};
    let s=await obter(f);
    if(s&&!Object.values(s.secoes).some(x=>x.erro)&&((reutilizar&&!s.limitada)||Object.values(s.secoes).every(x=>x.fim))){progresso('Usando '+s.posts.size+' publicações já encontradas de @'+f.usuario+'.');return saida(s);}
    s ||= {em:agora(),posts:new Map(),secoes:{feed:{cursor:'',fim:false,vistos:[]},reels:{cursor:'',fim:false,vistos:[]}}};
    const secoes=tipo==='reels'?['reels']:tipo==='image'?['feed']:['feed','reels'];s.limitada=!!limite;
    for(const section of secoes){const sec=s.secoes[section];sec.ids ||= [];if(sec.fim)continue;
      while(!parou()){
        if(limite&&sec.ids.filter(id=>combina(s.posts.get(id))).length>=limite)break;
        progresso('Contando @'+f.usuario+': '+s.posts.size+' publicações encontradas ('+section+')…');
        try{
          const r=await pedir({section,username:f.usuario,userId:f.id,cursor:sec.cursor,actor:ator()});
          for(const p of r.posts){const old=s.posts.get(p.id);s.posts.set(p.id,old?{...old,...p,reel:old.reel||p.reel,legenda:p.legenda||old.legenda}:p);if(!sec.ids.includes(p.id))sec.ids.push(p.id);}
          if(r.more&&(!r.cursor||sec.vistos.includes(r.cursor)))throw Error('O Instagram repetiu ou não forneceu a continuação.');
          sec.erro='';sec.fim=!r.more;if(r.more){sec.vistos.push(r.cursor);sec.cursor=r.cursor;}
          await salvar(f,s);if(sec.fim||limite&&sec.ids.filter(id=>combina(s.posts.get(id))).length>=limite)break;
        }catch(e){if(/conta.*mudou/i.test(e.message))throw e;sec.erro=e.message;await salvar(f,s);break;}
        if(!parou())await esperar(700);
      }
      if(parou())break;
    }
    await salvar(f,s);return saida(s);
  }
  return {listar};
}
