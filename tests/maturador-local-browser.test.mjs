import test from 'node:test';
import assert from 'node:assert/strict';
import {abrirChromium} from '../ferramentas/maturador-local/chromium.mjs';
import {paginaIsolada} from '../ferramentas/maturador-local/navegador.mjs';
test('Chrome: cinco cookies separados, motor em mundo isolado e código na guia certa',{skip:process.env.HYDRA_LOCAL_BROWSER_TEST!=='1',timeout:45000},async()=>{
  const browser=await abrirChromium({headless:true});
  try{
    const contexts=[],pages=[];
    for(let i=0;i<5;i++){
      const context=await browser.newContext();contexts.push(context);
      const p=await paginaIsolada(context,async()=>({ok:true}));pages.push(p);
      const cdp=await context.newCDPSession(p.page);await cdp.send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
      cdp.on('Fetch.requestPaused',async({requestId})=>{await cdp.send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'text/html; charset=utf-8'}],body:Buffer.from('<!doctype html><title>Fixture local</title><main><input name="email_confirmation_code" placeholder="Código de confirmação"><button onclick="document.body.dataset.enviado=1">Continuar</button></main>').toString('base64')});});
      await p.page.goto('https://www.instagram.com/accounts/emailsignup/');
      await p.page.evaluate(`document.cookie='hydra_test=${i}; path=/'; localStorage.setItem('perfil','${i}')`);
    }
    for(let i=0;i<5;i++){
      assert.equal(await pages[i].page.evaluate("localStorage.getItem('perfil')"),String(i));
      assert.equal((await contexts[i].cookies('https://www.instagram.com')).find(c=>c.name==='hydra_test').value,String(i));
      assert.equal(await pages[i].page.evaluate('typeof __hydraDispatch'),'undefined');
      const ping=await pages[i].dispatch({tipo:'ESTUDIO_MAT_PING'});assert.equal(ping.ok,true);
    }
    const code='654321';await pages[2].dispatch({tipo:'ESTUDIO_MAT_STEP',jobId:'fixture',etapa:'cadastro',config:{username:'teste',ritmoHumano:false},codigo:code});
    assert.equal(await pages[2].page.evaluate("document.querySelector('input').value"),code);
    assert.equal(await pages[2].page.evaluate('document.body.dataset.enviado'),'1');
    assert.equal(await pages[1].page.evaluate("document.querySelector('input').value"),'');
  }finally{await browser.close();}
});
