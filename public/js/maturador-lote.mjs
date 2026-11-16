// Pure helpers for the "Criar conta" list. Passwords never pass through this module's
// persisted shapes: only {email, username} items are returned for storage/autosave.
export const MAX_CONTAS=20;
const GMAIL=/^[a-z0-9.+_-]+@(?:gmail|googlemail)\.com$/;
const USUARIO=/^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/;
export const limparUsuario=s=>String(s||'').trim().replace(/^@/,'').toLowerCase();
export const canonicoGmail=email=>String(email||'').trim().toLowerCase().split('@')[0].split('+')[0].replaceAll('.','');
export function sugerirUsuario(email,usados=new Set()){
  let base=String(email||'').trim().toLowerCase().split('@')[0].split('+')[0].replace(/[^a-z0-9._]/g,'').replace(/\.{2,}/g,'.').replace(/^\.+|\.+$/g,'').slice(0,26)||'conta';
  let nome=base,n=1;while(usados.has(nome)){n++;nome=base.slice(0,26)+n;}return nome;
}
// Accepts "gmail senha", "gmail:senha", "gmail;senha", "gmail,senha", "gmail<TAB>senha" or "gmail|senha".
// The e-mail never contains whitespace or separators, so the password is everything after the first one.
export function analisarLista(texto){
  const itens=[],erros=[];let i=0;
  for(const bruta of String(texto||'').split(/\r?\n/)){
    const linha=bruta.replace(/^\s+/,'');if(!linha.trim())continue;i++;
    const m=linha.match(/^([^\s:;,|]+)\s*[:;,|\t ]\s*(\S.*?)\s*$/);
    if(!m||!GMAIL.test(m[1].toLowerCase())){erros.push('Linha '+i+': use "gmail senha" com um Gmail válido.');continue;}
    itens.push({email:m[1].toLowerCase(),senha:m[2]});
  }
  if(itens.length>MAX_CONTAS)erros.push('A lista aceita até '+MAX_CONTAS+' contas por vez.');
  return {itens:itens.slice(0,MAX_CONTAS),erros};
}
// Returns a list of human-readable problems; empty means the list can be reviewed/submitted.
export function validarLote(contas,{senhaPadrao,senhas=[]}={}){
  const erros=[];if(!Array.isArray(contas)||!contas.length)return ['Adicione ao menos uma conta.'];if(contas.length>MAX_CONTAS)erros.push('A lista aceita até '+MAX_CONTAS+' contas por vez.');
  if(typeof senhaPadrao!=='string'||senhaPadrao.length<8||senhaPadrao.length>200)erros.push('A senha padrão do Instagram deve ter de 8 a 200 caracteres.');
  const mailboxes=new Set(),usuarios=new Set();
  contas.forEach((c,i)=>{const n=i+1,email=String(c.email||'').trim().toLowerCase(),u=limparUsuario(c.username);
    if(!GMAIL.test(email))erros.push('Linha '+n+': informe um Gmail válido.');else{const k=canonicoGmail(email);if(mailboxes.has(k))erros.push('Linha '+n+': este Gmail já está na lista.');mailboxes.add(k);}
    if(!USUARIO.test(u)||u.includes('..'))erros.push('Linha '+n+': confira o @usuário do Instagram.');else{if(usuarios.has(u))erros.push('Linha '+n+': este @usuário já está na lista.');usuarios.add(u);}
    if(!senhas[i]||senhas[i].length>200)erros.push('Linha '+n+': informe a senha do Gmail.');});
  return erros;
}
// Safe-to-store view: no password, trimmed, bounded.
export function contasPublicas(contas){
  return (Array.isArray(contas)?contas:[]).slice(0,MAX_CONTAS).map(c=>({email:String(c?.email||'').trim().toLowerCase().slice(0,254),username:limparUsuario(c?.username).slice(0,30)})).filter(c=>c.email||c.username);
}
