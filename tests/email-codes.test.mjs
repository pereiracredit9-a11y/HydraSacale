import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {consultarCaixas,juntarCodigos,tempoCodigo,vCodigos} from '../extensao-story/email-codes-core.mjs';
const source=await readFile(new URL('../extensao-story/email-reader.js',import.meta.url),'utf8');
function element(text='',attrs={},kids={}){return {textContent:text,innerText:text,children:[],getAttribute:k=>attrs[k]??null,getBoundingClientRect:()=>({width:20,height:20}),querySelector:s=>(kids[s]||[])[0]||null,querySelectorAll:s=>kids[s]||[],contains:()=>false};}
function reader({origin='https://mail.google.com',title='Inbox - ana@gmail.com',nodes={}}={}){
 const context=vm.createContext({location:{origin},document:{title,querySelectorAll:s=>nodes[s]||[],dispatchEvent(){}},KeyboardEvent:class{},setTimeout,Date});vm.runInContext(source,context);
 return options=>context.EstudioEmailReader.lerCaixaInstagram(options);
}
const avatarSel='#O365_MainLink_Me,#mectrl_main_trigger,[data-testid="mectrl_main_trigger"],#meInitialsButton,#mePhotoButton,#meControl,[data-testid="meControl"],[data-automationid="MeControl"],button[aria-label*="Account manager" i],button[aria-label*="Gerenciador de contas" i],button[aria-label*="Gestor de contas" i],button[title*="Account manager" i],button[title*="Gerenciador de contas" i]';
const identitySel='#mectrl_currentAccount_secondary,#mectrl_currentAccount_primary,[data-testid="account-email"],[data-testid="mectrl_currentAccount_secondary"]';
test('Outlook: reconhece botão novo e lê e-mail do painel sem usar remetentes da caixa',async()=>{
 const nodes={},avatar=element('LH',{'aria-label':'Gerenciador de contas de Liliana'});let clicks=0;
 avatar.click=()=>{clicks++;nodes[identitySel]=[element('liliana@outlook.com')];};nodes[avatarSel]=[avatar];
 nodes['[email]']=[element('intruso@outlook.com')];
 const r=await reader({origin:'https://outlook.live.com',title:'Email – Liliana – Outlook',nodes})({abrirMenu:true,lerCodigos:false});
 assert.equal(r.email,'liliana@outlook.com');assert.equal(clicks,1);assert.equal(r.avatar,true);
});
test('Outlook: endereços de remetentes e conta ambígua nunca viram identidade',async()=>{
 const nodes={[identitySel]:[element('a@outlook.com'),element('b@outlook.com')],'[email]':[element('spam@outlook.com')]};
 assert.equal((await reader({origin:'https://outlook.live.com',title:'Outlook',nodes})()).email,'');
});
function gmailRow(sender='security@mail.instagram.com',subject='123456 is your Instagram code',timestamp='2026-11-30T12:00:00Z'){
 return element('',{}, {'.yW [email],.yW [data-hovercard-id]':[element('',{email:sender})],'.bog':[element(subject)],'time[datetime],[data-testid="message-date"],[title]':[element('',{title:timestamp})]});
}
test('Gmail: captura código, remetente oficial e data de chegada, preservando zeros',async()=>{
 const row=gmailRow('no-reply@mail.instagram.com','001234 is your Instagram code');
 const r=await reader({nodes:{'tr.zA':[row]}})();assert.equal(r.codigos.length,1);assert.equal(r.codigos[0].email,'ana@gmail.com');assert.equal(r.codigos[0].codigo,'001234');assert.equal(r.codigos[0].recebidoEm,Date.parse('2026-11-30T12:00:00Z'));
});
test('nome Instagram em remetente falso não é aceito; código ambíguo é rejeitado',async()=>{
 const r=await reader({nodes:{'tr.zA':[gmailRow('security@mail.instagram.com.evil.test'),gmailRow('spam@example.com'),gmailRow('security@mail.instagram.com','Instagram code 123456 or 654321')]}})();assert.equal(r.codigos.length,0);
});
test('Instagram: código de login no corpo com copyright não confunde o ano com código',async()=>{
 const m=element('',{'data-internal-date':'1796039990000'},{'.gD[email]':[element('',{email:'security@mail.instagram.com'})]});
 const body=element('Instagram: use o código 876543 para login. Copyright 2026');body.closest=()=>m;
 const r=await reader({nodes:{'.adn .a3s':[body]}})();assert.equal(r.codigos[0].codigo,'876543');assert.equal(r.codigos[0].tipo,'Login');
});
test('leitor não executa em página externa nem usa título da mensagem para inventar conta',async()=>{
 assert.equal(await reader({origin:'https://example.com'})(),null);
 assert.equal((await reader({title:'Gmail',nodes:{'tr.zA':[gmailRow()]}})()).codigos.length,0);
});
test('Outlook: lê código da mensagem aberta e recusa destinatário de outra caixa',async()=>{
 const body=element('Instagram: código de login 654321. Copyright 2026');
 const from=element('',{email:'security@mail.instagram.com'}),recipient=element('',{email:'ana@outlook.com'});
 const m=element();m.querySelector=s=>s.includes('message-from')?from:null;
 m.querySelectorAll=s=>s.includes('message-to')?[recipient]:s.includes('time[')?[element('',{datetime:'2026-11-30T12:00:00Z'})]:[];
 body.closest=()=>m;
 const scan=reader({origin:'https://outlook.live.com',title:'Email – Ana – Outlook',nodes:{[identitySel]:[element('ana@outlook.com')],'[role="document"],.allowTextSelection[data-testid="message-body"],div[id^="UniqueMessageBody"]':[body]}});
 const r=await scan();assert.equal(r.codigos[0].codigo,'654321');assert.equal(r.codigos[0].email,'ana@outlook.com');assert.equal(r.codigos[0].tipo,'Login');
 recipient.getAttribute=k=>k==='email'?'bia@outlook.com':null;assert.equal((await scan()).codigos.length,0);
});
const agora=Date.parse('2026-11-30T12:00:30Z');
const caixa=(email,codigo='123456',recebidoEm=agora-30000)=>({email,provedor:'outlook',tabId:5,codigos:[{email,codigo,recebidoEm,tipo:'Login'}]});
test('histórico separa mesmo código em caixas distintas e deduplica consultas',()=>{
 const caixas=[caixa('a@outlook.com'),caixa('b@outlook.com')];let h=juntarCodigos([],caixas,agora);h=juntarCodigos(h,caixas,agora+10000);assert.equal(h.length,2);assert.equal(h[0].detectadoEm,agora);
 const html=vCodigos(h,'b@outlook.com',agora);assert.match(html,/data-copiar="1"/);assert.doesNotMatch(html,/a@outlook/);
});
test('tempo usa data real; sem data informa detecção; elimina código antigo e futuro',()=>{
 assert.equal(tempoCodigo({recebidoEm:agora-30000},agora),'Recebido há 30 s');
 assert.match(tempoCodigo({detectadoEm:agora-90000},agora),/Detectado há 1 min.*indisponível/);
 assert.equal(juntarCodigos([],[caixa('a@outlook.com','123456',agora-86400001),caixa('b@outlook.com','123456',agora+120000)],agora).length,0);
 const h=juntarCodigos([],[caixa('a@outlook.com','123456',null)],agora);assert.equal(juntarCodigos(h,[],agora+3600001).length,0);
});
test('histórico não mistura o e-mail declarado por mensagem com a caixa confirmada e escapa HTML',()=>{
 const c=caixa('a@outlook.com');c.codigos[0].email='b@outlook.com';assert.equal(juntarCodigos([],[c],agora).length,0);
 const html=vCodigos([{email:'<img src=x>',codigo:'123456',provedor:'gmail',tipo:'<script>',detectadoEm:agora}], '',agora);assert.doesNotMatch(html,/<img|<script>/);assert.match(html,/&lt;img/);
});
test('consulta exige licença e permissão e reúne resultados de múltiplos frames/caixas',async()=>{
 const calls=[];let liberado=false,perm=false;
 const api={runtime:{sendMessage:async()=>({liberado})},permissions:{contains:async()=>perm},tabs:{query:async q=>q.url[0].includes('google')?[{id:1}]:[{id:2}]},scripting:{executeScript:async o=>{calls.push(o);return [{result:null},{result:caixa(o.target.tabId===1?'a@gmail.com':'b@outlook.com')}];}}};
 await assert.rejects(consultarCaixas(api),/licença/);assert.equal(calls.length,0);liberado=true;
 assert.equal((await consultarCaixas(api)).caixas.length,0);assert.equal(calls.length,0);perm=true;
 const r=await consultarCaixas(api);assert.equal(r.caixas.length,2);assert.ok(calls.every(c=>c.target.allFrames));assert.equal(r.caixas[1].tabId,2);
});
test('consulta cai para quadro principal quando quadro externo não pode ser lido',async()=>{
 let n=0;const api={runtime:{sendMessage:async()=>({liberado:true})},permissions:{contains:async()=>true},tabs:{query:async()=>[{id:1}]},scripting:{executeScript:async o=>{n++;if(o.target.allFrames)throw Error('frame denied');return [{result:caixa('a@outlook.com')}];}}};
 assert.equal((await consultarCaixas(api)).caixas.length,2);assert.equal(n,4);
});
