// "O que falta" do cadastro de novas contas: vira ✓ conforme a pessoa preenche. Não guarda senhas.
export const ITENS_CHECK=[
  ['contas','Contas na lista','Compre um e-mail no Hydra SMS ou adicione o seu Gmail/Outlook.'],
  ['dados','Dados completos de cada conta','Cada linha precisa de e-mail, senha do e-mail e @usuário.'],
  ['nome','Nome do perfil','Como o perfil vai aparecer no Instagram.'],
  ['nascimento','Data de nascimento','Já vem preenchida. Mude se quiser.'],
  ['senha','Senha padrão do Instagram','Mínimo de 8 caracteres. Vale para todas as contas.'],
];
export function vChecklistConta(esc){
  return `<section class="mat-check" data-mat-check aria-label="O que falta para começar"><div class="mat-check-topo"><div><span class="mat-kicker">ANTES DE CONTINUAR</span><b data-check-resumo>Confira o que falta</b></div><span class="mat-check-pill" data-check-pill>0 / ${ITENS_CHECK.length}</span></div><ul>${ITENS_CHECK.map(([id,nome,dica])=>`<li data-check="${id}"><i aria-hidden="true">○</i><div><b>${esc(nome)}</b><small data-check-dica>${esc(dica)}</small></div></li>`).join('')}</ul></section>`;
}
const defineTexto=(el,t)=>{if(el&&el.textContent!==t)el.textContent=t;};
export function atualizarChecklist(form,doc=document){
  const box=doc.querySelector('[data-mat-check]');if(!form||!box)return;
  const linhas=[...form.querySelectorAll('.mat-lote-row')].map(r=>({email:r.querySelector('[name="conta-email"]')?.value.trim()||'',senha:r.querySelector('[name="conta-senha"]')?.value||'',conectada:!!r.querySelector('[name="conta-pula"]')?.checked||!!r.hasAttribute?.('data-hydra')||!!r.hasAttribute?.('data-temp-tf'),user:r.querySelector('[name="conta-user"]')?.value.trim()||''}));
  const preenchidas=linhas.filter(l=>l.email||l.senha||l.user),completas=preenchidas.filter(l=>l.email&&(l.senha||l.conectada)&&l.user);
  const el=n=>form.elements[n],val=n=>String(el(n)?.value||'').trim();
  const estado={
    contas:[completas.length>0,completas.length?completas.length+' conta(s) na lista.':null],
    dados:[preenchidas.length>0&&completas.length===preenchidas.length,preenchidas.length&&completas.length<preenchidas.length?(preenchidas.length-completas.length)+' linha(s) incompleta(s).':null],
    nome:[val('nome').length>=2,null],
    nascimento:[!!val('nascimento'),null],
    senha:[val('senhaPadrao').length>=8,null],
  };
  let ok=0;const faltam=[];
  for(const li of box.querySelectorAll('[data-check]')){const [feito,msg]=estado[li.dataset.check]||[false,null];li.classList.toggle('ok',feito);defineTexto(li.querySelector('i'),feito?'✓':'○');if(feito)ok++;else faltam.push(li.querySelector('b').textContent);const d=li.querySelector('[data-check-dica]');if(d&&msg&&!feito)defineTexto(d,msg);}
  box.classList.toggle('pronto',ok===Object.keys(estado).length);
  defineTexto(box.querySelector('[data-check-pill]'),ok+' / '+Object.keys(estado).length);
  defineTexto(box.querySelector('[data-check-resumo]'),ok===Object.keys(estado).length?'Tudo certo. Pode continuar.':'Falta: '+faltam.join(', '));
}
