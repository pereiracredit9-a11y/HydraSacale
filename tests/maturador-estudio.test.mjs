import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {novoEstudio,estudioDe,destinosEstudio,identidadesEstudio,validarEstudio,planejarEstudio,executarEstudio,vEstudioMaturador,instalarEstudioMaturador} from '../public/js/maturador-estudio.mjs';

function fixture(){return {...novoEstudio(),contas:[{username:'ana'},{username:'bia'}],selecionadas:['bia','ana'],perfil:{usuario:'marca',nome:'Marca',bio:'Minha bio',foto:''},base:'marca'};}
const apiContas=[{usuario:'ana',conta:'1',integracao:'i',rede:'instagram',ativa:true},{usuario:'bia',conta:'2',integracao:'i',rede:'instagram',ativa:true}];
const acervo=()=>({perfil:{usuario:'origem'},posts:[{id:'a',tipo:'post',midias:['a.jpg'],legenda:'Legenda original',selecionado:true},{id:'b',tipo:'post',midias:['b.mp4'],legenda:'Segunda legenda',selecionado:true}]});
test('identidade sem API mantém a ordem escolhida e gera finais distintos',()=>{const s=fixture();assert.equal(validarEstudio(s),true);assert.deepEqual(identidadesEstudio(s).map(c=>[c.username,c.novoUsuario]),[['bia','marca01'],['ana','marca02']]);assert.ok(destinosEstudio(s).every(c=>!c.api));});
test('conteúdo bloqueia todas as contas sem conexão ativa, identidade continua independente',()=>{const s={...fixture(),conteudo:true,acervos:[acervo()],apiContas:[apiContas[0],{...apiContas[1],precisaReconectar:true}]};assert.throws(()=>validarEstudio(s),/Conecte para publicar: @bia/);s.conteudo=false;assert.equal(validarEstudio(s),true);});
test('planeja conteúdo por destino, preserva legendas e aplica intervalo no fuso da conta',async()=>{const s={...fixture(),conteudo:true,acervos:[acervo()],apiContas,modo:'agora'};let calls=0;const p=await planejarEstudio(s,async()=>{calls++;return {agora:'2030-01-01T10:00:00',fuso:'America/Sao_Paulo'};});assert.equal(calls,2);assert.equal(p.length,4);assert.deepEqual(p.map(x=>x.conta.usuario),['bia','bia','ana','ana']);
  // A legenda de cada conta mantém o texto original e ganha enfeite próprio quando repetiria em outra conta.
  const enfeite=/\s+\p{Extended_Pictographic}\uFE0F?$/u;
  assert.deepEqual(p.map(x=>x.p.legenda.replace(enfeite,'')),['Legenda original','Segunda legenda','Legenda original','Segunda legenda']);
  assert.notEqual(p[0].p.legenda,p[2].p.legenda);
  assert.equal(p[0].agora,true);assert.equal(p[1].quando,'2030-01-01T10:03');});
test('data passada impede qualquer mudança de identidade ou envio',async()=>{const s={...fixture(),conteudo:true,acervos:[acervo()],apiContas,modo:'agendar',inicio:'2020-01-01T10:00'};let applied=0;await assert.rejects(executarEstudio(s,{api:async()=>({agora:'2030-01-01T10:00'}),aplicar:async()=>applied++}),/data futura/);assert.equal(applied,0);});
test('identidades executam em sequência e só depois inicia o conteúdo',async()=>{const s={...fixture(),conteudo:true,acervos:[acervo()],apiContas,modo:'rascunho'},events=[];let active=0;await executarEstudio(s,{api:async()=>({}),aplicar:async c=>{assert.equal(active++,0);events.push(c.username);await new Promise(r=>setTimeout(r,3));active--;return {usuarioFinal:c.novoUsuario};},publicar:async p=>{assert.equal(active,0);assert.equal(p.length,4);events.push('posts');return ['OK'];}});assert.deepEqual(events,['bia','ana','posts']);});
test('falha comum fica registrada e próxima conta continua; sucesso não repete ao retomar',async()=>{const s=fixture(),seen=[];const aplicar=async c=>{seen.push(c.username);if(c.username==='bia')throw Error('Foto não confirmada.');return {};};await executarEstudio(s,{aplicar});assert.deepEqual(seen,['bia','ana']);assert.equal(s.resultados[0].ok,false);await executarEstudio(s,{aplicar});assert.deepEqual(seen,['bia','ana','bia']);});
test('verificação de segurança interrompe as próximas identidades e o conteúdo',async()=>{const s=fixture();let n=0;await assert.rejects(executarEstudio(s,{aplicar:async()=>{n++;throw Error('Conclua a verificação de segurança no Instagram.');}}),/segurança/);assert.equal(n,1);assert.equal(s.resultados[0].ok,false);});
test('pausa acontece após a conta atual e retoma sem repetir o sucesso',async()=>{const s=fixture(),seen=[];await executarEstudio(s,{aplicar:async c=>{seen.push(c.username);s.parar=true;return {};}});assert.deepEqual(seen,['bia']);await executarEstudio(s,{aplicar:async c=>{seen.push(c.username);return {};}});assert.deepEqual(seen,['bia','ana']);});
test('troca do contexto interrompe antes de aplicar identidade',async()=>{const s=fixture();let n=0;await assert.rejects(executarEstudio(s,{confere:()=>false,aplicar:async()=>n++}),/conta do Estúdio mudou/);assert.equal(n,0);});
test('interface identifica, seleciona, carrega referência e avança até revisão sem API de publicação',async()=>{
  const before=globalThis.document,events={},S={aba:'maturador',loginUsuario:{id:'u'}};let notices=[];
  globalThis.document={addEventListener:(type,fn)=>events[type]=fn};
  try{
    instalarEstudioMaturador(S,async()=>{throw Error('Sem integração API');},()=>{},t=>notices.push(t),{pedir:async(_t,_r,p)=>p.listarContas?{ok:true,tabId:8,contas:[{username:'Ana'},{username:'bia'}]}:{ok:true,perfil:{usuario:'marca',nome:'Marca',bio:'Bio da referência',foto:''}}});
    const click=async(a,extra={})=>events.click({target:{closest:()=>({dataset:{estudio:a,...extra}})}});
    await click('identificar');const s=estudioDe(S);assert.deepEqual(s.contas.map(c=>c.username),['ana','bia']);
    await click('todas');await click('proximo');assert.equal(s.passo,1);
    await click('usar-referencia',{username:'marca'});assert.equal(s.perfil.nome,'Marca');
    events.change({target:{dataset:{estudioCampo:'nome'},value:'Nome revisado',type:'text'}});assert.equal(s.perfil.nome,'Nome revisado');
    await click('proximo');assert.equal(s.passo,2);assert.equal(s.busy,false);assert.deepEqual(notices,[]);
  }finally{globalThis.document=before;}
});
test('interface mantém texto não confiável escapado e revisão com destinos explícitos',()=>{const S={loginUsuario:{id:'u'},estudioMaturador:{key:'u/local/local',...fixture(),passo:2}};S.estudioMaturador.perfil.usuario='<img onerror=x>';const html=vEstudioMaturador(S);assert.ok(html.includes('&lt;img onerror=x&gt;'));assert.ok(html.includes('@bia'));assert.ok(html.includes('@marca01'));assert.ok(!html.includes('<img onerror=x>'));});

const source=await readFile(new URL('../extensao-story/instagram-workspace.js',import.meta.url),'utf8');
test('descoberta lê apenas o diálogo de contas, deduplica e nunca clica nas contas',async()=>{
  let clicks=0;const img={src:'https://s.cdninstagram.com/a.jpg'},row={querySelector:()=>img,textContent:'ana'};
  const label={textContent:'ana',children:[],parentElement:row,getClientRects:()=>[1]},outside={...label,textContent:'sugestao'};
  const dialog={textContent:'Trocar de conta ana',getClientRects:()=>[1],querySelectorAll:q=>q==='span,a'?[label,label]:[],querySelector:()=>null};
  const doc={querySelectorAll:q=>q==='[role="dialog"],dialog'?[dialog]:[outside],dispatchEvent:()=>clicks++};
  const chrome={scripting:{executeScript:async({func})=>{const script=vm.runInNewContext('('+func.toString()+')',{document:doc,URL,Map,KeyboardEvent:class{},setTimeout});return [{result:await script()}];}}};
  const context=vm.createContext({chrome});vm.runInContext(source,context);const r=await context.EstudioInstagramWorkspace.listar(1);assert.deepEqual(JSON.parse(JSON.stringify(r.contas)),[{username:'ana',fotoUrl:img.src}]);assert.equal(clicks,0);
});
test('referência recusa outro usuário ou uma foto fora dos domínios autorizados',async()=>{
  const context=vm.createContext({URL,EstudioInstagramSession:{read:async()=>({data:{user:{username:'outra'}}})}});vm.runInContext(source,context);await assert.rejects(context.EstudioInstagramWorkspace.perfil(1,'ana'),/não confirmou/);
  context.EstudioInstagramSession.read=async()=>({data:{user:{username:'ana',profile_pic_url:'https://evil.test/foto.jpg'}}});await assert.rejects(context.EstudioInstagramWorkspace.perfil(1,'ana'),/origem inválida/);
});
