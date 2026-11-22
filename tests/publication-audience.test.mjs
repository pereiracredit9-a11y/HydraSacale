import test from 'node:test';
import assert from 'node:assert/strict';
import {orientacaoPublico,vOrientacaoPublico} from '../public/js/publication-audience.mjs';
import {descompassoAudio} from '../public/js/fila-plano.mjs';
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');

test('orientação aparece ao subir o vídeo sem assumir áudio nem região',()=>{
  const o=orientacaoPublico();assert.equal(o.regiao,'Não definido');assert.match(o.texto,/não analisa automaticamente/);assert.match(o.aviso,/pode alcançar outras regiões/);
  assert.equal(descompassoAudio({audio:''}),null);
  const html=vOrientacaoPublico({},0,{audio:'',publico:''},esc);assert.match(html,/data-np-audio="0"/);assert.match(html,/<option value="" selected>/);assert.match(html,/Público pretendido: Não definido/);
});

test('música não promete entrega internacional e cada vídeo preserva o próprio áudio',()=>{
  const np={audio:'br',publico:'BR'};
  const br=vOrientacaoPublico({audioPublico:'br'},0,np,esc),musica=vOrientacaoPublico({audioPublico:'musica'},1,np,esc);
  assert.match(br,/Voz ou legenda informada em português/);assert.match(musica,/música sozinha não identifica um país/);assert.doesNotMatch(musica,/será entregue|vai para|não ao Brasil/);
});

test('orientação não injeta HTML e o seletor fica bloqueado em mídias já enviadas',()=>{
  const html=vOrientacaoPublico({enviado:true,audioPublico:'musica'},2,{publico:'<img src=x>'},esc);
  assert.doesNotMatch(html,/<img src=x>/);assert.match(html,/data-np-audio="2" disabled/);
});
