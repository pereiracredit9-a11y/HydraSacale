import test from 'node:test';
import assert from 'node:assert/strict';
import {contasDoDono} from '../lib/clonador.mjs';
import {novoLotePerfil,vLotePerfil,montarPlano} from '../public/js/profile-batch.mjs';
import {vPreviaDestino} from '../public/js/profile-destination-preview.mjs';
import {vAvatarConta} from '../public/js/profile-account-view.mjs';
import {criarBioPrivAcervo,midiasPreviaAcervo} from '../public/js/profile-priv-import.mjs';
import {instalarImportadorPerfil,vImportarPerfil} from '../public/js/profile-import-view.mjs';
import {ZipPerfil} from '../extensao-story/profile-zip.mjs';
const conta={integracao:'i',conta:'c',usuario:'destino',rede:'instagram',ativa:true,foto:'https://example.com/avatar.jpg',integracaoNome:'Minha conta'};
const dados=()=>({perfil:{usuario:'origem',nome:'Nome da origem',bio:'Bio da origem',foto:'perfil.jpg'},posts:[{id:'1',tipo:'post',selecionado:true,legenda:'{Olá|Oi}',midias:['foto.jpg']},{id:'2',tipo:'post',selecionado:true,midias:['reel.mp4'],legenda:'Vídeo'}],abrir:async nome=>new File(['conteudo'],nome,{type:nome.endsWith('.mp4')?'video/mp4':'image/jpeg'})});
test('importação inicia com foto e bio na prévia e spintax habilitado no plano',()=>{
 const d=dados(),lote=novoLotePerfil();lote.contas=[conta];lote.mapa={0:['i/c']};
 const preview=vPreviaDestino({dados:d,lote});assert.match(preview,/data-perfil-avatar/);assert.match(preview,/Bio da origem/);assert.match(preview,/@destino/);assert.doesNotMatch(preview,/atuais serão mantidas/);
 const html=vLotePerfil({dados:d,lote});assert.match(html,/data-perfil-legendas="spintax" checked/);assert.doesNotMatch(html,/data-perfil-legendas="sinonimos" checked/);assert.match(html,/perfil-destino-card/);assert.ok(html.includes('src="https://example.com/avatar.jpg"'));assert.match(html,/type="radio" name="perfil-modo"/);
 const plano=montarPlano([d],[conta],lote.mapa,lote);assert.ok(['Olá','Oi'].includes(plano[0].p.legenda));
 lote.identidades=false;assert.match(vPreviaDestino({dados:d,lote}),/atuais serão mantidas/);
});
test('lista das contas mantém a foto e não inclui credenciais',async()=>{
 const contas=await contasDoDono({listar:async()=>[{id:'i',nome:'Minha conta',token:'segredo',contas:[{id:'c',usuario:'destino',rede:'instagram',foto:conta.foto,ativa:true}]}]},'owner');
 assert.equal(contas[0].foto,conta.foto);assert.equal(contas[0].usuario,'destino');assert.ok(!JSON.stringify(contas).includes('segredo'));
 assert.doesNotMatch(vAvatarConta({usuario:'<script>',foto:'javascript:alert(1)'}),/<script>|javascript:/);
});
function bioApi(){const calls=[];let rascunho={id:'page-123',nome:'Anterior',usuario:'antigo',previas:[]};return {calls,api:async(p,o={})=>{calls.push({p,o});if(p==='bio-priv/midia')return {local:true};if(p==='bio-priv/midia-local')return {publicUrl:'/bio-midia/'+calls.length+'.jpg'};if(o.metodo==='PUT')rascunho=structuredClone(o.corpo);return {rascunho:structuredClone(rascunho),atual:rascunho.id};}};}
const deps={imagem:async()=> 'data:image/jpeg;base64,avatar',preparar:async f=>f,limpar:async f=>f};
test('cria novo rascunho Priv com foto, bio, imagem e Reel sem publicar',async()=>{
 const {api,calls}=bioApi(),r=await criarBioPrivAcervo(dados(),api,deps);
 assert.equal(r.cfg.rascunho.nome,'Nome da origem');assert.equal(r.cfg.rascunho.descricao,'Bio da origem');assert.match(r.cfg.rascunho.avatar,/avatar/);assert.deepEqual(r.cfg.rascunho.previas.map(p=>p.tipo),['imagem','video']);assert.ok(r.cfg.rascunho.previas.every(p=>p.processada));assert.deepEqual(r.avisos,[]);
 assert.equal(calls.filter(c=>c.p==='bio-priv/paginas').length,1);assert.ok(calls.filter(c=>c.o.metodo==='PUT').every(c=>c.p==='bio-priv?pagina=page-123'));assert.ok(!calls.some(c=>c.p.includes('publicar')));
});
test('mídia com falha mantém o rascunho e repetir usa a mesma página sem duplicar prévias',async()=>{
 const {api,calls}=bioApi(),importadas=new Map();let falhar=true,id;
 const config={...deps,importadas,paginaCriada:valor=>id=valor,preparar:async f=>{if(f.name.endsWith('.mp4')&&falhar)throw Error('Vídeo incompleto');return f;}};
 const parcial=await criarBioPrivAcervo(dados(),api,config);assert.equal(parcial.cfg.rascunho.previas.length,1);assert.match(parcial.avisos[0],/Vídeo incompleto/);falhar=false;
 const final=await criarBioPrivAcervo(dados(),api,{...config,paginaId:id});assert.equal(final.cfg.rascunho.previas.length,2);assert.equal(calls.filter(c=>c.p==='bio-priv/paginas').length,1);
});
test('troca de conta interrompe antes de enviar a mídia',async()=>{
 const {api,calls}=bioApi();let ativa=true;
 await assert.rejects(criarBioPrivAcervo(dados(),api,{...deps,confere:()=>ativa,preparar:async f=>{ativa=false;return f;}}),/conta mudou/);assert.equal(calls.filter(c=>c.p==='bio-priv/midia').length,0);
});
test('seleção limita a oito mídias únicas e exclui posts desmarcados ou incompletos',()=>{
 const d=dados();d.posts=[{selecionado:false,midias:['ignorar.jpg']},{selecionado:true,incompleto:true,midias:['incompleto.jpg']},...Array.from({length:12},(_,i)=>({selecionado:true,midias:[i+'.jpg','repetida.jpg']}))];const nomes=midiasPreviaAcervo(d);assert.equal(nomes.length,8);assert.equal(nomes.filter(n=>n==='repetida.jpg').length,1);assert.ok(!nomes.includes('ignorar.jpg'));assert.ok(!nomes.includes('incompleto.jpg'));
});
async function arquivoZip(){const partes=[],zip=new ZipPerfil({write:async b=>partes.push(b),close:async()=>{}});await zip.adicionar('origem/perfil-estudio.json',new Blob([JSON.stringify({formato:'seu-estudio-perfil',versao:1,perfil:{usuario:'origem',nome:'Nome',bio:'Bio importada',foto:''},posts:[{id:'a',tipo:'post',legenda:'Legenda',midias:['posts/a.jpg']}]})]));await zip.adicionar('origem/posts/a.jpg',new Blob(['foto']));await zip.fechar();return new File(partes,'acervo.zip');}
test('Aplicar foto e bio chama o preparo direto do destino e mantém o importador aberto',async t=>{
 const saved={document:globalThis.document,IntersectionObserver:globalThis.IntersectionObserver,MutationObserver:globalThis.MutationObserver};t.after(()=>Object.assign(globalThis,saved));
 const events={},calls=[],preparos=[];let html='';
 globalThis.document={body:{},addEventListener:(tipo,fn)=>(events[tipo]||=[]).push(fn),querySelector:()=>null,querySelectorAll:()=>[]};globalThis.IntersectionObserver=class{observe(){}};globalThis.MutationObserver=class{observe(){}};
 instalarImportadorPerfil(()=>({usuario:'test-direct-identity',integracao:'i',conta:'c',rede:'instagram',hot:true}),()=>html=vImportarPerfil(),async(p,o)=>{calls.push({p,o});return {contas:[conta]};},async()=>{},async(...args)=>{preparos.push(args);args[3]('Identidade confirmada');});
 const fire=async(tipo,target)=>{for(const fn of events[tipo]||[])await fn({target});};
 await fire('change',{files:[await arquivoZip()],matches:s=>s.includes('data-perfil-zip')});
 assert.ok(html.includes('data-perfil-destino="0" value="i/c" checked'));assert.match(html,/Criar Bio Priv com este acervo/);
 await fire('click',{closest:()=>({dataset:{perfilAcao:'prepararPerfil'}})});
 assert.equal(preparos.length,1);assert.equal(preparos[0][1].usuario,'destino');assert.equal(preparos[0][2],true);assert.equal(preparos[0][0].perfil.bio,'Bio importada');assert.match(html,/foto e bio aplicadas/);assert.match(html,/Clonar perfil do ZIP/);assert.equal(calls.filter(c=>c.o?.metodo).length,0);
});

// ---- Validar contas e aplicar só a identidade (sem postar) ----
function montarImportador(t,{contasApi,preparar,usuario,contaAtiva}){
  const saved={document:globalThis.document,IntersectionObserver:globalThis.IntersectionObserver,MutationObserver:globalThis.MutationObserver,confirm:globalThis.confirm};t.after(()=>Object.assign(globalThis,saved));
  const events={},calls=[],ctx={html:'',calls,preparos:[]};
  globalThis.document={body:{},addEventListener:(tipo,fn)=>(events[tipo]||=[]).push(fn),querySelector:()=>null,querySelectorAll:()=>[]};globalThis.IntersectionObserver=class{observe(){}};globalThis.MutationObserver=class{observe(){}};
  globalThis.confirm=()=>true;
  instalarImportadorPerfil(()=>({usuario,integracao:'i',conta:'c',rede:'instagram',hot:true}),()=>ctx.html=vImportarPerfil(),async(p,o)=>{calls.push({p,o});if(p==='clonador')return{contas:contasApi().map(c=>({...c}))};return{};},async()=>{},async(...args)=>{ctx.preparos.push(args);return preparar?preparar(...args):{};},()=>{},async()=>contaAtiva||'');
  const fire=async(tipo,target)=>{for(const fn of events[tipo]||[])await fn({target,type:tipo});};
  ctx.fire=fire;ctx.click=acao=>fire('click',{closest:()=>({dataset:{perfilAcao:acao}})});
  ctx.carregar=async()=>fire('change',{files:[await arquivoZip()],matches:s=>s.includes('data-perfil-zip')});
  return ctx;
}

test('Validar contas confere cada conta marcada, relata OK e ERRO e desmarca as desconectadas',async t=>{
  let contas=[conta];
  const x=montarImportador(t,{contasApi:()=>contas,usuario:'test-validar'});
  await x.carregar();assert.ok(x.html.includes('data-perfil-destino="0" value="i/c" checked'));
  await x.click('validarContas');assert.match(x.html,/Validação: 1 de 1 conta\(s\) conectada\(s\)/);assert.match(x.html,/OK · @destino: conectada/);
  contas=[{...conta,ativa:false}];
  await x.click('validarContas');assert.match(x.html,/Validação: 0 de 1 conta\(s\) conectada\(s\)/);assert.match(x.html,/ERRO · @destino: desconectada/);
  assert.equal(x.calls.filter(c=>c.o?.metodo).length,0);
});

test('Só aplicar @, foto e bio troca o @ gerado, relata por conta e não envia nenhum post',async t=>{
  const x=montarImportador(t,{contasApi:()=>[conta],usuario:'test-identidade',preparar:()=>({usuarioFinal:'origem01'})});
  await x.carregar();
  await x.fire('change',{dataset:{perfilLote:'autorizado'},checked:true,type:'checkbox',matches:s=>s.startsWith('[data-perfil-lote]')});
  assert.match(x.html,/data-perfil-usuario="i\/c" value="origem01"/);
  await x.click('aplicarIdentidadeLote');
  assert.equal(x.preparos.length,0);assert.match(x.html,/perfil-confirmar/);assert.match(x.html,/Confirmar e aplicar/);   // 1º clique só pergunta, dentro do painel
  await x.click('identidadeSim');
  assert.equal(x.preparos.length,1);assert.equal(x.preparos[0][1].novoUsuario,'origem01');assert.equal(x.preparos[0][2],true);
  assert.match(x.html,/Identidade aplicada em 1 de 1 conta\(s\)\. Nenhum post foi enviado\./);assert.match(x.html,/OK · @destino: foto e bio aplicadas; novo @origem01/);
  assert.match(x.html,/data-perfil-usuario="i\/c" value=""/);                 // @ já trocado: o início da sequência não repete
  const avisos=/^(notificacoes|instagram)\//;                                                        // push e sincronização da faixa não são postagem
  assert.equal(x.calls.filter(c=>!avisos.test(c.p)&&(c.o?.metodo||/agendar|itens/.test(c.p))).length,0);
  assert.equal(x.calls.filter(c=>c.p==='notificacoes/perfil').length,1);                           // push do perfil pronto, uma vez
  assert.match(x.calls.find(c=>c.p==='notificacoes/perfil').o.corpo.titulo,/^Perfil pronto: @origem01/);   // com o @ novo
  assert.equal(x.calls.filter(c=>c.p==='instagram/sync').length,1);                                  // a faixa "Suas contas" relê @ e foto
});

test('Só aplicar identidade: falha em uma conta aparece como ERRO sem derrubar o relatório',async t=>{
  const x=montarImportador(t,{contasApi:()=>[conta],usuario:'test-identidade-erro',preparar:()=>{throw Error('O Instagram não abriu a conta');}});
  await x.carregar();await x.click('aplicarIdentidadeLote');await x.click('identidadeSim');
  assert.match(x.html,/Identidade aplicada em 0 de 1 conta\(s\)/);assert.match(x.html,/ERRO · @destino: O Instagram não abriu a conta/);
});

test('Só aplicar identidade recusa @ inválido antes de tocar em qualquer conta',async t=>{
  const x=montarImportador(t,{contasApi:()=>[conta],usuario:'test-identidade-invalido'});
  await x.carregar();
  await x.fire('input',{dataset:{perfilUsuario:'i/c'},value:'a!',matches:()=>false});
  await x.click('aplicarIdentidadeLote');
  assert.equal(x.preparos.length,0);
});

test('Desligar Fotos e Reels na tela deixa a lista sem posts e troca o botão principal',async t=>{
  const x=montarImportador(t,{contasApi:()=>[conta],usuario:'test-escopo'});
  await x.carregar();assert.match(x.html,/data-perfil-acao="iniciarLote"/);
  await x.fire('change',{dataset:{perfilLote:'copiarFotos'},checked:false,type:'checkbox',matches:s=>s.startsWith('[data-perfil-lote]')});
  await x.fire('change',{dataset:{perfilLote:'copiarReels'},checked:false,type:'checkbox',matches:s=>s.startsWith('[data-perfil-lote]')});
  assert.match(x.html,/Aplicar @, foto e bio nas contas \(sem postar\)/);assert.ok(!x.html.includes('data-perfil-acao="iniciarLote"'));
});

test('Confirmação é do próprio site: cancelar não aplica nada e o navegador nunca abre caixa de confirmação',async t=>{
  let caixas=0;const antes=globalThis.confirm;globalThis.confirm=()=>{caixas++;return true;};t.after(()=>{globalThis.confirm=antes;});
  const x=montarImportador(t,{contasApi:()=>[conta],usuario:'test-identidade-cancela'});
  await x.carregar();await x.click('aplicarIdentidadeLote');
  assert.match(x.html,/Aplicar foto e bio em 1 conta\(s\)/);
  await x.click('identidadeNao');
  assert.equal(x.preparos.length,0);assert.doesNotMatch(x.html,/perfil-confirmar/);assert.equal(caixas,0);
});

test('conta que não está logada no Chrome é PULADA (não "ERRO"), listada no resumo, e o push só vai para quem concluiu', async t => {
  const x=montarImportador(t,{contasApi:()=>[conta],usuario:'test-identidade-pulada',preparar:()=>{throw Error('A conta @destino não aparece no seletor (a | b | c; diálogos abertos: 1; clique em: div[role=button]:Trocar). Adicione-a ao Instagram neste Chrome.');}});
  await x.carregar();await x.click('aplicarIdentidadeLote');await x.click('identidadeSim');
  assert.match(x.html,/Identidade aplicada em 0 de 1 conta\(s\)\. Nenhum post foi enviado\./);
  assert.match(x.html,/Puladas por não estarem logadas neste Chrome \(1\): @destino\. O lote seguiu para as próximas\./);
  assert.match(x.html,/PULADA · @destino: não está logada neste Chrome/);assert.doesNotMatch(x.html,/ERRO · @destino/);
  assert.equal(x.calls.filter(c=>c.p==='notificacoes/perfil').length,0);                      // perfil pulado não gera "Perfil pronto"
});

test('a conta que já está logada no Chrome é feita primeiro, sem trocar; as outras seguem na ordem da lista', async t => {
  const duas = [{ ...conta, conta: 'c1', usuario: 'primeira' }, { ...conta, conta: 'c2', usuario: 'ja_logada' }, { ...conta, conta: 'c3', usuario: 'terceira' }];
  const rodar = async (ativa, usuario) => {
    const x = montarImportador(t, { contasApi: () => duas, usuario, contaAtiva: ativa });
    await x.carregar();
    globalThis.document.querySelectorAll = () => duas.map(c => ({ value: c.integracao + '/' + c.conta }));          // marca as 3 contas de destino
    await x.fire('change', { dataset: { perfilDestino: '0' }, matches: s => s.startsWith('[data-perfil-lote],[data-perfil-destino],[data-perfil-legendas]') });
    await x.click('aplicarIdentidadeLote');await x.click('identidadeSim');
    return x.preparos.map(p => p[1].usuario);
  };
  assert.deepEqual(await rodar('@Ja_Logada', 'test-ativa-primeiro'), ['ja_logada', 'primeira', 'terceira']);      // a logada vai na frente; o resto mantém a ordem
  assert.deepEqual(await rodar('', 'test-ativa-desconhecida'), ['primeira', 'ja_logada', 'terceira']);           // sem saber a conta logada, ordem original
});
