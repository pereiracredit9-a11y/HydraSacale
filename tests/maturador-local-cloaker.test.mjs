import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {perfilDaConta,scriptCloaker,proxyDaConta} from '../ferramentas/maturador-local/cloaker.mjs';
import {FilaLocal} from '../ferramentas/maturador-local/fila.mjs';
import {Criador} from '../lib/criador.mjs';
import {Proxies} from '../lib/proxies.mjs';

test('perfil da conta é estável, muda por conta e respeita o aparelho do plano',()=>{
  const a=perfilDaConta('conta-1'),b=perfilDaConta('conta-1'),c=perfilDaConta('conta-2');
  assert.deepEqual(a,b,'a mesma conta precisa manter a mesma impressão digital');
  assert.notEqual(a.userAgent+c.fuso+c.semente,a.userAgent+a.fuso+a.semente);
  const ios=perfilDaConta('conta-1',{dispositivo:'ios'});
  assert.equal(ios.chave,'ios');
  assert.match(ios.userAgent,/iPhone.*CriOS/);
  assert.equal(ios.tela.movel,true);
  const mac=perfilDaConta('conta-1',{dispositivo:'macbook'});
  assert.equal(mac.chave,'macbook');
  assert.ok(!mac.tela.movel);
  // Aparelho desconhecido não quebra: cai na lista inteira.
  assert.ok(perfilDaConta('conta-1',{dispositivo:'tablet'}).userAgent);
});

test('o e-mail é a chave do perfil: o mesmo cadastro mantém o aparelho entre lotes',()=>{
  const porEmail=perfilDaConta('Ana.Silva@gmail.com');
  assert.deepEqual(perfilDaConta('ana.silva@gmail.com'),porEmail,'caixa do e-mail não troca o aparelho');
  const numero='5516988350139';
  assert.equal(perfilDaConta(numero).sistema,perfilDaConta(`+${numero}`.replace('+','')).sistema);
  // Retomar a sessão amanhã (outro id de trabalho) não pode trocar a identidade.
  assert.equal(JSON.stringify(perfilDaConta('ana.silva@gmail.com')),JSON.stringify(porEmail));
});

test('aparelho, placa, núcleos e versão do sistema contam a mesma história',()=>{
  for(const dispositivo of ['android','ios','macbook']){
    for(let i=0;i<12;i++){
      const p=perfilDaConta('conta-'+dispositivo+'-'+i,{dispositivo});
      const ua=p.userAgent;
      if(p.sistema==='Android'){
        assert.match(ua,/Android \d+/);
        assert.match(p.webgl.renderer,/Adreno|Mali/,'Android não anuncia Direct3D de placa de PC');
        assert.equal(p.uaMetadata.platform,'Android');
        assert.equal(p.uaMetadata.model,/SM-S921B|Pixel 8/.exec(ua)[0],'modelo do UA igual ao do client hint');
        assert.equal(p.uaMetadata.mobile,true);
      }
      if(p.sistema==='iOS'){
        assert.match(ua,/iPhone.*CriOS/);
        assert.equal(p.uaMetadata,null,'iPhone não tem userAgentData');
        assert.equal(p.webgl.renderer,'Apple GPU');
        assert.equal(p.plataforma,'iPhone');
      }
      if(p.sistema==='Windows'){
        assert.match(ua,/Windows NT 10\.0/);
        assert.equal(p.uaMetadata.platform,'Windows','UA de Windows não pode anunciar macOS');
        assert.equal(p.plataforma,'Win32');
        assert.match(p.webgl.renderer,/Direct3D11/);
      }
      if(p.sistema==='macOS'){
        assert.match(ua,/Macintosh/);
        assert.equal(p.uaMetadata.platform,'macOS');
        assert.equal(p.plataforma,'MacIntel');
        assert.equal(p.uaMetadata.architecture,'arm');
      }
      assert.ok(p.nucleos>=4&&p.memoria>=4);
      assert.match(p.fuso,/^America\//);
      assert.match(p.acceptLanguage,/^pt-BR(,pt;q=0\.9)?(,(?:en-US|es-ES);q=0\.8)?(,(?:en|es);q=0\.7)?$/);
    }
  }
});

test('script do cloaker cobre tela, toque e user-agent sem tocar no Chrome real',()=>{
  const perfil=perfilDaConta('conta-9',{dispositivo:'android'});
  const s=scriptCloaker(perfil);
  assert.ok(s.includes(perfil.userAgent));
  assert.ok(s.includes('devicePixelRatio'));
  assert.ok(s.includes('maxTouchPoints'));
  assert.ok(s.includes('iceTransportPolicy'));
  assert.ok(!s.includes('process.'),'o script roda na página, não no Node');
});

test('proxy da conta entende os formatos do pool e recusa lixo',()=>{
  const a=proxyDaConta('1.2.3.4:8080');
  assert.deepEqual({server:a.server,username:a.username,password:a.password},{server:'http://1.2.3.4:8080',username:'',password:''});
  const b=proxyDaConta('usuario:senha@proxy.exemplo.com:9000');
  assert.equal(b.server,'http://proxy.exemplo.com:9000');
  assert.equal(b.username,'usuario');
  assert.equal(b.password,'senha');
  const c=proxyDaConta('proxy.exemplo.com:9000:usuario:senha');
  assert.equal(c.username,'usuario');
  assert.equal(c.password,'senha');
  const d=proxyDaConta('socks5://usuario:senha@10.0.0.5:1080');
  assert.equal(d.server,'socks5://10.0.0.5:1080');
  assert.equal(proxyDaConta(''),null);
  assert.equal(proxyDaConta('sem-porta'),null);
  assert.equal(proxyDaConta('a:b@c:d@e:f'),null);
});

test('fila guarda a saída da conta mas não devolve a credencial no resumo',()=>{
  const proxy='http://usuario:senha@10.0.0.10:8080';
  const f=new FilaLocal({limite:1,contas:[{email:'ana@gmail.com',username:'ana',proxy,dispositivo:'ios'}],executar:async()=>{}});
  assert.equal(f.itens[0].proxy,proxy);
  assert.equal(f.itens[0].dispositivo,'ios');
  assert.ok(!JSON.stringify(f.resumo()).includes('10.0.0.10'));
});

test('servidor entrega a URL da proxy reservada só para o dono do pool',async()=>{
  const dono='usuario-1',proxy={scheme:'http',host:'10.0.0.10',port:8080,username:'usuario',password:'senha'};
  const lista=[{id:'proxy-abc123',nome:'Proxy 1',proxy,status:'ativa'}];
  const ws={ler:async(_chave,owner,padrao)=>owner===dono?structuredClone(lista):padrao,salvar:async()=>{}};
  const criador=new Criador(ws,new Proxies(ws));
  const r=await criador.materialProxies(dono,{ids:['proxy-abc123','nao-existe','../etc']});
  assert.equal(r.quantidade,1);
  assert.equal(r.urls['proxy-abc123'],'http://usuario:senha@10.0.0.10:8080');
  const alheio=await criador.materialProxies('outro',{ids:['proxy-abc123']});
  assert.equal(alheio.quantidade,0);
});

const fonte=await readFile(new URL('../extensao-story/maturador-local.js',import.meta.url),'utf8');

function ponte({ponteValida=true}={}){
  const session={},listeners=[],iniciados=[];let comPonte=ponteValida;
  const resposta=()=>({versao:'4.195.0',...(comPonte?{ponte:'1.1.4'}:{})});
  const sandbox={
    chrome:{runtime:{onMessage:{addListener:f=>listeners.push(f)}},storage:{local:{get:async()=>({})},session:{get:async k=>({[k]:structuredClone(session[k])}),set:async v=>Object.assign(session,structuredClone(v))}}},
    URL,AbortSignal,
    EstudioCadastro:{validar:x=>x.map(({email,username})=>({email,username,pulaLogin:true})),permitido:async()=>true,passo:async()=>({codigo:'654321'})},
    fetch:async(url,o)=>{const d=JSON.parse(o.body);
      if(url.endsWith('/ponte'))return {ok:true,json:async()=>resposta()};
      if(url.endsWith('/parear'))return {ok:true,json:async()=>({...resposta(),token:'a'.repeat(64)})};
      if(url.endsWith('/iniciar')){iniciados.push(d);return {ok:true,json:async()=>({...resposta(),ok:true,fila:{id:'fila'}})};}
      return {ok:true,json:async()=>({...resposta(),fila:null,pedidos:[]})};
    }};
  vm.runInNewContext(fonte,sandbox);
  const sender={url:'https://hydrascale.vercel.app/painel'},chamar=(m,s=sender)=>new Promise(r=>{if(!listeners[0]({...m,ownerKey:m.ownerKey||'dono'},s,r))r({ignorado:true});});
  return {chamar,iniciados,desatualizar:()=>{comPonte=false;}};
}

test('ponte leva proxy e aparelho por conta até o auxiliar',async()=>{
  const {chamar,iniciados}=ponte();
  assert.equal((await chamar({tipo:'ESTUDIO_MAT_LOCAL_PAIR',codigo:'12345678'})).ok,true);
  const r=await chamar({tipo:'ESTUDIO_MAT_LOCAL_START',limite:2,config:{modo:'nova',dispositivo:'ios'},confirmarLista:true,senha:'senha-do-ig',
    contas:[{email:'ana@gmail.com',username:'ana',pulaLogin:true,proxy:'http://u:p@10.0.0.10:8080',dispositivo:'ios'}]});
  assert.equal(r.ok,true);
  assert.equal(iniciados.length,1);
  assert.equal(iniciados[0].contas[0].proxy,'http://u:p@10.0.0.10:8080');
  assert.equal(iniciados[0].contas[0].dispositivo,'ios');
  assert.ok(!JSON.stringify(iniciados[0].contas).includes('senha-do-ig'));
});

test('ponte recusa auxiliar antigo, sem cloaker e sem proxy',async()=>{
  const {chamar,iniciados,desatualizar}=ponte();
  await chamar({tipo:'ESTUDIO_MAT_LOCAL_PAIR',codigo:'12345678'});
  // O auxiliar pareado ontem é trocado pelo antigo: a fila não pode abrir.
  desatualizar();
  const r=await chamar({tipo:'ESTUDIO_MAT_LOCAL_START',limite:2,config:{modo:'nova'},confirmarLista:true,senha:'senha-do-ig',
    contas:[{email:'ana@gmail.com',username:'ana',pulaLogin:true}]});
  assert.equal(r.ok,false);
  assert.match(r.nota,/desatualizado/);
  assert.equal(iniciados.length,0,'não pode abrir fila com o auxiliar antigo');
});
