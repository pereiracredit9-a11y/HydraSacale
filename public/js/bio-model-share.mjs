import {normalizarCrescimento} from './bio-growth-config.mjs';
const PREFIX='BIOPRIV1',MAX=24000;
const texto=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const cor=(v,f)=>/^#[a-f\d]{6}$/i.test(v||'')?v:f;
const objeto=v=>v&&typeof v==='object'&&!Array.isArray(v);
const hash=s=>{let h=2166136261;for(const b of new TextEncoder().encode(s))h=Math.imul(h^b,16777619);return(h>>>0).toString(16).padStart(8,'0');};
function limpar(m){
 if(!objeto(m)||m.versao!==1||!objeto(m.pagina)||!Array.isArray(m.pagina.botoes)||m.pagina.botoes.length<1||m.pagina.botoes.length>20)throw Error('Modelo inválido ou versão não compatível.');
 const p=m.pagina;
 const botoes=p.botoes.map((b,i)=>{
  if(!objeto(b))throw Error('Um dos planos do modelo é inválido.');
  const ativo=b.ativo!==false,centavos=Number(b.centavos);
  if(!Number.isSafeInteger(centavos)||centavos<0||centavos>100000000||(ativo&&centavos<1))throw Error('Defina um preço válido em cada plano ativo antes de compartilhar.');
  return{titulo:texto(b.titulo,80)||`Plano ${i+1}`,subtitulo:texto(b.subtitulo,160),rotulo:texto(b.rotulo,50)||'Assinar agora',tipo:b.tipo==='pix'?'pix':'link',centavos,ativo};
 });
 if(!botoes.some(b=>b.ativo))throw Error('O modelo precisa ter pelo menos um plano ativo.');
 const indice=Number.isInteger(p.saida?.botaoIndice)&&p.saida.botaoIndice>=0&&p.saida.botaoIndice<botoes.length&&botoes[p.saida.botaoIndice].ativo?p.saida.botaoIndice:botoes.findIndex(b=>b.ativo);
 const growth=normalizarCrescimento({saida:p.saida,transicao:p.transicao,rastreamento:p.rastreamento});
 return{versao:1,nome:texto(m.nome,60)||'Meu modelo Hydra Priv',pagina:{modelo:'priv',cor:cor(p.cor,'#f68d3d'),fundo:cor(p.fundo,'#f9f6f2'),texto:cor(p.texto,'#262626'),arredondado:p.arredondado!==false,chamada:texto(p.chamada,100)||'Assinaturas',descricao:texto(p.descricao,800),destaqueTitulo:texto(p.destaqueTitulo,60)||'Seu acesso',destaqueEnfase:texto(p.destaqueEnfase,60)||'exclusivo.',destaqueTexto:texto(p.destaqueTexto,180),botoes,saida:{ativa:growth.saida.ativa,titulo:growth.saida.titulo,texto:growth.saida.texto,desconto:growth.saida.desconto,botaoIndice:indice},transicao:growth.transicao,rastreamento:growth.rastreamento}};
}
export function prepararModelo(c,nome='Meu modelo Hydra Priv'){
 return limpar({versao:1,nome,pagina:{...c,saida:{...c.saida,botaoIndice:(c.botoes||[]).findIndex(b=>b.id===c.saida?.botaoId)}}});
}
export function gerarCodigoModelo(c,nome){
 const json=JSON.stringify(prepararModelo(c,nome));
 const bytes=new TextEncoder().encode(json);let binary='';for(const b of bytes)binary+=String.fromCharCode(b);
 const payload=btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const codigo=`${PREFIX}.${payload}.${hash(payload)}`;
 if(codigo.length>MAX)throw Error('Modelo muito grande para compartilhar. Reduza os textos.');
 return codigo;
}
export function lerCodigoModelo(valor){
 const codigo=String(valor||'').trim();
 if(codigo.length>MAX)throw Error('O código excede o tamanho permitido.');
 const partes=codigo.split('.');
 if(partes.length!==3||partes[0]!==PREFIX||!/^[-_A-Za-z0-9]+$/.test(partes[1])||hash(partes[1])!==partes[2])throw Error('Código inválido ou incompleto. Copie o código inteiro.');
 let modelo;
 try{const binary=atob(partes[1].replace(/-/g,'+').replace(/_/g,'/'));modelo=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(binary,c=>c.charCodeAt(0))));}catch{throw Error('Não foi possível ler esse código de modelo.');}
 return limpar(modelo);
}
export function aplicarModelo(base,modelo){
 const m=limpar(modelo),p=m.pagina;
 const botoes=p.botoes.map((b,i)=>({...b,id:`modelo-plano-${i+1}`,url:''}));
 const saida={...p.saida,botaoId:botoes[p.saida.botaoIndice].id};delete saida.botaoIndice;
 return{...base,...p,botoes,saida,transicao:{...p.transicao},rastreamento:{...p.rastreamento}};
}
