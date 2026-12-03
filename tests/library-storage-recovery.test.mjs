import test from 'node:test';
import assert from 'node:assert/strict';
import {InstagramProvider} from '../lib/instagram-provider.mjs';
import {aposAgendamentos} from '../public/js/library-after-queue.mjs';

const provider=storage=>new InstagramProvider({owner:'dono',connectionId:'conexao',storage});
test('bucket existente não é recriado com um limite maior que o plano permite',async()=>{
  let creates=0;const storage={getBucket:async()=>({data:{id:'existe'}}),createBucket:async()=>{creates++;throw Error('Não deve criar');},from:()=>({})};
  await provider(storage).bucket();assert.equal(creates,0);
});
test('bucket novo é privado e respeita limite global quando 400 MB é recusado',async()=>{
  const opcoes=[];const p=provider({getBucket:async()=>({error:{statusCode:404}}),createBucket:async(id,o)=>{opcoes.push(o);return o.fileSizeLimit?{error:{message:'The object exceeded the maximum allowed size'}}:{data:{id}};},from:()=>({})});
  await p.bucket();assert.deepEqual(opcoes,[{public:false,fileSizeLimit:419430400},{public:false}]);
});
test('permissão negada não vira tentativa de criar bucket',async()=>{
  const p=provider({getBucket:async()=>({error:{statusCode:403,message:'Forbidden'}}),createBucket:async()=>{throw Error('Não deve criar');}});
  await assert.rejects(p.bucket(),e=>e.code==='media_storage_unavailable');
});
test('link de leitura só é assinado após upload e fica isolado por dono e conta',async()=>{
  let enviado=false,assinaturas=0;
  const p=provider({getBucket:async()=>({data:{}}),from:()=>({createSignedUploadUrl:async()=>({data:{signedUrl:'https://storage.test/upload'}}),createSignedUrl:async()=>{assinaturas++;return enviado?{data:{signedUrl:'https://storage.test/read'}}:{error:{message:'Object not found'}};}})});
  const prepared=await p.prepararUpload('foto.jpg','image/jpeg',123);
  assert.equal(assinaturas,0);assert.equal(prepared.publicUrl,undefined);
  await assert.rejects(p.confirmarUpload('outro/conexao/foto.jpg'),e=>e.status===403);
  await assert.rejects(p.confirmarUpload(prepared.mediaPath),e=>e.code==='media_upload_unconfirmed');
  enviado=true;assert.equal((await p.confirmarUpload(prepared.mediaPath)).publicUrl,'https://storage.test/read');
});
test('campanha após a agenda respeita intervalo, janela e preserva IDs da retomada',()=>{
  const lista=[{id:'post-1'},{id:'post-2'}],rotina={fuso:'UTC',data:'2026-12-03',hora:'08:00',fim:'10:00',quantidade:3,intervalo:60,dias:[0,1,2,3,4,5,6]};
  const r=aposAgendamentos(lista,[{status:'agendado',quando:'2026-12-04T09:00'},{status:'cancelado',quando:'2027-01-01T09:00'}],rotina,new Date('2026-12-03T07:00:00Z'));
  assert.deepEqual(r.map(p=>p.quando),['2026-12-04T10:00','2026-12-05T08:00']);assert.deepEqual(r.map(p=>p.id),['post-1','post-2']);
});
