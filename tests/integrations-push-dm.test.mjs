import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { createECDH, randomBytes, createHmac, createDecipheriv, createPublicKey, verify } from "node:crypto";
import { IntegrationManager } from "../lib/integration-manager.mjs";
import { pastas } from "../lib/util.mjs";
import { previaConversa, mensagemDe } from "../lib/inbox.mjs";
import { vCaixaDm, mensagemHtml } from "../public/js/dm-view.mjs";
import { avaliarNotificacoes, marcosDaConta } from "../lib/notificacoes.mjs";
import { criarChavesPush, cifrarPush, assinaturaVapid, validarSubscription } from "../lib/web-push.mjs";
import { codificarWav } from "../public/js/audio-recorder.mjs";
import { validarWav } from "../lib/dm-actions.mjs";
const esc = s => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");

test("prévia própria não cria não lida; recebida mantém o contador; leitura exige confirmação", () => {
  const minha = previaConversa({ lastMessage: { text: "Fechado", direction: "outgoing", deliveryStatus: "seen" }, unreadCount: 7 });
  assert.equal(minha.ultimaMinha, true); assert.equal(minha.nNaoLidas, 0); assert.equal(minha.statusEntrega, "read");
  const recebida = previaConversa({ lastMessage: { message: "Olá", direction: "incoming" }, unreadCount: 2 });
  assert.equal(recebida.nNaoLidas, 2); assert.equal(recebida.ultimaMinha, false);
  const propria = previaConversa({ lastMessage: { message: "Minha resposta", direction: "outgoing" }, unreadCount: 4 });
  assert.equal(propria.naoLida, false); assert.equal(propria.nNaoLidas, 0);
  assert.equal(mensagemDe({direction:"outgoing",isRead:true}).statusEntrega,"read");
  const html = vCaixaDm({ dms: { conversas: [{ id:"c", ...minha, participante:{nome:"Ana"} }] } },esc,{id:"a"});
  assert.match(html,/Você: Fechado/); assert.doesNotMatch(html,/class="dm-nao-lida"/);
  assert.doesNotMatch(mensagemHtml(mensagemDe({id:"1",text:"Olá",direction:"outgoing"}),{},esc),/Visualizado/);
  assert.match(mensagemHtml(mensagemDe({id:"1",text:"Olá",direction:"outgoing",readAt:"2026-11-07"}),{},esc),/Visualizado/);
});

test("tokens cifrados e conteúdo isolado por dono, integração e conta, inclusive após atualizar contas", async t => {
  const raiz=await fs.mkdtemp(path.join(os.tmpdir(),"estudio-isolamento-")); t.after(()=>fs.rm(raiz,{recursive:true,force:true}));
  const contas=[{_id:"account-a",platform:"instagram",username:"a"},{_id:"account-b",platform:"instagram",username:"b"}];
  const token="token-fixture-privado-123456789";
  const manager=new IntegrationManager(pastas(raiz),{env:{},makeClient:()=>({contas:async()=>contas,perfis:async()=>[{_id:"perfil"}]})});
  const um=await manager.criar("owner-a",{nome:"Cliente A",token});
  assert.equal((await manager.listar("owner-b")).length,0);
  await assert.rejects(manager.contexto("owner-b",um.id,"account-a"),e=>e.status===404);
  await assert.rejects(manager.contexto("owner-a",um.id,"account-z"),e=>e.status===404);
  const a=await manager.contexto("owner-a",um.id,"account-a"),b=await manager.contexto("owner-a",um.id,"account-b");
  await a.estudio.gravarMarca({nome:"Somente A"}); assert.notEqual((await b.estudio.marca()).nome,"Somente A");
  const cfg=await a.estudio.config(); assert.deepEqual((await a.estudio.contasAtuais(cfg,{contas:async()=>contas},true)).map(c=>c._id),["account-a"]);
  a.estudio.cliente=()=>({listarAutomacoes:async()=>[{id:"auto-a",accountId:"account-a"},{id:"auto-b",accountId:"account-b"}]});
  assert.deepEqual((await a.estudio.automacoes()).map(a=>a.id),["auto-a"]);
  await assert.rejects(a.estudio.exigirAutomacaoDaConta("auto-b"),e=>e.status===404);
  const registro=await fs.readFile(manager.localFile,"utf8"); assert.ok(!registro.includes(token));
  const novo=new IntegrationManager(pastas(raiz),{env:{}}); assert.equal((await (await novo.contexto("owner-a",um.id,"account-a")).estudio.marca()).nome,"Somente A");
  let total=0; for await(const ctx of novo.todosContextos()) total++; assert.equal(total,2);
});

test("notificações adaptam marcos sem alertar histórico nem repetir conquistas", () => {
  assert.equal(marcosDaConta(286).views[0],100); assert.equal(marcosDaConta(100000).views[0],30000);
  const p={conta:{usuario:"ana"},seguidores:{total:286},videos:[{id:"v",n:{views:90}}],dms:{naoLidas:5}};
  const inicio=avaliarNotificacoes(p); assert.equal(inicio.eventos.length,0);
  const proximo=avaliarNotificacoes({...p,videos:[{id:"v",n:{views:105}}],dms:{naoLidas:8}},inicio.estado);
  assert.equal(proximo.eventos.length,0);
  assert.equal(avaliarNotificacoes({...p,videos:[{id:"v",n:{views:105}}],dms:{naoLidas:8}},proximo.estado).eventos.length,0);
});

test("Web Push gera payload decifrável pelo destinatário e JWT VAPID verificável", () => {
  const ua=createECDH("prime256v1");ua.generateKeys();const auth=randomBytes(16),pub=ua.getPublicKey();
  const sub={endpoint:"https://fcm.googleapis.com/fcm/send/fixture",keys:{p256dh:pub.toString("base64url"),auth:auth.toString("base64url")}};
  assert.equal(validarSubscription(sub),true);assert.equal(validarSubscription({...sub,endpoint:"https://127.0.0.1/private"}),false);
  const payload={title:"@ana",body:"100 visualizações"},bytes=cifrarPush(sub,payload),salt=bytes.subarray(0,16),server=bytes.subarray(21,86),body=bytes.subarray(86);
  const h=(k,d)=>createHmac("sha256",k).update(d).digest(),expand=(k,i,n)=>h(k,Buffer.concat([Buffer.from(i),Buffer.from([1])])).subarray(0,n);
  const ikm=expand(h(auth,ua.computeSecret(server)),Buffer.concat([Buffer.from("WebPush: info\0"),pub,server]),32),prk=h(salt,ikm);
  const dec=createDecipheriv("aes-128-gcm",expand(prk,"Content-Encoding: aes128gcm\0",16),expand(prk,"Content-Encoding: nonce\0",12));dec.setAuthTag(body.subarray(-16));
  const plain=Buffer.concat([dec.update(body.subarray(0,-16)),dec.final()]);assert.equal(plain.at(-1),2);assert.deepEqual(JSON.parse(plain.subarray(0,-1)),payload);
  const keys=criarChavesPush(),jwt=assinaturaVapid(sub.endpoint,keys,"mailto:app@example.com"),[header,claims,sig]=jwt.split("."),raw=Buffer.from(keys.publicKey,"base64url");
  const key=createPublicKey({format:"jwk",key:{kty:"EC",crv:"P-256",x:raw.subarray(1,33).toString("base64url"),y:raw.subarray(33).toString("base64url")}});
  assert.equal(verify("sha256",Buffer.from(header+"."+claims),{key,dsaEncoding:"ieee-p1363"},Buffer.from(sig,"base64url")),true);
  assert.equal(JSON.parse(Buffer.from(claims,"base64url")).aud,"https://fcm.googleapis.com");
});

test("áudio de dispositivo em 48 kHz vira WAV mono de 16 kHz e cabe em upload serverless", async () => {
  const audio=codificarWav([new Float32Array(48000).fill(.25)],48000);
  const bytes=Buffer.from(await audio.arrayBuffer());validarWav(bytes);
  assert.equal(bytes.readUInt32LE(24),16000);assert.equal(bytes.length,32044);
  assert.ok((bytes.length-44)*120+44 < 4*1024*1024);
  assert.throws(()=>validarWav(bytes.subarray(0,-10)),/incompleto/);
});

function bancoMemoria() {
  const tables={estudio_integracoes:[],estudio_contextos:[]};
  return {tables,from(name){let op="read",values,one=false,ret=false;const filters=[];
    const q={select(){ret=true;return q;},order(){return q;},eq(k,v){filters.push([k,v]);return q;},maybeSingle(){one=true;return q;},single(){one=true;return q;},insert(v){op="insert";values=v;return q;},update(v){op="update";values=v;return q;},then(resolve,reject){try{let rows=tables[name].filter(r=>filters.every(([k,v])=>r[k]===v));if(op==="insert"){rows=[structuredClone(values)];tables[name].push(rows[0]);}if(op==="update")rows.forEach(r=>Object.assign(r,structuredClone(values)));return Promise.resolve({data:one?structuredClone(rows[0]||null):ret?structuredClone(rows):null,error:null}).then(resolve,reject);}catch(e){return Promise.reject(e).then(resolve,reject);}}};return q;}};
}

test("nuvem restaura conteúdo remoto e rejeita sobrescrita de outra sessão", async t => {
  const base=await fs.mkdtemp(path.join(os.tmpdir(),"estudio-cloud-test-")),db=bancoMemoria(),roots=[];
  t.after(async()=>{for(const r of [...roots,base])await fs.rm(r,{recursive:true,force:true});});
  const env={VERCEL:"1",ZERNIO_TOKEN_ENCRYPTION_KEY:"fixture-segredo-longo-12345678901234567890"};
  const manager=new IntegrationManager(pastas(base),{env,client:db,makeClient:()=>({contas:async()=>[{_id:"acct",platform:"instagram",username:"ana"}],perfis:async()=>[]})});
  const r=await manager.criar("owner",{nome:"Nuvem",token:"fixture-token-1234567890"});
  const abrir=async()=>{const c=await manager.contexto("owner",r.id,"acct");roots.push(c.raiz);return c;};
  const a=await abrir();await a.estudio.itens.salvar({id:"post-cloud",titulo:"Persistente",midias:[{arquivo:"foto.jpg",tipo:"image",url:"https://cdn.example/foto.jpg",remota:true,w:1080,h:1080,bytes:100}],redes:{instagram:true}});await manager.commit(a);
  assert.ok(!JSON.stringify(db.tables).includes('"titulo":"Persistente"'));
  const b=await abrir(),c=await abrir();assert.equal((await b.estudio.itens.ler("post-cloud")).midias[0].remota,true);
  await b.estudio.gravarMarca({nome:"Versão atual"});await manager.commit(b);
  await c.estudio.gravarMarca({nome:"Versão antiga"});await assert.rejects(manager.commit(c),e=>e.status===409);
  const d=await abrir();assert.equal((await d.estudio.marca()).nome,"Versão atual");
});

test("notificações de DM juntam mensagens e respeitam intervalo; views só avisam em marco grande", () => {
  const p={conta:{usuario:"ana",id:"ig-1"},seguidores:{total:286},videos:[{id:"v",n:{views:100}}],dms:{naoLidas:0}};
  const inicial=avaliarNotificacoes(p).estado;
  const lote=avaliarNotificacoes({...p,dms:{naoLidas:5}},inicial);
  assert.equal(lote.eventos.length,1); assert.match(lote.eventos[0].body,/5 conversa/);
  const repetida=avaliarNotificacoes({...p,dms:{naoLidas:12}},lote.estado);
  assert.equal(repetida.eventos.length,0); assert.equal(repetida.estado.pendentes,7);
  const aposIntervalo=avaliarNotificacoes({...p,dms:{naoLidas:17}}, {...repetida.estado,ultimoAvisoDm:new Date(Date.now()-31*60_000).toISOString()});
  assert.equal(aposIntervalo.eventos.length,1);
  const videoPequeno=avaliarNotificacoes({...p,videos:[{id:"v",n:{views:500}}]},inicial);
  assert.equal(videoPequeno.eventos.length,0);
  const videoGrande=avaliarNotificacoes({...p,videos:[{id:"v",n:{views:1200}}]},inicial);
  assert.equal(videoGrande.eventos.length,1);
});