(() => {
  globalThis.EstudioInstagramIdentity={usuario(document,location,getComputedStyle){
    const names=[];for(const a of document.querySelectorAll('a[href]')){
      const r=a.getBoundingClientRect(),style=getComputedStyle(a);if(!r.width||!r.height||style.visibility==='hidden'||style.display==='none')continue;
      let m;try{m=new URL(a.href,location.origin).pathname.match(/^\/([a-z0-9._]+)\/?$/i);}catch{}if(!m||/^(explore|reels|direct|accounts|stories|p|reel|notifications)$/i.test(m[1]))continue;
      const username=m[1].toLowerCase(),imgs=[...a.querySelectorAll('img')],labels=[a.getAttribute('aria-label'),...imgs.map(i=>i.alt)].filter(Boolean);
      const labelled=labels.some(l=>/^(perfil|profile)$/i.test(l.trim())||l.replace(/^(foto do perfil de|profile picture of)\s+/i,'').toLowerCase()===username);
      // Compact Instagram sidebar: the own avatar is a small image link even without alt text.
      const compact=imgs.length>0&&r.left<100&&r.width<=100&&r.height<=110;
      if(labelled&&r.left<260||compact)names.push(username);
    }const unique=[...new Set(names)];return unique.length===1?unique[0]:null;
  }};
})();
