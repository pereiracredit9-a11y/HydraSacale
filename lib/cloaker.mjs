// Cloaker do redirecionador: quem chega de verdade vê o destino; robôs de análise
// (Instagram/Meta, buscadores, antivírus, prefetch) recebem uma página neutra.
// A decisão é sempre local e determinística; nada é lido do endereço (?url= etc.).
import {createHmac,createHash,randomBytes,timingSafeEqual} from "node:crypto";

// Assinatura do token de navegador. Em várias instâncias, o segredo precisa ser o mesmo;
// ESTUDIO_CLOAKER_SEGREDO manda, e sem ele usa uma chave estável que já existe na produção.
const semente = process.env.ESTUDIO_CLOAKER_SEGREDO || process.env.ESTUDIO_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const SEGREDO = semente ? createHash("sha256").update("cloaker|" + semente).digest("hex") : randomBytes(32).toString("hex");
export const COOKIE = "hdcl";
export const TTL_MS=30*60*1000;

// Sinais de robô no user-agent. "Instagram <versão>" do navegador interno NÃO entra aqui:
// quem decide de fato é o token — o robô não executa JavaScript e nunca recebe o cookie.
export const UA_ROBO=/(facebookexternalhit|facebookcatalog|meta-externalagent|meta-externalfetcher|facebot|like facebookexternalhit|instagrambot|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|bytespider|googlebot|google-inspectiontool|adsbot-google|mediapartners-google|bingbot|bingpreview|adidxbot|msnbot|yandex(bot|images)?|baiduspider|duckduckbot|applebot|twitterbot|linkedinbot|telegrambot|slackbot|discordbot|pinterestbot|whatsapp\/|curl\/|wget\/|python-requests|python-urllib|go-http-client|node-fetch|axios\/|okhttp|java\/|libwww-perl|headlesschrome|phantomjs|puppeteer|playwright|selenium|pagespeed|lighthouse|urlscan|censys|shodan|exabot|ia_archiver|archive\.org_bot|spider|crawler)|\bscan\b/i;

// Faixas conhecidas de quem rastreia links. Não são faixas de usuários domésticos.
const FAIXAS={
  meta:["57.141.0.0/16","66.220.144.0/20","69.63.176.0/20","69.171.224.0/19","74.119.76.0/22","173.252.64.0/18","204.15.20.0/22","31.13.24.0/21","31.13.64.0/18","157.240.0.0/16","163.70.128.0/17","179.60.192.0/22"],
  google:["66.249.64.0/19","64.233.160.0/19","72.14.192.0/18","209.85.128.0/17","216.239.32.0/19"],
  bing:["40.77.167.0/24","157.55.39.0/24","207.46.13.0/24","13.66.139.0/24","13.66.144.0/24","52.167.144.0/24","40.77.188.0/22","65.55.210.0/24","199.30.24.0/23","20.15.133.160/27"],
  apple:["17.0.0.0/8"],
  telegram:["91.108.0.0/16","149.154.160.0/20"],
  yandex:["5.255.250.0/23","37.9.64.0/22","77.88.0.0/18","95.108.128.0/17","100.43.64.0/18","178.154.128.0/17"],
};
const REDES=Object.entries(FAIXAS).flatMap(([rede,lista])=>lista.map(cidr=>[rede,cidr]));

export function ipv4(texto){
  const m=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(texto||"").trim());
  if(!m)return null;
  const partes=m.slice(1).map(Number);
  return partes.every(n=>n>=0&&n<=255)?partes:null;
}
function emCidr(partes,[base,bloco]){
  const alvo=ipv4(base);if(!alvo)return false;
  const n=Number(bloco),a=((partes[0]<<24)>>>0)+(partes[1]<<16)+(partes[2]<<8)+partes[3];
  const b=((alvo[0]<<24)>>>0)+(alvo[1]<<16)+(alvo[2]<<8)+alvo[3];
  if(!(n>=0&&n<=32))return false;
  const mascara=n===0?0:(0xffffffff<<(32-n))>>>0;
  return (a&mascara)===(b&mascara);
}
export function redeDoIp(ip){
  const partes=ipv4(ip);if(!partes)return null;
  for(const [rede,cidr] of REDES)if(emCidr(partes,cidr.split("/")))return rede;
  return null;
}
export function redeDoUa(ua){
  const s=String(ua||"");
  if(/facebookexternalhit|meta-external|facebot|instagrambot/i.test(s))return "meta";
  if(/googlebot|google-inspectiontool|adsbot-google/i.test(s))return "google";
  if(/bingbot|bingpreview|adidxbot|msnbot/i.test(s))return "bing";
  if(/applebot/i.test(s))return "apple";
  if(/telegrambot/i.test(s))return "telegram";
  if(/yandex/i.test(s))return "yandex";
  return null;
}

// "bot" = recebe a página neutra. O resto recebe a verificação (que também não
// mostra o destino) e só chega na página real com o cookie assinado.
// Além do user-agent e da faixa de IP, confere o que todo navegador manda e robô
// de link não manda: método, Accept de navegação, Accept-Language, compressão e
// os cabeçalhos Sec-Fetch de uma navegação de verdade.
export function classificar({ua="",cabecalhos={},ip="",metodo="GET"}={}){
  const cab=cabecalhos||{},agente=String(ua||cab["user-agent"]||cab["User-Agent"]||"");
  const cabecalho=nome=>String(cab[nome]??cab[nome.toLowerCase()]??cab[nome.toUpperCase()]??"");
  if(!agente)return {bot:true,motivo:"sem user-agent",rede:null};
  const verbo=String(metodo||"GET").toUpperCase();
  if(!["GET","HEAD"].includes(verbo))return {bot:true,motivo:"método "+verbo,rede:null};
  const meta=UA_ROBO.exec(agente);
  if(meta)return {bot:true,motivo:`user-agent de robô (${meta[1]})`,rede:redeDoUa(agente)};
  const rede=redeDoIp(ip);
  if(rede)return {bot:true,motivo:`endereço de ${rede}`,rede};
  // Navegador de verdade pede página com idioma, HTML e compressão. Curl, wget,
  // scrapers e "browsers" de biblioteca mandam */* ou nada.
  const idioma=cabecalho("accept-language"),aceita=cabecalho("accept"),codifica=cabecalho("accept-encoding");
  if(!idioma)return {bot:true,motivo:"sem accept-language",rede:null};
  if(!/text\/html/i.test(aceita))return {bot:true,motivo:"accept sem html",rede:null};
  if(!/gzip|br|deflate|zstd/i.test(codifica))return {bot:true,motivo:"sem accept-encoding",rede:null};
  // Sec-Fetch: navegação de verdade é modo "navigate" e destino "document".
  // Se o cabeçalho veio, ele precisa bater; robô de prévia manda fetch/cors/empty.
  const modo=cabecalho("sec-fetch-mode"),destino=cabecalho("sec-fetch-dest");
  if(modo&&!/^navigate$/i.test(modo))return {bot:true,motivo:"sec-fetch-mode "+modo,rede:null};
  if(destino&&!/^(document|iframe|frame|empty)$/i.test(destino))return {bot:true,motivo:"sec-fetch-dest "+destino,rede:null};
  // Chrome/Edge no https sempre manda os client hints. Um UA de Chrome sem
  // sec-ch-ua é UA copiado à mão por robô. Navegador dentro de app (Instagram,
  // Facebook, WhatsApp, WebView) é a exceção: o app remove o cabeçalho.
  const integrado=/Instagram|FBAN|FBAV|FB_IAB|; wv\)|MicroMessenger|Snapchat|Line\//i.test(agente);
  const https=/https/i.test(cabecalho("x-forwarded-proto"));
  if(https&&!integrado&&/Chrome\/\d|Edg\/\d/.test(agente)&&!/CriOS|FxiOS|OPR\//.test(agente)&&!cabecalho("sec-ch-ua"))return {bot:true,motivo:"Chrome sem client hints",rede:null};
  const proposito=cabecalho("purpose")||cabecalho("x-purpose")||cabecalho("sec-purpose");
  if(/prefetch|preview|prerender/.test(proposito))return {bot:true,motivo:"pré-busca",rede:null};
  return {bot:false,motivo:"navegador",rede:null};
}

// Marca da entrada: prende o cookie à família do navegador, à rede /24 e aos sinais
// que o JavaScript da verificação mediu. Cookie copiado para outro IP, outro
// navegador ou outra execução não vale.
const emBase64url=texto=>Buffer.from(String(texto),"utf8").toString("base64url");
export function sinaisDeEntrada(bruto,{ua=""}={}){
  const texto=String(bruto||"").trim().slice(0,240);
  if(!texto)return {valido:false,texto:"",medida:null};
  let dados;
  try{dados=JSON.parse(Buffer.from(texto,"base64url").toString("utf8"));}catch{return {valido:false,texto:"",medida:null};}
  if(!dados||typeof dados!=="object")return {valido:false,texto:"",medida:null};
  const medida={webdriver:dados.w===1||dados.w===true,idiomas:Math.max(0,Math.min(40,Number(dados.l)||0)),plugins:Math.max(0,Math.min(60,Number(dados.p)||0)),nucleos:Math.max(0,Math.min(256,Number(dados.h)||0)),ms:Math.max(0,Math.min(600000,Number(dados.m)||0))};
  // Celular não lista plugins; o resto precisa ter. Sinais que nenhum navegador de verdade contradiz.
  const movel=/Mobi|iPhone|iPad|Android/i.test(String(ua||""));
  const valido=!medida.webdriver&&medida.idiomas>=1&&(medida.plugins>=1||movel)&&medida.nucleos>=1&&medida.ms>=350;
  return {valido,texto:valido?`${medida.idiomas}.${medida.plugins}.${medida.nucleos}.${Math.floor(medida.ms/100)}`:"",medida};
}
export function marcaDeEntrada({ua="",ip="",sinais=""}={}){
  const familia=String(ua).match(/(Edg|OPR|CriOS|FxiOS|Firefox|Chrome|Safari)\/?(\d+)/i)||[];
  const classe=(familia[1]||"?").toLowerCase()+"/"+String(familia[2]||"").slice(0,2);
  const partes=ipv4(ip);
  const rede=partes?`${partes[0]}.${partes[1]}.${partes[2]}`:String(ip||"?").slice(0,40);
  return createHash("sha256").update(`${classe}|${rede}|${String(sinais||"").slice(0,120)}`).digest("base64url").slice(0,22);
}

export function criarToken(pagina,link,{agora=Date.now(),ttlMs=TTL_MS,chave=SEGREDO,ua="",ip="",sinais=""}={}){
  const exp=agora+Math.max(60_000,Number(ttlMs)||TTL_MS);
  // O token carrega o resumo dos sinais medidos e é assinado junto com a marca da
  // entrada (navegador + rede): o mesmo cookie não serve em outro IP.
  const sig=createHash("sha256").update(String(sinais||"")).digest("base64url").slice(0,16);
  const assinatura=createHmac("sha256",chave).update(`${pagina}|${link}|${exp}|${marcaDeEntrada({ua,ip,sinais:sig})}`).digest("base64url");
  return `${exp}.${sig}.${assinatura}`;
}
export function tokenValido(pagina,link,token,{agora=Date.now(),chave=SEGREDO,ua="",ip=""}={}){
  const [exp,sig,assinatura]=String(token||"").split(".");
  if(!exp||!sig||!assinatura||!/^\d{6,20}$/.test(exp))return false;
  if(Number(exp)<agora)return false;
  const esperado=createHmac("sha256",chave).update(`${pagina}|${link}|${exp}|${marcaDeEntrada({ua,ip,sinais:sig})}`).digest("base64url");
  const a=Buffer.from(assinatura),b=Buffer.from(esperado);
  return a.length===b.length&&timingSafeEqual(a,b);
}
export function lerCookies(cabecalhos={}){
  const bruto=String(cabecalhos.cookie||cabecalhos.Cookie||"");
  const saida={};
  for(const parte of bruto.split(";")){
    const i=parte.indexOf("=");if(i<0)continue;
    saida[parte.slice(0,i).trim()]=decodeURIComponent(parte.slice(i+1).trim());
  }
  return saida;
}
// Cookie de navegador: caminho fechado no próprio link, curto e HttpOnly.
export function cookieToken(pagina,link,{token,seguro=false,ttlMs=TTL_MS}={}){
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/r/${pagina}/${link}; Max-Age=${Math.round(ttlMs/1000)}; HttpOnly; SameSite=Lax${seguro?"; Secure":""}`;
}

const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

// Página neutra: 200, aparência de site em manutenção, sem destino nem marca de oferta.
export function paginaSegura({marca="",titulo="",texto=""}={}){
  const h1=esc(titulo||"Conteúdo em atualização");
  const p=esc(texto||"Estamos ajustando esta página. Volte em alguns instantes.");
  const m=esc(marca);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><title>${h1}</title><style>html,body{height:100%;margin:0}body{display:grid;place-items:center;background:#f6f7f9;color:#1f2430;font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}.cx{max-width:420px;padding:40px 28px;text-align:center}.dot{width:44px;height:44px;border-radius:50%;background:#e7eaf0;margin:0 auto 20px}h1{font-size:22px;margin:0 0 10px}p{margin:0;color:#5a6474}small{display:block;margin-top:26px;color:#9aa3b2;font-size:12px}</style></head><body><main class="cx"><div class="dot"></div><h1>${h1}</h1><p>${p}</p>${m?`<small>${m}</small>`:""}</main></body></html>`;
}

// Ponte de verificação: sem destino, sem oferta. Só devolve o cookie assinado e recarrega.
// Antes de pedir o cookie, mede o navegador (idiomas, plugins, núcleos, webdriver) e o
// tempo na página; o servidor prende o cookie a essa medição.
export function paginaVerificacao({pagina,link}){
  const alvo=`/r/_c/${pagina}/${link}`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><title>Verificando…</title><style>html,body{height:100%;margin:0}body{display:grid;place-items:center;background:#0f1115;color:#cfd6e4;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}.cx{text-align:center;padding:32px}.ring{width:34px;height:34px;margin:0 auto 16px;border:3px solid #2a3040;border-top-color:#7c8cff;border-radius:50%;animation:g .8s linear infinite}@keyframes g{to{transform:rotate(360deg)}}.cx a{display:inline-block;margin-top:14px;color:#7c8cff}</style></head><body><main class="cx"><div class="ring" aria-hidden="true"></div><p>Verificando o acesso…</p><noscript><p>Ative o JavaScript para continuar.</p></noscript></main><script>(function(){
  var alvo=${JSON.stringify(alvo)},t0=Date.now(),n=0,pedidos=0;
  var cx=document.querySelector(".cx"),p=cx&&cx.querySelector("p");
  // Se a verificação voltar à mesma tela várias vezes (cookie recusado), para de recarregar
  // sozinho e deixa um botão — nada de "Verificando o acesso…" para sempre.
  var bk="hydra-vrf:"+alvo,agora=Date.now(),voltas=0;
  try{var reg=JSON.parse(sessionStorage.getItem(bk)||"null");if(reg&&agora-reg.t<60000)voltas=reg.n||0;sessionStorage.setItem(bk,JSON.stringify({t:reg&&agora-reg.t<60000?reg.t:agora,n:voltas+1}))}catch(e){}
  if(voltas>=3){if(p)p.textContent="A verificação não concluiu. Toque em continuar.";var va=document.createElement("a");va.href=location.pathname+location.search;va.textContent="Continuar";va.onclick=function(){try{sessionStorage.removeItem(bk)}catch(e){}};if(cx&&!cx.querySelector("a"))cx.appendChild(va);return}
  function sinais(){
    var i=0;try{i=(navigator.languages||[]).length}catch(e){}
    var plugins=0;try{plugins=navigator.plugins?navigator.plugins.length:0}catch(e){}
    var nucleos=0;try{nucleos=navigator.hardwareConcurrency||0}catch(e){}
    return btoa(JSON.stringify({w:navigator.webdriver===true?1:0,l:i,p:plugins,h:nucleos,m:Date.now()-t0}));
  }
  function ir(){location.replace(location.pathname+location.search)}
  function falhar(){if(++n>4){if(p)p.textContent="A verificação demorou. Toque para continuar.";var a=document.createElement("a");a.href=location.pathname+location.search;a.textContent="Continuar";if(cx&&!cx.querySelector("a"))cx.appendChild(a);return}setTimeout(tentar,700)}
  function tentar(){
    if(Date.now()-t0<420)return setTimeout(tentar,160);
    fetch(alvo+"?s="+encodeURIComponent(sinais()),{credentials:"same-origin",cache:"no-store"}).then(function(r){r.ok?ir():falhar()},falhar);
  }
  tentar();
})();</script></body></html>`;
}

export const CSP_VERIFICACAO="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'";

// Só guarda o que o dono configurou; o resto volta ao padrão do sistema.
export function normalizarCloaker(v){
  if(!v||typeof v!=="object")return undefined;
  const limpo=s=>String(s??"").trim().slice(0,280);
  const r={ativo:v.ativo===true,titulo:limpo(v.titulo).slice(0,70),texto:limpo(v.texto),marca:limpo(v.marca).slice(0,40)};
  if(!r.ativo&&!r.titulo&&!r.texto&&!r.marca)return undefined;
  return r;
}
