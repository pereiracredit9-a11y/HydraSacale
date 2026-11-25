import test from 'node:test';
import assert from 'node:assert/strict';
import {validarBio} from '../lib/bio-priv.mjs';
import {renderBio} from '../public/js/bio-template.mjs';
import {iniciarDescricaoBio} from '../public/js/bio-profile-public.mjs';
import {readFile} from 'node:fs/promises';

test('links sociais sobrevivem à validação; links ausentes não apontam para perfis inventados',()=>{
  const c=validarBio({nome:'Ana',slug:'ana-bio',usuario:'ana',sociais:{x:'https://x.com/ana',tiktok:'https://www.tiktok.com/@ana'}});
  const html=renderBio(c);
  assert.equal(c.sociais.x,'https://x.com/ana');
  for(const link of ['https://www.instagram.com/ana/','https://x.com/ana','https://www.tiktok.com/@ana'])assert.ok(html.includes(`href="${link}"`));
  const antigo=renderBio({nome:'Ana',slug:'ana-bio',usuario:'ana'});
  assert.ok(antigo.includes('TikTok: perfil não informado'));
  assert.ok(!antigo.includes('href="https://www.tiktok.com/@ana"'));
  assert.throws(()=>validarBio({slug:'ana-bio',sociais:{x:'javascript:alert(1)'}}),/HTTPS/);
});

test('bios antigas recebem a camada sobre o vídeo sem alterar a fonte nem fabricar métricas',()=>{
  const base={nome:'Ana',slug:'ana-bio',previas:[{id:'previa-1',tipo:'video',url:'https://example.com/previa.webm',processada:true,ofuscacao:0}],midias:{fotos:9,videos:12,curtidas:'230'}};
  const html=renderBio(base);
  assert.match(html,/<video src="https:\/\/example.com\/previa.webm#t=0.1" autoplay muted loop playsinline/);
  const camada=html.match(/<div class="bio-post-bloqueio">[\s\S]*?<\/ul>/)?.[0];
  assert.ok(camada);for(const n of [9,12,230])assert.ok(camada.includes(`>${n}</span>`));
  assert.ok(!renderBio({...base,midias:{ativo:false}}).includes('class="bio-bloqueio-numeros"'));
  assert.ok(!renderBio({...base,midias:undefined}).includes('class="bio-bloqueio-numeros"'));
});

test('Ler mais expande e recolhe o texto inteiro; bio curta não ganha botão desnecessário',()=>{
  for(const longo of [false,true]){
    let click;const classes=new Set(),attrs={'aria-expanded':'false'};
    const texto={clientHeight:48,scrollHeight:longo?180:24,classList:{toggle(c,on){on?classes.add(c):classes.delete(c);}}};
    const botao={hidden:true,getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v,addEventListener:(ev,f)=>click=f};
    iniciarDescricaoBio({getElementById:()=>texto,querySelector:()=>botao});
    assert.equal(botao.hidden,!longo);
    if(longo){click();assert.equal(attrs['aria-expanded'],'true');assert.ok(classes.has('bio-descricao-aberta'));assert.equal(botao.textContent,'Ler menos');click();assert.equal(attrs['aria-expanded'],'false');assert.equal(classes.size,0);}
  }
});

test('camada deixa a mídia visível e preserva a ofuscação preparada, sem filtro adicional',async()=>{
  const css=await readFile(new URL('../public/css/bio-public.css',import.meta.url),'utf8');
  const regra=[...css.matchAll(/\.bio-post-bloqueio\{([^}]+)\}/g)].at(-1)?.[1];
  assert.match(regra,/background:transparent/);
  assert.doesNotMatch(regra,/backdrop-filter|blur\(/);
  for(const ofuscacao of [0,35,100]){
    const fonte='https://example.com/video-'+ofuscacao+'.webm';
    const html=renderBio({nome:'Ana',slug:'ana-bio',previas:[{id:'previa-1',tipo:'video',url:fonte,ofuscacao,processada:true}]});
    assert.ok(html.includes(`src="${fonte}#t=0.1" autoplay muted loop playsinline`));
    assert.match(html,/class="bio-post-bloqueio"/);
  }
});
