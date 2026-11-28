// Gerado por ferramentas/gerar-mono-progresso.mjs.
(()=>{
// Cenas decorativas alimentadas somente pelo resumo real da rotina.
const PERSONAGENS_PROGRESSO={
  cadastro:['macio','#f29100','Criar conta','<rect x="3" y="7" width="30" height="22" rx="3"/><path class="mp-traco" d="M8 13h3m4 0h3m4 0h5M8 18h3m4 0h3m4 0h5M9 24h17"/>'],
  foto:['quadrado','#8b5cf6','Foto de perfil','<rect x="3" y="3" width="30" height="30" rx="5"/><circle cx="13" cy="12" r="3"/><path d="m6 28 9-10 6 6 5-5 7 9"/><path class="mp-brilho" d="M29 0v8m-4-4h8"/>'],
  bio:['gota','#e547c4','Biografia','<path d="M6 5h18M6 13h16M6 21h12M6 29h17"/><path class="mp-lapis" d="m21 26 9-18 5 3-9 18-6 3Z"/>'],
  profissional:['pentagono','#2bb24c','Conta profissional','<rect x="4" y="6" width="28" height="27" rx="4"/><path d="M13 6V2h10v4"/><circle cx="18" cy="16" r="4"/><path d="M10 28c0-8 16-8 16 0"/>'],
  story:['gota','#e547c4','Publicar Story','<rect x="8" y="1" width="20" height="34" rx="4"/><path class="mp-pagina" d="M13 24V11h10M13 18l5-5 5 5"/><path d="M16 30h4"/>'],
  dm:['nuvem','#12b5a5','Mensagem para você','<path d="M3 4h29v22H15l-9 7v-7H3Z"/><g class="mp-pontos"><circle cx="11" cy="15" r="1"/><circle cx="18" cy="15" r="1"/><circle cx="25" cy="15" r="1"/></g>'],
  navegacao:['circulo','#2f8cff','Navegar e interagir','<g class="mp-giro"><circle cx="18" cy="18" r="15"/><ellipse cx="18" cy="18" rx="7" ry="15"/><path d="M3 18h30M6 10h24M6 26h24"/></g>'],
  seguir:['trevo','#22b455','Seguir perfis','<circle cx="13" cy="11" r="7"/><path d="M2 33c0-16 22-16 22 0M28 13v14m-7-7h14"/>'],
  usuario:['macio','#f29100','Nome de usuário','<circle cx="18" cy="18" r="14"/><path d="M24 11v13c8 0 9-18-5-18M24 17a6 6 0 1 0-1 6"/>'],
  nome:['pilula','#8d99ae','Nome do perfil','<rect x="2" y="7" width="32" height="24" rx="4"/><path d="M9 16h18M9 23h12"/>'],
  zernio:['losango','#26c6a0','Conectar à Zernio','<path d="m13 23-4 4a7 7 0 0 1-10-10l7-7m15 3 4-4a7 7 0 0 1 10 10l-7 7M10 26l16-16"/>']
};
function visualProgresso(job){
  const etapas=job?.etapas||[],atual=etapas.find(e=>e.id===job?.etapa)||etapas.find(e=>!['concluido','erro'].includes(e.status))||etapas.at(-1);
  const etapa=PERSONAGENS_PROGRESSO[atual?.id]?atual.id:PERSONAGENS_PROGRESSO[job?.etapa]?job.etapa:'cadastro';
  const status=job?.status;
  const estado=job?.bloqueioInstagram||['erro','bloqueado','concluido-com-erros'].includes(status)?'erro':['pausado','cancelado'].includes(status)?'pausado':status==='concluido'?'concluido':status==='aguardando'||atual?.status==='aguardando'?'espera':status==='ativo'?'ativo':'ocioso';
  return {etapa,estado};
}
function criarCenaProgresso(doc,desenhar){
  const cena=doc.createElement('div');cena.className='mp-cena';cena.setAttribute('aria-hidden','true');
  cena.innerHTML='<div class="mp-palco"><div class="mp-sombra"></div><div class="mp-ator"></div><svg class="mp-ferramenta" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></svg><span class="mp-sinal"></span></div><div class="mp-legenda"><small>MONO BOTS · SUA EQUIPE</small><b></b><span></span></div>';
  cena._desenhar=desenhar;return cena;
}
function atualizarCenaProgresso(cena,visual){
  const etapa=PERSONAGENS_PROGRESSO[visual.etapa]?visual.etapa:'cadastro',estado=['ativo','espera','pausado','erro','concluido','ocioso'].includes(visual.estado)?visual.estado:'ocioso';
  if(cena.dataset.etapa===etapa&&cena.dataset.estado===estado)return;
  const [forma,cor,nome,objeto]=PERSONAGENS_PROGRESSO[etapa];
  if(cena.dataset.etapa!==etapa)cena.querySelector('.mp-ator').replaceChildren(cena._desenhar(forma,cor,66));
  cena.dataset.etapa=etapa;cena.dataset.estado=estado;cena.style.setProperty('--mp-cor',cor);
  cena.querySelector('.mp-ferramenta').innerHTML=objeto;
  cena.querySelector('.mp-legenda b').textContent=estado==='concluido'?'Rotina concluída':nome;
  cena.querySelector('.mp-legenda span').textContent={ativo:'Etapa em andamento',espera:'Aguardando confirmação',pausado:'Rotina parada',erro:'Confira o aviso da rotina',concluido:'Resultados disponíveis',ocioso:'Pronto para a próxima rotina'}[estado];
  cena.querySelector('.mp-sinal').textContent={concluido:'✓',erro:'!',pausado:'Ⅱ',espera:'···',ativo:'',ocioso:''}[estado];
}
const CSS_PROGRESSO=`
.mp-cena{--mp-cor:#f29100;display:flex;align-items:center;gap:14px;padding:12px 10px;margin:12px 0 16px;border:1px solid #ffffff17;border-radius:16px;background:linear-gradient(120deg,#ffffff06,transparent);font:12px/1.4 system-ui,sans-serif;color:#f4f4f6;contain:layout style}
.mp-palco{position:relative;width:116px;height:92px;flex:none}.mp-ator{position:absolute;left:5px;top:10px;width:66px;height:66px;transform-origin:50% 90%}.mp-sombra{position:absolute;left:8px;bottom:10px;width:66px;height:9px;background:#0005;border-radius:50%;filter:blur(3px)}
.mp-ferramenta{position:absolute;left:78px;top:30px;width:34px;height:36px;color:#e8d8be;overflow:visible}.mp-sinal{position:absolute;left:52px;top:1px;display:grid;place-items:center;min-width:22px;height:22px;padding:0 4px;border-radius:50%;background:#26262e;color:#fff;font:700 13px system-ui;z-index:2}.mp-sinal:empty{display:none}
.mp-legenda{min-width:0;display:grid;gap:5px}.mp-legenda small{font:600 8px/1.4 system-ui,sans-serif;letter-spacing:.14em;color:#9b9ba5}.mp-legenda b{font:700 13px/1.3 system-ui,sans-serif;color:#fff}.mp-legenda>span{font:400 10px/1.4 system-ui,sans-serif;color:#b5b5bf}
.mp-cena .mb-bot,.mp-mini .mb-bot{position:relative;display:block!important;flex:none}.mp-cena .mb-pulo,.mp-cena .mb-balanco,.mp-mini .mb-pulo,.mp-mini .mb-balanco{display:block;width:100%;height:100%;position:relative}.mp-cena .mb-balanco>:is(canvas,svg),.mp-mini .mb-balanco>:is(canvas,svg){position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;background:none!important;border:0!important;margin:0!important;fill:none;overflow:visible}
.mp-cena .mb-piscar{transform-box:fill-box;transform-origin:center;animation:mp-pisca 4.6s infinite}.mp-mini{display:inline-flex;flex:none;width:28px;height:28px;align-items:center;justify-content:center;vertical-align:middle}.mp-mini .mb-balanco{animation:none}.mp-mini .mb-piscar{animation:none}.mp-mini[data-estado=pendente]{opacity:.55}
.mp-cena[data-estado=ativo] .mp-ator{animation:mp-trabalha 1.15s ease-in-out infinite}.mp-cena[data-etapa=foto][data-estado=ativo] .mp-brilho{animation:mp-flash 2.2s infinite}.mp-cena[data-etapa=bio][data-estado=ativo] .mp-lapis{animation:mp-escreve .7s ease-in-out infinite alternate}.mp-cena[data-etapa=cadastro][data-estado=ativo] .mp-traco{animation:mp-flash .65s infinite alternate}.mp-cena[data-etapa=story][data-estado=ativo] .mp-pagina{animation:mp-envia 1.8s ease-in-out infinite}.mp-cena[data-etapa=dm][data-estado=ativo] .mp-pontos{animation:mp-flash 1s infinite alternate}.mp-cena[data-etapa=navegacao][data-estado=ativo] .mp-giro{transform-origin:center;animation:mp-gira 8s linear infinite}.mp-cena[data-etapa=profissional][data-estado=ativo] .mp-ferramenta{animation:mp-selo 1.8s ease-in-out infinite}
.mp-cena[data-estado=espera] .mp-ator{animation:mp-respira 3s ease-in-out infinite}.mp-cena[data-estado=espera] .mp-sinal{animation:mp-espera 2s ease-in-out infinite}.mp-cena[data-estado=pausado] .mb-piscar{animation:none;transform:scaleY(.45)}.mp-cena[data-estado=erro] .mp-ator{animation:mp-ops .4s ease-in-out 2}.mp-cena[data-estado=erro] .mp-sinal{background:#793627}.mp-cena[data-estado=concluido] .mp-ator{animation:mp-festa .8s ease-in-out 2}.mp-cena[data-estado=concluido] .mp-sinal{background:#245942;color:#a4f1c7}
.mp-cena[data-estado=concluido] .mp-palco::after{content:'✦';position:absolute;left:80px;top:2px;color:#ffd27b;font-size:22px;animation:mp-confete 1.1s ease-out 2}
.mp-mini[data-estado=ativo] .mb-pulo{animation:mp-respira 1.4s ease-in-out infinite}.mp-suspenso *,.mp-doc-pausa .mp-cena *,.mp-doc-pausa .mp-mini *{animation-play-state:paused!important}.mp-cena[data-estado=pausado] .mp-ferramenta{opacity:.5}
.mat-console-stage-list [data-mono-mini]{display:flex;align-items:center;gap:6px}.mat-console-stage-list [data-mono-mini] .mp-mini{width:22px;height:22px}.mat-console-summary>[data-mono-progresso]{min-width:0}.mat-console-summary .mp-cena{margin:0 0 18px}
@keyframes mp-trabalha{0%,100%{transform:rotate(-4deg)}50%{transform:translateY(-4px) rotate(6deg)}}@keyframes mp-pisca{0%,91%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}}@keyframes mp-respira{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}@keyframes mp-escreve{to{transform:translate(-4px,3px)}}@keyframes mp-flash{0%,40%{opacity:.3}60%,100%{opacity:1}}@keyframes mp-envia{0%,20%{transform:translateY(5px);opacity:.4}65%,100%{transform:translateY(-2px);opacity:1}}@keyframes mp-selo{50%{transform:rotate(-8deg) scale(1.08)}}@keyframes mp-gira{to{transform:rotate(360deg)}}@keyframes mp-espera{50%{transform:translateY(-2px);opacity:.5}}@keyframes mp-ops{25%{transform:rotate(-9deg)}75%{transform:rotate(9deg)}}@keyframes mp-festa{35%{transform:translateY(-13px) rotate(-8deg)}70%{transform:translateY(0) scale(1.08,.92)}}@keyframes mp-confete{from{opacity:0;transform:translateY(8px) scale(.5)}50%{opacity:1}to{opacity:0;transform:translateY(-12px) rotate(35deg)}}
@media(prefers-reduced-motion:reduce){.mp-cena *,.mp-cena *::after,.mp-mini *{animation:none!important;transition:none!important}}
`;

globalThis.EstudioMonoProgresso={PERSONAGENS_PROGRESSO,visualProgresso,criarCenaProgresso,atualizarCenaProgresso,CSS_PROGRESSO};
})();
