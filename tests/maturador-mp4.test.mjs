import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {muxarMp4} from '../public/js/maturador-mp4.mjs';
import {medir} from '../lib/midia.mjs';
test('MP4 mantém dimensões e duração pela quantidade de quadros, com índice antes das mídias',async t=>{const dir=await mkdtemp(path.join(os.tmpdir(),'maturador-mp4-'));t.after(()=>rm(dir,{recursive:true,force:true}));const samples=Array.from({length:300},(_,i)=>({data:new Uint8Array([0,0,0,1,0x65]),key:i%25===0})),blob=muxarMp4({width:1080,height:1920,description:new Uint8Array([1,66,0,40,255,225,0,0,0]),samples}),data=Buffer.from(await blob.arrayBuffer()),file=path.join(dir,'video.mp4');await writeFile(file,data);const m=await medir(file);assert.equal(m.w,1080);assert.equal(m.h,1920);assert.equal(m.dur,12);assert.ok(data.indexOf('moov')<data.indexOf('mdat'));const stco=data.indexOf('stco'),offset=data.readUInt32BE(stco+12);assert.deepEqual([...data.subarray(offset,offset+5)],[0,0,0,1,0x65]);});
test('MP4 rejeita saída incompleta ou sem quadro inicial de referência',()=>{assert.throws(()=>muxarMp4({width:1080,height:1920,description:new Uint8Array([1]),samples:[]}));assert.throws(()=>muxarMp4({width:1080,height:1920,description:null,samples:[{data:new Uint8Array([1]),key:true}]}));assert.throws(()=>muxarMp4({width:1080,height:1920,description:new Uint8Array([1]),samples:[{data:new Uint8Array([1]),key:false}]}));});
