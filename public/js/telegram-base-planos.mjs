export const planosPadrao=()=>[{nome:'Semanal',centavos:1990,dias:7},{nome:'Mensal',centavos:4990,dias:30},{nome:'Vitalício',centavos:9990,dias:0}];
export function valorComDesconto(centavos,percentual){const v=Number(centavos),p=Number(percentual);if(!Number.isInteger(v)||v<100||v>10000000||!Number.isFinite(p)||p<0||p>90)throw Error('Use valores a partir de R$ 1 e desconto entre 0% e 90%.');return Math.max(100,Math.round(v*(100-p)/100));}
export function criarBaseTresPlanos({planos=planosPadrao(),desconto=20,espera=600,textoOferta='Escolha o melhor plano para você:',textoPix='Seu acesso será liberado após a confirmação do pagamento.',textoDownsell='Tenho uma condição especial para você: {desconto}% de desconto no plano escolhido.',boasVindas=[],aposPagamento=[],identidade}={}){
  if(!Array.isArray(planos)||planos.length!==3)throw Error('Configure exatamente três planos.');
  if(!Number.isInteger(Number(espera))||Number(espera)<60||Number(espera)>2592000)throw Error('Escolha uma espera entre 1 minuto e 30 dias.');
  const nos=[{id:'inicio',tipo:'inicio',x:0,y:0}],arestas=[];let antes='inicio';
  const add=(id,tipo,props={},de=antes,porta='')=>{const n={id,tipo,x:0,y:nos.length*180,...props};nos.push(n);if(de)arestas.push({de,para:id,porta});antes=id;return n;};
  const copia=(lista,prefix,de)=>{let last=de,porta='';for(const [i,s]of lista.entries()){if(!['mensagem','midia','pausa','digitando','resposta'].includes(s.tipo))continue;const props=JSON.parse(JSON.stringify(s));delete props.id;delete props.x;delete props.y;add(prefix+i,s.tipo,props,last,porta);last=prefix+i;porta=s.tipo==='resposta'?'ok':'';}return {id:last,porta};};
  const boas=copia(boasVindas,'boas_','inicio');antes=boas.id;
  add('planos','botoes',{texto:String(textoOferta||'Escolha seu plano:'),botoes:planos.map((p,i)=>({id:'plano_'+i,texto:String(p.nome||'Plano '+(i+1)).slice(0,40)+' · '+(Number(p.centavos)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),url:''}))},boas.id,boas.porta);
  for(const [i,p]of planos.entries()){
    const centavos=Number(p.centavos),reduzido=valorComDesconto(centavos,desconto),dias=Number(p.dias);if(!Number.isInteger(dias)||dias<0||dias>3650)throw Error('Revise a duração de cada plano.');
    const pix='pix_'+i,down='desconto_'+i;
    add(pix,'pix',{nome:String(p.nome||'Plano '+(i+1)).slice(0,80),centavos,dias,textoAntes:String(textoPix),naoPagoSeg:Number(espera)},'planos','plano_'+i);
    add(down,'pix',{nome:String(p.nome||'Plano '+(i+1)).slice(0,65)+' · desconto',centavos:reduzido,dias,textoAntes:String(textoDownsell).replaceAll('{desconto}',String(desconto)),naoPagoSeg:0},pix,'naopago');
    arestas.push({de:pix,para:'pago',porta:'pago'},{de:down,para:'pago',porta:'pago'});
  }
  add('pago','mensagem',{texto:'Pagamento confirmado! Vamos liberar seu acesso.'},null);
  const apos=copia(aposPagamento,'apos_','pago');antes=apos.id;
  add('entrega','entrega',{texto:'Seu acesso está pronto. Toque no botão abaixo para entrar.',botao:'Entrar no grupo VIP'},apos.id,apos.porta);
  return {versao:3,...(identidade?{identidade:JSON.parse(JSON.stringify(identidade))}:{}),grafo:{inicio:'inicio',nos,arestas}};
}
