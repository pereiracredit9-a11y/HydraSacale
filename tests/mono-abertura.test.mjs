import test from 'node:test';
import assert from 'node:assert/strict';
import {criarTurma,passoQueda} from '../public/js/mono-abertura.mjs';

test('a pilha se mantém dentro da tela sem posições inválidas em celular e desktop',()=>{
  for(const [w,h] of [[360,740],[1440,900]]){
    let n=7;const sorte=()=>((n=n*16807%2147483647)/2147483647);
    const turma=criarTurma(w,h,sorte);
    for(let i=0;i<240;i++)passoQueda(turma,w,h,i%12===0?2:1/60);
    for(const b of turma){assert.ok(Number.isFinite(b.x+b.y+b.vx+b.vy));assert.ok(b.x>=b.r&&b.x<=w-b.r);assert.ok(b.y<=h-b.r);}
    assert.ok(turma.some(b=>b.y>h/2),'a turma cai até a base');
  }
});

test('colisões separam bonecos sobrepostos, inclusive no mesmo ponto',()=>{
  for(const offset of [0,12]){
    const a={x:200,y:200,r:50,vx:0,vy:0,angulo:0,roda:0},b={...a,x:200+offset};
    passoQueda([a,b],600,700,0);
    assert.ok(Math.hypot(b.x-a.x,b.y-a.y)>=85.9);
  }
});

test('a abertura reaproveita seis texturas de pelagem em vez de gerar uma por boneco',()=>{
  const turma=criarTurma(1440,900);
  const texturas=new Set(turma.map(b=>(b.i%6)+':'+b.r));
  assert.ok(turma.length>texturas.size);
  assert.ok(texturas.size<=6,'geração de pelagem deve permanecer limitada na entrada');
});
