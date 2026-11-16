import test from 'node:test';import assert from 'node:assert/strict';
import {configPublicaMaturador} from '../public/js/maturador-autosave.mjs';import {relatorioInstagram,vConsoleInstagram} from '../public/js/maturador-rotina.mjs';
test('autosave preserva opções e texto da rotina, mas nunca senhas, códigos ou autorização de publicação',()=>{
 const c=configPublicaMaturador({username:'ana',intervalo:2,curtir:true,dm:true,dmTexto:'Meu teste',storyId:'rascunho',senha:'segredo',codigo:'123456',confirmarStory:true,story:{imageDataUrl:'privado'}});assert.equal(c.dmTexto,'Meu teste');assert.equal(c.curtir,true);assert.doesNotMatch(JSON.stringify(c),/segredo|123456|confirmarStory|privado/);
});
test('relatório e console distinguem sucesso e erro e não inventam confirmações',()=>{
 const job={username:'ana',status:'concluido-com-erros',etapas:[{nome:'Biografia',status:'erro',resultado:'Sem confirmação'},{nome:'Navegar',status:'concluido'}],eventos:[{em:Date.now(),nivel:'error',mensagem:'Sem confirmação'}],minutos:1,tempoSegundos:60,roladas:10,curtidas:1,salvos:0};const txt=relatorioInstagram(job);assert.match(txt,/\[ERRO\] Biografia/);assert.match(txt,/Curtidas confirmadas: 1/);const html=vConsoleInstagram({job},s=>String(s??''));assert.match(html,/mat-console-log/);assert.match(html,/FINALIZADO COM ALERTAS/);assert.doesNotMatch(html,/Todas as etapas foram confirmadas/);
});
