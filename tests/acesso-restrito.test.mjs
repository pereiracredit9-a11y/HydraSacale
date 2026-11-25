import test from "node:test";
import assert from "node:assert/strict";
import {ehRestrito,rotaPermitida} from "../lib/acesso-restrito.mjs";
test("conta restrita: pela metadata ou pela lista de e-mails",()=>{
  assert.equal(ehRestrito({app_metadata:{acesso:"restrito"}},{}),true);
  assert.equal(ehRestrito({email:"Yuri@X.com"},{ESTUDIO_USUARIOS_RESTRITOS:"a@b.com, yuri@x.com"}),true);
  assert.equal(ehRestrito({email:"outro@x.com",app_metadata:{}},{ESTUDIO_USUARIOS_RESTRITOS:"yuri@x.com"}),false);
  assert.equal(ehRestrito(null,{}),false);
});
test("conta restrita só alcança bio-priv, pagamentos e a lista (leitura) de integrações",()=>{
  for(const r of ["bio-priv","pagamentos"])for(const m of ["GET","POST","PUT","DELETE"])assert.equal(rotaPermitida([r,"x"],m),true);
  assert.equal(rotaPermitida(["integracoes"],"GET"),true);
  assert.equal(rotaPermitida(["integracoes"],"POST"),false);
  assert.equal(rotaPermitida(["integracoes","conectar"],"GET"),false);
  for(const r of ["estado","itens","maturador","telegram","clonador","workspace","admin","minha-conta","extensao-licenca","email-pool","notificacoes","cofre"])assert.equal(rotaPermitida([r],"GET"),false,r);
});
test('conta restrita permite ajustes de vendas sem liberar outras notificações',()=>{
 for(const suffix of [[],['dispositivo'],['processar'],['teste']])for(const method of ['GET','PATCH','POST','DELETE'])assert.equal(rotaPermitida(['notificacoes','vendas',...suffix],method),true);
 assert.equal(rotaPermitida(['notificacoes','eventos'],'POST'),false);
 assert.equal(rotaPermitida(['notificacoes','preferencias'],'PATCH'),false);
});
