import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizarBoasVindas,vBoasVindas} from '../public/js/bio-welcome.mjs';
import {segundosRestantesPix,iniciarPixUI} from '../public/js/bio-pix-ui.mjs';
import {normalizarEntregavel} from '../public/js/bio-growth-config.mjs';
import {gruposTelegram,urlTelegram} from '../public/js/bio-telegram-links.mjs';
import {renderBio} from '../public/js/bio-template.mjs';
import {vIdentidadeBio} from '../public/js/bio-identity-view.mjs';
import {readFile} from 'node:fs/promises';
test('contador acompanha 60 segundos sem declarar cancelamento de um Pix válido',()=>{
 assert.equal(segundosRestantesPix(1000,1000),60);assert.equal(segundosRestantesPix(1000,30500),31);assert.equal(segundosRestantesPix(1000,61000),0);assert.equal(segundosRestantesPix(1000,999999),0);
});
test('o mesmo Pix não ganha novo prazo ao reabrir e pagamento de outro pedido não o confirma',async()=>{
 const eventos={},ids={};let agora=0,tick;
 for(const id of ['bioPixDialog','bioPixCodigo','bioPixTempo','bioPixContador','bioPixBarra','bioPixTempoAjuda','bioPixCopiarRotulo','bioPixCopiar'])ids[id]={textContent:'',dataset:{},style:{},addEventListener:(nome,f)=>eventos['dialog-'+nome]=f};
 ids.bioPixDialog.open=true;ids.bioPixDialog.dataset.pixPedido='pedido-1';ids.bioPixCodigo.value='codigo-1';
 iniciarPixUI({getElementById:id=>ids[id],addEventListener:(n,f)=>eventos[n]=f},{agora:()=>agora,repetir:f=>{tick=f;return 1;},cancelar:()=>{}});
 eventos['bio-pix-evento']({detail:{acao:'gerado'}});await Promise.resolve();assert.equal(ids.bioPixTempo.textContent,'01:00');
 agora=30000;tick();assert.equal(ids.bioPixTempo.textContent,'00:30');eventos['dialog-close']();eventos['bio-pix-evento']({detail:{acao:'gerado'}});await Promise.resolve();assert.equal(ids.bioPixTempo.textContent,'00:30');
 eventos['bio-pago']({detail:{pedido:'outro'}});assert.equal(ids.bioPixTempo.textContent,'00:30');agora=61000;tick();assert.equal(ids.bioPixTempo.textContent,'00:00');assert.match(ids.bioPixTempoAjuda.textContent,/continua disponível/);
 eventos['bio-pago']({detail:{pedido:'pedido-1'}});assert.equal(ids.bioPixTempo.textContent,'✓');
});
test('boas-vindas só promete entrega na página pública com WhatsApp e presente configurados',()=>{
 assert.equal(vBoasVindas({}),'');assert.match(vBoasVindas({},{preview:true}),/EXEMPLO/);
 const b=normalizarBoasVindas({numero:'+55 (11) 99999-9999',presente:'https://example.com/presente'}),html=vBoasVindas({boasVindas:b});
 assert.match(html,/https:\/\/wa.me\/5511999999999/);assert.match(html,/https:\/\/example.com\/presente/);assert.doesNotMatch(html,/sortead|sorteio/);
 assert.equal(vBoasVindas({boasVindas:{...b,ativo:false}}),'');assert.equal(normalizarBoasVindas({presente:'javascript:alert(1)'}).presente,'');
});
test('Telegram é um item da área e links privados não vazam no HTML público antes de pagar',()=>{
 const entregavel=normalizarEntregavel({tipo:'area',itens:[{tipo:'telegram',titulo:'Meu grupo',valor:'https://t.me/+convite_privado'}]});
 assert.equal(entregavel.itens[0].tipo,'telegram');assert.equal(gruposTelegram(entregavel.itens).length,1);
 assert.equal(urlTelegram('https://t.me.evil.example/grupo'),'');assert.equal(urlTelegram('https://example.com/grupo'),'');assert.equal(urlTelegram('http://t.me/grupo'),'');
 assert.equal(gruposTelegram([{tipo:'link',valor:'https://t.me/+legado'}]).length,1);
 const html=renderBio({nome:'Ana',slug:'ana-bio',entregavel});assert.ok(!html.includes('convite_privado'));
 assert.ok(renderBio({nome:'Ana',slug:'ana-bio',entregavel},{teste:true}).includes('convite_privado'));
});
test('identidade vem antes de redes e traduções e o campo Pix força fundo e texto legíveis',async()=>{
 const esc=s=>String(s??'').replaceAll('<','&lt;'),html=vIdentidadeBio({nome:'Ana',usuario:'ana',descricao:'Olá',botoes:[]},esc,()=> '');
 assert.ok(html.indexOf('data-bio-field="nome"')<html.indexOf('Redes sociais'));assert.ok(html.indexOf('Redes sociais')<html.indexOf('Traduções'));
 const css=await readFile(new URL('../public/css/bio-public.css',import.meta.url),'utf8');assert.match(css,/#bioPixDialog #bioPixCodigo\{background:#f3f5f8!important;color:#435065!important/);
});
