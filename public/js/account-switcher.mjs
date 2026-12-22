const redes={instagram:"Instagram",tiktok:"TikTok",youtube:"YouTube"};
function icone(rede){return rede==="instagram"?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>':rede==="youtube"?'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="2" y="5" width="20" height="14" rx="5"/><path d="m10 8 6 4-6 4z" fill="#111827"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3v13a4 4 0 1 1-4-4M14 3c0 4 3 5 6 5"/></svg>';}
const coroa='<svg class="conta-coroa" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>';
function maeId(S){try{return localStorage.getItem("estudio-mae-"+(S.loginUsuario?.id||"local"))||"";}catch{return "";}}
function nomeContaUsuario(S){
  const bruto=(S.loginUsuario?.nome||"").trim() || (S.loginUsuario?.email||"").split("@")[0] || "Minha conta";
  return bruto.replace(/\S+/g,p=>p.length<=2?p.toLowerCase():p[0].toUpperCase()+p.slice(1).toLowerCase());
}
export function vContaAtiva(S,esc){
  const lista=S.integracoes || [], integracao=lista.find(i=>i.id===S.integracaoId);
  const atual=integracao?.contas.find(c=>c.id===S.contaId && c.ativa) || (!S.estado?.demo && (S.estado?.contas?.find(c=>c.id===S.contaId && c.ativa) || S.estado?.contas?.find(c=>c.ativa)));
  if(!atual)return `<div class="conta-card conta-desconectada"><span class="conta-avatar-letra" aria-hidden="true">${esc(nomeContaUsuario(S).charAt(0).toUpperCase())}</span><span class="conta-resumo"><small>SUA CONTA</small><b>${esc(nomeContaUsuario(S))}</b><em>Nenhuma rede conectada</em></span><a class="btn sm" href="#criador" aria-label="Criar uma conta no Criador">Criar conta</a></div>`;
  const ehMae=(S.integracaoId+"/"+S.contaId)===maeId(S),cab=`<span class="conta-marca-rede ${esc(atual.rede)} ${ehMae?"mae":""}" aria-hidden="true">${icone(atual.rede)}</span><span class="conta-resumo"><small>CONTA ATIVA${ehMae?" · MÃE":""}</small><b>@${esc(atual.usuario)}</b><em>${esc(redes[atual.rede] || atual.rede)} · ${esc(atual.provider==='instagram'?'API oficial':integracao?.nome || "Zernio")}</em></span>`;
  if(!lista.some(i=>i.contas.some(c=>c.ativa)))return `<div class="conta-card conta-legada">${cab}</div>`;
  return `<details class="conta-seletor"><summary class="conta-card" aria-label="Trocar conta em gerenciamento. Atual: @${esc(atual.usuario)}">${cab}<svg class="conta-seta" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m8 10 4 4 4-4"/></svg></summary><div class="conta-lista-popup"><div class="conta-popup-cab"><b>Trocar conta</b><small>Escolha o perfil para gerenciar</small></div>${lista.filter(i=>i.contas.some(c=>c.ativa)).map(i=>`<div class="conta-grupo"><span>${esc(i.nome)}</span>${i.contas.filter(c=>c.ativa).map(c=>{const ativo=i.id===S.integracaoId&&c.id===S.contaId;return `<button type="button" class="conta-opcao ${ativo?"atual":""} ${i.id+"/"+c.id===maeId(S)?"mae":""}" data-acao="trocarIntegracao" data-integracao="${esc(i.id)}" data-conta="${esc(c.id)}" aria-label="Gerenciar @${esc(c.usuario)} no ${esc(redes[c.rede] || c.rede)}" ${ativo?'aria-current="true"':""}><span class="conta-marca-rede ${esc(c.rede)}" aria-hidden="true">${icone(c.rede)}</span><span><b>@${esc(c.usuario)}</b><small>${esc(redes[c.rede] || c.rede)}${i.id+"/"+c.id===maeId(S)?" · Conta mãe":""}</small></span>${i.id+"/"+c.id===maeId(S)?coroa:""}${ativo?'<i aria-hidden="true">✓</i>':""}</button>`;}).join("")}</div>`).join("")}</div></details>`;
}

// Uma escolha salva só vale enquanto o perfil continuar ativo.
export function escolherContextoConta(integracoes, atual = {}, salvo = []) {
  const ativas = (integracoes || []).flatMap(i => (i.contas || []).filter(c => c.ativa).map(c => ({integracaoId:i.id,contaId:c.id,em:c.conectadaEm || i.criadoEm})));
  const encontrar = (i,c) => ativas.find(a => a.integracaoId === i && a.contaId === c);
  const data = a => { const t=Date.parse(a.em); return Number.isFinite(t)?t:Infinity; };
  const escolha = encontrar(atual.integracaoId,atual.contaId) || encontrar(salvo[0],salvo[1]) || ativas.sort((a,b)=>data(a)-data(b))[0];
  return {integracaoId:escolha?.integracaoId || null,contaId:escolha?.contaId || null};
}
