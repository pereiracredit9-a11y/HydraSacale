// Resumo da etapa Ações e conferência antes de iniciar.
import {temLista,resumoCompra} from './maturador-hydra.mjs';
import {listaStories} from './maturador-padroes.mjs';
const reais=c=>'R$ '+(c/100).toFixed(2).replace('.',',');
const quantidade=n=>Math.min(5,Math.max(1,Math.trunc(Number(n))||1));

// Só entra no resumo o que vai mesmo acontecer.
export function linhasResumo(c,{foto='',story=''}={}){
  const nova=c.modo==='nova',l=[],add=(nome,valor)=>{if(valor)l.push([nome,valor]);};
  if(nova)add('Contas',temLista(c)?c.contas.map((x,i)=>(i+1)+'. '+x.email+' → @'+x.username).join('\n'):resumoCompra(c.quantas));
  if(nova&&temLista(c)&&c.conectarZernio)add('Duplas Zernio',c.contas.filter((_,i)=>i%2===0).map((x,g)=>x.email+' → '+c.contas.slice(g*2,g*2+2).map(y=>'@'+y.username).join(' + ')+' · 1 chave').join(' / '));
  if(!nova){add('Novo nome',String(c.nomePerfil||'').trim());add('Novo @',c.novoUsuario&&'@'+String(c.novoUsuario).replace(/^@/,''));}
  add('Foto de perfil',foto&&'Nova foto selecionada');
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
  item(foto?'ok':'aviso',foto?'Foto escolhida':'Sem foto: as contas serão criadas sem foto');
  if(temLista(c)){
    for(const [prov,rotulo,re]of [['gmail','Gmail',/@(?:gmail|googlemail)\.com$/i],['outlook','Outlook',/@(?:outlook|hotmail|live|msn)\./i]]){
      if(!c.contas.some(x=>!x.pulaLogin&&re.test(x.email||'')))continue;
      item(permissoes[prov]===false?'falta':'ok',permissoes[prov]===false?'Libere o '+rotulo+' no ícone da extensão':rotulo+' liberado na extensão');
    }
    return itens;
  }
  const preciso=quantidade(c.quantas)*50;
  if(financeiro?.configurado===false)item('falta','O Hydra SMS ainda não está configurado');
  else if(financeiro===undefined)item('aviso','Conferindo o saldo…');
  else if(!Number.isFinite(financeiro?.centavos))item('aviso','Não consegui conferir o saldo agora');
  else if(financeiro.centavos<preciso)item('falta','Saldo insuficiente no Hydra SMS: precisa de '+reais(preciso)+' e há '+reais(financeiro.centavos));
  else item('ok','Saldo suficiente: '+reais(financeiro.centavos)+' para '+reais(preciso));
  return itens;
}
export const impedimento=itens=>itens.find(x=>x.estado==='falta')?.texto||'';
export const vConferencia=(itens,esc)=>'<b>Antes de iniciar</b><ul>'+itens.map(x=>'<li class="'+x.estado+'"><span aria-hidden="true">'+({ok:'✓',aviso:'!',falta:'✕'})[x.estado]+'</span> '+esc(x.texto)+'</li>').join('')+'</ul>';

// O administrador paga direto na SMSBear; os demais, pelo saldo da carteira.
export async function buscarFinanceiro(api){
  try{
    const e=await api('hydrasms/estado');if(!e.configurado)return {configurado:false};
    const centavos=e.admin?(await api('hydrasms/saldo')).centavos:(await api('hydrasms/carteira')).saldo;
    return {configurado:true,centavos};
  }catch{return null;}
}
export const tituloStory=(c,stories)=>listaStories(stories).find(s=>s.id===c.storyId)?.titulo||'';
export const conferenciaDe=a=>conferencia({conectado:a.conectado,config:a.config,foto:a.foto,financeiro:a.financeiro,permissoes:{gmail:a.gmailPermitido,outlook:a.outlookPermitido},perfil:a.perfilVerificado});
