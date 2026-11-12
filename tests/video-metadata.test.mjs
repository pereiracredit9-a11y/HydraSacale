import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, mkdtemp, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {limparMetadadosVideo} from '../public/js/video-metadata.mjs';
import {Itens} from '../lib/itens.mjs';
import {Zernio} from '../lib/zernio.mjs';

function atom(type, ...parts) {
  const body=Buffer.concat(parts), head=Buffer.alloc(8);
  head.writeUInt32BE(body.length+8);head.write(type,4,'latin1');
  return Buffer.concat([head,body]);
}
const original=await readFile(new URL('../demo/exemplo-reels-5-minutos/video.mp4',import.meta.url));
const tagged=Buffer.concat([original,atom('uuid',Buffer.from('AI_GENERATOR_PRIVATE_PROMPT')),atom('udta',Buffer.from('AI_TOOL_LOCATION_TITLE'))]);
const file=()=>new File([tagged],'video.mp4',{type:'video/mp4'});
function mediaAtoms(buffer) {
  const result=[];
  for(let pos=0;pos<buffer.length;) {
    let size=buffer.readUInt32BE(pos),head=8;
    if(size===1){size=Number(buffer.readBigUInt64BE(pos+8));head=16;}
    if(!size)size=buffer.length-pos;
    if(buffer.toString('latin1',pos+4,pos+8)==='mdat')result.push({pos,data:buffer.subarray(pos+head,pos+size)});
    pos+=size;
  }
  return result;
}
test('MP4 real: remove tags sem mudar offsets ou pacotes de imagem e áudio',async()=>{
  const input=file(), output=await limparMetadadosVideo(input), b=Buffer.from(await output.arrayBuffer());
  assert.equal(b.length,tagged.length);
  assert.deepEqual(mediaAtoms(b),mediaAtoms(tagged));
  assert.ok(mediaAtoms(b).length);
  assert.ok(!b.includes(Buffer.from('AI_GENERATOR_PRIVATE_PROMPT')));
  assert.ok(!b.includes(Buffer.from('AI_TOOL_LOCATION_TITLE')));
  assert.deepEqual(Buffer.from(await input.arrayBuffer()),tagged,'original preservado');
  assert.equal(await limparMetadadosVideo(input),output,'cache por arquivo');
  assert.equal(await limparMetadadosVideo(output),output,'idempotente');
});
test('MP4: remove datas e nome do encoder, preserva configuração do codec',async()=>{
  const times=Buffer.alloc(32,9);times[0]=1;
  const sample=Buffer.alloc(78);sample.write('AI_ENCODER',42);
  const codec=atom('avcC',Buffer.from([1,2,3,4]));
  const data=Buffer.concat([atom('moov',atom('mvhd',times),atom('trak',atom('mdia',atom('minf',atom('stbl',atom('stsd',Buffer.alloc(8),atom('avc1',sample,codec))))))),atom('mdat',Buffer.from('encoded packets'))]);
  const b=Buffer.from(await(await limparMetadadosVideo(new File([data],'x.mov'))).arrayBuffer());
  const mvhd=b.indexOf('mvhd');assert.deepEqual(b.subarray(mvhd+8,mvhd+24),Buffer.alloc(16));
  assert.ok(!b.includes(Buffer.from('AI_ENCODER')));assert.ok(b.includes(codec));
  assert.deepEqual(mediaAtoms(b),mediaAtoms(data));
});
function ebml(id,body) {assert.ok(body.length<127);return Buffer.concat([Buffer.from(id,'hex'),Buffer.from([128|body.length]),body]);}
test('WebM: remove tags e aplicativo, mantém os blocos de mídia e tamanho',async()=>{
  const block=ebml('a3',Buffer.from('encoded frame'));
  const tracks=ebml('1654ae6b',ebml('ae',ebml('536e',Buffer.from('AI_TRACK'))));
  const info=ebml('1549a966',ebml('4d80',Buffer.from('AI_WRITER')));
  const tags=ebml('1254c367',Buffer.from('AI_PRIVATE_PROMPT'));
  const data=Buffer.concat([ebml('1a45dfa3',Buffer.alloc(0)),ebml('18538067',Buffer.concat([info,tracks,tags,ebml('1f43b675',block)]))]);
  const b=Buffer.from(await(await limparMetadadosVideo(new File([data],'x.webm'))).arrayBuffer());
  assert.equal(b.length,data.length);assert.ok(b.includes(block));
  for(const value of ['AI_TRACK','AI_WRITER','AI_PRIVATE_PROMPT'])assert.ok(!b.includes(Buffer.from(value)));
});
test('arquivo truncado ou protegido interrompe envio',async()=>{
  for(const data of [Buffer.from('not a video'),atom('moov'),Buffer.concat([atom('moov',atom('stsd',Buffer.alloc(8),atom('encv'))),atom('mdat')])])
    await assert.rejects(limparMetadadosVideo(new File([data],'x.mp4')),e=>e.status===400);
});
test('upload local grava somente a cópia limpa e rejeita mídia inválida',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'estudio-metadata-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const itens=new Itens(dir),item=await itens.criar();
  const saved=await itens.guardarArquivo(item.id,'video.mp4',tagged);
  const b=await readFile(path.join(itens.dir(item.id),saved.midias[0].arquivo));
  assert.ok(!b.includes(Buffer.from('AI_GENERATOR_PRIVATE_PROMPT')));assert.deepEqual(mediaAtoms(b),mediaAtoms(tagged));
  await assert.rejects(itens.guardarArquivo(item.id,'bad.mp4',Buffer.from('broken')));
  assert.equal((await itens.ler(item.id)).midias.length,1);
});
test('Zernio recebe bytes limpos antes de solicitar upload, sem publicar',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'estudio-metadata-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const {writeFile}=await import('node:fs/promises');const p=path.join(dir,'video.mp4');await writeFile(p,tagged);
  const old=globalThis.fetch;t.after(()=>globalThis.fetch=old);
  const z=new Zernio('fixture');let requested=0,uploaded=0;
  z.req=async(method,route,b)=>{assert.equal(route,'/v1/media/presign');assert.equal(b.size,tagged.length);requested++;return {dados:{uploadUrl:'https://upload.example',publicUrl:'https://media.example/v.mp4'}};};
  globalThis.fetch=async(url,opt)=>{assert.equal(url,'https://upload.example');assert.equal(opt.method,'PUT');const b=Buffer.from(opt.body);assert.ok(!b.includes(Buffer.from('AI_GENERATOR_PRIVATE_PROMPT')));assert.deepEqual(mediaAtoms(b),mediaAtoms(tagged));uploaded++;return {ok:true};};
  await z.subirArquivo(p,'video.mp4','video/mp4');assert.equal(requested,1);assert.equal(uploaded,1);
});
