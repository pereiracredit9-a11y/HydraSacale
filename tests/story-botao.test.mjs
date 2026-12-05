// Botão de link gravado na imagem: achar a pílula branca parada e pôr o adesivo de link real em cima.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {detectarBotao,areaAdesivo,aplicarBotao,removerBotao,botaoGravado,procurarBotao} from '../public/js/story-botao.mjs';
import {estiloSticker} from '../public/js/story-editor.mjs';
import {vStoryLink,podePrepararStory} from '../public/js/story-link.mjs';
import {validarRascunhoStory} from '../public/js/story-drafts.mjs';

const W=360,H=640;
function quadro(n,desenhos=()=>{}){
 const data=new Uint8ClampedArray(W*H*4);
 // fundo colorido que muda de quadro para quadro, com áreas claras passando
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,claro=((x+n*97)%200<60&&(y+n*131)%300<90);data.set(claro?[235,232,230,255]:[(x+n*40)%180,(y+n*25)%160,90+n*10,255],i);}
 const ret=(x0,y0,w,h,cor,redondo=false)=>{const r=h/2;for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){if(x<0||y<0||x>=W||y>=H)continue;if(redondo){const cx=Math.max(x0+r,Math.min(x0+w-r,x));if((x+.5-cx)**2+(y+.5-y0-r)**2>r*r)continue;}data.set([...cor,255],(y*W+x)*4);}};
 desenhos(ret,n);return {data,width:W,height:H};
}
// pílula de 55% x 5% centrada em (50%, 54%), com ícone azul e "texto" escuro dentro
const pilula=ret=>{ret(81,330,198,32,[252,252,252],true);ret(93,339,15,15,[0,120,240]);for(let k=0;k<11;k++)ret(116+k*13,340,9,13,[25,25,25]);};
const oito=d=>Array.from({length:8},(_,n)=>quadro(n,d));
const perto=(a,b,folga,nome)=>assert.ok(Math.abs(a-b)<=folga,nome+' '+a+' ≠ '+b);

test('pílula branca parada sobre fundo que muda: devolve a caixa em %',()=>{
 const c=detectarBotao(oito(pilula));assert.ok(c);
 perto(c.x,50,1,'x');perto(c.y,54,1,'y');perto(c.largura,55,1.5,'largura');perto(c.altura,5,.8,'altura');
});
test('sem pílula: null',()=>assert.equal(detectarBotao(oito()),null));
test('texto branco que se move: null',()=>assert.equal(detectarBotao(oito((ret,n)=>ret(5+n*45,100+n*55,150,30,[255,255,255]))),null));
test('parede branca grande, contorno vazado e letras soltas não são botão',()=>{
 assert.equal(detectarBotao(oito(ret=>ret(0,200,W,260,[250,250,250]))),null);
 assert.equal(detectarBotao(oito(ret=>{ret(80,330,200,3,[255,255,255]);ret(80,359,200,3,[255,255,255]);ret(80,330,3,32,[255,255,255]);})),null);
 assert.equal(detectarBotao(oito(ret=>{for(let k=0;k<10;k++)ret(60+k*24,330,14,28,[255,255,255]);})),null);
 assert.equal(detectarBotao([]),null);
});
test('foto (um quadro só) com a pílula também é reconhecida',()=>assert.ok(detectarBotao([quadro(0,ret=>{ret(60,310,240,75,[40,40,40]);pilula(ret);})])));

const medir=(texto,px)=>texto.length*px*.52; // largura aproximada do texto em negrito
const caixa={x:50,y:54,largura:55,altura:5};

test('o adesivo real vai centralizado na caixa, com a largura casada pelo texto e pela escala',()=>{
 const d={textoBotao:'my whole body here😏',stickerX:50,stickerY:70,tamanhoBotao:100};
 aplicarBotao(d,caixa,medir);
 const area=areaAdesivo(estiloSticker(d),d.textoBotao,medir);
 assert.deepEqual(botaoGravado(d),caixa);perto(area.x,50,.5,'x');perto(area.y,54,.5,'y');perto(area.largura,55,1,'largura');
 removerBotao(d);assert.equal(botaoGravado(d),null);assert.deepEqual([d.stickerX,d.stickerY,d.tamanhoBotao],[50,70,100]);
});
test('texto curto demais fica no limite de 160% sem sair do lugar',()=>{
 const d={textoBotao:'oi'};aplicarBotao(d,caixa,medir);
 assert.equal(d.tamanhoBotao,160);perto(areaAdesivo(estiloSticker(d),'oi',medir).y,54,.5,'y');
});
test('a conta da área é a mesma que o Companion usa para posicionar',async()=>{
 const fonte=await readFile(new URL('../extensao-story/content-instagram.js',import.meta.url),'utf8');
 for(const trecho of ['44*scale','150*scale','136*scale','Math.min(980'])assert.ok(fonte.replace(/ /g,'').includes(trecho),trecho);
});
test('ao escolher a mídia: achou o botão, posiciona e preenche o link salvo; não achou, nada muda',async()=>{
 const d={arquivo:{type:'video/mp4'},link:'',textoBotao:'Ver mais',stickerX:50,stickerY:70,tamanhoBotao:100};
 await procurarBotao(d,{amostrar:async()=>oito(pilula),medir,linkSalvo:'https://meu.link/x'});
 perto(d.stickerY,54,1,'y');assert.equal(d.link,'https://meu.link/x');assert.equal(d.procurandoBotao,false);
 const e={arquivo:{type:'video/mp4'},link:'https://outro.link',stickerX:20,stickerY:30};
 await procurarBotao(e,{amostrar:async()=>oito(),medir,linkSalvo:'https://meu.link/x'});
 assert.deepEqual([e.stickerX,e.stickerY,e.link,botaoGravado(e)],[20,30,'https://outro.link',null]);
 await procurarBotao(e,{amostrar:async()=>{throw Error('sem decodificador');},medir});assert.equal(e.procurandoBotao,false);
 const f={arquivo:{type:'video/mp4'},stickerY:70};
 await procurarBotao(f,{amostrar:async()=>{f.arquivo={type:'video/mp4'};return oito(pilula);},medir});assert.equal(botaoGravado(f),null);
});
test('a prévia mostra o contorno, o campo do texto e "Não tem botão"; o rascunho guarda a caixa',()=>{
 const base={midiaPreview:'blob:x',tipoMidia:'video',link:'',textoBotao:'Ver mais',extensaoInstalada:false};
 const esc=v=>String(v??''),tela=d=>vStoryLink({storyLink:d,estado:{contas:[]},loginUsuario:{id:'u'}},esc,{});
 assert.doesNotMatch(tela({...base}),/Botão encontrado/);
 const d={...base};aplicarBotao(d,caixa,medir);const html=tela(d);
 assert.match(html,/Botão encontrado no vídeo — seu link vai aqui/);assert.match(html,/Não tem botão no vídeo/);assert.match(html,/story-botao-achado/);assert.match(html,/data-botao-texto/);
 const r=validarRascunhoStory({...d,arquivo:{type:'video/mp4',size:10,name:'v.mp4'}});assert.equal(r.dados.botaoLargura,55);
});
test('enquanto procura o botão, não dá para preparar o Story',()=>{
 const d={arquivo:{type:'video/mp4'},link:'https://meu.link/x',textoBotao:'Ver mais',extensaoInstalada:true};
 assert.equal(podePrepararStory(d),true);assert.equal(podePrepararStory({...d,procurandoBotao:true}),false);
});
