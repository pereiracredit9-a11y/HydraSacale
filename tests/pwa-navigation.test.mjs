import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {Notificacoes} from '../lib/notificacoes.mjs';
test('notificação abre o painel na integração e conta corretas',()=>{
  const n=new Notificacoes({p:{dados:'.'},scopeContext:{integracao:'integracao-a',accountId:'conta-b'}},{env:{SITE_URL:'https://estudio.test'}});
  assert.equal(n.urlEvento({url:'/#posts'}),'/painel?integracao=integracao-a&conta=conta-b#posts');assert.match(n.urlEvento({url:'https://externo.test'}),/^\/painel\?/);
});
test('clique do push prioriza painel, trata URL inválida e bloqueia origem externa',async()=>{
  const listeners={},calls=[],self={location:{origin:'https://estudio.test'},addEventListener:(k,v)=>listeners[k]=v,clients:{matchAll:async()=>[{url:'https://estudio.test/',navigate:async()=>calls.push('landing'),focus:async()=>{}},{url:'https://estudio.test/painel',navigate:async u=>calls.push(u),focus:async()=>calls.push('focus')}],openWindow:async u=>calls.push(u)}};
  vm.runInNewContext(await readFile(new URL('../public/sw.js',import.meta.url),'utf8'),{self,URL});
  const click=async url=>{let p;listeners.notificationclick({notification:{data:{url},close(){}},waitUntil:x=>p=x});await p;};
  await click('/?integracao=a&conta=b#posts');assert.deepEqual(calls,['https://estudio.test/painel?integracao=a&conta=b#posts','focus']);calls.length=0;
  await click('https://externo.test');assert.deepEqual(calls,[]);await click('http://[');assert.match(calls[0],/\/painel#semana$/);
  calls.length=0;self.clients.matchAll=async()=>[];await click('/painel#ajustes');assert.equal(calls[0],'https://estudio.test/painel#ajustes');
});

test('ativação solicita permissão no clique, reutiliza assinatura e conecta eventos',async()=>{
  const calls=[],sub={toJSON:()=>({endpoint:'fixture'})},reg={showNotification:async()=>calls.push('notificacao-sistema'),pushManager:{getSubscription:async()=>sub,subscribe:async()=>{throw Error('Não deveria criar outra assinatura');}}};
  const sandbox={window:{isSecureContext:true,PushManager:{},Notification:{}},Notification:{permission:'granted',requestPermission:async()=>{calls.push('permissao');return 'granted';}},navigator:{serviceWorker:{ready:Promise.resolve(reg)}},Uint8Array,atob,setTimeout,clearTimeout};
  const source=(await readFile(new URL('../public/js/pwa.mjs',import.meta.url),'utf8')).replace(/^import.*\r?\n/gm,'').replaceAll('export ','');vm.createContext(sandbox);vm.runInContext(source,sandbox);
  const key=Buffer.alloc(65,1).toString('base64url');await sandbox.ativarNotificacoes(async(p,o)=>{calls.push(p+':'+(o?.metodo||'GET'));return {publicKey:key};});
  assert.deepEqual(calls,['permissao','notificacoes/vendas:GET','notificacoes/vendas/dispositivo:POST','notificacoes:POST','notificacao-sistema','notificacoes/eventos:POST']);
});

test('push usa notificação do sistema mesmo com o painel aberto',async()=>{
  const listeners={},notificacoes=[];
  const self={addEventListener:(k,v)=>listeners[k]=v,registration:{showNotification:async(t,o)=>notificacoes.push({t,o})}};
  vm.runInNewContext(await readFile(new URL('../public/sw.js',import.meta.url),'utf8'),{self,URL});
  let entrega;listeners.push({data:{json:()=>({title:'Nova conversa',body:'Mensagem recebida',url:'/painel#direct',tag:'conversa-1'})},waitUntil:p=>entrega=p});await entrega;
  assert.equal(notificacoes[0].t,'Nova conversa');assert.equal(notificacoes[0].o.data.url,'/painel#direct');assert.equal(notificacoes[0].o.body,'Mensagem recebida');
});

test('lembrete usa o sistema sem pedir permissão automaticamente',async()=>{
  const exibidas=[];
  const sandbox={window:{isSecureContext:true,Notification:{}},Notification:{permission:'granted',requestPermission:async()=>{throw Error('Não deve pedir permissão');}},navigator:{serviceWorker:{ready:Promise.resolve({showNotification:async(t,o)=>exibidas.push({t,o})})}},setTimeout,clearTimeout};
  const source=(await readFile(new URL('../public/js/pwa.mjs',import.meta.url),'utf8')).replace(/^import.*\r?\n/gm,'').replaceAll('export ','');vm.createContext(sandbox);vm.runInContext(source,sandbox);
  await sandbox.mostrarNotificacaoSistema('Hora de criar',{body:'Abra a Semana',tag:'lembrete'});
  assert.equal(exibidas.length,1);assert.equal(exibidas[0].o.data.url,'/painel#semana');
  sandbox.Notification.permission='denied';await assert.rejects(sandbox.mostrarNotificacaoSistema('Hora de criar'),/Ative as notificações/);assert.equal(exibidas.length,1);
});
