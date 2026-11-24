import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {BioGrowth} from "../lib/bio-growth.mjs";
test("remarketing: segmenta só contatos com consentimento e separa Pix abandonado de cliente",async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"bio-rm-")),agora=Date.now(),iso=ms=>new Date(agora-ms).toISOString();
  const ev=(visitante,tipo,alvo,ms)=>({id:visitante+alvo,pagina_id:"p1",usuario_id:"u1",visitante,tipo,alvo,tela:"mobile",x:0,y:0,x2:0,y2:0,profundidade:0,criado_em:iso(ms)});
  const lead=(visitante,nome,contato,consent=true)=>({id:visitante,pagina_id:"p1",usuario_id:"u1",visitante,nome,canal:"whatsapp",contato,status:"lead",consentimento_em:consent?iso(9000):null,criado_em:iso(9000)});
  await fs.writeFile(path.join(dir,"bio-clientes.json"),JSON.stringify({leads:[lead("a","Ana","11999990001"),lead("b","Bia","11999990002"),lead("c","Caio","11999990003"),lead("d","Duda","11999990004"),lead("e","Eva","11999990005",false)],eventos:[ev("a","checkout","pix-gerado-1",5000),ev("b","checkout","botao-1",4000),ev("d","checkout","pix-gerado-1",3000)]}));
  await fs.writeFile(path.join(dir,"bio-paginas.json"),JSON.stringify([{id:"p1",usuario_id:"u1",slug:"minha-bio",ativa:true,config:{nome:"Minha bio",brinde:{ativo:true}}}]));
  const r=await new BioGrowth({cloud:false,base:{dados:dir}}).remarketing("u1",[{visitante:"d",status:"paid",centavos:1999,titulo:"1 mês"},{visitante:"a",status:"waiting",centavos:2990,titulo:"Pack"}]);
  const seg=Object.fromEntries(r.contatos.map(c=>[c.nome,c.segmento]));
  assert.deepEqual(seg,{Ana:"pix_abandonado",Bia:"plano_sem_pix",Caio:"so_lead",Duda:"cliente"});
  assert.equal(r.contagem.todos,4);assert.equal(r.contatos.find(c=>c.nome==="Ana").plano,"Pack");assert.equal(r.captura.ativa,true);
});
