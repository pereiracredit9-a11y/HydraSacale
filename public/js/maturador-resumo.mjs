import {quantidadeSirius,USOS_POR_GMAIL,limiteContas} from './sirius-lote.mjs';
// Resumo da etapa Ações e conferência antes de iniciar.
import {listaFixa as temLista,resumoCompra,precoEmail,reais,GMAIL_COMPRA,motivoSemPreco,comprasPendentes} from './maturador-hydra.mjs';
import {SIRIUS_GMAIL,cotacaoSirius,servidorSirius} from './sirius-mail.mjs';
import {contasParaEnvio} from './maturador-previa.mjs';
import {listaStories} from './maturador-padroes.mjs';
const quantidade=n=>Math.min(limiteContas(),Math.max(1,Math.trunc(Number(n))||1));

// Só entra no resumo o que vai mesmo acontecer.
export function linhasResumo(c,{foto='',story='',sorteio,precos}={}){
  const nova=c.modo==='nova',l=[],add=(nome,valor)=>{if(valor)l.push([nome,valor]);};
  if(nova)add('Contas',temLista(c)?contasParaEnvio(c,sorteio).map((x,i)=>(i+1)+'. '+(/^comprar-\d+@mail\.com$/.test(x.email)?'E-mail Sirius comprado ao iniciar':x.email)+' → @'+x.username).join('\n'):c.dominioCompra==='temp.tf'?'Temp.tf grátis · gere os endereços antes de iniciar':resumoCompra(c.quantas,c.dominioCompra,precos,servidorSirius(c)));
  if(nova&&c.dominioCompra===SIRIUS_GMAIL)add('Códigos Sirius','Solicitar novo código → continuar no Instagram → liberar e preencher automaticamente. Extras pelo preço do pedido.');
  if(!nova){add('Novo nome',String(c.nomePerfil||'').trim());add('Novo @',c.novoUsuario&&'@'+String(c.novoUsuario).replace(/^@/,''));}
  add('Foto de perfil',c.fotoFonte==='feed'?'Fotos do feed · uma por conta':foto&&'Nova foto selecionada');
  add('Biografia',c.bio&&(nova?'Adicionar apresentação':'Atualizar apresentação'));
  add('Conta profissional',c.profissional&&(c.tipo==='business'?'Comercial':'Criador de conteúdo'));
  add('Story',c.publicarStory&&(story||'Escolha o rascunho'));
  add('Direct',c.dm&&'Uma mensagem para a própria conta');
  add('Interações',c.navegar&&[c.curtir?'Até '+c.limiteCurtidas+' curtidas':'',c.salvarPosts?'Até '+c.limiteSalvos+' posts salvos':'',c.comentar?'Até '+c.limiteComentarios+' comentários':''].filter(Boolean).join(' / '));
  add('Seguir perfis',c.seguir&&String(c.perfisSeguir||'').split(/[\s,;]+/).filter(Boolean).map(p=>'@'+p.replace(/^@/,'')).join(', '));
  add('Navegação',c.navegar&&c.minutos+' min · '+(c.destino==='reels'?'Reels':'Feed')+' · intervalo de '+c.intervalo+' s');
  return l;
}
export const vResumo=(linhas,esc)=>linhas.map(([nome,valor])=>'<div><dt>'+nome+'</dt><dd style="white-space:pre-line">'+esc(valor)+'</dd></div>').join('')||'<div><dt>Nenhuma ação marcada</dt><dd></dd></div>';

// Cada item: estado "ok", "aviso" (deixa iniciar) ou "falta" (impede).
export function conferencia({conectado,config:c,foto='',financeiro,permissoes={},perfil=null}){
  const itens=[],item=(estado,texto)=>itens.push({estado,texto});
  item(conectado?'ok':'falta',conectado?'Extensão atualizada e conectada':'Conecte a extensão atualizada (botão Testar conexão)');
  if(c.modo!=='nova'){
    const certo=!!perfil&&perfil.username===String(c.username||'').trim().replace(/^@/,'').toLowerCase();
    item(certo?'ok':'falta',certo?'Instagram @'+perfil.username+' verificado':'Verifique a aba do Instagram na etapa Começar');
    return itens;
  }
  const nome=String(c.nome||'').trim();item(nome?'ok':'falta',nome?'Nome do perfil preenchido':'Preencha o nome na etapa Perfil');
  if(c.fotoFonte==='feed')item(c.fotosFeed?.length?'ok':'falta',c.fotosFeed?.length?'Fotos do feed serão alternadas por conta':'Importe um perfil com fotos do feed antes de iniciar.');else item(foto?'ok':'aviso',foto?'Foto escolhida':'Sem foto: as contas serão criadas sem foto');
  if(temLista(c)){
    for(const [prov,rotulo,re]of [['gmail','Gmail',/@(?:gmail|googlemail)\.com$/i],['outlook','Outlook',/@(?:outlook|hotmail|live|msn)\./i]]){
      if(!c.contas.some(x=>!x.pulaLogin&&re.test(x.email||'')))continue;
      item(permissoes[prov]===false?'falta':'ok',permissoes[prov]===false?'Libere o '+rotulo+' no ícone da extensão':rotulo+' liberado na extensão');
    }
    if(!comprasPendentes(c)){if(c.dominioCompra===SIRIUS_GMAIL)item('ok','Mesmo e-mail Sirius em sequência. Próximos códigos pelo preço do pedido.');return itens;}
  }
  if(c.dominioCompra==='temp.tf'){item('falta','Gere um e-mail Temp.tf antes de iniciar.');return itens;}
  if(c.dominioCompra===SIRIUS_GMAIL){
    const f=cotacaoSirius(financeiro,servidorSirius(c)),preco=precoEmail(c.dominioCompra,financeiro,servidorSirius(c)),preciso=(temLista(c)?comprasPendentes(c):Math.ceil(quantidadeSirius(c.quantas)/USOS_POR_GMAIL))*preco;
    if(f?.permitido===false)item('falta','Entre na sua conta para usar o Sirius Mail');
    else if(f?.configurado===false)item('falta','Configure a chave Sirius Mail no servidor');
    else if(f?.disponivel===false)item('falta',f.erro||'Gmail indisponível no Sirius Mail agora');
    else if(preco===null||!Number.isInteger(f?.centavos))item('aviso','Conferindo o saldo Sirius Mail…');
    else if(f.centavos<preciso)item('falta','Saldo insuficiente no Sirius Mail: precisa de '+reais(preciso)+' e há '+reais(f.centavos));
    else item('ok','Saldo Sirius Mail suficiente: '+reais(f.centavos)+' para '+reais(preciso));
    return itens;
  }
  const preco=precoEmail(c.dominioCompra,financeiro),preciso=quantidade(c.quantas)*preco;
  if(c.dominioCompra===GMAIL_COMPRA&&financeiro&&financeiro.configurado!==false&&preco===null)item('falta','Gmail indisponível agora ('+motivoSemPreco(financeiro).replace('indisponível: ','')+'): escolha mail.com ou email.com');
  else if(financeiro?.configurado===false)item('falta','O Hydra SMS ainda não está configurado');
  else if(financeiro===undefined||preco===null)item('aviso','Conferindo o saldo…');
  else if(!Number.isFinite(financeiro?.centavos))item('aviso','Não consegui conferir o saldo agora');
  else if(financeiro.centavos<preciso)item('falta','Saldo insuficiente no Hydra SMS: precisa de '+reais(preciso)+' e há '+reais(financeiro.centavos));
  else item('ok','Saldo suficiente: '+reais(financeiro.centavos)+' para '+reais(preciso));
  return itens;
}
export const impedimento=itens=>itens.find(x=>x.estado==='falta')?.texto||'';
export const vConferencia=(itens,esc)=>'<b>Antes de iniciar</b><ul>'+itens.map(x=>'<li class="'+x.estado+'"><span aria-hidden="true">'+({ok:'✓',aviso:'!',falta:'✕'})[x.estado]+'</span> '+esc(x.texto)+'</li>').join('')+'</ul>';

// O administrador paga direto na SMSBear; os demais, pelo saldo da carteira.
export async function buscarFinanceiro(api){
 const respostaSirius=await api('sirius-mail/estado').catch(e=>({permitido:true,configurado:true,disponivel:false,erro:e.status===404?'A integração Sirius Mail ainda não foi publicada no servidor.':e.message||'Não foi possível consultar o Sirius Mail. Atualize para tentar novamente.'})),sirius=typeof respostaSirius?.permitido==='boolean'?respostaSirius:null;
  try{
    const e=await api('hydrasms/estado');if(!e.configurado)return {configurado:false,...(sirius?{sirius}:{})};
    let carteira=null,falhaCarteira='';try{carteira=await api('hydrasms/carteira');}catch(erro){if(!e.admin)throw erro;falhaCarteira='não consegui consultar a carteira: '+erro.message;}
    const centavos=e.admin?(await api('hydrasms/saldo')).centavos:carteira.saldo;
    const precos=Object.fromEntries(['precoCadastro','precoCadastroGmail'].filter(k=>Number.isInteger(carteira?.[k])).map(k=>[k,carteira[k]]));
    const motivo=falhaCarteira||carteira?.motivoGmail;
    return {configurado:true,centavos,...(sirius?{sirius}:{}),...precos,...(motivo?{motivoGmail:motivo}:{})};
  }catch{return sirius?{configurado:false,sirius}:null;}
}
export const tituloStory=(c,stories)=>listaStories(stories).find(s=>s.id===c.storyId)?.titulo||'';
export const conferenciaDe=a=>conferencia({conectado:a.conectado,config:a.config,foto:a.foto,financeiro:a.financeiro,permissoes:{gmail:a.gmailPermitido,outlook:a.outlookPermitido},perfil:a.perfilVerificado});
