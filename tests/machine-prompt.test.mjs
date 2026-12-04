import test from 'node:test';
import assert from 'node:assert/strict';
import {FalStudio,WORKFLOWS} from '../lib/fal-studio.mjs';
import {vMachine} from '../public/js/machine-studio-view.mjs';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function montar(){const envios=[];const fetcher=async(url,o)=>{envios.push({url,corpo:JSON.parse(o.body)});return {ok:true,status:200,json:async()=>({request_id:'r1',status_url:'https://queue.fal.run/x/status',response_url:'https://queue.fal.run/x'})};};
  return {envios,fal:new FalStudio({env:{FAL_KEY:'chave-teste'},fetcher})};}
test('Foto em vídeo exige descrição e envia prompt, duração e imagem',async()=>{
  const {fal,envios}=montar();const img='data:image/png;base64,AAAA';
  await assert.rejects(fal.rodar('imagem-para-video',{imagem:img,prompt:'oi'}),/Descreva/);
  await assert.rejects(fal.rodar('imagem-para-video',{prompt:'ela sorri e acena'}),/imagem/i);
  assert.equal(envios.length,0);
  await fal.rodar('imagem-para-video',{imagem:img,prompt:'  ela sorri e acena  ',duracao:'10'});
  assert.equal(envios[0].corpo.prompt,'ela sorri e acena');assert.equal(envios[0].corpo.duration,'10');assert.equal(envios[0].corpo.image_url,img);
});
test('Texto em vídeo não pede mídia, aceita formato e ignora valores inválidos',async()=>{
  const {fal,envios}=montar();
  await fal.rodar('texto-para-video',{prompt:'praia ao amanhecer com ondas',proporcao:'4:3',duracao:'99'});
  const c=envios[0].corpo;assert.equal(c.aspect_ratio,'9:16');assert.equal(c.duration,'5');assert.equal(c.image_url,undefined);
  await assert.rejects(fal.rodar('texto-para-video',{prompt:'x'.repeat(1501)}),/1500/);
});
test('Workflows sem prompt não recebem prompt (Motion Clone continua igual)',async()=>{
  const {fal,envios}=montar();
  await fal.rodar('motion-clone',{imagem:'data:image/png;base64,AA',video:'data:video/mp4;base64,AA',prompt:'ignorado'});
  assert.equal(envios[0].corpo.prompt,undefined);assert.equal(WORKFLOWS['motion-clone'].prompt,undefined);
});
const wf=Object.fromEntries(Object.entries(WORKFLOWS).map(([id,w])=>[id,{nome:w.nome,descricao:w.descricao,precisa:w.precisa,resolucoes:w.resolucoes,resolucaoPadrao:w.resolucaoPadrao,modeloPadrao:w.modelo,prompt:w.prompt||null,duracoes:w.duracoes||[],duracaoPadrao:w.duracaoPadrao||'',proporcoes:w.proporcoes||[],proporcaoPadrao:w.proporcaoPadrao||''}]));
const tela=(aberto,extra={})=>vMachine({loginUsuario:{id:'u'},integracaoId:'i',contaId:'c',ehAdmin:false,machine:{chave:'u/i/c',carregando:false,erro:'',jobs:{},arquivos:{},aberto,vista:{x:0,y:0,z:1},prompt:{},dur:{},prop:{},cfg:{configurado:true,modelos:{},workflows:wf},...extra}},esc);
test('galeria lista 5 workflows em categorias e sem Wan 3.0',()=>{const h=tela(null);assert.equal((h.match(/class="ms-card ms-card2"/g)||[]).length,5);for(const n of ['Movimento','Criar do zero','Melhorar'])assert.match(h,new RegExp(n));assert.doesNotMatch(h,/Wan 3\.0/);});
test('painel central trava o Gerar até a descrição ter 5 letras e mostra o motivo',()=>{
  let h=tela('texto-para-video');assert.match(h,/ms-compositor/);assert.match(h,/data-ms-prompt="texto-para-video"/);assert.match(h,/Descreva o que deve acontecer/);assert.match(h,/data-ms="rodar"[^>]*disabled/);assert.match(h,/data-ms-prop=/);assert.match(h,/data-ms-dur=/);
  h=tela('texto-para-video',{prompt:{'texto-para-video':'praia ao amanhecer'}});assert.doesNotMatch(h,/data-ms="rodar"[^>]*disabled/);assert.doesNotMatch(h,/class="ms-dica"/);
  h=tela('imagem-para-video',{prompt:{'imagem-para-video':'ela sorri e acena'}});assert.match(h,/Envie a imagem do personagem/);assert.match(h,/data-ms="rodar"[^>]*disabled/);
});
