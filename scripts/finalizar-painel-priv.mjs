import fs from 'node:fs';
let p='public/js/bio-funnel.mjs',s=fs.readFileSync(p,'utf8');s=s.replace('Copiar é opcional:','Copiar não confirma pagamento e é opcional:');fs.writeFileSync(p,s);
p='public/js/bio-clients-v2.mjs';s=fs.readFileSync(p,'utf8');
const start=s.indexOf('function vMimosBio'),end=s.indexOf('const foco=',start);
function vMimosBio(mimos,esc){
 const validos=(mimos||[]).filter(m=>m.audio||m.mensagem&&!/^000201/.test(m.mensagem.trim())),recebidos=validos.filter(m=>m.confirmado||!m.verificavel),pendentes=validos.filter(m=>m.verificavel&&!m.confirmado),novos=recebidos.filter(m=>m.status==='novo').length;
 const item=m=>`<article class="mimo ${m.status==='novo'&&m.confirmado?'novo':''}"><header><strong>${brl(m.centavos)}</strong><span class="mimo-pg ${m.confirmado?'ok':''}">${m.confirmado?'Pagamento confirmado':!m.verificavel?'Pix da sua chave · confirme no banco':Date.now()-Date.parse(m.criadoEm)>86400000?'Sem confirmação há mais de 24h':'Aguardando pagamento'}</span><small>${esc(new Date(m.criadoEm).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}))}</small></header>${m.mensagem?`<p>${esc(m.mensagem)}</p>`:''}${m.audio?`<audio controls preload="none" src="data:${esc(m.audioTipo)};base64,${esc(m.audio)}"></audio>`:''}${m.status==='novo'?`<button class="btn sm" data-acao="mimoLido" data-id="${esc(m.id)}">Marcar como visto</button>`:''}</article>`;
 return `<section class="cartao secao mimos-card"><div class="mimos-cab"><div><span class="rotulo">MIMOS</span><h2>Recados e áudios recebidos${novos?` <b class="mimos-novo">${novos} novo${novos>1?'s':''}</b>`:''}</h2></div></div>${recebidos.length?`<div class="mimos-lista">${recebidos.map(item).join('')}</div>`:'<p class="ajuda">Nenhum recado ou áudio com pagamento confirmado. Códigos Pix não são exibidos como mensagens.</p>'}${pendentes.length?`<details class="mimos-pendentes"><summary>${pendentes.length} tentativa(s) sem pagamento confirmado</summary><p class="ajuda">Gerar o Pix não confirma o mimo. Estas tentativas não contam como novos recados pagos.</p><div class="mimos-lista">${pendentes.map(item).join('')}</div></details>`:''}</section>`;
}
s=s.slice(0,start)+vMimosBio.toString()+'\n'+s.slice(end);
s=s.replace('class="clientes-hotspot"><span','class="clientes-hotspot" style="--hot-width:${100-i*4}%"><span');
fs.writeFileSync(p,s);
p='public/index.html';s=fs.readFileSync(p,'utf8').replace('bio-dashboard.css?v=3','bio-dashboard.css?v=4').replace('clients-workspace.css?v=1','clients-workspace.css?v=2');fs.writeFileSync(p,s);
p='public/sw.js';s=fs.readFileSync(p,'utf8').replace('estudio-shell-v156','estudio-shell-v157');fs.writeFileSync(p,s);
// A regra local exige uma nova versão do Companion em cada entrega.
for(const dir of ['extensao-story','public/js','tests'])for(const name of fs.readdirSync(dir)){const file=dir+'/'+name;if(!/\.(?:mjs|js|json|html|md)$/.test(name)||!fs.statSync(file).isFile())continue;const original=fs.readFileSync(file,'utf8'),next=original.replaceAll('4.123.0','4.124.0');if(next!==original)fs.writeFileSync(file,next);}
p='public/index.html';s=fs.readFileSync(p,'utf8').replaceAll('4.123.0','4.124.0');fs.writeFileSync(p,s);
