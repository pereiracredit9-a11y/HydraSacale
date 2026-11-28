// O que a conta vai receber no envio. A prévia só promete o que o envio realmente faz.
import {baseUsuario,temLista} from './maturador-hydra.mjs';
const arroba=s=>String(s||'').trim().replace(/^@/,'').toLowerCase();
const texto=s=>String(s||'').trim();

export function previaPerfil(c,verificado){
  if(c.modo!=='nova'){
    const atual=arroba(c.username),novo=arroba(c.novoUsuario);
    return {nome:texto(c.nomePerfil)||(verificado&&arroba(verificado.username)===atual?texto(verificado.nome):''),usuario:novo||atual||'seuusuario',nota:novo&&novo!==atual?'Se este @ estiver ocupado, o envio tenta variações parecidas.':''};
  }
  const nome=texto(c.nome);
  if(temLista(c)){
    const total=c.contas.length,nota=['@ vindo da sua lista de e-mails.'];
    if(texto(c.usuarioBase))nota.push('Com lista própria, o @usuário base não é usado: troque o @ na própria lista.');
    if(total>1)nota.push('Mostrando a 1ª de '+total+' contas; todas usam o mesmo nome.');
    return {nome,usuario:arroba(c.contas[0]?.username)||'seuusuario',nota:nota.join(' ')};
  }
  const origem=c.usuarioBase||c.nome;
  if(!texto(origem))return {nome,usuario:'seuusuario',nota:''};
  const n=Math.min(5,Math.max(1,Math.trunc(Number(c.quantas))||1));
  return {nome,usuario:(baseUsuario(origem)||'conta')+'###',nota:'### são 3 números sorteados ao iniciar.'+(n>1?' São '+n+' contas com o mesmo nome e números diferentes.':'')};
}
