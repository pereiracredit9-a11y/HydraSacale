import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../extensao-story/telegram-funil-originais.js',import.meta.url),'utf8');
function montar({restrita=false,incompleta=false,mudar=false,rejeitar=false,stream=false,metadados=false,identidade=false}={}){
 let listener;const downloads=[];const location={hash:'#@origem_bot'};
 const rows=[1,2,3].map(mid=>({dataset:{mid:String(mid),peerId:'42'},querySelectorAll:s=>stream&&mid===2&&s==='video,audio'?[{tagName:'VIDEO',currentSrc:'https://web.telegram.org/k/stream/video'}]:stream&&mid===3&&s==='audio-element'?[{dataset:{mid:'3'},audio:{tagName:'AUDIO',src:'blob:https://web.telegram.org/voz'}}]:[]}));
 const files=[{_:'photo',id:1,sizes:[{_:'photoSize',type:'s',w:50,h:50,size:1},{_:'photoSize',type:'y',w:1000,h:1000,size:3}]},{_:'document',id:2,mime_type:'video/mp4',size:3},{_:'document',id:3,mime_type:'audio/ogg',size:3}];
 const messages=files.map((f,i)=>({peerId:42,date:100+i*7,message:metadados?'Mensagem '+(i+1):undefined,media:i?{document:f}:{photo:f},pFlags:{noforwards:restrita}}));
 if(identidade)files[1].attributes=[{_:'documentAttributeFilename',file_name:'video-original.mp4'}];
 const rootScope={myId:9,managers:{...(identidade?{appUsersManager:{getUser:async()=>({id:42,first_name:'Bot',last_name:'Teste',username:'teste_bot'})},appProfileManager:{getFullPhoto:async()=>files[0]}}:{}),appMessagesManager:{getMessageByPeer:async(peer,mid)=>messages[mid-1]},apiFileManager:{downloadMedia:async o=>{downloads.push(o);if(rejeitar)throw {type:'FILE_REFERENCE_EXPIRED'};if(mudar)location.hash='#@outro_bot';return new Blob([incompleta?'a':'abc'],{type:o.media.mime_type||'image/jpeg'});}}}};
 const page=vm.createContext({rootScope,location,document:{querySelectorAll:()=>rows},Blob,URL,setTimeout:()=>0,clearTimeout});
 const chrome={runtime:{id:'ext',onMessage:{addListener:f=>listener=f}},scripting:{executeScript:async o=>[{result:await vm.runInContext('('+o.func.toString()+')',page)(...o.args)}]}};
 vm.runInNewContext(source,{chrome,URL});
 const enviar=(baixar,sender={id:'ext',frameId:0,url:'https://web.telegram.org/k/',tab:{id:7}})=>new Promise(resolve=>listener({tipo:'ESTUDIO_FUNIL_ORIGINAIS',chat:'#@origem_bot',baixar,identidade,mensagens:[1,2,3].map(mid=>({mid,peer:42}))},sender,resolve));
 return{enviar,downloads,messages,managers:rootScope.managers};
}
test('originais: identifica foto, vídeo e áudio de um bot sem player ou src',async()=>{const h=montar(),r=await h.enviar(false);assert.equal(r.ok,true);assert.deepEqual(Array.from(r.itens,i=>i.midia),['foto','video','audio']);assert.equal(h.downloads.length,0);});
test('originais: baixa arquivos completos e escolhe a maior foto',async()=>{const h=montar(),r=await h.enviar(true);assert.equal(r.ok,true);assert.equal(h.downloads[0].thumb.type,'y');assert.equal(h.downloads.length,3);for(const i of r.itens){assert.match(i.urls[0],/^blob:/);URL.revokeObjectURL(i.urls[0]);}});
test('originais: cópia autorizada tenta baixar foto, vídeo e áudio mesmo com noforwards',async()=>{const h=montar({restrita:true}),r=await h.enviar(true);assert.equal(h.downloads.length,3);assert.ok(r.itens.every(i=>!i.erro&&i.urls.length===1));for(const i of r.itens)URL.revokeObjectURL(i.urls[0]);});
test('originais: arquivo parcial continua pendente',async()=>{const r=await montar({incompleta:true}).enviar(true);assert.ok(r.itens.every(i=>/incompleto/.test(i.erro)&&!i.urls.length));});
test('originais: erro real do Telegram informa o código recebido',async()=>{const r=await montar({restrita:true,rejeitar:true}).enviar(true);assert.ok(r.itens.every(i=>/FILE_REFERENCE_EXPIRED/.test(i.erro)&&!i.urls.length));});
test('originais: alternativa usa vídeo e áudio da mesma mensagem, incluindo audio fora do DOM',async()=>{const r=await montar({restrita:true,rejeitar:true,stream:true}).enviar(true);assert.equal(r.itens[0].urls.length,0);assert.equal(r.itens[1].urls[0],'https://web.telegram.org/k/stream/video');assert.equal(r.itens[2].urls[0],'blob:https://web.telegram.org/voz');assert.ok(r.itens.slice(1).every(i=>i.reproducao&&!i.erro));});
test('originais: troca de bot invalida o resultado',async()=>{const r=await montar({mudar:true}).enviar(true);assert.equal(r.ok,false);assert.match(r.erro,/conversa mudou/);});
test('originais: recusa origem externa e subframe',async()=>{const h=montar();for(const sender of [{id:'ext',frameId:0,url:'https://evil.example/',tab:{id:1}},{id:'ext',frameId:1,url:'https://web.telegram.org/k/',tab:{id:1}}])assert.equal((await h.enviar(true,sender)).ok,false);assert.equal(h.downloads.length,0);});

test('originais: preserva texto e horário do Telegram mesmo sem data no HTML',async()=>{const r=await montar({metadados:true}).enviar(false);assert.deepEqual(Array.from(r.itens,i=>[i.texto,i.ts]),[['Mensagem 1',100000],['Mensagem 2',107000],['Mensagem 3',114000]]);});
test('originais: captura nome, usuário, foto maior e nome original do arquivo',async()=>{const r=await montar({identidade:true}).enviar(true);assert.equal(r.bot.nome,'Bot Teste');assert.equal(r.bot.usuario,'teste_bot');assert.equal(r.bot.largura,1000);assert.match(r.bot.foto,/^blob:/);assert.equal(r.itens[1].nomeOriginal,'video-original.mp4');URL.revokeObjectURL(r.bot.foto);for(const i of r.itens)for(const u of i.urls)URL.revokeObjectURL(u);});

test('originais: captura texto, preço, emoji e linhas dos teclados inline e de resposta',async()=>{
 const h=montar();h.messages[0].reply_markup={_:'replyInlineMarkup',rows:[{buttons:[{_:'keyboardButtonCallback',text:'🏆Plano Diário🏆 – R$14,98',data:new Uint8Array([1,2])}]},{buttons:[{_:'keyboardButtonCallback',text:'⭐Plano Anual⭐ – R$19,97',data:new Uint8Array([3])}]},{buttons:[{_:'keyboardButtonUrl',text:'🏆Plano Vitalício🏆 – R$39,97',url:'https://example.com/plano'}]}]};
 h.messages[1].reply_markup={_:'replyKeyboardMarkup',rows:[{buttons:[{_:'keyboardButton',text:'Quero✅'},{_:'keyboardButton',text:'Só uma dúvida'}]}]};
 const r=await h.enviar(false);assert.equal(r.itens[0].teclado,'inline');assert.deepEqual(Array.from(r.itens[0].botoes,b=>[b.texto,b.linha,b.coluna]),[['🏆Plano Diário🏆 – R$14,98',0,0],['⭐Plano Anual⭐ – R$19,97',1,0],['🏆Plano Vitalício🏆 – R$39,97',2,0]]);assert.equal(r.itens[0].botoes[2].url,'https://example.com/plano');assert.equal(r.itens[1].teclado,'resposta');assert.equal(r.itens[1].botoes.length,2);
});
test('originais: obtém fotos e vídeos anexados à prévia de uma página',async()=>{const h=montar();h.messages[0].media={webpage:h.messages[0].media};h.messages[1].media={webpage:h.messages[1].media};const r=await h.enviar(true);assert.equal(r.itens[0].midia,'foto');assert.equal(r.itens[1].midia,'video');assert.ok(r.itens.every(i=>i.urls.length===1));for(const i of r.itens)URL.revokeObjectURL(i.urls[0]);});
test('originais: usa URL gerenciada do cache quando a transferência Blob falha',async()=>{const h=montar({rejeitar:true});h.managers.apiFileManager.downloadMediaURL=async o=>'https://web.telegram.org/k/stream/'+o.media.id;const r=await h.enviar(true);assert.deepEqual(Array.from(r.itens,i=>i.fonte),['cache-telegram','cache-telegram','cache-telegram']);assert.ok(r.itens.every(i=>i.urls.length===1&&!i.erro&&i.bytes===3));});
test('originais: mídia sem dados não desaparece da contagem de pendências',async()=>{const h=montar();h.messages[0].media={_:'messageMediaPhoto',photo:{_:'photoEmpty'}};const r=await h.enviar(false);assert.equal(r.itens[0].midia,'foto');assert.equal(r.itens[0].esperados,1);assert.match(r.itens[0].erro,/não disponibilizou/);});
