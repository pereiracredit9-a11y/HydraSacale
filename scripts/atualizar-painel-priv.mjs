import fs from 'node:fs';
const edit=(p,fn)=>{const s=fs.readFileSync(p,'utf8'),r=fn(s);if(s===r)throw Error('Sem alteração: '+p);fs.writeFileSync(p,r);};
const rep=(s,a,b)=>{if(!s.includes(a))throw Error('Trecho não encontrado: '+a.slice(0,90));return s.replace(a,b);};
edit('lib/bio-growth.mjs',s=>{
 s='import {funilBio} from "./bio-funnel.mjs";\nimport {BioRegions} from "./bio-regions.mjs";\n'+s;
 s=rep(s,'const p=PERIODOS_PAINEL[periodo]?periodo:"30d",','const especifico=/^\\d{4}-\\d{2}-\\d{2}$/.test(String(periodo))&&Number.isFinite(Date.parse(periodo+"T03:00:00Z"))&&new Date(periodo+"T03:00:00Z").toISOString().slice(0,10)===periodo;\n  if(especifico){const desde=Date.parse(periodo+"T03:00:00Z");return{periodo,rotulo:"Dia "+periodo.split("-").reverse().join("/"),desde:new Date(desde).toISOString(),ate:new Date(desde+86400000).toISOString()};}\n  const p=PERIODOS_PAINEL[periodo]?periodo:"30d",');
 s=rep(s,'async painel(owner,pagina,tela="mobile",periodo="30d")','async painel(owner,pagina,tela="mobile",periodo="30d",pedidos=[])');
 s=rep(s,'funil:{visitas:visitantes.size,planos:unicos(planos),pixGerados:unicos(pixGerados),pixCopiados:unicos(pixCopiados)}','funil:funilBio(eventos,pedidos)');
 // Leads antigos continuam na lista de contatos, mas não aumentam as visitas do período.
 s=rep(s,'planos:planos.length,visitantes:visitantes.size,leads:leads.length','planos:planos.length,visitantes:unicos(eventos),leads:leads.filter(l=>l.criado_em>=jan.desde&&l.criado_em<jan.ate).length');
 s=rep(s,'dias=[1,7,30].includes(Number(dias))?Number(dias):7;const agora=Date.now(),desde=new Date(agora-dias*86400000).toISOString();','const periodo=String(dias)==="ontem"||/^\\d{4}-\\d{2}-\\d{2}$/.test(String(dias))?String(dias):({1:"24h",7:"7d",30:"30d"}[dias]||"7d"),jan=janelaPainel(periodo),agora=Date.now(),desde=jan.desde,ate=jan.ate;dias=({"24h":1,"7d":7,"30d":30})[jan.periodo]||jan.periodo;');
 s=rep(s,'.gte("criado_em",desde).order("criado_em",{ascending:false}).limit(20000)),this.banco(this.m.db.from("estudio_bio_paginas")','.gte("criado_em",desde).lt("criado_em",ate).order("criado_em",{ascending:false}).limit(20000)),this.banco(this.m.db.from("estudio_bio_paginas")');
 s=rep(s,'eventos=d.eventos.filter(e=>e.usuario_id===owner&&e.criado_em>=desde);','eventos=d.eventos.filter(e=>e.usuario_id===owner&&e.criado_em>=desde&&e.criado_em<ate);');
 s=rep(s,'const validos=(pedidos||[]).filter(p=>p.status!=="error")','const ids=new Set(paginas.map(p=>p.id));\n    const validos=(pedidos||[]).filter(p=>p.status!=="error"&&p.status!=="creating"&&p.ambiente!=="teste"&&ids.has(p.pagina_id)&&p.criado_em>=desde&&p.criado_em<ate)');
 const a=s.indexOf('const serie=[];for('),b=s.indexOf('\n    const lista=',a);
 s=s.slice(0,a)+`const diaLocal=s=>new Date(Date.parse(s)-3*3600000).toISOString().slice(0,10);
    const serie=[];const fim=Math.min(agora,Date.parse(ate))-1,inicio=Date.parse(desde);
    for(let t=inicio;t<=fim;t+=86400000){const dia=diaLocal(new Date(t).toISOString());if(serie.some(s=>s.dia===dia))continue;const ev=eventos.filter(e=>diaLocal(e.criado_em)===dia);serie.push({dia,visitantes:unicos(ev),pix:validos.filter(p=>diaLocal(p.criado_em)===dia).length,pagos:pagos.filter(p=>diaLocal(p.criado_em)===dia).length});}
    const ultimo=diaLocal(new Date(fim).toISOString());if(!serie.some(s=>s.dia===ultimo)){const ev=eventos.filter(e=>diaLocal(e.criado_em)===ultimo);serie.push({dia:ultimo,visitantes:unicos(ev),pix:validos.filter(p=>diaLocal(p.criado_em)===ultimo).length,pagos:pagos.filter(p=>diaLocal(p.criado_em)===ultimo).length});}
    `+s.slice(b);
 s=rep(s,'return{periodo:dias,atualizadoEm:','const regioes=await new BioRegions(this.m).resumo(owner,jan,validos);\n    return{periodo:dias,periodoRotulo:jan.rotulo,desde,ate,regioes,atualizadoEm:');
 s=rep(s,'funil:{visitas:vis.length,planos:unicos(planos),pixGerados:unicos(gerados),pixCopiados:unicos(copiados),pagos:new Set(pagos.map(p=>p.visitante).filter(Boolean)).size}','funil:funilBio(eventos,validos)');
 return s;
});
edit('server.mjs',s=>{
 s=rep(s,'import {BioGrowth,paginaPublica,limparPaginasPublicas}','import {BioRegions,regiaoRequisicao} from "./lib/bio-regions.mjs";\nimport {BioGrowth,janelaPainel,paginaPublica,limparPaginasPublicas}');
 s=rep(s,'if(partes[3]==="eventos")return responder(res,200,await bioGrowth.eventos(row,b));','if(partes[3]==="eventos"){const resultado=await bioGrowth.eventos(row,b);if(row.config.rastreamento?.ativo!==false)await bioRegions.registrar(row,b.visitante,regiaoRequisicao(req.headers)).catch(()=>{});return responder(res,200,resultado);}');
 // Instância única mantém as gravações locais serializadas.
 const marker=s.match(/const bioGrowth\s*=\s*new BioGrowth\([^;]+;/)?.[0];
 if(!marker)throw Error('Instância BioGrowth não encontrada');
 s=rep(s,marker,marker+'\nconst bioRegions=new BioRegions(integracoes);');
 const old=s.split('\n').find(l=>l.includes('seg[1]==="dashboard"')&&l.includes('bioGrowth.dashboard'));
 s=rep(s,old,`          if(m==="GET" && seg[1]==="dashboard"){
            const filtro=url.searchParams.get("dias")||7,jan=janelaPainel(({1:"24h",7:"7d",30:"30d"})[filtro]||filtro),owner=contextoHTTP.getStore().owner;
            const {pedidos}=await pagamentos.store.dados(owner,jan.desde,{ambiente:"producao",ate:jan.ate});
            res.setHeader("Cache-Control","no-store, private");return responder(res,200,await bioGrowth.dashboard(owner,filtro,pedidos));
          }`);
 return s;
});
edit('lib/payment-store.mjs',s=>s.replace('async dados(owner,desde,{integracao,ambiente}={})','async dados(owner,desde,{integracao,ambiente,ate}={})').replace("if(integracao)q=q.eq('integracao_id',integracao);if(ambiente)","if(ate)q=q.lt('criado_em',ate);if(integracao)q=q.eq('integracao_id',integracao);if(ambiente)").replace('r.criado_em>=desde&&(!integracao','r.criado_em>=desde&&(!ate||r.criado_em<ate)&&(!integracao'));
edit('public/js/app.mjs',s=>{
 s=rep(s,'(S.privDias||7)','encodeURIComponent(S.privDias||7)');
 s=rep(s,'S.privDias=Number(el.dataset.dias)||7','S.privDias=el.dataset.dias||7');
 s=rep(s,'document.addEventListener("change", async (ev) => {','document.addEventListener("change", async (ev) => {\n  if(ev.target.id==="privData"&&ev.target.value){S.privDias=ev.target.value;return carregarPrivPainel();}');
 return s;
});
edit('public/js/bio-dashboard-view.mjs',s=>{
 s='import {vFunil} from "./bio-funnel.mjs";\nimport {vRegioes} from "./bio-regions-view.mjs";\n'+s;
 s=rep(s,'[[1, "24 horas"], [7, "7 dias"], [30, "30 dias"]]','[[1, "24 horas"], ["ontem", "Ontem"], [7, "7 dias"], [30, "30 dias"]]');
 s=s.replaceAll('dias === v','String(dias) === String(v)');
 s=rep(s,'</div><button class="btn" data-acao="privAtualizar">','</div><label class="pv-data">Escolher dia<input type="date" id="privData" aria-label="Filtrar por dia, horário de Brasília" value="${/^\\d{4}-\\d{2}-\\d{2}$/.test(String(dias))?esc(dias):""}" max="${new Date(Date.now()-3*3600000).toISOString().slice(0,10)}"></label><button class="btn" data-acao="privAtualizar">');
 s=rep(s,'${dias === 1 ? "nas últimas 24h" : "nos últimos " + dias + " dias"}','${esc(d.periodoRotulo||"Período selecionado")}');
 const start=s.indexOf('<div class="pv-funil">'),end=s.indexOf('</section>',start);
 s=s.slice(0,start)+'${vFunil(f,{pagamento:true})}<p class="ajuda">Pedidos criados no período, nas suas páginas. Aprovações atualizadas pelo gateway; testes e cobranças avulsas do painel ficam fora.</p>'+s.slice(end);
 s=rep(s,'<div class="pv-grade tres">','${vRegioes(d.regioes,esc)}\n  <div class="pv-grade tres">');
 s=rep(s,'<h2>Dia a dia</h2>','<h2>Dia a dia</h2><small class="ajuda">Brasília · pedidos agrupados pelo dia de criação</small>');
 return s;
});
edit('public/js/bio-clients-v2.mjs',s=>{
 s='import {vFunil} from "./bio-funnel.mjs";\n'+s;
 const start=s.indexOf('<section class="clientes-funil"'),end=s.indexOf('</section>',start)+10;
 s=s.slice(0,start)+'${vFunil(f)}'+s.slice(end);
 s=rep(s,'<div class="clientes-metricas">','<div class="clientes-metricas clientes-metricas-funil">');
 s=rep(s,"const l=mimos||[];const novos=l.filter(m=>m.status==='novo').length;","const l=(mimos||[]).filter(m=>m.audio||m.mensagem&&!/^000201/.test(m.mensagem.trim()));const novos=l.filter(m=>m.status==='novo'&&m.confirmado).length;");
 s=rep(s,"m.verificavel?'Aguardando pagamento'","m.verificavel?(Date.now()-Date.parse(m.criadoEm)>86400000?'Sem confirmação há mais de 24h':'Aguardando pagamento')");
 s=rep(s,"<p>${esc(m.mensagem)}</p>","<p>${esc(m.mensagem)}</p>");
 s=rep(s,"Quando alguém enviar um mimo pela sua página, a mensagem e o áudio aparecem aqui.","Nenhum recado ou áudio recebido. Tentativas contendo apenas código Pix não aparecem como mensagens.");
 return s;
});
edit('lib/bio-mimo.mjs',s=>rep(s,'const mensagem=texto(b.mensagem,500);let audio=null,audioTipo=null;','const mensagem=texto(b.mensagem,500);if(/^000201/.test(mensagem))throw falha("O campo recado não aceita código Pix. Escreva uma mensagem.");let audio=null,audioTipo=null;'));
console.log('Painel, filtros e contagens atualizados.');
