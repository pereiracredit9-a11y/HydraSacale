import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {selecionarCaptura} from '../extensao-story/profile-zip.mjs';
import {montarPlano,executarPlano,vLotePerfil} from '../public/js/profile-batch.mjs';
import {aplicarIdentidadePerfil} from '../public/js/profile-identity.mjs';
const sessionCode=await readFile(new URL('../extensao-story/instagram-session.js',import.meta.url),'utf8');
const transportCode=await readFile(new URL('../extensao-story/story-transport.js',import.meta.url),'utf8');
test('quantidade limita os vídeos recentes e preserva suas legendas',()=>{
  const p=(id,data,tipo)=>({id,data,legenda:'Legenda '+id,midias:[{tipo}]});
  const posts=[p('a',1,'video'),p('foto',2,'image'),p('b',3,'video'),p('c',4,'video')];
  assert.deepEqual(selecionarCaptura(posts,{tipo:'video',limite:2}).map(p=>[p.id,p.legenda]),[['c','Legenda c'],['b','Legenda b']]);
  assert.equal(selecionarCaptura(posts,{tipo:'video'}).length,3);assert.equal(selecionarCaptura(posts).length,4);
  assert.throws(()=>selecionarCaptura(posts,{limite:0}));
});
test('agendar inicia na data escolhida e distribui com ritmo visível',()=>{
  const d={perfil:{usuario:'origem'},posts:[1,2].map(id=>({id:String(id),selecionado:true,legenda:'Texto',midias:['a.jpg']}))},c={integracao:'i',conta:'c',rede:'instagram',usuario:'destino'};
  const p=montarPlano([d],[c],{0:['i/c']},{modo:'agendar',inicio:'2027-02-10T15:30'});
  assert.deepEqual(p.map(x=>x.quando),['2027-02-10T15:30','2027-02-10T19:30']);
  const html=vLotePerfil({dados:d,lote:{contas:[c],mapa:{},modo:'agendar'}});assert.ok(!html.includes('Intervalo em minutos'));assert.ok(!html.includes('Criar rascunhos'));assert.match(html,/Data e hora/);
});
test('Reels usa a sessão web, pagina e mantém o vídeo e a legenda',async()=>{
  const calls=[],ctx={URL,URLSearchParams,AbortSignal,btoa,crypto:webcrypto,chrome:{runtime:{id:'ext'},cookies:{get:async({name})=>({value:name==='ds_user_id'?'123':'secret'})},storage:{local:{get:async()=>({storyDeviceId:'device'})}},declarativeNetRequest:{updateSessionRules:async()=>{}}},EstudioInstagramSession:{read:async(path,o)=>{calls.push({path,o});return {items:[{media:{pk:'99',media_type:2,product_type:'clips',caption:{text:'Legenda certa'},video_versions:[{url:'https://s.cdninstagram.com/reel.mp4',width:1080,height:1920}]}}],paging_info:{more_available:true,max_id:'pagina2'}};}}};
  vm.runInNewContext(transportCode,ctx);const r=await ctx.EstudioStoryTransport.profileArchiveRead({username:'origem',userId:'77',section:'reels',cursor:'pagina1',actor:'123'});
  assert.equal(calls[0].o.form.max_id,'pagina1');assert.equal(calls[0].o.method,'POST');assert.equal(calls[0].o.actor,'123');assert.equal(r.posts[0].midias[0].tipo,'video');assert.equal(r.posts[0].legenda,'Legenda certa');assert.equal(r.cursor,'pagina2');assert.equal(r.posts[0].reel,true);
});
test('a capa de um Reel sem vídeo nunca vira imagem concluída',async()=>{
  const ctx={URL,URLSearchParams,AbortSignal,btoa,crypto:webcrypto,chrome:{runtime:{id:'ext'},cookies:{get:async({name})=>({value:name==='ds_user_id'?'123':'secret'})},storage:{local:{get:async()=>({storyDeviceId:'device'})}},declarativeNetRequest:{updateSessionRules:async()=>{}}},EstudioInstagramSession:{read:async()=>({items:[{pk:'99',media_type:2,image_versions2:{candidates:[{url:'capa.jpg'}]}}]})}};
  vm.runInNewContext(transportCode,ctx);await assert.rejects(ctx.EstudioStoryTransport.profileArchiveRead({username:'origem',userId:'77',section:'reels'}),/capa sem/);
});
test('troca usa o seletor e só conclui após confirmar o destino pela sessão',async()=>{
  let user='primeira',clicked=0,reads=0;
  const label={textContent:'segunda',getClientRects:()=>[{}],closest:()=>({matches:()=>false,click:()=>{clicked++;user='segunda';}})};
  const dialog={getClientRects:()=>[{}],querySelectorAll:()=>[label]};
  const ctx={setTimeout:(fn,ms)=>{if(ms>=30000)return 0;fn();return 0;},clearTimeout:()=>{},chrome:{tabs:{query:async()=>[{id:1,active:true}]},scripting:{executeScript:async({func,args,world})=>{
    if(world==='MAIN'){reads++;return [{result:{data:{user:{username:user}}}}];}
    const code='('+func.toString()+')(...args)';return [{result:await vm.runInNewContext(code,{args,document:{querySelectorAll:s=>s==='[role="dialog"]'?[dialog]:[]},setTimeout:fn=>fn()})}];
  }}}};vm.runInNewContext(sessionCode,ctx);
  const r=await ctx.EstudioInstagramSession.ensure(1,'segunda');assert.equal(r.username,'segunda');assert.equal(clicked,1);assert.equal(reads,2);
  await ctx.EstudioInstagramSession.ensure(1,'segunda');assert.equal(clicked,1);
});
test('clonagem imediata passa aparelho e limpeza para cada destino explicitamente',async()=>{
  const contas=[1,2].map(n=>({integracao:'i'+n,conta:'c'+n,usuario:'destino'+n,rede:'instagram'})),d={perfil:{usuario:'origem'},posts:[{id:'a',legenda:'Legenda',selecionado:true,midias:['a.jpg']}],abrir:async()=>new File(['foto'],'a.jpg',{type:'image/jpeg'})};
  const plano=montarPlano([d],contas,{0:['i1/c1','i2/c2']},{modo:'agora',limpar:true,aparelho:'iphone'});plano.forEach(x=>x.config={uploadDireto:false});const calls=[];
  await executarPlano(plano,async(p,o)=>{calls.push({p,o});return {id:'novo',midias:0};});
  const uploads=calls.filter(c=>c.p.includes('/midia?'));assert.equal(uploads.length,2);assert.equal(JSON.parse(decodeURIComponent(uploads[0].o.cabecalhos['x-perfil-metadados'])).aparelho,'iphone');
  const sends=calls.filter(c=>c.p.endsWith('/agendar'));assert.equal(sends.length,2);assert.deepEqual(sends[0].o.corpo,{agora:true,clonar:false});assert.equal(sends[1].o.cabecalhos['x-estudio-conta'],'c2');
  assert.match(vLotePerfil({dados:d,lote:{contas,mapa:{},modo:'agora',aparelho:'iphone'}}),/data-perfil-lote="aparelho"/);
});
test('foto e bio aguardam a conclusão real do job de cada conta',async()=>{
  const calls=[];let polls=0;
  const pedir=async(tipo,_result,p)=>{calls.push({tipo,p});if(tipo==='ESTUDIO_STORY_DIAGNOSTICAR')return {ok:true,selecionada:9};if(tipo==='ESTUDIO_MAT_START')return {ok:true,job:{id:'job'}};return {ok:true,job:{id:'job',status:++polls===1?'ativo':'concluido'}};};
  await aplicarIdentidadePerfil({username:'destino',bio:'Bio',foto:'data:image/jpeg;base64,x',ownerKey:'u/i/c'},{pedir,esperar:async()=>{}});
  assert.equal(polls,2);assert.equal(calls[1].p.config.username,'destino');assert.equal(calls[1].p.ownerKey,'u/i/c');assert.equal(calls[1].p.config.navegar,false);
});

test('troca de conta: só aceita o diálogo que é o seletor, fecha outros diálogos e rola até a conta', async () => {
  const { readFile } = await import('node:fs/promises');
  const f = await readFile(new URL('../extensao-story/instagram-session.js', import.meta.url), 'utf8');
  assert.match(f, /const ehSeletor=d=>SELETOR\.test/);                 // não usa mais "o primeiro diálogo visível"
  assert.match(f, /dialog=dialogos\(\)\.find\(ehSeletor\)/);
  assert.match(f, /aria-label="Fechar"\],\[aria-label="Close"\]/);      // fecha Novo/Nota/notificações antes
  assert.match(f, /clicar\(row\);return \{clicked:true\}/);assert.match(f, /'pointerdown','mousedown','pointerup','mouseup'/);   // clique real, não só .click()
  assert.match(f, /alvoClique=t===0\?open\.fundo:t===1\?open\.clicavel:/);assert.match(f, /empate\[empate\.length-1\]/);assert.match(f, /clique em: /);   // o mais interno, não o contêiner de foraassert.match(f, /a conta ativa continua @/);
  assert.match(f, /diálogos abertos: /);                                // erro diz o que a tela tinha
  assert.doesNotMatch(f, /let dialog=\[\.\.\.document\.querySelectorAll\('\[role="dialog"\]'\)\]\.find\(visible\)/);
});

test('achar a aba: diagnóstico mantém as abas mesmo se a troca falhar, o selo marca a aba e a ponte repassa o pedido', async () => {
  const { readFile } = await import('node:fs/promises');
  const rd = n => readFile(new URL('../extensao-story/' + n, import.meta.url), 'utf8');
  const [bg, ponte, selo, sess] = await Promise.all([rd('background.js'), rd('content-bridge.js'), rd('aba-selo.js'), rd('instagram-session.js')]);
  assert.doesNotMatch(bg, /return \{ok:false,versao:VERSAO,abas:\[\],note:e\.message\}/);   // antes: a falha da troca apagava as abas
  assert.match(bg, /erroTroca=e\.message/);assert.match(bg, /msg\.marcar===true/);
  assert.match(bg, /importScripts\("aba-selo\.js"/);
  assert.match(ponte, /marcar:event\.data\.marcar===true/);
  assert.match(selo, /estudio-selo-aba/);assert.match(selo, /pointer-events:none/);assert.doesNotMatch(selo, /innerHTML/);  // texto puro, não clicável
  assert.match(sess, /let fila=Promise\.resolve\(\)/);assert.match(sess, /Promise\.race\(\[garantir\(tabId,username\)/);
  assert.doesNotMatch(sess, /Aguarde a troca de conta em andamento/);                     // trocas em fila, não recusadas
});
test('identidade: checa a extensão antes e não espera 60 s por conta quando ela não responde', async () => {
  const { aplicarIdentidadePerfil } = await import('../public/js/profile-identity.mjs');
  const fonte = await (await import('node:fs/promises')).readFile(new URL('../public/js/profile-identity.mjs', import.meta.url), 'utf8');
  assert.match(fonte, /conferir=pedir===pedirCompanion/);assert.match(fonte, /A extensão não respondeu em 10 segundos/);assert.match(fonte, /Não encontrei nenhuma aba do Instagram/);
  const chamadas = [];const pedir = async tipo => { chamadas.push(tipo); return tipo === 'ESTUDIO_STORY_DIAGNOSTICAR' ? { ok: true, selecionada: 3, abas: [{ id: 3 }] } : { ok: true, job: { id: 'j', status: 'concluido' } }; };
  await aplicarIdentidadePerfil({ username: 'x', bio: 'b', ownerKey: 'k' }, { pedir, esperar: async () => {} });
  assert.equal(chamadas.filter(t => t === 'ESTUDIO_STORY_DIAGNOSTICAR').length, 1);       // com pedir injetado (teste) não há checagem extra
});

test('Central de Contas: roteiro real (cartão "N perfil" → linha Nome/Nome de usuário), clique real e etapa de nome', async () => {
  const { readFile } = await import('node:fs/promises');
  const f = await readFile(new URL('../extensao-story/accountcenter-background.js', import.meta.url), 'utf8');
  assert.match(f, /procura\(\/\^\\d\+ \(perfil\|perfis\|profiles\?\)\$\/\)/);                              // abre o perfil pelo cartão "1 perfil" (a tela mostra o e-mail, não o @)
  assert.match(f, /empate\[empate\.length-1\]/);assert.match(f, /'pointerdown','mousedown','pointerup','mouseup'/);   // mais interno + clique real
  assert.match(f, /LINHA=ehNome\?\/\^\(nome\|name\)\$\/:\/\^\(nome de usuario\|username\)\$\//);            // "Nome" e "Nome de usuário" são linhas diferentes
  assert.match(f, /linha\.fundo:t===1\?linha\.clicavel/);                            // tenta interno, clicável e pai até o campo aparecer
  assert.match(f, /trocarNome/);assert.match(f, /rodarPagina\(tabId,nome,clean\(atual\),'nome',ctx\)/);assert.match(f, /EstudioAccountCenter=\{variantes,trocarUsuario,trocarNome/);
  const bg = await readFile(new URL('../extensao-story/maturador-background.js', import.meta.url), 'utf8');
  assert.match(bg, /step\.id==='nome'/);assert.match(bg, /trocarNome\(\{tabId:j\.tabId,atual:j\.config\.username,nome:j\.config\.nomePerfil/);
});
test('identidade: o nome do perfil importado segue até a extensão e "só nome/@ pendentes" não derruba o lote', async () => {
  const { aplicarIdentidadePerfil } = await import('../public/js/profile-identity.mjs');
  const enviados = [];let n = 0;
  const pedir = async (tipo, _r, p) => { enviados.push({ tipo, p });
    if (tipo === 'ESTUDIO_STORY_DIAGNOSTICAR') return { ok: true, selecionada: 3, abas: [{ id: 3 }] };
    if (tipo === 'ESTUDIO_MAT_START') return { ok: true, job: { id: 'j' } };
    return { ok: true, job: { id: 'j', status: ++n === 1 ? 'ativo' : 'aguardando', usuarioFinal: 'ana01', etapas: [{ id: 'bio', status: 'concluido' }, { id: 'usuario', status: 'concluido' }, { id: 'nome', nome: 'Nome do perfil', status: 'erro', resultado: 'não achei "Nome"' }] } }; };
  const r = await aplicarIdentidadePerfil({ username: 'ana', bio: 'Oi', nome: 'Ana Souza', ownerKey: 'k' }, { pedir, esperar: async () => {} });
  assert.equal(enviados.find(e => e.tipo === 'ESTUDIO_MAT_START').p.config.nomePerfil, 'Ana Souza');
  assert.equal(r.usuarioFinal, 'ana01');assert.match(r.avisoUsuario, /Nome do perfil: não achei "Nome"/);   // o @ saiu, só o nome ficou pendente
});

async function centralDeContas({ lerFbid, resultados }) {
  const { readFile } = await import('node:fs/promises');
  const urls = [], chamadas = [];
  const ctx = vm.createContext({ URL, Date, setTimeout: fn => { fn(); return 0; }, clearTimeout() {},
    chrome: { tabs: { update: async (_id, o) => { urls.push(o.url); }, get: async () => ({ status: 'complete' }) },
      scripting: { executeScript: async ({ args }) => { chamadas.push(args); return [{ result: resultados.shift() }]; } } } });
  ctx.EstudioInstagramSession = { read: async () => lerFbid() };
  vm.runInContext(await readFile(new URL('../extensao-story/accountcenter-background.js', import.meta.url), 'utf8'), ctx);
  return { AC: ctx.EstudioAccountCenter, urls, chamadas };
}
test('Central de Contas: abre direto /profiles/<fbid>/username e /name com o id lido da API do Instagram', async () => {
  const ID = '17841459924227244';
  const u = await centralDeContas({ lerFbid: async () => ({ data: { user: { fbid: ID } } }), resultados: [{ estado: 'enviado' }] });
  const r = await u.AC.trocarUsuario({ tabId: 5, atual: 'ana', alvo: 'ana01', identidade: async () => ({ username: 'ana01' }), pausa: async () => {} });
  assert.equal(r.concluido, true);assert.equal(r.usuarioFinal, 'ana01');
  assert.equal(u.urls[0], `https://accountscenter.instagram.com/profiles/${ID}/username/?entrypoint=account_overview&theme=dark`);   // sem passar por cartões e linhas
  assert.deepEqual(Array.from(u.chamadas[0]).slice(0, 4), ['ana01', 'ana', 'usuario', true]);                                          // página direta: o campo é esperado
  const n = await centralDeContas({ lerFbid: async () => ({ data: { user: { fbid: ID } } }), resultados: [{ estado: 'enviado' }] });
  const rn = await n.AC.trocarNome({ tabId: 5, atual: 'ana', nome: '  Ana   Souza ', pausa: async () => {} });
  assert.equal(rn.concluido, true);assert.match(rn.nota, /Ana Souza/);
  assert.equal(n.urls[0], `https://accountscenter.instagram.com/profiles/${ID}/name/?entrypoint=account_overview&theme=dark`);
  assert.match(n.urls.at(-1), /instagram\.com\/accounts\/edit/);                                                                       // volta para o Instagram no fim
});
test('Central de Contas: sem fbid na API, usa o id do único perfil da lista e abre a página direta; erros trazem o que a tela mostrava', async () => {
  const ID = '17841400000000009';
  const a = await centralDeContas({ lerFbid: async () => { throw Error('sem acesso'); }, resultados: [{ estado: 'navegar', id: ID }, { estado: 'enviado' }] });
  const r = await a.AC.trocarUsuario({ tabId: 5, atual: 'ana', alvo: 'ana01', identidade: async () => ({ username: 'ana01' }), pausa: async () => {} });
  assert.equal(r.concluido, true);
  assert.equal(a.urls[0], 'https://accountscenter.instagram.com/');                                                                     // sem fbid: entra pela raiz da Central de Contas
  assert.equal(a.urls[1], `https://accountscenter.instagram.com/profiles/${ID}/username/?entrypoint=account_overview&theme=dark`);      // depois a página direta
  const falha = await centralDeContas({ lerFbid: async () => ({ data: { user: { fbid: ID } } }), resultados: [{ estado: 'sem-campo', visto: 'Nome | Foto do perfil' }] });
  const e = await falha.AC.trocarNome({ tabId: 5, atual: 'ana', nome: 'Ana', pausa: async () => {} });
  assert.equal(e.erro, true);assert.match(e.nota, /não achei o campo/);assert.match(e.nota, /Na tela: Nome \| Foto do perfil/);
});


// Tela simulada da Central de Contas: roda o script de verdade (passosNaPagina) contra uma "página" que reage aos cliques.
async function rodarTela(roteiro, { cand, atual, linha }) {
  const { readFile } = await import('node:fs/promises');
  const cliques = [], tela = { els: [], inputs: [] };
  const el = (texto, aoClicar, extra = {}) => ({ innerText: texto, tagName: 'DIV', disabled: false, type: '', parentElement: null, getClientRects: () => [{}], getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }), getAttribute: () => null, scrollIntoView() {}, dispatchEvent() {}, closest() { return this; }, click() { cliques.push(texto.split('\n')[0]); aoClicar?.(); }, ...extra });
  class HTMLInputElement { set value(v) { this._v = v; } get value() { return this._v; } }
  const campo = Object.assign(new HTMLInputElement(), el('', null, { type: 'text', closest: () => ({ innerText: '' }), dispatchEvent() {} }));
  roteiro({ tela, el, campo });
  const ctx = vm.createContext({ URL, Date, HTMLInputElement, Event: class { constructor(t) { this.type = t; } }, setTimeout: fn => { fn(); return 0; }, clearTimeout() {},
    document: { body: { innerText: '' }, querySelectorAll: sel => sel === 'input' ? tela.inputs : /password|href/.test(sel) ? [] : tela.els },
    chrome: { tabs: { update: async () => {}, get: async () => ({ status: 'complete' }) } } });
  vm.runInContext(await readFile(new URL('../extensao-story/accountcenter-background.js', import.meta.url), 'utf8'), ctx);
  const r = await ctx.EstudioAccountCenter.passosNaPagina(cand, atual, linha, false);
  return { r, cliques, digitado: campo._v };
}
test('Central de Contas em INGLÊS: acha a linha do Instagram (não Facebook/Threads), abre Username e salva', async () => {
  const { r, cliques, digitado } = await rodarTela(({ tela, el, campo }) => {
    const salvar = el('Continue', () => { tela.els = []; tela.inputs = []; });
    const abrirCampo = () => { tela.els = [salvar]; tela.inputs = [campo]; };
    const modal = () => { tela.els = [el('Name', null), el('Username', abrirCampo), el('Profile picture', null), el('Avatar', null)]; };
    tela.els = [el('Cleidson Pereira Costa\nFacebook', null), el('cleidson._costa\nInstagram', modal), el('cleidson._costa\nThreads', null), el('Add accounts', null)];
  }, { cand: 'novo.usuario', atual: 'cleidson._costa', linha: 'usuario' });
  assert.equal(r.estado, 'enviado');assert.equal(digitado, 'novo.usuario');
  assert.deepEqual(cliques, ['cleidson._costa', 'Username', 'Continue']);                     // 1º a linha do Instagram, depois Username, depois salvar
});
test('Central de Contas em INGLÊS: "Name" abre o nome (não o Username) e em PORTUGUÊS o cartão "1 perfil" abre Nome / Nome de usuário', async () => {
  const en = await rodarTela(({ tela, el, campo }) => {
    const salvar = el('Save', () => { tela.els = []; tela.inputs = []; });
    const modal = () => { tela.els = [el('Name', () => { tela.els = [salvar]; tela.inputs = [campo]; }), el('Username', null)]; };
    tela.els = [el('cleidson._costa\nInstagram', modal)];
  }, { cand: 'Cleidson C', atual: 'cleidson._costa', linha: 'nome' });
  assert.equal(en.r.estado, 'enviado');assert.equal(en.digitado, 'Cleidson C');assert.deepEqual(en.cliques, ['cleidson._costa', 'Name', 'Save']);
  const pt = await rodarTela(({ tela, el, campo }) => {
    const salvar = el('Continuar', () => { tela.els = []; tela.inputs = []; });
    const modal = () => { tela.els = [el('Nome', null), el('Nome de usuário', () => { tela.els = [salvar]; tela.inputs = [campo]; }), el('Foto do perfil', null)]; };
    const cartao = el('donna@outlook.com\n1 perfil', modal), filho = el('1 perfil', () => cartao.click(), { closest: () => cartao });   // na página real "1 perfil" é um filho do cartão
    tela.els = [cartao, filho, el('Checkup de Segurança da Meta', null)];
  }, { cand: 'ana01', atual: 'donna77', linha: 'usuario' });
  assert.equal(pt.r.estado, 'enviado');assert.equal(pt.digitado, 'ana01');assert.deepEqual(pt.cliques, ['donna@outlook.com', 'Nome de usuário', 'Continuar']);   // "Nome" não é clicado para o @
});

test('identidade: o job que não terminou é cancelado para liberar o Chrome; o que concluiu não é', async () => {
  const montar = (statuses, etapas) => { const chamadas = []; let n = 0;
    const pedir = async tipo => { chamadas.push(tipo);
      if (tipo === 'ESTUDIO_STORY_DIAGNOSTICAR') return { ok: true, selecionada: 3, abas: [{ id: 3 }] };
      if (tipo === 'ESTUDIO_MAT_START') return { ok: true, job: { id: 'j' } };
      if (tipo === 'ESTUDIO_MAT_CANCEL') return { ok: true };
      return { ok: true, job: { id: 'j', status: statuses[Math.min(n++, statuses.length - 1)], usuarioFinal: '', etapas: etapas || [] } }; };
    return { pedir, chamadas }; };
  const opcoes = pedir => ({ pedir, esperar: async () => {}, limite: 3 });
  const dados = { username: 'x', bio: 'b', ownerKey: 'k' };
  const ok = montar(['ativo', 'concluido']);
  await aplicarIdentidadePerfil(dados, opcoes(ok.pedir));
  assert.equal(ok.chamadas.includes('ESTUDIO_MAT_CANCEL'), false);                                      // concluído: nada a cancelar
  const preso = montar(['ativo']);
  await assert.rejects(aplicarIdentidadePerfil(dados, opcoes(preso.pedir)), /continua no Maturador/);
  assert.equal(preso.chamadas.at(-1), 'ESTUDIO_MAT_CANCEL');                                            // tempo esgotado: cancela
  const soNome = montar(['aguardando'], [{ id: 'bio', status: 'concluido' }, { id: 'nome', nome: 'Nome do perfil', status: 'erro', resultado: 'x' }]);
  const r = await aplicarIdentidadePerfil(dados, opcoes(soNome.pedir));
  assert.match(r.avisoUsuario, /Nome do perfil/);assert.equal(soNome.chamadas.at(-1), 'ESTUDIO_MAT_CANCEL');   // devolve o resultado e libera o Chrome
  const erro = montar(['pausado']);
  await assert.rejects(aplicarIdentidadePerfil(dados, opcoes(erro.pedir)), /Confira o preparo/);
  assert.equal(erro.chamadas.at(-1), 'ESTUDIO_MAT_CANCEL');
});
