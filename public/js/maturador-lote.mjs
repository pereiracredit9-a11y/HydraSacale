import {limiteContas} from './sirius-lote.mjs';
// Pure helpers for the "Criar conta" list. Passwords never pass through this module's
// persisted shapes: only {email, username} items are returned for storage/autosave.
import {emailHydra} from './maturador-hydra.mjs';
export const MAX_CONTAS=50;
const GMAIL=/^[a-z0-9.+_-]+@(?:gmail|googlemail)\.com$/;
const OUTLOOK=/^[a-z0-9.+_-]+@(?:(?:outlook|hotmail)\.com(?:\.br)?|live\.com|msn\.com)$/;
// Número comprado no SMS Bear: 55 + DDD + número, só dígitos.
const NUMERO_SMS=/^55\d{10,11}$/;
export const numeroSms=valor=>{const digitos=String(valor??'').replace(/\D/g,'');return NUMERO_SMS.test(digitos)?digitos:'';};
export const provedorEmail=email=>numeroSms(email)?'sms':GMAIL.test(String(email||'').trim().toLowerCase())?'gmail':OUTLOOK.test(String(email||'').trim().toLowerCase())?'outlook':emailHydra(email)?'hydra':null;
const USUARIO=/^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/;
export const limparUsuario=s=>String(s||'').trim().replace(/^@/,'').toLowerCase();
export const canonicoGmail=email=>String(email||'').trim().toLowerCase().split('@')[0].split('+')[0].replaceAll('.','');
export const canonicoEmail=email=>{email=String(email||'').trim().toLowerCase();const numero=numeroSms(email);if(numero)return 'sms:'+numero;return provedorEmail(email)==='gmail'?'gmail:'+canonicoGmail(email):email.split('@')[0].split('+')[0]+'@'+email.split('@')[1];};
export function sugerirUsuario(email,usados=new Set()){
  let base=String(email||'').trim().toLowerCase().split('@')[0].split('+')[0].replace(/[^a-z0-9._]/g,'').replace(/\.{2,}/g,'.').replace(/^\.+|\.+$/g,'').slice(0,26)||'conta';
  let nome=base,n=1;while(usados.has(nome)){n++;nome=base.slice(0,26)+n;}return nome;
}
// Bulk import: accepts messy pasted text and organizes it. Per account it understands
// "gmail senha", "gmail:senha", "gmail;senha;@usuario", tab-separated spreadsheet columns,
// "Email: x" / "Senha: y" on separate lines and labelled forms. The e-mail never contains
// whitespace or separators, so the password is everything left after the e-mail, optional
// @usuario token and labels are removed. Returns {itens,erros,ignoradas}.
const EMAIL=/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const ROTULO=/(?:^|(?<=[\s:;,|\t=-]))(?:senha(?:\s+do\s+(?:gmail|outlook|hotmail|e-?mail))?|password|pass|pwd|e-?mail|gmail|outlook|hotmail|login)\s*[:=-]\s*/gi;
const SEP=/^[\s:;,|\t=>-]+|[\s:;,|\t]+$/g;
const TOKEN_USUARIO=/(?:^|[\s,;|\t])@([A-Za-z0-9._]{1,30})(?=$|[\s,;|\t])/;
function extrair(restante){
  let texto=restante.replace(ROTULO,' ');let username='';
  const u=texto.match(TOKEN_USUARIO);
  if(u){const sem=(texto.slice(0,u.index)+' '+texto.slice(u.index+u[0].length)).replace(SEP,'');if(sem){username=u[1].toLowerCase();texto=sem;}}
  return {senha:texto.replace(SEP,''),username};
}
export function analisarLista(texto){
  const itens=[],erros=[];let ignoradas=0,n=0,pendente=null;
  const fechar=()=>{
    if(!pendente)return;const {email,senha,username,linha}=pendente;pendente=null;
    if(!provedorEmail(email)){erros.push('Linha '+linha+': use Gmail ou Outlook/Hotmail ('+email+').');return;}
    if(!senha){erros.push('Linha '+linha+': falta a senha de '+email+'.');return;}
    itens.push({email,senha,...(username?{username}:{})});
  };
  for(const bruta of String(texto||'').split(/\r?\n/)){
    const linha=bruta.trim();if(!linha)continue;n++;
    const m=linha.match(EMAIL);
    if(m){
      fechar();const {senha,username}=extrair(linha.slice(0,m.index)+' '+linha.slice(m.index+m[0].length));
      pendente={email:m[0].toLowerCase(),senha,username,linha:n};
    }else if(pendente&&!pendente.senha){
      // "Email: x" followed by "Senha: y" on the next line.
      const {senha,username}=extrair(linha);if(senha){pendente.senha=senha;if(username&&!pendente.username)pendente.username=username;}else ignoradas++;
    }else if(pendente&&!pendente.username&&/^@[A-Za-z0-9._]{1,30}$/.test(linha)){pendente.username=linha.slice(1).toLowerCase();}
    else ignoradas++;
  }
  fechar();
  const max=Math.min(MAX_CONTAS,limiteContas());if(itens.length>max)erros.push('A lista aceita até '+max+' contas por vez.');
  return {itens:itens.slice(0,max),erros,ignoradas};
}// Returns a list of human-readable problems; empty means the list can be reviewed/submitted.
export function validarLote(contas,{senhaPadrao,senhas=[]}={}){
  const erros=[];if(!Array.isArray(contas)||!contas.length)return ['Adicione ao menos uma conta.'];if(contas.length>MAX_CONTAS)erros.push('A lista aceita até '+MAX_CONTAS+' contas por vez.');else if(contas.length>limiteContas())erros.push('Lotes acima de '+limiteContas()+' contas precisam da versão nova do Companion. Atualize a extensão ou divida o lote.');
  if(typeof senhaPadrao!=='string'||senhaPadrao.length<8||senhaPadrao.length>200)erros.push('A senha padrão do Instagram deve ter de 8 a 200 caracteres.');
  const mailboxes=new Map(),usuarios=new Set();
  contas.forEach((c,i)=>{const n=i+1,email=String(c.email||'').trim().toLowerCase(),u=limparUsuario(c.username);
    if(!provedorEmail(email))erros.push('Linha '+n+': informe um Gmail ou Outlook/Hotmail válido.');else{const k=canonicoEmail(email);const total=(mailboxes.get(k)||0)+1;mailboxes.set(k,total);if(total>5)erros.push('Linha '+n+': cada e-mail aceita até 5 contas nesta fila.');}
    if(!USUARIO.test(u)||u.includes('..'))erros.push('Linha '+n+': confira o @usuário do Instagram.');else{if(usuarios.has(u))erros.push('Linha '+n+': este @usuário já está na lista.');usuarios.add(u);}
    if(!c.pulaLogin&&!emailHydra(email)&&(!senhas[i]||senhas[i].length>200))erros.push('Linha '+n+': informe a senha do e-mail, ou marque "já conectado".');
    else if(senhas[i]&&senhas[i].length>200)erros.push('Linha '+n+': senha do e-mail muito longa.');});
  return erros;
}
// Safe-to-store view: no password, trimmed, bounded.
export function contasPublicas(contas){
  return (Array.isArray(contas)?contas:[]).slice(0,MAX_CONTAS).map(c=>({email:String(c?.email||'').trim().toLowerCase().slice(0,254),username:limparUsuario(c?.username).slice(0,30),...(c?.pulaLogin?{pulaLogin:true}:{}),...(c?.hydra?{hydra:true}:{}),...(c?.tempTf===true?{tempTf:true}:{})})).filter(c=>c.email||c.username);
}
// @usuário automático: base do e-mail + 2 números + 1 letra (ex.: richard67smith42k). Nunca repete um já usado.
export function usuarioAutomatico(email,usados=new Set(),rnd=Math.random){
  const base=String(email||'').trim().toLowerCase().split('@')[0].split('+')[0].replace(/[^a-z0-9._]/g,'').replace(/\.{2,}/g,'.').replace(/^\.+|\.+$/g,'').slice(0,22)||'conta';
  const letras='abcdefghjkmnpqrstuvwxyz';
  for(let t=0;t<60;t++){const nome=base+Math.floor(rnd()*90+10)+letras[Math.floor(rnd()*letras.length)];if(!usados.has(nome))return nome;}
  return sugerirUsuario(email,usados);
}
