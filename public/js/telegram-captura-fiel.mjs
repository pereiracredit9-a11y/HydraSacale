import {ehMidiaPagamento,contemPixCapturado} from './telegram-pagamento-capturado.mjs';
import {prepararCobrancas} from './telegram-cobrancas-auto.mjs';
import {precoDe,idiomaDoTexto} from './telegram-precos.mjs';
// Preserva a sequência visitada; só conecta caminhos de botões observados na gravação.
// Cada /start abre uma sessão. Sessões em idiomas/moedas diferentes (ex.: English em US$ e Europa em €)
// viram ramos de um seletor de idioma, e o vídeo de abertura que faltar no começo do histórico é completado.

const ROTULO_MOEDA={USD:'🇺🇸 English',EUR:'🇪🇺 Europa',GBP:'🇬🇧 English (UK)',BRL:'🇧🇷 Português'};
const ROTULO_IDIOMA={en:'🇺🇸 English',es:'🇪🇸 Español',pt:'🇧🇷 Português',fr:'🇫🇷 Français',it:'🇮🇹 Italiano',de:'🇩🇪 Deutsch'};
// Botão que só leva ao pagamento do bot original ("Make payment 👉", "Hacer pago", "Pagar agora").
const PEDIDO_PAGAR=/^\W*(make\s+payment|pay(\s+now)?|checkout|hacer\s+(el\s+)?pago|pagar(\s+agora|\s+ahora)?|realizar\s+pagamento|fazer\s+pagamento|payer|bezahlen)\b/i;
// Mensagem do bot: tudo que não é ação da pessoa nem marcação (ZIPs antigos usam tipo 'mensagem').
const ehBot=p=>!!p&&!['voce','clique','marca'].includes(p.tipo);
const ehStart=p=>p?.tipo==='voce'&&/^\/start(?:\s|$)/i.test(p.texto||'');
const ehMidia=p=>ehBot(p)&&!!p.tipoMidia&&!(p.botoes||[]).length;
const temPreco=p=>(p?.botoes||[]).some(b=>precoDe(b.texto));

// Divide o histórico em sessões: o que veio antes do primeiro /start (começo cortado do histórico) e cada /start.
export function sessoesDaCaptura(passos){
  const sessoes=[{start:false,passos:[]}];
  for(const p of passos||[]){if(ehStart(p)){sessoes.push({start:true,passos:[]});continue;}sessoes.at(-1).passos.push(p);}
  return sessoes.filter(s=>s.passos.some(ehBot));
}
// Moeda e idioma de uma sessão, pelos preços dos botões e pelos textos do bot.
export function variacaoDaSessao(s){
  const preco=s.passos.flatMap(p=>p.botoes||[]).map(b=>precoDe(b.texto)).find(Boolean);
  const idioma=idiomaDoTexto(s.passos.filter(ehBot).map(p=>p.texto||'').join(' '));
  return {moeda:preco?.moeda||'',idioma,chave:preco?.moeda||idioma||'padrao'};
}
const forma=passos=>passos.filter(p=>ehBot(p)&&!ehMidia(p)).map(p=>(p.botoes||[]).length).join(',');
const abertura=passos=>{const l=[];for(const p of passos){if(!ehBot(p))continue;if(!ehMidia(p))break;l.push(p);}return l;};

// Completa o vídeo/foto de abertura de uma sessão cortada usando outra sessão com a mesma estrutura.
export function completarAbertura(sessoes){
  const avisos=[];
  for(const s of sessoes){
    if(abertura(s.passos).length)continue;
    const modelo=sessoes.find(o=>o!==s&&abertura(o.passos).length&&forma(o.passos)===forma(s.passos));
    if(!modelo)continue;
    s.passos=[...abertura(modelo.passos).map(p=>({...p,pausaSegundos:0})),...s.passos];
    avisos.push('O começo de uma sessão estava sem a mídia de abertura: usei a mesma mídia do outro idioma.');
  }
  return avisos;
}

export function converterCapturaFiel(meta,{urls=new Map(),foto='',fotoUrl=''}={}){
  const nos=[{id:'inicio',tipo:'inicio',x:0,y:0}],arestas=[],avisos=[],pedidosPagar=new Map();let ultimo=nos[0],porta='',pendente=null,semArquivo=0,aviseiPix=false;
  const add=n=>{n={...n,id:'captura_'+nos.length,x:0,y:nos.length*190};if(nos.length>=600)throw Error('Esta captura ultrapassa 600 blocos. Divida em fluxos menores; nenhum passo foi descartado.');nos.push(n);arestas.push({de:ultimo.id,para:n.id,porta});ultimo=n;porta='';return n;};
  const processar=passos=>{
    let menuPreco=null;
    for(const p of passos){
      if(ehMidiaPagamento(p)||contemPixCapturado(p.texto)){if(!aviseiPix)avisos.push('QR Code/Pix do pagamento original excluído. A cobrança será gerada pelo seu gateway.');aviseiPix=true;continue;}
      if(p.tipo==='marca')continue;
      if(p.tipo==='clique'){if(pendente){const b=pendente.botoes.find(b=>b.texto===p.botao&&!b.url);if(b){ultimo=pendente;porta=b.id;pendente=null;}else avisos.push('O clique “'+p.botao+'” não corresponde a um botão capturado.');}continue;}
      if(p.tipo==='voce'){if(ehStart(p))continue;if(pendente){const b=pendente.botoes.find(b=>b.texto===p.texto&&!b.url);if(b){ultimo=pendente;porta=b.id;pendente=null;continue;}}const n=add({tipo:'resposta',texto:'',timeoutSeg:3600});porta='ok';ultimo=n;continue;}
      // "Finish the payment / Make payment 👉" do bot original: a sua cobrança do painel substitui esta mensagem.
      if(menuPreco&&(p.botoes||[]).length&&!temPreco(p)&&p.botoes.every(b=>PEDIDO_PAGAR.test(b.texto||''))){pedidosPagar.set(menuPreco.id,String(p.texto||'').slice(0,1000));menuPreco=null;continue;}
      if(pendente){if(!temPreco({botoes:pendente.botoes}))avisos.push('Botões de “'+(pendente.texto||pendente.id).slice(0,45)+'”: o caminho não foi observado; confira as ligações no canvas.');ultimo=pendente;porta='';pendente=null;}
      const pausa=Math.max(0,Math.min(2592000,Number(p.pausaSegundos)||0));if(pausa)add({tipo:'pausa',segundos:pausa});
      const arquivos=p.arquivos||[];let texto=String(p.texto||'');
      if(p.tipoMidia){if(!arquivos.length)semArquivo++;for(const nome of arquivos.length?arquivos:['']){const url=urls.get(nome)||'';if(nome&&!url)semArquivo++;add({tipo:'midia',texto:texto.slice(0,1024),midia:{tipo:/\.(jpg|jpeg|png|webp|gif)$/i.test(nome)?'foto':/\.(mp4|webm|mov)$/i.test(nome)?'video':/\.(ogg|mp3|m4a|aac)$/i.test(nome)?'audio':p.tipoMidia,url,fileId:'',origem:'',nome}});texto=texto.slice(1024);}}
      while(texto.length>4096){add({tipo:'mensagem',texto:texto.slice(0,4096)});texto=texto.slice(4096);}
      const botoes=(p.botoes||[]).map((b,i)=>({id:'botao_'+(i+1),texto:String(b.texto||'').slice(0,60),url:/^https:\/\//.test(b.url||'')?b.url:''}));
      if(botoes.length>12)throw Error('Uma etapa tem mais de 12 botões. Revise a captura antes de importar.');
      if(botoes.length){if(texto.length>1000){add({tipo:'mensagem',texto});texto='Escolha uma opção:';}const n=add({tipo:'botoes',texto:texto||'Escolha uma opção:',botoes});if(botoes.some(b=>!b.url))pendente=n;if(temPreco(p))menuPreco=n;}
      else if(texto)add({tipo:'mensagem',texto});
    }
  };

  const sessoes=sessoesDaCaptura(meta.passos);
  avisos.push(...completarAbertura(sessoes));
  // Uma sessão por idioma/moeda: a mais completa de cada uma.
  const porChave=new Map();
  for(const s of sessoes){const v=variacaoDaSessao(s),atual=porChave.get(v.chave);if(!atual||s.passos.length>=atual.s.passos.length)porChave.set(v.chave,{s,v});}
  const variantes=[...porChave.values()];
  if(variantes.length<=1)processar(variantes[0]?.s.passos||[]);
  else{
    // Mídia de abertura igual em todas: vai uma vez só, antes da escolha de idioma.
    const comum=abertura(variantes[0].s.passos).filter((m,i)=>variantes.every(x=>{const a=abertura(x.s.passos)[i];return a&&JSON.stringify(a.arquivos||[])===JSON.stringify(m.arquivos||[])&&(a.texto||'')===(m.texto||'');}));
    if(comum.length)processar(comum);
    const usados=new Set(),rotulo=v=>{let r=ROTULO_MOEDA[v.moeda]||ROTULO_IDIOMA[v.idioma]||'🌎 '+v.chave;while(usados.has(r))r+=' ';usados.add(r);return r.trim()||'Opção';};
    const seletor=add({tipo:'botoes',texto:'🌎 Choose your language · Elige tu idioma',botoes:variantes.map((x,i)=>({id:'idioma_'+(i+1),texto:rotulo(x.v).slice(0,60),url:''}))});
    for(const [i,x] of variantes.entries()){ultimo=seletor;porta='idioma_'+(i+1);pendente=null;processar(x.s.passos.slice(comum.length));}
    avisos.push('Encontrei '+variantes.length+' versões do funil ('+variantes.map(x=>[x.v.moeda,x.v.idioma].filter(Boolean).join('/')).join(', ')+'). Montei a escolha de idioma no começo; confira os nomes dos botões.');
  }
  if(semArquivo)avisos.push(semArquivo+' mídia(s) ainda sem arquivo/link. Adicione-as antes de ativar o bot.');
  if(meta.mensagensSemHorario)avisos.push(meta.mensagensSemHorario+' mensagem(ns) sem horário no histórico. Para copiar pausas precisas, grave enquanto percorre o bot.');
  if(meta.historicoLimitado)avisos.push('A leitura atingiu o limite do histórico. Confira o começo e o fim da captura.');
  const config=prepararCobrancas({versao:3,identidade:{nome:meta.bot?.nome||'',usuario:meta.bot?.usuario||'',foto,...(fotoUrl?{fotoUrl}:{}),respostaImediata:meta.respostaImediata??null},grafo:{inicio:'inicio',nos,arestas}});
  // A frase de pagamento do bot original ("Finish the payment...") vira o texto da cobrança daquele idioma.
  for(const [menu,texto] of pedidosPagar)if(texto)for(const a of config.grafo.arestas.filter(a=>a.de===menu)){const n=config.grafo.nos.find(n=>n.id===a.para&&n.tipo==='pix');if(n&&(n.moeda||!n.textoAntes))n.textoAntes=texto;}
  const pix=config.grafo.nos.filter(n=>n.tipo==='pix');
  if(pedidosPagar.size)avisos.push('O botão de pagamento do bot original foi trocado pela sua cobrança: cada plano gera o link de pagamento com o valor dele.');
  if(pix.some(n=>n.moeda))avisos.push('Cobranças em outra moeda ('+[...new Set(pix.filter(n=>n.moeda).map(n=>n.moeda))].join(', ')+') saem pela Revolut. Conecte-a em Recebimentos antes de ativar.');
  const linksSemCaminho=config.grafo.nos.filter(n=>n.tipo==='botoes').flatMap(n=>n.botoes.filter(b=>!b.url&&!config.grafo.arestas.some(a=>a.de===n.id&&a.porta===b.id)));
  if(linksSemCaminho.length)avisos.push(linksSemCaminho.length+' botão(ões) sem caminho visitado. Ligue os destinos no canvas.');
  return {nome:meta.bot?.nome||'Fluxo capturado',config,avisos,resumo:{passos:nos.length,planos:pix.length,midiasSemArquivo:semArquivo,versoes:variantes.length}};
}
