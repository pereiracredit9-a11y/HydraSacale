import test from 'node:test';
import assert from 'node:assert/strict';
import {renderBio} from '../public/js/bio-template.mjs';
import {validarBio} from '../lib/bio-priv.mjs';
import {traduzirTextoBio} from '../public/js/bio-language-public.mjs';
import {vAvaliacoes,normalizarAvaliacoes} from '../public/js/bio-reviews.mjs';
import {vSeloConfianca} from '../public/js/bio-selo-confianca.mjs';
const base={nome:'Ana',usuario:'ana',slug:'ana-bio',marca:'privacy',botoes:[{id:'mensal',titulo:'1 mês',centavos:1790,tipo:'link',url:'https://example.com/checkout'}]};
test('cartão de mensagem usa o mesmo plano e preço, é personalizável e pode ser desligado',()=>{
 const c=validarBio(base),html=renderBio(c);
 assert.match(html,/Gravo um vídeo exclusivo chamando seu nome/);
 assert.equal((html.match(/data-bio-alvo="mensal"/g)||[]).length,1);
 assert.match(html,/Assinar por R\$&nbsp;17,90|Assinar por R\$ 17,90/);
 assert.match(html,/href="https:\/\/example.com\/checkout"/);
 assert.ok(!renderBio({...c,promocao:{ativo:false}}).includes('class="bio-destaque bio-promocao"'));
 assert.ok(renderBio({...c,promocao:{mensagem:'<b>Minha mensagem</b>'}}).includes('&lt;b&gt;Minha mensagem&lt;/b&gt;'));
});
test('avaliações exemplificativas ficam na prévia, apenas dados confirmados chegam à página pública e ao selo',()=>{
 assert.equal(vAvaliacoes(base),'');
 assert.match(vAvaliacoes(base,{preview:true}),/EXEMPLO VISUAL · NÃO PUBLICADO/);
 const a={ativo:true,nota:4.8,total:40,itens:[{nome:'Cliente',foto:'https://example.com/foto.jpg',texto:'Excelente <script>'}]};
 assert.equal(vAvaliacoes({...base,avaliacoes:a}),'');
 const c=validarBio({...base,avaliacoes:{...a,confirmo:true}}),html=vAvaliacoes(c);
 assert.match(html,/4,8/);assert.match(html,/40 avaliações/);assert.ok(html.includes('&lt;script&gt;'));
 assert.match(vSeloConfianca(c),/40 avaliações/);
 assert.ok(!vSeloConfianca(base).includes('bio-conf-avaliacao'));
 assert.equal(normalizarAvaliacoes({nota:9}).nota,0);
});
test('idiomas traduzem interface e planos mantendo moeda e conteúdo pessoal salvo',()=>{
 assert.equal(traduzirTextoBio('Ler mais','en'),'Read more');
 assert.equal(traduzirTextoBio('Assinaturas','es'),'Suscripciones');
 assert.equal(traduzirTextoBio('3 meses (-10% off)','en'),'3 months (-10% off)');
 assert.equal(traduzirTextoBio('1 mês','en'),'1 month');
 assert.equal(traduzirTextoBio('Assinar por R$ 17,90','en'),'Subscribe for R$ 17,90');
 const c=validarBio({...base,traducoes:{en:{descricao:'About me',promocao:'Your exclusive video',botoes:{mensal:'Monthly access'}},es:{descricao:'Sobre mí'}}});
 assert.equal(c.traducoes.en.botoes.mensal,'Monthly access');
 const html=renderBio(c);assert.match(html,/data-bio-idioma="en"/);assert.match(html,/"descricao":"About me"/);
 assert.match(html,/href="#perfil" data-bio-conf/);
});
