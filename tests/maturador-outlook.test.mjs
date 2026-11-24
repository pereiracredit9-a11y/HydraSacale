import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {analisarLista,validarLote,canonicoEmail,provedorEmail} from '../public/js/maturador-lote.mjs';
const source=await readFile(new URL('../extensao-story/maturador-outlook.js',import.meta.url),'utf8');
function node(text='',attrs={},kids={}){return{textContent:text,innerText:text,value:'',disabled:false,clicked:0,getAttribute:k=>attrs[k]??null,getBoundingClientRect:()=>({width:10,height:10}),querySelector:s=>(kids[s]||[])[0],querySelectorAll:s=>kids[s]||[],contains:()=>false,closest:()=>null,dispatchEvent(){},click(){this.clicked++;}};}
function setup(origin='https://outlook.live.com',map={}){const document={title:'Mail - ana@outlook.com - Outlook',querySelectorAll:s=>map[s]||[]},ctx={document,location:{origin},URL,Date,Event:class{},KeyboardEvent:class{},HTMLInputElement:{prototype:Object.defineProperty({},'value',{set(v){this.value=v;}})}};vm.runInNewContext(source,ctx);return{outlook:ctx.EstudioOutlook,document,ctx};}
const S={identity:'#mectrl_currentAccount_secondary,#mectrl_currentAccount_primary,[data-testid="account-email"]',body:'[role="document"],.allowTextSelection[data-testid="message-body"],div[id^="UniqueMessageBody"]',sender:'[data-testid="message-from"],[data-test-id="message-from"],[data-testid="sender-email"],.ms-Persona-primaryText [email],[aria-label^="From:"],[aria-label^="De:"]',to:'[data-testid="message-to"],[data-test-id="message-to"],[data-testid="recipient-email"],[aria-label^="To:"],[aria-label^="Para:"]',date:'time[datetime],[data-testid="message-date"]',email:'input[name="loginfmt"],input[type="email"]',next:'#idSIButton9,button[type="submit"],input[type="submit"]',password:'input[name="passwd"],input[type="password"]',loginIdentity:'#displayName,#idDiv_PWD_Username,#userDisplayName,[data-testid="identityBanner"]'};
test('lista mista aceita Outlook/Hotmail e mantém contas Microsoft distintas dos aliases Gmail',()=>{
  const r=analisarLista('ana@gmail.com senha1\nana@outlook.com:senha2\nEmail: bia@hotmail.com\nSenha do Outlook: senha3');
  assert.equal(r.itens.length,3);assert.deepEqual(r.erros,[]);assert.equal(r.itens[2].senha,'senha3');
  assert.equal(provedorEmail('ANA@OUTLOOK.COM'),'outlook');assert.equal(provedorEmail('ana@outlook.com.falso.test'),null);
  assert.notEqual(canonicoEmail('a.na@outlook.com'),canonicoEmail('ana@outlook.com'));
  assert.notEqual(canonicoEmail('ana@outlook.com'),canonicoEmail('ana@hotmail.com'));
  assert.equal(canonicoEmail('a.na+teste@googlemail.com'),canonicoEmail('ana@gmail.com'));
  assert.deepEqual(validarLote(r.itens.map((c,i)=>({...c,username:'conta'+i})),{senhaPadrao:'senhaIG123',senhas:r.itens.map(c=>c.senha)}),[]);
});
test('login Microsoft preenche e-mail uma vez e confere identidade antes da senha',()=>{
  const id=node(),next=node(),pw=node(),map={[S.email]:[id],[S.next]:[next]},{outlook}=setup('https://login.live.com',map);
  assert.equal(outlook.entrar('ana@outlook.com','segredo',{}).emailEnviado,true);assert.equal(id.value,'ana@outlook.com');assert.equal(next.clicked,1);
  assert.equal(outlook.entrar('ana@outlook.com','segredo',{email:true}).bloqueado,true);assert.equal(next.clicked,1);
  map[S.email]=[];map[S.password]=[pw];map[S.loginIdentity]=[node('outra@outlook.com')];
  assert.equal(outlook.entrar('ana@outlook.com','segredo',{}).bloqueado,true);assert.equal(pw.value,'');
  map[S.loginIdentity]=[node('ana@outlook.com')];assert.equal(outlook.entrar('ana@outlook.com','segredo',{}).senhaEnviada,true);assert.equal(pw.value,'segredo');
});
test('não escreve senha em origens externas nem em verificação Microsoft',()=>{
  for(const origin of ['https://login.live.com.falso.test','https://account.live.com','http://login.live.com'])assert.equal(setup(origin).outlook.entrar('ana@outlook.com','segredo',{}).bloqueado,true);
  const challenge='iframe[src*="captcha"],input[name="otc"],input[name="ProofConfirmation"],#idDiv_SAOTCS_Proofs,#idDiv_SAOTCC_Description';
  assert.equal(setup('https://login.live.com',{[challenge]:[node()]}).outlook.entrar('ana@outlook.com','segredo',{}).bloqueado,true);
});
test('após senha tenta caixa oficial uma vez no convite de recuperação, sem aprovar login por isso',()=>{
  const {outlook,document}=setup('https://account.live.com');
  document.body={innerText:'Ajude a proteger sua conta. Adicione um endereço de e-mail.'};
  assert.equal(outlook.entrar('ana@outlook.com','segredo',{}).abrirCaixa,undefined);
  const r=outlook.entrar('ana@outlook.com','segredo',{senha:Date.now()});
  assert.equal(r.abrirCaixa,true);assert.equal(r.pronto,undefined);
  assert.equal(outlook.entrar('ana@outlook.com','segredo',{senha:Date.now(),caixaDireta:true}).abrirCaixa,undefined);
});
test('não tenta caixa direta ao exigir código ou CAPTCHA mesmo depois da senha',()=>{
  const codigo='input[name="otc"],input[name="iOttText"],input[autocomplete="one-time-code"],#idTxtBx_SAOTCC_OTC,input[aria-label*="código" i],input[aria-label*="code" i],input[inputmode="numeric"],input[type="tel"]';
  const captcha='iframe[src*="captcha"],input[name="ProofConfirmation"],#idDiv_SAOTCS_Proofs,#idDiv_SAOTCC_Description';
  for(const seletor of[codigo,captcha]){
    const {outlook,document}=setup('https://account.live.com',{[seletor]:[node()]});
    document.body={innerText:'Ajude a proteger sua conta.'};
    const r=outlook.entrar('ana@outlook.com','segredo',{senha:Date.now()});
    assert.equal(r.abrirCaixa,undefined);assert.equal(r.bloqueado,true);
  }
});
function mail({sender='security@mail.instagram.com',to='ana@outlook.com',time=new Date().toISOString(),text='Instagram: seu código é 123456',identity='ana@outlook.com'}={}){
  const body=node(text),message=node('',{}, {[S.sender]:[node(sender)],[S.to]:[node(to)],[S.date]:time?[node('',{datetime:time})]:[]});body.closest=()=>message;
  return setup('https://outlook.live.com',{[S.identity]:[node(identity)],[S.body]:[body]});
}
test('Outlook aceita código só da conta correta, remetente Instagram e mensagem nova',()=>{
  const inicio=Date.now()-1000;assert.equal(mail().outlook.ler('ana@outlook.com',inicio,true).codigo,'123456');
  for(const options of [{sender:'fraude@outlook.com'},{to:'bia@outlook.com'},{time:new Date(inicio-60000).toISOString()},{time:''},{text:'Instagram códigos 123456 e 654321'}])assert.equal(mail(options).outlook.ler('ana@outlook.com',inicio,true).bloqueado,true);
  assert.equal(mail({identity:'bia@outlook.com'}).outlook.ler('ana@outlook.com',inicio,true).entrar,true);
  assert.equal(mail().outlook.ler('ana@outlook.com',inicio,false).pronto,true);
});
test('cabeçalho recolhido: lê mensagem aberta com Para Você, destinatário no rodapé e data brasileira por minuto',()=>{
  const agora=new Date(),texto='Hi, Someone tried to sign up for an Instagram account. Enter this confirmation code: 123456. This message was sent to ana@outlook.com.';
  const data=d=>`${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  const cabecalho='[email],[data-email],a[href^="mailto:"],button,[role="button"],[title],[aria-label],time,span';
  const para=node('Para: Você'),remetente=node('Instagram <no-reply@mail.instagram.com>'),hora=node('Ter, '+data(agora));
  const body=node(texto),message=node('',{}, {[S.to]:[para],[cabecalho]:[remetente,para,hora]});body.closest=()=>message;
  const {outlook}=setup('https://outlook.live.com',{[S.identity]:[node('ana@outlook.com')],[S.body]:[body]});
  assert.equal(outlook.ler('ana@outlook.com',+agora,true).codigo,'123456');
  assert.equal(para.clicked,0,'Não precisa expandir os detalhes');
  hora.textContent=data(new Date(+agora-120000));hora.innerText=hora.textContent;
  assert.equal(outlook.ler('ana@outlook.com',+agora,true).bloqueado,true);
  hora.textContent=data(agora);body.innerText=texto.replace('ana@outlook.com','outra@outlook.com');
  assert.equal(outlook.ler('ana@outlook.com',+agora,true).bloqueado,true);
});
test('pacote declara somente origens Microsoft específicas e carrega módulo antes do cadastro',async()=>{
  const manifest=JSON.parse(await readFile(new URL('../extensao-story/manifest.json',import.meta.url),'utf8')),background=await readFile(new URL('../extensao-story/background.js',import.meta.url),'utf8');
  for(const host of ['https://outlook.live.com/*','https://login.live.com/*'])assert.ok(manifest.optional_host_permissions.includes(host));
  assert.ok(background.indexOf('maturador-outlook.js')<background.indexOf('maturador-cadastro.js'));
});
