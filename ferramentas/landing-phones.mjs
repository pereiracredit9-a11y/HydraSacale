// Live HTML previews inside the MIT-licensed Devices.css iPhone 14 Pro frame.
const signal='<svg viewBox="0 0 24 18" width="17" height="13" fill="currentColor" aria-hidden="true"><rect x="1" y="12" width="3" height="5" rx="1"/><rect x="6" y="9" width="3" height="8" rx="1"/><rect x="11" y="5" width="3" height="12" rx="1"/><rect x="16" y="1" width="3" height="16" rx="1"/></svg>';
const wifi='<svg viewBox="0 0 24 18" width="17" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M2 5a16 16 0 0 1 20 0M6 9a10 10 0 0 1 12 0M10 13a3 3 0 0 1 4 0"/></svg>';
function phone(content,kind){
  return `<figure class="iphone-scene iphone-${kind}" data-iphone aria-label="Demonstração interativa em mockup de iPhone"><div class="iphone-model"><div class="device device-iphone-14-pro device-black"><div class="device-frame"><div class="device-screen"><div class="iphone-statusbar" aria-hidden="true"><span>9:41</span><div>${signal}${wifi}<span class="iphone-battery"></span></div></div><div class="iphone-app" data-phone-screen>${content}</div><button class="iphone-home-indicator" type="button" data-phone-home aria-label="Voltar ao topo da prévia"></button><div class="iphone-standby" hidden><span>9:41</span><p>Seu Estúdio</p><button type="button" data-phone-wake>Toque para continuar</button></div><div class="iphone-glass" aria-hidden="true"></div></div></div><div class="device-stripe" aria-hidden="true"></div><button class="device-header iphone-island" type="button" data-phone-island aria-expanded="false" aria-label="Ver status da demonstração"><span><img src="/img/estudio-192.png?v=raposa-2" width="24" height="24" alt=""><b>Seu Estúdio<small>Prévia interativa</small></b></span></button><div class="device-sensors" aria-hidden="true"></div><div class="device-btns" aria-hidden="true"></div><button class="device-power" type="button" data-phone-power aria-label="Bloquear ou ativar tela da prévia"></button><div class="device-home" aria-hidden="true"></div></div></div><figcaption>IPHONE · PRÉVIA INTERATIVA<span>Toque, explore e role a tela</span></figcaption></figure>`;
}

function wrapElements(html,className,kind){
  const selector=new RegExp('<(div|section)\\b[^>]*class="[^"]*\\b'+className+'\\b[^"]*"[^>]*>','g');
  let match;
  while((match=selector.exec(html))){
    const start=match.index,tag=match[1];
    const tokens=new RegExp('<'+tag+'\\b[^>]*>|<\\/'+tag+'\\s*>','g');tokens.lastIndex=start;
    let depth=0,end=-1,token;
    while((token=tokens.exec(html))){depth+=token[0].startsWith('</')?-1:1;if(depth===0){end=tokens.lastIndex;break;}}
    if(end<0)throw Error('Unclosed preview '+className);
    let content=html.slice(start,end);
    if(className==='bio-mini'||className==='story-mini')content=content.replace(' aria-hidden="true"','');
    const replacement=phone(content,kind);
    html=html.slice(0,start)+replacement+html.slice(end);
    selector.lastIndex=start+replacement.length;
  }
  return html;
}

export function aplicarIphones(html){
  for(const [className,kind] of [['operation-preview','workspace'],['story-mini','story-teaser'],['bio-mini','profile'],['story-phone','story'],['profile-live-preview','profile-live'],['telegram-console','telegram'],['operation-poster','poster'],['traffic-demo','workflow']])html=wrapElements(html,className,kind);
  return html;
}
