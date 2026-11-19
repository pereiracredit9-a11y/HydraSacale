// Observa somente as mídias que a própria página de Reels entrega ao navegador.
// Não captura cabeçalhos, cookies, credenciais ou corpos de requisições.
(() => {
  function extrair(root,username,userId=''){
    const items=new Map(),seen=new WeakSet();let more=null,nodes=0,candidates=0;const owners=new Set();
    function visit(x,depth=0){
      if(!x||typeof x!=='object'||seen.has(x)||depth>70||++nodes>150000)return false;seen.add(x);
      const u=x.user||x.owner,owner=String(u?.username||'').toLowerCase(),id=String(typeof x.pk==='string'?x.pk:typeof x.id==='string'?x.id.split('_')[0]:x.pk||x.id||'');let found=false;
      if(x.video_versions?.length||x.video_url){candidates++;owners.add(owner||'(sem username)');}
      if((owner===username||!owner&&userId&&String(u?.pk||u?.id)===userId)&&/^\d+(?:_\d+)?$/.test(id)&&(x.video_versions?.length||x.video_url||Number(x.media_type)===2||x.is_video===true||x.product_type==='clips')){
        const versions=(x.video_versions||[{url:x.video_url}]).filter(v=>{try{const url=new URL(v.url);return url.protocol==='https:'&&/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname);}catch{return false;}}).map(v=>({url:v.url,width:Number(v.width)||0,height:Number(v.height)||0}));
        const code=String(x.code||x.shortcode||'');if(versions.length||/^[a-zA-Z0-9_-]{3,30}$/.test(code)){const old=items.get(id);if(!old?.video_versions.length||versions.length)items.set(id,{pk:id,code,media_type:2,product_type:'clips',pendente:!versions.length,user:{pk:String(u.pk||u.id||''),username:owner},caption:{text:String(x.caption?.text||x.edge_media_to_caption?.edges?.[0]?.node?.text||'')},taken_at:Number(x.taken_at||x.taken_at_timestamp)||0,video_versions:versions,image_versions2:{candidates:(x.image_versions2?.candidates||[]).slice(0,3).map(c=>({url:c.url,width:c.width,height:c.height}))}});found=true;}
      }
      for(const v of Object.values(x)){if(v&&typeof v==='object')found=visit(v,depth+1)||found;}
      if(found){if(typeof x.page_info?.has_next_page==='boolean')more=x.page_info.has_next_page;else if(typeof x.paging_info?.more_available==='boolean')more=x.paging_info.more_available;else if(typeof x.more_available==='boolean')more=x.more_available;}
      return found;
    }
    visit(root);return {items:[...items.values()],more,diagnostico:{candidates,owners:[...owners].slice(0,5)}};
  }
  globalThis.EstudioReelsExtrair=extrair;
  if(typeof window==='undefined'||typeof document==='undefined')return;
  const match=location.pathname.match(/^\/([a-zA-Z0-9._]+)\/reels\/?$/),params=new URLSearchParams(location.search),target=match?.[1]||params.get('__estudio_target');if(!target||!/^[a-zA-Z0-9._]{1,30}$/.test(target)||window.__ESTUDIO_REELS_PAGE__)return;
  const username=target.toLowerCase(),userId=params.get('__estudio_uid')||'',state=window.__ESTUDIO_REELS_PAGE__={username,items:[],more:null,pending:0,updated:0,diagnostico:{sources:0,candidates:0,owners:[]}},map=new Map(),scripts=new WeakSet();
  function ingest(value){const r=extrair(value,username,userId);state.diagnostico.sources++;state.diagnostico.candidates+=r.diagnostico.candidates;state.diagnostico.owners=[...new Set([...state.diagnostico.owners,...r.diagnostico.owners])].slice(0,5);for(const m of r.items)if(!map.get(m.pk)?.video_versions.length||m.video_versions.length)map.set(m.pk,m);if(r.items.length){state.items=[...map.values()];state.updated=Date.now();if(r.more!==null)state.more=r.more;}}
  function parse(text){if(!text||text.length>8*1024**2)return;try{ingest(JSON.parse(text.replace(/^for \(;;\);/,'')));}catch{for(const line of text.split('\n'))try{ingest(JSON.parse(line));}catch{}}}
  function script(node){if(node.nodeType===3)node=node.parentElement;if(!node||node.nodeType!==1)return;for(const s of [node,...node.querySelectorAll('script[type="application/json"]')]){if(s.tagName!=='SCRIPT'||s.type!=='application/json'||scripts.has(s)||!s.textContent||s.textContent.length>8*1024**2)continue;try{const value=JSON.parse(s.textContent);scripts.add(s);ingest(value);}catch{}}}
  new MutationObserver(rows=>{for(const row of rows){if(row.type==='characterData')script(row.target);else for(const node of row.addedNodes)script(node);}}).observe(document,{childList:true,characterData:true,subtree:true});
  const isMedia=value=>{try{const u=new URL(value,location.href);return u.origin===location.origin&&(/^\/(?:api\/)?graphql(?:\/query)?\/?$/.test(u.pathname)||/^\/api\/v1\/(clips|feed)\//.test(u.pathname));}catch{return false;}};
  const original=window.fetch;
  window.fetch=function(...args){
    const media=isMedia(args[0]?.url||args[0]);
    const promise=original.apply(this,args);if(media){state.pending++;promise.then(async response=>{if(response.ok)parse(await response.clone().text());}).catch(()=>{}).finally(()=>state.pending--);}return promise;
  };
  const urls=new WeakMap(),open=XMLHttpRequest.prototype.open,send=XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open=function(method,url,...rest){urls.set(this,isMedia(url));return open.call(this,method,url,...rest);};
  XMLHttpRequest.prototype.send=function(...args){if(urls.get(this)){state.pending++;this.addEventListener('load',()=>{try{if(this.status>=200&&this.status<300){if(this.responseType==='json')ingest(this.response);else if(!this.responseType||this.responseType==='text')parse(this.responseText);}}catch{}},{once:true});this.addEventListener('loadend',()=>state.pending--,{once:true});}return send.apply(this,args);};
  if(document.documentElement)script(document.documentElement);
})();
