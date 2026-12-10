import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {analisarLista,validarLote,sugerirUsuario,canonicoGmail,contasPublicas} from '../public/js/maturador-lote.mjs';
import {configPublicaMaturador} from '../public/js/maturador-autosave.mjs';
import {vPreparacaoInstagram,estadoInstagram} from '../public/js/maturador-instagram.mjs';
import {relatorioInstagram} from '../public/js/maturador-rotina.mjs';
import {STORY_PADRAO,STORY_PADRAO_ID,STORY_PADRAO_LINK,listaStories,PRESETS,presetAtivo} from '../public/js/maturador-padroes.mjs';
import {avatar} from '../public/js/maturador-instagram-wizard.mjs';

test('lista colada aceita separadores comuns, mantém a senha inteira e recusa linhas inválidas',()=>{
  const r=analisarLista('ana@gmail.com senha com espaço\r\nbia@gmail.com:abc:def\n\n  caio@googlemail.com;x1y2z3\nruim@yahoo.com 12345678\nsemsenha@gmail.com');
  assert.deepEqual(r.itens.map(i=>[i.email,i.senha]),[['ana@gmail.com','senha com espaço'],['bia@gmail.com','abc:def'],['caio@googlemail.com','x1y2z3']]);
  assert.equal(r.erros.length,2);assert.match(r.erros[0],/Linha 4/);
  assert.equal(analisarLista(Array.from({length:21},(_,i)=>`u${i}@gmail.com senha`).join('\n')).erros.some(e=>/20/.test(e)),true);
});
test('validação agrupa aliases Gmail, rejeita @usuário repetido, senha curta e linha sem senha',()=>{
  const ok=[{email:'a.na@gmail.com',username:'ana'},{email:'bia@gmail.com',username:'bia'}];
  assert.deepEqual(validarLote(ok,{senhaPadrao:'12345678',senhas:['x','y']}),[]);
  assert.equal(canonicoGmail('A.na+teste@gmail.com'),'ana');
  const dup=validarLote([...ok,{email:'ana+2@gmail.com',username:'ana'}],{senhaPadrao:'12345678',senhas:['x','y','z']});
  assert.ok(dup.some(e=>/@usuário já está/.test(e)));
  for(const repetido of ['ana+teste@gmail.com','a.na@googlemail.com'])assert.deepEqual(validarLote([...ok,{email:repetido,username:'outra'}],{senhaPadrao:'12345678',senhas:['x','y','z']}),[]);
  assert.ok(validarLote(ok,{senhaPadrao:'curta',senhas:['x','y']}).some(e=>/8 a 200/.test(e)));
  assert.ok(validarLote(ok,{senhaPadrao:'12345678',senhas:['x','']}).some(e=>/senha do e-mail/.test(e)));
  assert.ok(validarLote([{email:'x@yahoo.com',username:'ok'}],{senhaPadrao:'12345678',senhas:['x']}).some(e=>/Gmail ou Outlook\/Hotmail válido/.test(e)));
  assert.ok(validarLote([{email:'x@gmail.com',username:'a..b'}],{senhaPadrao:'12345678',senhas:['x']}).some(e=>/@usuário/.test(e)));
});
test('sugestão de @usuário vem do Gmail, evita colisão e fica dentro do formato do Instagram',()=>{
  assert.equal(sugerirUsuario('Ana.Lima+x@gmail.com'),'ana.lima');
  assert.equal(sugerirUsuario('ana@gmail.com',new Set(['ana'])),'ana2');
  assert.match(sugerirUsuario('a-b#c@gmail.com'),/^[a-z0-9._]+$/);
});
test('autosave guarda só e-mail e @usuário da lista: nenhuma senha, mesmo que o item a traga',()=>{
  const pub=configPublicaMaturador({modo:'nova',nome:'Ana',contas:[{email:'A@Gmail.com',username:'@Ana',senha:'segredo-do-gmail'}],senhaPadrao:'segredo-ig',senha:'segredo-ig'});
  assert.deepEqual(pub.contas,[{email:'a@gmail.com',username:'ana'}]);
  assert.doesNotMatch(JSON.stringify(pub),/segredo/);assert.ok(!('senha' in pub)&&!('senhaPadrao' in pub));
  assert.deepEqual(contasPublicas(null),[]);
});
test('assistente mostra a lista Gmail/senha lado a lado e nunca renderiza senha no HTML',()=>{
  const S={loginUsuario:{id:'u'},estado:{},integracoes:[],maturador:{}};const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const a=estadoInstagram(S);a.aberto=true;a.aberto=true;a.config.modo='nova';a.config.contas=[{email:'ana@gmail.com',username:'ana'},{email:'<b>x</b>',username:'"y'}];a.gmailPermitido=false;
  const html=vPreparacaoInstagram(S,S.maturador,esc);
  assert.match(html,/data-conta-row="0"/);assert.match(html,/name="conta-senha"/);assert.match(html,/name="senhaPadrao"/);assert.match(html,/Senha padrão do Instagram/);
  assert.match(html,/Permitir Gmail e login Google/);assert.match(html,/name="confirmarLista"/);
  assert.doesNotMatch(html,/<b>x<\/b>/);
  for(const m of html.matchAll(/<input[^>]*type="password"[^>]*>/g))assert.doesNotMatch(m[0],/value=/);
});
test('console e relatório da lista mostram o resultado por conta e não contêm senhas',()=>{
  const j={status:'ativo',atualizadoEm:1,etapas:[{nome:'Criar conta',status:'concluido'}],eventos:[],lote:{indice:1,total:2,contas:[{email:'a@gmail.com',username:'a',status:'concluido',curtidas:2,salvos:1,etapas:[{nome:'Criar conta',status:'concluido',resultado:'ok'}],eventos:[{em:1,nivel:'info',mensagem:'feito'}]},{email:'b@gmail.com',username:'b',status:'ativo'}]}};
  const t=relatorioInstagram(j);assert.match(t,/CONTA 1\/2: @a/);assert.match(t,/CONTA 2\/2: @b/);assert.match(t,/Curtidas confirmadas: 2/);assert.match(t,/não contém senhas/);
});
test('ponte do site sanitiza a lista: só strings, no máximo 20 itens, sem encaminhar campos extras',async()=>{
  const script=await readFile(new URL('../extensao-story/content-bridge.js',import.meta.url),'utf8');const enviados=[],listeners={},window={dispatchEvent(){},postMessage(){},addEventListener(t,cb){listeners[t]=cb;}};
  vm.runInNewContext(script,{window,document:{documentElement:{dataset:{}}},location:{origin:'https://hydrascale.vercel.app',protocol:'https:',hostname:'hydrascale.vercel.app'},CustomEvent:class{},chrome:{runtime:{id:'extension',sendMessage:async m=>{enviados.push(m);return {ok:true};}}}});
  const send=data=>listeners.message({source:window,origin:'https://hydrascale.vercel.app',data});
  send({tipo:'ESTUDIO_MAT_START',requestId:'r',ownerKey:'k',config:{},senha:'x',confirmarLista:true,contas:[{email:'a@gmail.com',username:'a',senha:'s',extra:'x',__proto__:{z:1}},{email:{toString(){return 'x';}},username:5,senha:null}]});
  assert.deepEqual(JSON.parse(JSON.stringify(enviados[0].contas)),[{email:'a@gmail.com',username:'a',senha:'s',pulaLogin:false},{email:'',username:'',senha:'',pulaLogin:false}]);assert.equal(enviados[0].confirmarLista,true);
  send({tipo:'ESTUDIO_MAT_START',requestId:'r2',ownerKey:'k',contas:Array.from({length:51},()=>({email:'a@gmail.com'})),confirmarLista:'sim'});assert.equal(enviados[1].contas,undefined);assert.equal(enviados[1].confirmarLista,false);
  send({tipo:'ESTUDIO_MAT_GMAIL_OPEN',requestId:'r3',ownerKey:'k',jobId:'j'});assert.equal(enviados[2].tipo,'ESTUDIO_MAT_GMAIL_OPEN');
  send({tipo:'ESTUDIO_MAT_QUALQUER',requestId:'r4'});assert.equal(enviados.length,3);
});
test('importação em massa organiza texto bagunçado: rótulos em linhas separadas, @usuário, planilha e lixo',()=>{
  const r=analisarLista('Email: dani@gmail.com\nSenha: Pa@ss1234\nEmail: edu@gmail.com\nSenha: outra-senha\n@edu.oficial\nlixo qualquer\nfe@gmail.com\t@fe.ig\tsegredo123');
  assert.deepEqual(r.itens,[{email:'dani@gmail.com',senha:'Pa@ss1234'},{email:'edu@gmail.com',senha:'outra-senha',username:'edu.oficial'},{email:'fe@gmail.com',senha:'segredo123',username:'fe.ig'}]);
  assert.equal(r.erros.length,0);assert.equal(r.ignoradas,1);
  const ruim=analisarLista('ruim@yahoo.com 12345678\nsemsenha@gmail.com');assert.equal(ruim.itens.length,0);assert.equal(ruim.erros.length,2);
});
test('Story padrão é igual para toda a plataforma: preto, link do YouTube, botão curto e sem duplicar',()=>{
  assert.equal(STORY_PADRAO.id,STORY_PADRAO_ID);assert.match(STORY_PADRAO_LINK,/^https:\/\/www\.youtube\.com\//);assert.ok(STORY_PADRAO.textoBotao.length<=30);
  const l=listaStories([{id:'meu',titulo:'Meu'},{id:STORY_PADRAO_ID,titulo:'copia'}]);assert.deepEqual(l.map(s=>s.id),[STORY_PADRAO_ID,'meu']);assert.equal(listaStories(null)[0].id,STORY_PADRAO_ID);
});
test('presets são válidos para o worker e o ativo é reconhecido',async()=>{
  const {EstudioMaturadorCore:core}=await (async()=>{const ctx=vm.createContext({URL});vm.runInContext(await readFile(new URL('../extensao-story/maturador-core.js',import.meta.url),'utf8'),ctx);return {EstudioMaturadorCore:ctx.EstudioMaturadorCore};})();
  for(const p of PRESETS){const c={modo:'existente',username:'ana',bio:'x',profissional:false,...p.valores,...(p.valores.publicarStory?{confirmarStory:true,story:{imageDataUrl:'data:image/jpeg;base64,AAAA',link:STORY_PADRAO_LINK,buttonText:STORY_PADRAO.textoBotao,mention:{username:STORY_PADRAO.mencao}}}:{})};assert.doesNotThrow(()=>core.validar(c),p.id);}
  assert.equal(presetAtivo(PRESETS[0].valores),'padrao');assert.equal(presetAtivo({navegar:true,minutos:99}),'');
});
test('assistente mostra presets, chaves, Story padrão selecionável, sem blocos antigos, e avatar da conta',()=>{
  const S={loginUsuario:{id:'u'},estado:{},integracoes:[],maturador:{}};const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  vPreparacaoInstagram(S,S.maturador,esc);const a=S.maturador.instagram;a.aberto=true;a.conectado=true;a.config.publicarStory=true;a.config.username='ana';
  a.abas=[{id:7,username:'ana',sessionLooksActive:true,nome:'Ana <b>',fotoUrl:'https://scontent.cdninstagram.com/x.jpg'}];a.tabId=7;a.perfilVerificado={username:'ana',tabId:7,nome:'Ana <b>',fotoUrl:'https://scontent.cdninstagram.com/x.jpg'};
  let html=vPreparacaoInstagram(S,S.maturador,esc);
  assert.match(html,/data-mat-auto="preset" data-preset="padrao"/);assert.match(html,/Padrão · fundo preto \+ YouTube/);assert.match(html,/mat-profile-card/);assert.match(html,/Conta conectada/);
  assert.match(html,/<img data-avatar[^>]*src="https:\/\/scontent\.cdninstagram\.com\/x\.jpg"/);assert.doesNotMatch(html,/Ana <b>/);assert.match(html,/data-progress-bar/);
  a.config.modo='nova';html=vPreparacaoInstagram(S,S.maturador,esc);assert.match(html,/data-lote/);for(const antigo of [/matIgColar/,/Adicionar em massa/,/mat-conectadas/,/mat-pool/,/Contas por e-mail/])assert.doesNotMatch(html,antigo);
  assert.doesNotMatch(avatar({username:'x',fotoUrl:'javascript:alert(1)'},esc),/<img/);assert.match(avatar({username:'zed'},esc),/>Z</);
});
test('"Continuar automaticamente": a ponte e o worker aceitam o comando e o estado volta no resumo',async()=>{
  const script=await readFile(new URL('../extensao-story/content-bridge.js',import.meta.url),'utf8');const enviados=[],listeners={},window={dispatchEvent(){},postMessage(){},addEventListener(t,cb){listeners[t]=cb;}};
  vm.runInNewContext(script,{window,document:{documentElement:{dataset:{}}},location:{origin:'https://hydrascale.vercel.app',protocol:'https:',hostname:'hydrascale.vercel.app'},CustomEvent:class{},chrome:{runtime:{id:'extension',sendMessage:async m=>{enviados.push(m);return {ok:true};}}}});
  listeners.message({source:window,origin:'https://hydrascale.vercel.app',data:{tipo:'ESTUDIO_MAT_AUTO',requestId:'r',ownerKey:'k',jobId:'j',ativo:true}});
  assert.equal(enviados[0]?.tipo,'ESTUDIO_MAT_AUTO');assert.equal(enviados[0].ativo,true);
  listeners.message({source:window,origin:'https://hydrascale.vercel.app',data:{tipo:'ESTUDIO_MAT_START',requestId:'r2',ownerKey:'k',confirmarLista:true,contas:[{email:'a@outlook.com',username:'a',pulaLogin:true}]}});
  assert.equal(enviados[1].contas[0].pulaLogin,true);
  const bg=await readFile(new URL('../extensao-story/maturador-background.js',import.meta.url),'utf8');assert.match(bg,/ESTUDIO_MAT_\(STATUS\|[^)]*\|AUTO\|CONTAS_CONECTADAS\|CODIGOS_OPEN\|EMAIL_ACCESS\|EMAIL\|TEMP_EMAIL\)\$/);
  const ctx=vm.createContext({URL});vm.runInContext(await readFile(new URL('../extensao-story/maturador-core.js',import.meta.url),'utf8'),ctx);
  assert.equal(ctx.EstudioMaturadorCore.resumo({id:'j',config:{username:'a',minutos:1},etapas:[],autoRetomar:true}).autoRetomar,true);
});

test('etapa "Nome do perfil": só entra quando há nome, só em conta existente, na ordem depois do @', async () => {
  const ctx = vm.createContext({ URL }); vm.runInContext(await readFile(new URL('../extensao-story/maturador-core.js', import.meta.url), 'utf8'), ctx);
  const { validar } = ctx.EstudioMaturadorCore;
  const base = { modo: 'existente', username: 'ana', bio: 'Oi', novoUsuario: 'ana01', nomePerfil: '  Ana   Souza ', navegar: false };
  const r = validar(base);
  assert.deepEqual(Array.from(r.etapas, e => e.id), ['bio', 'usuario', 'nome']);          // o nome vem depois do @ e não repete o @ atual
  assert.equal(r.config.nomePerfil, 'Ana Souza');                                  // espaços normalizados
  assert.deepEqual(Array.from(validar({ ...base, nomePerfil: '' }).etapas, e => e.id), ['bio', 'usuario']);   // sem nome, sem etapa
  assert.equal(validar({ ...base, nomePerfil: 'x'.repeat(200) }).config.nomePerfil.length, 80);
});

test('toda etapa do preparo tem rota no Instagram (a etapa "nome" abria "instagram.comundefined" e derrubava a aba)', async () => {
  const core = await readFile(new URL('../extensao-story/maturador-core.js', import.meta.url), 'utf8');
  const bg = await readFile(new URL('../extensao-story/maturador-background.js', import.meta.url), 'utf8');
  const etapas = [...core.match(/const etapas = \{([^}]*)\}/)[1].matchAll(/(\w+):'/g)].map(m => m[1]);
  const rotas = [...bg.match(/const routes=\{(.*?)\};/)[1].matchAll(/(\w+):/g)].map(m => m[1]);
  const semRota = etapas.filter(e => !rotas.includes(e) && e !== 'zernio');       // zernio tem fluxo próprio, antes do mapa
  assert.deepEqual(semRota, []);
  assert.match(bg, /\(routes\[step\.id\]\|\|'\/'\)/);                                // e, mesmo assim, nunca concatena undefined
});

test('Story rotaciona a base por conta (storyFotos) e guarda aparelho e limpeza', async () => {
  const ctx = vm.createContext({ URL });
  vm.runInContext(await readFile(new URL('../extensao-story/maturador-core.js', import.meta.url), 'utf8'), ctx);
  const { validar } = ctx.EstudioMaturadorCore;
  const story = { imageDataUrl: 'data:image/jpeg;base64,AAAA', link: 'https://exemplo.com/x', buttonText: 'VER', style: {} };
  const base = { modo: 'existente', username: 'ana', bio: 'oi', publicarStory: true, confirmarStory: true, story };
  const fotos = ['data:image/jpeg;base64,QQ==', 'data:image/jpeg;base64,Qg=='];
  const a = validar({ ...base, storyFotos: fotos, indiceFoto: 0 });
  const b = validar({ ...base, storyFotos: fotos, indiceFoto: 1 });
  const c = validar({ ...base, storyFotos: fotos, indiceFoto: 2 });
  assert.equal(a.config.story.imageDataUrl, 'data:image/jpeg;base64,QQ==');
  assert.equal(b.config.story.imageDataUrl, 'data:image/jpeg;base64,Qg==');
  assert.equal(c.config.story.imageDataUrl, 'data:image/jpeg;base64,QQ==', 'volta ao come�o quando passa do fim');
  assert.equal(a.config.story.link, 'https://exemplo.com/x');
  assert.equal(a.config.dispositivo, 'android');
  assert.equal(a.config.limparMetadados, true);
  assert.equal(validar({ ...base, dispositivo: 'macbook' }).config.dispositivo, 'macbook');
  assert.throws(() => validar({ ...base, storyFotos: ['data:image/png;base64,AAAA'] }), /JPEG/);
});

test('Story com destaque cria o highlight na mesma sessao', async () => {
  const ctx = vm.createContext({ URL });
  vm.runInContext(await readFile(new URL('../extensao-story/maturador-core.js', import.meta.url), 'utf8'), ctx);
  const { validar } = ctx.EstudioMaturadorCore;
  const story = { imageDataUrl: 'data:image/jpeg;base64,AAAA', link: 'https://exemplo.com/x', buttonText: 'VER', style: {}, highlight: 'PRA VOCE' };
  const c = validar({ modo: 'nova', username: 'ana', bio: 'oi', email: 'ana@gmail.com', nome: 'Ana', nascimento: '1998-06-15', publicarStory: true, confirmarStory: true, story });
  assert.equal(c.config.story.highlight, 'PRA VOCE');
  assert.equal(validar({ modo: 'nova', username: 'ana', bio: 'oi', email: 'ana@gmail.com', nome: 'Ana', nascimento: '1998-06-15', publicarStory: true, confirmarStory: true, story: { ...story, highlight: '' } }).config.story.highlight, undefined);
  const transporte = await readFile(new URL('../extensao-story/story-transport.js', import.meta.url), 'utf8');
  assert.match(transporte, /highlights\/create_reel/, 'cria o destaque pela Web API');
  assert.match(transporte, /highlightTitle/, 'guarda o titulo autorizado');
  assert.match(transporte, /cover: JSON\.stringify\(\{ media_id: bruto \}\)/, 'capa do destaque e o proprio Story');
  assert.match(transporte, /destaque/, 'resultado do destaque volta para a tela');
});

test('figurinha PNG vira hotspot proprio, sem redesenhar a pilula', async () => {
  const ctx = vm.createContext({ URL });
  vm.runInContext(await readFile(new URL('../extensao-story/maturador-core.js', import.meta.url), 'utf8'), ctx);
  const { validar } = ctx.EstudioMaturadorCore;
  const story = { imageDataUrl: 'data:image/jpeg;base64,AAAA', link: 'https://exemplo.com/x', buttonText: 'VER', style: {}, stickerPng: true, geometry: { x: 0.5, y: 0.7, width: 0.5, height: 0.3 } };
  const c = validar({ modo: 'nova', username: 'ana', bio: 'oi', email: 'ana@gmail.com', nome: 'Ana', nascimento: '1998-06-15', publicarStory: true, confirmarStory: true, story });
  assert.equal(c.config.story.stickerPng, true);
  for (const [k, v] of Object.entries({ x: 0.5, y: 0.7, width: 0.5, height: 0.3 })) assert.equal(c.config.story.geometry[k], v, k);
  const invalido = validar({ modo: 'nova', username: 'ana', bio: 'oi', email: 'ana@gmail.com', nome: 'Ana', nascimento: '1998-06-15', publicarStory: true, confirmarStory: true, story: { ...story, geometry: { x: 2, y: 0.7, width: 0.5, height: 0.3 } } });
  assert.equal(invalido.config.story.stickerPng, undefined, 'geometria fora de 0..1 e descartada');
  const tela = await readFile(new URL('../extensao-story/content-instagram.js', import.meta.url), 'utf8');
  assert.match(tela, /draft\.stickerPng === true/, 'a tela respeita a figurinha ja queimada');
  assert.match(tela, /geometry, mention/, 'devolve o retangulo da figurinha');
});
