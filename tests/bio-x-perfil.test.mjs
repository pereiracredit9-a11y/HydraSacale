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

test('planos ficam no post fixado com o mesmo link/pix da Priv e as prévias abrem o plano',()=>{
  const h=renderBio(base(),{preview:true});
  const fixado=h.slice(h.indexOf('bio-x-post-fixado'),h.indexOf('</details>',h.indexOf('bio-x-post-fixado')));
  assert.ok(fixado.indexOf('bio-x-midia')<fixado.indexOf('bio-x-planos'),'mídia antes dos planos');
  assert.match(fixado,/Kauana Ruan/);
  assert.match(fixado,/class="bio-planos bio-x-planos"/);
  assert.match(fixado,/data-bio-alvo="mensal"/);assert.match(fixado,/data-bio-alvo="pack"/);
  assert.equal((h.match(/data-bio-previa=/g)||[]).length,2);
  assert.equal((h.match(/bio-x-mostrar/g)||[]).length,2);
  assert.match(h,/data-bio-x-aba="midias"/,'tem vídeo: aba Mídia aparece');
});

test('campos do perfil X são salvos, limitados e podem desligar o borrão',()=>{
  const c=base({x:{seguidores:'9'.repeat(40),legenda:'Vem ver',fixado:'Tudo aqui',botaoSeguir:'Assinar',bloquearMidia:false,link:'meu.link/kauana'}});
  assert.equal(c.x.seguidores.length,14);
  const h=renderBio(c,{preview:true});
  assert.match(h,/Vem ver/);assert.match(h,/Tudo aqui/);assert.match(h,/>Assinar</);assert.match(h,/meu\.link\/kauana/);
  assert.doesNotMatch(h,/bio-x-mostrar/);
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
test('vídeo roda mudo em loop sob o aviso, Mostrar é botão e o post usa o autor do perfil',()=>{
  const h=renderBio(base({x:{nivel:'adult'}}),{preview:true});
  assert.match(h,/<video[^>]*autoplay muted loop playsinline/);
  assert.match(h,/Conteúdo adulto com restrição de idade/);
  assert.match(h,/<button[^>]*class="bio-x-mostrar"[^>]*data-bio-x-seguir/);
});
