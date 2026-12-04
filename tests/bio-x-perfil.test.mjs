import test from 'node:test';
import assert from 'node:assert/strict';
import {validarBio} from '../lib/bio-priv.mjs';
import {renderBio} from '../public/js/bio-template.mjs';
import {linkVisivel} from '../public/js/bio-x-layout.mjs';
import {traduzirTextoBio} from '../public/js/bio-language-public.mjs';

const base=(extra={})=>validarBio({nome:'Kauana Ruan',slug:'kauanaruan',usuario:'kauanaruan',modelo:'x',descricao:'Oi',verificado:{ativo:true,confirmo:true},
  botoes:[{id:'mensal',titulo:'Mensal',tipo:'link',url:'https://privacy.com.br/profile/kauanaruan',centavos:1990},{id:'pack',titulo:'Pack',grupo:'extra',tipo:'link',url:'https://privacy.com.br/profile/kauanaruan',centavos:990}],
  previas:[{id:'pv-1',url:'https://cdn.exemplo/a.jpg',tipo:'imagem',processada:true,curtidas:'28K'},{id:'pv-2',url:'https://cdn.exemplo/b.mp4',tipo:'video',processada:true}],...extra});

test('modelo X mostra o aviso e, por baixo, o perfil no formato do X (não a página da Priv)',()=>{
  const h=renderBio(base({x:{seguidores:'185400',seguindo:'3',entrou:'maio de 2025',local:'São Paulo'}}),{preview:true});
  assert.match(h,/bio-x-warning/);assert.match(h,/bio-x-pending/);
  assert.doesNotMatch(h,/bio-modelo-priv/);
  for(const t of ['bio-x-topo','bio-x-capa','bio-x-avatar','data-bio-x-seguir','>Seguir<','@kauanaruan','185.4K','Seguidores','<b>3</b> Seguindo','Entrou em','maio de 2025','São Paulo','privacy.com.br/profile/kauanaruan','Fixado','bio-x-selo'])assert.ok(h.includes(t),t);
});

test('planos e benefícios ficam somente no modal, depois do toque na prévia',()=>{
  const h=renderBio(base({mimo:{ativo:true},botoes:[{id:'mensal',titulo:'Mensal',subtitulo:'Vídeos exclusivos e grupo VIP',tipo:'link',url:'https://example.com/plano',centavos:1990}]}),{preview:true});
  const modal=h.slice(h.indexOf('<dialog id="bioXUnlock"'),h.indexOf('</dialog>',h.indexOf('<dialog id="bioXUnlock"')));
  const feed=h.slice(h.indexOf('class="bio-feed-previas bio-x-feed"'),h.indexOf('<dialog id="bioXUnlock"'));
  assert.match(modal,/Para liberar este vídeo/);assert.match(modal,/Vídeos exclusivos e grupo VIP/);
  assert.match(modal,/data-bio-alvo="mensal"/);assert.doesNotMatch(feed,/data-bio-alvo=|bio-plano-link/);
  assert.doesNotMatch(h,/class="bio-mimo-card"/);
  assert.equal((h.match(/data-bio-previa=/g)||[]).length,2);
  assert.match(h,/data-bio-x-unlock/);assert.match(h,/data-bio-x-aba="midias"/);
});

test('campos do perfil X são salvos e todas as prévias recebem o bloqueio final',()=>{
  const c=base({x:{seguidores:'9'.repeat(40),legenda:'Vem ver',fixado:'Tudo aqui',botaoSeguir:'Assinar',bloquearMidia:false,link:'meu.link/kauana'}});
  assert.equal(c.x.seguidores.length,14);
  const h=renderBio(c,{preview:true});
  assert.match(h,/Vem ver/);assert.match(h,/Tudo aqui/);assert.match(h,/>Assinar</);assert.match(h,/meu\.link\/kauana/);
  assert.equal((h.match(/class="bio-x-mostrar"/g)||[]).length,2,'foto e vídeo oferecem Liberar após a prévia');
});

test('sem números configurados não inventa seguidores; escapa texto do usuário',()=>{
  const h=renderBio(base({nome:'<script>x</script>',x:{legenda:'<img onerror=1>'}}),{preview:true});
  assert.doesNotMatch(h,/Seguidores/);
  assert.doesNotMatch(h,/<script>x<\/script>/);assert.doesNotMatch(h,/<img onerror/);
});

test('modelo Priv continua com a página antiga',()=>{
  const h=renderBio(base({modelo:'priv'}),{preview:true});
  assert.match(h,/bio-modelo-priv/);assert.doesNotMatch(h,/bio-x-topo/);
});

test('link visível e traduções do perfil X',()=>{
  assert.equal(linkVisivel('https://www.privacy.com.br/profile/Fer/'),'privacy.com.br/profile/Fer');
  assert.equal(linkVisivel('https://privacy.com.br/profile/um-nome-bem-comprido-demais',20).length,20);
  assert.equal(linkVisivel('nada'),'');
  assert.equal(traduzirTextoBio('Seguidores','en'),'Followers');
  assert.equal(traduzirTextoBio(' Seguindo','en'),' Following');
  assert.equal(traduzirTextoBio('Mostrar','en'),'Show');
  assert.equal(traduzirTextoBio('Entrou em','es'),'Se unió en');
});

import {selecionarAbaX} from '../public/js/bio-x-tabs.mjs';
test('quatro abas em português, toggles persistidos e mídia sem vídeo',()=>{
  const c=base({x:{abas:{respostas:false,reposts:false}},previas:[{id:'foto-1',url:'https://cdn.exemplo/foto.jpg',tipo:'imagem',processada:true}]});
  assert.deepEqual(c.x.abas,{posts:true,respostas:false,reposts:false,midias:true});
  const h=renderBio(c,{preview:true});
  assert.match(h,/data-bio-x-aba="posts"/);assert.match(h,/data-bio-x-aba="midias"/);
  assert.doesNotMatch(h,/data-bio-x-aba="respostas"|data-bio-x-aba="reposts"/);
  const todos=renderBio(base(),{preview:true});
  for(const t of ['Posts','Respostas','Reposts','Mídias'])assert.ok(todos.includes('>'+t+'</span>'));
  const semAbas=renderBio(base({x:{abas:{posts:false,respostas:false,reposts:false,midias:false}}}),{preview:true});
  assert.doesNotMatch(semAbas,/role="tablist"/);
});
test('abas alternam seleção e estados vazios sem misturar conteúdo de respostas e reposts',()=>{
  const buttons=['posts','respostas','reposts','midias'].map(k=>({dataset:{bioXAba:k},classList:{toggle(_k,v){this.on=v;}},setAttribute(_k,v){this.selected=v;}}));
  const msgs=['respostas','reposts'].map(k=>({hidden:true,classList:{contains:c=>c==='bio-x-vazio-'+k}}));
  const feed={dataset:{},querySelectorAll:()=>msgs},pagina={querySelector:()=>feed,querySelectorAll:()=>buttons};
  selecionarAbaX(pagina,'respostas');assert.equal(feed.dataset.filtro,'respostas');assert.equal(msgs[0].hidden,false);assert.equal(msgs[1].hidden,true);assert.equal(buttons[1].selected,'true');
  selecionarAbaX(pagina,'midias');assert.equal(feed.dataset.filtro,'midias');assert.ok(msgs.every(m=>m.hidden));assert.equal(buttons[1].selected,'false');assert.equal(buttons[3].selected,'true');
});
test('vídeo tem prévia curta, Liberar abre os planos e o post usa o autor do perfil',()=>{
  const h=renderBio(base({x:{nivel:'adult'}}),{preview:true});
  assert.match(h,/<video[^>]*autoplay muted playsinline/);
  assert.match(h,/Conteúdo adulto com restrição de idade/);
  assert.match(h,/<button[^>]*class="bio-x-mostrar"[^>]*data-bio-x-unlock/);
});

import {observarPreviaX} from '../public/js/bio-x-preview.mjs';
test('prévia só bloqueia ao atingir 5 segundos reproduzidos ou ao terminar',()=>{
  const listeners={},v={currentTime:0,paused:0,addEventListener:(k,fn)=>listeners[k]=fn,pause(){this.paused++;}};let aberturas=0;
  const c=observarPreviaX(v,{limite:5,aoBloquear:()=>aberturas++});
  v.currentTime=4.9;listeners.timeupdate();assert.equal(aberturas,0);
  v.currentTime=5;listeners.timeupdate();assert.equal(aberturas,1);assert.equal(v.paused,0);assert.equal(v.loop,true);assert.equal(c.bloqueado,true);
  listeners.ended();c.bloquear();assert.equal(aberturas,1);
  const curto={...v,addEventListener:(k,fn)=>listeners[k]=fn};observarPreviaX(curto,{aoBloquear:()=>aberturas++});listeners.ended();assert.equal(aberturas,2);
});
test('sem mídia enviada ainda há post protegido e acesso aos planos, sem inventar vídeo',()=>{
  const h=renderBio(base({previas:[]}),{preview:true});assert.match(h,/bio-x-sem-previa/);assert.match(h,/Liberar/);assert.match(h,/Envie uma prévia de vídeo/);assert.doesNotMatch(h,/<video/);
});

import {iniciarPreviaX} from '../public/js/bio-x-preview.mjs';
test('tempo de prévia persiste em 3, 5 ou 10 segundos e recusa outros valores',()=>{
  for(const n of [3,5,10]){const c=base({x:{previaSegundos:String(n)}});assert.equal(c.x.previaSegundos,n);assert.match(renderBio(c),new RegExp('data-bio-x-segundos="'+n+'"'));}
  for(const n of [undefined,0,-3,100,'abc'])assert.equal(base({x:{previaSegundos:n}}).x.previaSegundos,3);
});
test('após tempo escolhido, vídeo tranca sem abrir planos; Liberar abre a janela',()=>{
  const listeners={},mediaEvents={},classes=new Set(),box={dataset:{bioXSegundos:'3'},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},setAttribute(){}};
  const video={currentTime:0,addEventListener:(k,fn)=>mediaEvents[k]=fn,pause(){this.paused=true;},play(){this.paused=false;return Promise.resolve();},closest:()=>box};
  const pagina={querySelectorAll:()=>[video],classList:{contains:()=>false}};
  const dialog={open:false,aberturas:0,showModal(){this.open=true;this.aberturas++;},close(){this.open=false;},addEventListener(){}};
  const doc={querySelector:()=>pagina,getElementById:()=>dialog,addEventListener:(k,fn)=>listeners[k]=fn,hidden:false};
  iniciarPreviaX(doc);video.currentTime=3;mediaEvents.timeupdate();
  assert.notEqual(video.paused,true);assert.equal(video.loop,true);assert.equal(classes.has('bio-x-video-trancado'),true);assert.equal(dialog.aberturas,0);
  const alvo={closest:()=>box};listeners.click({target:{closest:s=>s.includes('[data-bio-x-unlock]')?alvo:null},preventDefault(){}});
  assert.equal(dialog.aberturas,1);
});

import {conteudoCompartilhadoX} from '../public/js/bio-x-content.mjs';
import {observarImagemX} from '../public/js/bio-x-preview.mjs';
test('X herda fotos, vídeos, curtidas, bloqueados e totais da configuração Privacy',()=>{
  const c=base({midias:{ativo:true,fotos:123,videos:45,bloqueados:6,curtidas:'9.8K'},abas:{vinculado:true},avatar:'https://example.com/avatar.jpg',capa:'https://example.com/capa.jpg'});
  assert.deepEqual(conteudoCompartilhadoX(c),{fotos:123,videos:45,bloqueados:6,curtidas:'9.8K',postagens:174,midias:168,ativo:true});
  const h=renderBio(c);for(const n of ['123','45','6','9.8K','174','168'])assert.ok(h.includes('>'+n+'</'),n);
  assert.ok(h.includes('src="https://example.com/avatar.jpg"'));assert.ok(h.includes('src="https://example.com/capa.jpg"'));
  const direto=conteudoCompartilhadoX({previas:c.previas});assert.equal(direto.fotos,1);assert.equal(direto.videos,1);assert.equal(direto.curtidas,'');
});
test('imagem tem três segundos de exposição visível e pausa fora da tela',()=>{
  let agora=0,atraso,fn,bloqueios=0,cancelados=0;
  const c=observarImagemX({aoBloquear:()=>bloqueios++,agora:()=>agora,agendar:(f,t)=>{fn=f;atraso=t;return 1;},cancelar:()=>cancelados++});
  c.tocar();assert.equal(atraso,3000);agora=1000;c.pausar();assert.equal(cancelados,1);
  agora=10000;c.tocar();assert.equal(atraso,2000);fn();assert.equal(c.bloqueado,true);assert.equal(bloqueios,1);c.tocar();c.bloquear();assert.equal(bloqueios,1);
});
