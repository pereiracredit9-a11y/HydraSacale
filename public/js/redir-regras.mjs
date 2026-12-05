// Redirecionador da Hydra Priv: regras usadas no servidor e no painel.
export const COR_PADRAO="#ff2e74";
export const CORES=["#ff2e74","#7464ec","#ff6a3d","#f5b342","#22c98a","#2f9bff"];
export const corValida=v=>/^#[0-9a-f]{6}$/i.test(v||"")?v.toLowerCase():COR_PADRAO;
export const slugificar=v=>String(v||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
// O endereço curto vem do nome. Um endereço colado no campo errado nunca vira slug.
export const slugDeNome=nome=>slugificar(nome).slice(0,30).replace(/-+$/,"");
export const pareceUrl=v=>/[/\\]|:|^\s*www\./i.test(String(v||""));
export const slugFeio=s=>/^(https?|tg|www)-|^t-me-|(^|-)web-telegram-org(-|$)/.test(String(s||""));
// Telegram Web (web.telegram.org/k/#@usuario) só abre para quem já está logado no navegador: vira t.me.
export function destinoTelegram(v){
  const s=String(v||"").trim(),m=/^https:\/\/web\.telegram\.org\/(?:[akz]\/)?#@([a-z][a-z0-9_]{3,31})$/i.exec(s);
  return m?"https://t.me/"+m[1]:s;
}
// Mídia enviada pelo painel: o nome é o hash do conteúdo, então o endereço nunca muda de arquivo.
export const midiaValida=(v,exts)=>new RegExp(`^/r/_m/[A-Za-z0-9-]{3,64}/[0-9a-f]{32}\\.(${exts})$`).test(v||"");
