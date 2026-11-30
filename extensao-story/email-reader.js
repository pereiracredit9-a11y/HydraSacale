// Leitura passiva no mundo isolado da extensão, sem navegação ou envio.
async function lerCaixaInstagram({abrirMenu=false,lerCodigos=true}={}){
 const gmail=location.origin==='https://mail.google.com',outlook=location.origin==='https://outlook.live.com';
 if(!gmail&&!outlook)return null;
 const todos=sel=>{const out=[];const walk=r=>{out.push(...r.querySelectorAll(sel));for(const e of r.querySelectorAll('*'))if(e.shadowRoot)walk(e.shadowRoot);};walk(document);return out;};
 const vis=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
 const emails=s=>(String(s||'').match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/ig)||[]).map(e=>e.toLowerCase().replace(/\.$/,''));
 const unico=a=>{const v=[...new Set(a)];return v.length===1?v[0]:'';};
 const texto=e=>String(e?.innerText||e?.textContent||'');
 const attrs=e=>['email','data-email','title','aria-label','href'].map(k=>e?.getAttribute(k)||'').join(' ');
 const oficiais=e=>/^[^@\s]+@(?:mail\.)?instagram\.com$/i.test(e);
 const avatarSel='#O365_MainLink_Me,#mectrl_main_trigger,[data-testid="mectrl_main_trigger"],#meInitialsButton,#mePhotoButton,#meControl,[data-testid="meControl"],[data-automationid="MeControl"],button[aria-label*="Account manager" i],button[aria-label*="Gerenciador de contas" i],button[aria-label*="Gestor de contas" i],button[title*="Account manager" i],button[title*="Gerenciador de contas" i]';
 const avatar=()=>todos(avatarSel).find(vis);
 const ident=()=>todos('#mectrl_currentAccount_secondary,#mectrl_currentAccount_primary,[data-testid="account-email"],[data-testid="mectrl_currentAccount_secondary"]').filter(vis).flatMap(e=>emails(texto(e)+' '+attrs(e)));
 const painel=()=>todos('#mectrl_main_body,#mectrl_body,[data-testid="account-menu"],[role="menu"],[role="dialog"]').filter(vis).filter(e=>/sign out|terminar sess[ãa]o|sair|minha conta microsoft|my microsoft account/i.test(texto(e)));
 let atual='',abriu=false;
 if(gmail){atual=unico(emails(document.title))||unico(todos('a[href*="SignOutOptions"],a[aria-label*="Google"],button[aria-label*="Google"]').filter(vis).flatMap(e=>emails(attrs(e))));}
 else{
  atual=unico(ident())||unico(emails(attrs(avatar())))||unico(emails(document.title));
  if(!atual){const folhas=todos('[role="tree"] *,[role="treeitem"]').filter(vis).filter(e=>!e.children.length);atual=unico(folhas.flatMap(e=>{const t=texto(e).trim();return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(t)?emails(t):[];}));}
  if(!atual&&abrirMenu&&avatar()&&!painel().length){avatar().click();abriu=true;for(let i=0;i<12&&!ident().length&&!painel().length;i++)await new Promise(r=>setTimeout(r,150));}
  if(!atual)atual=unico(ident());
  if(!atual){for(const p of painel()){const found=unico(emails(texto(p)));if(found){atual=found;break;}}}
  if(!atual){const marker=todos('button,a,span').filter(vis).find(e=>!e.children.length&&/^(terminar sess[ãa]o|sign out|sair)$/i.test(texto(e).trim()));if(marker){let p=marker;for(let n=marker.parentElement,i=0;n&&n!==document.body&&i<7;n=n.parentElement,i++){if(texto(n).length>1500)break;p=n;}atual=unico(emails(texto(p)));}}
  if(abriu){document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));if(painel().length)avatar()?.click();}
 }
 const resultado={contas:atual?[{email:atual,nome:''}]:[],email:atual,provedor:gmail?'gmail':'outlook',avatar:!!avatar(),menu:painel().length>0,codigos:[]};
 if(!atual||!lerCodigos)return resultado;
 const data=el=>{
  const stamp=el.getAttribute('data-internal-date')||el.querySelector('[data-internal-date]')?.getAttribute('data-internal-date');
  if(stamp&&/^\d{13}$/.test(stamp))return Number(stamp);
  for(const n of [el,...el.querySelectorAll('time[datetime],[data-testid="message-date"],[title]')]){
   const raw=n.getAttribute('datetime')||n.getAttribute('title')||texto(n);
   const br=String(raw).match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
   if(br)return +new Date(+br[3],+br[2]-1,+br[1],+br[4],+br[5],+(br[6]||0));
   if(/\b\d{4}-\d\d-\d\d[T ]|\b\d{4}\b.*\d{1,2}:\d\d/.test(raw)){const t=Date.parse(raw);if(Number.isFinite(t))return t;}
  }return null;
 };
 const add=(el,sender,content,recipients=[])=>{
  if(!oficiais(sender)||recipients.length&&!recipients.includes(atual)||!/instagram/i.test(content)||!/c[oó]digo|code|confirm|verifica|login|entrar|redefin|reset/i.test(content))return;
  const contextual=[...String(content).matchAll(/(?:c[oó]digo|code)[^\d]{0,60}(\d{4,8})(?!\d)|(\d{4,8})\s+(?:is your|é seu|e seu)/gi)].map(m=>m[1]||m[2]);
  const codes=[...new Set([...contextual,...[...String(content).matchAll(/(?:^|[^\d])(\d{6,8})(?!\d)/g)].map(m=>m[1])])];
  if(codes.length!==1)return;
  const recebidoEm=data(el),tipo=/redefin|reset|recuper/i.test(content)?'Recuperação':/login|log in|entrar|acesso/i.test(content)?'Login':'Confirmação';
  resultado.codigos.push({email:atual,provedor:resultado.provedor,codigo:codes[0],recebidoEm,tipo});
 };
 if(gmail){
  for(const row of todos('tr.zA').filter(vis)){const sender=row.querySelector('.yW [email],.yW [data-hovercard-id]');const from=sender?.getAttribute('email')||sender?.getAttribute('data-hovercard-id')||'';const subject=row.querySelector('.bog');add(row,from,texto(subject)||texto(row));}
  for(const body of todos('.adn .a3s').filter(vis)){const m=body.closest('.adn');if(!m)continue;add(m,m.querySelector('.gD[email]')?.getAttribute('email')||'',texto(body),[...m.querySelectorAll('.g2[email],.hb [email]')].map(e=>e.getAttribute('email').toLowerCase()));}
 }else{
  for(const row of todos('[role="option"][data-convid],[role="listitem"][data-convid],[data-testid="message-list-item"]').filter(vis)){const from=row.querySelector('[data-testid="sender-email"],[data-testid="message-from"],[email]');add(row,emails(attrs(from)+' '+texto(from))[0]||'',texto(row));}
  const bodies=todos('[role="document"],.allowTextSelection[data-testid="message-body"],div[id^="UniqueMessageBody"]').filter(vis);
  for(const body of bodies.filter(b=>!bodies.some(other=>other!==b&&b.contains(other)))){
   let m=body.closest('[data-convid], [data-testid="message"], [role="article"], article, [aria-label="Reading Pane"], [aria-label="Painel de Leitura"], [role="region"]')||body.parentElement;
   for(let n=m,i=0;n&&n!==document.body&&i<5;n=n.parentElement,i++){
    const from=n.querySelector('[data-testid="message-from"],[data-test-id="message-from"],[data-testid="sender-email"],.ms-Persona-primaryText [email],[aria-label^="From:"],[aria-label^="De:"]');
    if(from&&!body.contains(from)){m=n;break;}
   }
   if(!m)continue;
   const from=m.querySelector('[data-testid="message-from"],[data-test-id="message-from"],[data-testid="sender-email"],.ms-Persona-primaryText [email],[aria-label^="From:"],[aria-label^="De:"]');
   const recipients=[...m.querySelectorAll('[data-testid="message-to"],[data-testid="recipient-email"]')].flatMap(e=>emails(attrs(e)+' '+texto(e)));
   add(m,emails(attrs(from)+' '+texto(from))[0]||'',texto(body),recipients);
  }
 }
 return resultado;
}
function listarContasMicrosoft(){
 const login=['https://login.live.com','https://login.microsoftonline.com','https://account.live.com'].includes(location.origin);
 if(!login&&location.origin!=='https://outlook.live.com')return [];
 const todos=sel=>{const out=[];const walk=r=>{out.push(...r.querySelectorAll(sel));for(const e of r.querySelectorAll('*'))if(e.shadowRoot)walk(e.shadowRoot);};walk(document);return out;};
 const vis=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
 const emails=s=>(String(s||'').match(/[a-z0-9._%+-]+@(?:outlook|hotmail|live|msn)\.[a-z.]{2,}/ig)||[]).map(e=>e.toLowerCase().replace(/\.$/,''));
 const cards=login?todos('[data-username],[data-email],[data-test-id="tileButton"],[data-testid="account-tile"],[role="listitem"]'):todos('#mectrl_main_body,#mectrl_body,[data-testid="account-menu"]');
 const contas=new Map();
 for(const el of cards.filter(vis)){
  const text=String(el.innerText||el.textContent||'');
  if(text.length>1800)continue;
  const found=emails([el.getAttribute('data-username'),el.getAttribute('data-email'),el.getAttribute('aria-label'),text].filter(Boolean).join(' '));
  for(const email of found)contas.set(email,{email,nome:'',origem:'seletor',sessaoConfirmada:false});
 }
 return [...contas.values()].slice(0,20);
}
globalThis.EstudioEmailReader={lerCaixaInstagram,listarContasMicrosoft};
