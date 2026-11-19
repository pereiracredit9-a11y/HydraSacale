import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {prepararMetadadosVideo,opcoesMetadados,vMetadadosVideo} from '../public/js/video-metadata-options.mjs';
import {Itens} from '../lib/itens.mjs';
import {Zernio} from '../lib/zernio.mjs';
import {criarRascunhoImportado,midiaImportadaLocal,finalizarImportacao} from '../lib/profile-import.mjs';
const original=await readFile(new URL('../demo/exemplo-reels-5-minutos/video.mp4',import.meta.url));
const file=()=>new File([original],'video.mp4',{type:'video/mp4'});
function media(b){const out=[];for(let p=0;p<b.length;){let n=b.readUInt32BE(p);if(n===1)n=Number(b.readBigUInt64BE(p+8));if(!n)n=b.length-p;if(b.toString('latin1',p+4,p+8)==='mdat')out.push({offset:p,bytes:b.subarray(p,p+n)});p+=n;}return out;}
test('escolha por vídeo preserva original e troca aparelho sem acumular tags',async()=>{
  const f=file();assert.equal(await prepararMetadadosVideo(f,{limpar:false}),f);
  const apple=await prepararMetadadosVideo(f,{aparelho:'iphone'}), a=Buffer.from(await apple.arrayBuffer());
  assert.ok(a.includes(Buffer.from('tiff:Model="iPhone"')));assert.deepEqual(media(a),media(original));
  const samsung=Buffer.from(await(await prepararMetadadosVideo(apple,{aparelho:'samsung'})).arrayBuffer());
  assert.ok(samsung.includes(Buffer.from('tiff:Model="Galaxy"')));assert.ok(!samsung.includes(Buffer.from('iPhone')));assert.deepEqual(media(samsung),media(original));
  const clean=Buffer.from(await(await prepararMetadadosVideo(apple)).arrayBuffer());assert.ok(!clean.includes(Buffer.from('iPhone')));
  assert.deepEqual(Buffer.from(await f.arrayBuffer()),original);
});
test('validação e controles acessíveis por vídeo',()=>{
  assert.deepEqual(opcoesMetadados(),{limpar:true,aparelho:'nenhum'});
  for(const o of [null,{limpar:'false'},{aparelho:'<script>'}])assert.throws(()=>opcoesMetadados(o));
  assert.match(vMetadadosVideo({},3),/id="npMetaLimpar3"[^>]*checked/);
  assert.match(vMetadadosVideo({enviado:true},3),/data-np-meta-limpar="3"[^>]*disabled/);
});
test('clonagem local mantém o modelo exato e as opções após finalizar o ZIP',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'clone-device-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const e={itens:new Itens(dir)},r=await criarRascunhoImportado(e,{fonte:'origem',origemId:'reel',quantidade:1,legenda:'Legenda'});
  await midiaImportadaLocal(e,r.id,0,'video/mp4',original,{limpar:true,aparelho:'iphone17'});
  await finalizarImportacao(e,r.id);const it=await e.itens.ler(r.id),m=it.midias[0];
  assert.equal(m.metadados.aparelho,'iphone17');assert.ok((await readFile(e.itens.caminho(r.id,m.arquivo))).includes(Buffer.from('iPhone 17')));
  assert.equal(it.legenda.instagram,'Legenda');
  const html=vMetadadosVideo({},0);for(const modelo of ['iPhone 13','iPhone 14','iPhone 15','iPhone 16','iPhone 17','Galaxy S25','Moto G85'])assert.ok(html.includes(modelo));
});
test('armazenamento local e upload posterior mantêm escolha declarada',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'metadata-options-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const itens=new Itens(dir),it=await itens.criar(),options={limpar:true,aparelho:'pixel'};
  const saved=await itens.guardarArquivo(it.id,'video.mp4',original,options),m=saved.midias[0];assert.deepEqual(m.metadados,options);
  const z=new Zernio('fixture');z.req=async()=>({dados:{uploadUrl:'https://upload.example',publicUrl:'https://media.example/v.mp4'}});
  const old=globalThis.fetch;t.after(()=>globalThis.fetch=old);
  globalThis.fetch=async(url,{body})=>{assert.ok(body.includes(Buffer.from('tiff:Model="Pixel"')));assert.deepEqual(media(body),media(original));return {ok:true};};
  await z.subirArquivo(itens.caminho(it.id,m.arquivo),m.arquivo,'video/mp4',m.metadados);
  const raw=await itens.criar(),preserved=await itens.guardarArquivo(raw.id,'video.mp4',original,{limpar:false});
  assert.deepEqual(await readFile(itens.caminho(raw.id,preserved.midias[0].arquivo)),original);
});
