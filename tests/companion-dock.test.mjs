import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

test('dock no Chrome: abertura explícita, código, DOM estável, teclado e texto sem HTML',async t=>{
  if(process.env.HYDRA_CHROME_UI_TEST!=='1'){t.skip('UI opcional: HYDRA_CHROME_UI_TEST=1; a validação visual também pode usar a prévia no portal Maestri.');return;}
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  try{await access(chrome);}catch{t.skip('Chrome não instalado');return;}
  const dir=await mkdtemp(path.join(tmpdir(),'hydra-dock-'));
  const script=await readFile(new URL('../extensao-story/companion-dock.js',import.meta.url),'utf8');
  const desenho=await readFile(new URL('../extensao-story/mono-desenho.js',import.meta.url),'utf8'),cenas=await readFile(new URL('../extensao-story/mono-progresso.js',import.meta.url),'utf8');
  const page=path.join(dir,'preview.html');
  const html=`<!doctype html><html><meta charset="utf-8"><body style="background:#101116;color:#ddd;font:16px system-ui"><h1>Companion · Etapas</h1><p>Prévia local da dock lateral</p><script>
  const job={id:'job',status:'ativo',nota:'Configurando o perfil profissional…',etapas:[{id:'bio',nome:'Biografia',status:'concluido'},{id:'profissional',nome:'Conta profissional',status:'executando'},{id:'story',nome:'Publicar Story',status:'pendente'}]};
  let pauses=0,nexts=0;window.chrome={runtime:{sendMessage:async m=>{if(m.tipo==='ESTUDIO_MAT_DOCK_PAUSE'){pauses++;job.status='pausado';job.nota='Pausado por você';}if(m.tipo==='ESTUDIO_MAT_DOCK_NEXT')nexts++;return {ok:true,job:structuredClone(job)};}}};
  </script><script>${desenho}</script><script>${cenas}</script><script>${script}</script><script>
  (async()=>{try{
    await new Promise(r=>setTimeout(r,50));const sh=document.querySelector('#hydra-companion-dock').shadowRoot;
    const check=(v,m)=>{if(!v)throw Error(m);};
    check(sh.querySelector('.panel').hidden,'starts collapsed');
    sh.querySelector('.rail').dispatchEvent(new Event('pointerenter'));
    check(sh.querySelector('.panel').hidden,'hover does not reopen');sh.querySelector('.rail').click();check(!sh.querySelector('.panel').hidden,'explicit click opens');
    check(sh.querySelectorAll('li').length===3,'3 stages');check(sh.querySelectorAll('li.active').length===1,'current stage');
    check(sh.querySelector('.mp-cena').dataset.etapa==='profissional','scene follows real stage');check(sh.querySelector('.mp-ator canvas'),'furry character');
    check(sh.querySelector('.badge').textContent==='1/3','badge progress');
    const rect=document.querySelector('#hydra-companion-dock').getBoundingClientRect();check(rect.right<=innerWidth&&rect.left>=0,'within viewport');
    check(getComputedStyle(document.querySelector('#hydra-companion-dock')).pointerEvents==='none','outside clicks pass through');
    sh.querySelector('.pause').click();await new Promise(r=>setTimeout(r,50));check(pauses===1,'single pause');check(sh.querySelector('.pause').hidden,'pause state');
    check(sh.querySelector('.mp-cena').dataset.estado==='pausado','scene stops when paused');
    sh.querySelector('.close').click();check(sh.querySelector('.panel').hidden,'close');
    sh.querySelector('.rail').click();check(!sh.querySelector('.panel').hidden,'click opens');
    sh.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));check(sh.querySelector('.panel').hidden,'escape closes');
    await new Promise(r=>setTimeout(r,50));job.etapas[1]={id:'profissional',nome:'<img src=x onerror=alert(1)>',status:'concluido',aviso:true,resultado:'Publicação confirmada; link pendente'};job.status='concluido-com-erros';
    await EstudioCompanionDock.atualizar(job);check(sh.querySelector('li.warn'),'warning');check(!sh.querySelector('img'),'text remains text');
    sh.querySelector('.rail').click();
    await new Promise(r=>setTimeout(r,50));job.status='ativo';job.confirmacaoEmail={estado:'aguardando',email:'demo@outlook.com'};await EstudioCompanionDock.atualizar();
    check(sh.querySelector('.code-title').textContent==='Esperando o código','waiting state');
    check(!sh.querySelector('.next').hidden,'next stage button visible');sh.querySelector('.next').click();await new Promise(r=>setTimeout(r,50));check(nexts===1,'next stage command sent');
    const originalRow=sh.querySelector('li');job.confirmacaoEmail={estado:'enviando',email:'demo@outlook.com',codigo:'654321'};job.nota='Confirmando o código';await EstudioCompanionDock.atualizar();
    check(sh.querySelector('.code-digits').textContent==='654321','received code visible');check(sh.querySelector('li')===originalRow,'rows are preserved across updates');
    sh.querySelector('.close').click();await EstudioCompanionDock.atualizar();check(sh.querySelector('.panel').hidden,'updates do not reopen panel');document.body.dataset.result='OK';
  }catch(e){document.body.dataset.result='FAIL: '+e.message;}})();
  </script></body></html>`;
  await writeFile(page,html);
  const args=['--headless=new','--disable-gpu','--in-process-gpu','--no-first-run','--no-default-browser-check','--allow-file-access-from-files','--user-data-dir='+path.join(dir,'profile'),'--virtual-time-budget=3000','--window-size=1100,850','--dump-dom',pathToFileURL(page).href];
  const {stdout}=await promisify(execFile)(chrome,args,{timeout:30000,maxBuffer:2e6});
  assert.match(stdout,/data-result="OK"/,'Chrome DOM assertions: '+stdout.match(/data-result="[^"]*"/)?.[0]);
  t.diagnostic('Prévia HTML: '+page);
});
