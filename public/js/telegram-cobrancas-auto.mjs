import {prepararRemarketingCapturado} from './telegram-remarketing-auto.mjs';
import {removerPagamentosCapturados} from './telegram-pagamento-capturado.mjs';
import {centavosDe,diasDe} from './telegram-importar.mjs';
import {precoDe,nomeSemPreco,idiomaDoTexto} from './telegram-precos.mjs';
import {localeDe} from './telegram-idiomas.mjs';

// Acrescenta cobranças somente a grafos capturados que ainda não têm Pix.
// Não altera um funil de pagamento já configurado nem inventa preço ausente.
export function prepararCobrancas(config){
  config=removerPagamentosCapturados(config);
  const g=config?.grafo;
  if(config?.versao!==3||!Array.isArray(g?.nos)||!Array.isArray(g.arestas)||g.nos.some(n=>n?.tipo==='pix'))return prepararRemarketingCapturado(config);
  const ofertas=g.nos.filter(n=>n?.tipo==='botoes'&&Array.isArray(n.botoes)).flatMap(n=>n.botoes.filter(b=>b&&typeof b==='object').slice(0,12).map(b=>{const p=precoDe(b.texto)||{centavos:centavosDe(b.texto),moeda:'BRL'};return {n,b,centavos:p.centavos,moeda:p.moeda};})).filter(o=>o.centavos>=100&&o.centavos<=10000000&&!/pack|doaç|doac|sorteio/i.test(o.b.texto));
  if(!ofertas.length)return config;
  if(g.nos.length+ofertas.length+1>600)throw Error('O fluxo não tem espaço para montar as cobranças. Divida a captura em fluxos menores.');
  const c=JSON.parse(JSON.stringify(config)),gr=c.grafo,ids=new Set(gr.nos.map(n=>n.id));
  const idLivre=prefix=>{let i=1,id=prefix;while(ids.has(id))id=prefix+'_'+i++;ids.add(id);return id;};
  let entrega=gr.nos.find(n=>n.tipo==='entrega');
  if(!entrega){entrega={id:idLivre('auto_entrega'),tipo:'entrega',texto:'Pagamento confirmado! Seu acesso está liberado. Toque abaixo para entrar no grupo VIP.',botao:'Entrar no grupo VIP',x:640,y:0};gr.nos.push(entrega);}
  for(const [i,{n,b,centavos,moeda}]of ofertas.entries()){
    const menu=gr.nos.find(x=>x.id===n.id),botao=menu.botoes.find(x=>x.id===b.id),id=idLivre('auto_pix_'+(i+1));
    // Links de checkout capturados passam a gerar Pix no gateway do dono deste fluxo.
    botao.url='';
    gr.arestas=gr.arestas.filter(a=>!(a.de===n.id&&a.porta===b.id));
    // Fora do real: a cobrança guarda moeda e idioma do ramo e o bot envia o link de pagamento com esse valor.
    const fora=!!moeda&&moeda!==localeDe(config).moeda,idioma=fora&&moeda!=='BRL'?(idiomaDoTexto(n.texto+' '+n.botoes.map(x=>x.texto).join(' '))||(moeda==='EUR'?'es':'en')):'';
    const emReais=(fora?moeda:localeDe(config).moeda)==='BRL';
    gr.nos.push({id,tipo:'pix',nome:nomeSemPreco(b.texto).slice(0,80)||'Acesso VIP',centavos,dias:/di[aá]rio/i.test(b.texto)?1:diasDe(b.texto),textoAntes:emReais?'Confira o plano escolhido e pague o Pix abaixo. O acesso será liberado após a confirmação do pagamento.':'',naoPagoSeg:0,x:320,y:i*200,...(fora?{moeda,...(idioma&&idioma!=='pt'?{idioma}:{})}:{})});
    gr.arestas.push({de:n.id,porta:b.id,para:id},{de:id,porta:'pago',para:entrega.id});
  }
  return prepararRemarketingCapturado(c);
}

export const cobrancasDoFluxo=c=>c?.versao===3?(c.grafo?.nos||[]).filter(n=>n.tipo==='pix'):(c?.oferta?.planos||[]).map(p=>({...p,tipo:'pix'}));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reais=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function vCobrancasProntas(c,gateways=[]){
 const lista=cobrancasDoFluxo(c);if(!lista.length)return '<p class="tg-pend">Nenhum preço de plano identificado. Informe os valores em Planos ou adicione uma cobrança Pix no roteiro.</p>';
 const escolhido=gateways.find(g=>g.id===c.pagamento?.integracaoId)||(!c.pagamento?.integracaoId&&gateways.length===1?gateways[0]:null);
 return '<section class="tg-cobrancas-prontas"><header><span class="tgs-eyebrow">COBRANÇAS DO FUNIL</span><h3>'+lista.length+' cobrança(s) preparada(s)</h3><p>Escolha do plano → Pix → confirmação do pagamento → acesso. O Pix real é gerado quando o cliente escolhe o plano.</p></header><div class="tg-cobrancas-grid">'+lista.map(n=>'<article><span>PIX</span><b>'+esc(n.nome)+'</b><strong>'+reais(n.centavos)+'</strong><small>'+(n.dias===0?'Acesso vitalício':n.dias+' dia(s) de acesso')+'</small><button class="btn sm" data-tg="previacobranca" data-id="'+esc(n.id)+'">Ver prévia da cobrança</button></article>').join('')+'</div><p class="tg-ajuda">'+(escolhido?'Recebimento: '+esc(escolhido.nome)+'.':gateways.length?'Escolha em Recebimentos o gateway que receberá os pagamentos.':'Conecte um gateway em Integrações para receber os pagamentos.')+'</p><button class="btn" data-tg="secao" data-s="recebimentos">Configurar recebimentos</button></section>';
}
