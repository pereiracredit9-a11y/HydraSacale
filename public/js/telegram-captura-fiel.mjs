import {ehMidiaPagamento,contemPixCapturado} from './telegram-pagamento-capturado.mjs';
import {prepararCobrancas} from './telegram-cobrancas-auto.mjs';
// Preserva a sequência visitada; só conecta caminhos de botões observados na gravação.
export function converterCapturaFiel(meta,{urls=new Map(),foto='',fotoUrl=''}={}){
  const nos=[{id:'inicio',tipo:'inicio',x:0,y:0}],arestas=[],avisos=[];let ultimo=nos[0],porta='',pendente=null,semArquivo=0;
  const add=n=>{n={...n,id:'captura_'+nos.length,x:0,y:nos.length*190};if(nos.length>=600)throw Error('Esta captura ultrapassa 600 blocos. Divida em fluxos menores; nenhum passo foi descartado.');nos.push(n);arestas.push({de:ultimo.id,para:n.id,porta});ultimo=n;porta='';return n;};
  for(const p of meta.passos||[]){
    if(ehMidiaPagamento(p)||contemPixCapturado(p.texto)){avisos.push('QR Code/Pix do pagamento original excluído. A cobrança será gerada pelo seu gateway.');continue;}
    if(p.tipo==='marca')continue;
    if(p.tipo==='clique'){if(pendente){const b=pendente.botoes.find(b=>b.texto===p.botao&&!b.url);if(b){ultimo=pendente;porta=b.id;pendente=null;}else avisos.push('O clique “'+p.botao+'” não corresponde a um botão capturado.');}continue;}
    if(p.tipo==='voce'){if(/^\/start(?:\s|$)/i.test(p.texto||''))continue;if(pendente){const b=pendente.botoes.find(b=>b.texto===p.texto&&!b.url);if(b){ultimo=pendente;porta=b.id;pendente=null;continue;}}const n=add({tipo:'resposta',texto:'',timeoutSeg:3600});porta='ok';ultimo=n;continue;}
    if(pendente){avisos.push('Botões de “'+(pendente.texto||pendente.id).slice(0,45)+'”: o caminho não foi observado; confira as ligações no canvas.');ultimo=pendente;porta='';pendente=null;}
    const pausa=Math.max(0,Math.min(2592000,Number(p.pausaSegundos)||0));if(pausa)add({tipo:'pausa',segundos:pausa});
    const arquivos=p.arquivos||[];let texto=String(p.texto||'');
    if(p.tipoMidia){if(!arquivos.length)semArquivo++;for(const nome of arquivos.length?arquivos:['']){const url=urls.get(nome)||'';if(nome&&!url)semArquivo++;add({tipo:'midia',texto:texto.slice(0,1024),midia:{tipo:/\.(jpg|jpeg|png|webp|gif)$/i.test(nome)?'foto':/\.(mp4|webm|mov)$/i.test(nome)?'video':/\.(ogg|mp3|m4a|aac)$/i.test(nome)?'audio':p.tipoMidia,url,fileId:'',origem:'',nome}});texto=texto.slice(1024);}}
    while(texto.length>4096){add({tipo:'mensagem',texto:texto.slice(0,4096)});texto=texto.slice(4096);}
    const botoes=(p.botoes||[]).map((b,i)=>({id:'botao_'+(i+1),texto:String(b.texto||'').slice(0,60),url:/^https:\/\//.test(b.url||'')?b.url:''}));
    if(botoes.length>12)throw Error('Uma etapa tem mais de 12 botões. Revise a captura antes de importar.');
    if(botoes.length){if(texto.length>1000){add({tipo:'mensagem',texto});texto='Escolha uma opção:';}const n=add({tipo:'botoes',texto:texto||'Escolha uma opção:',botoes});if(botoes.some(b=>!b.url))pendente=n;}
    else if(texto)add({tipo:'mensagem',texto});
  }
  if(semArquivo)avisos.push(semArquivo+' mídia(s) ainda sem arquivo/link. Adicione-as antes de ativar o bot.');
  if(meta.mensagensSemHorario)avisos.push(meta.mensagensSemHorario+' mensagem(ns) sem horário no histórico. Para copiar pausas precisas, grave enquanto percorre o bot.');
  if(meta.historicoLimitado)avisos.push('A leitura atingiu o limite do histórico. Confira o começo e o fim da captura.');
  const config=prepararCobrancas({versao:3,identidade:{nome:meta.bot?.nome||'',usuario:meta.bot?.usuario||'',foto,...(fotoUrl?{fotoUrl}:{}),respostaImediata:meta.respostaImediata??null},grafo:{inicio:'inicio',nos,arestas}});
  const linksSemCaminho=config.grafo.nos.filter(n=>n.tipo==='botoes').flatMap(n=>n.botoes.filter(b=>!b.url&&!config.grafo.arestas.some(a=>a.de===n.id&&a.porta===b.id)));
  if(linksSemCaminho.length)avisos.push(linksSemCaminho.length+' botão(ões) sem caminho visitado. Ligue os destinos no canvas.');
  return {nome:meta.bot?.nome||'Fluxo capturado',config,avisos,resumo:{passos:nos.length,planos:config.grafo.nos.filter(n=>n.tipo==='pix').length,midiasSemArquivo:semArquivo}};
}
