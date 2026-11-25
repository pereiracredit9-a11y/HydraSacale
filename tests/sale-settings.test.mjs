import test from 'node:test';
import assert from 'node:assert/strict';
import {vAjustesLimitados,vConfigVendasPush} from '../public/js/sale-push-view.mjs';
import {configVendaPush} from '../lib/sale-push-models.mjs';
test('ajustes limitados mostram temas e vendas, com notificações desligadas e textos escapados',()=>{
 const html=vAjustesLimitados({tema:'dark'});
 assert.match(html,/data-t="dark" aria-pressed="true"/);assert.match(html,/data-vendas-push-config/);
 assert.doesNotMatch(html,/Zernio|token|Administra|Conectar Instagram/);
 const cfg=vConfigVendasPush({...configVendaPush({instagram:'<script>'}),dispositivos:0,fila:{pendentes:0,enviadas:0}});
 assert.match(cfg,/data-sale-field="ativo" >/);assert.match(cfg,/20h/);assert.doesNotMatch(cfg,/<script>/);
});
