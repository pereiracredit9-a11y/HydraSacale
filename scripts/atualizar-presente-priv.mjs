import fs from 'node:fs';
function vPresentePix(c){
 const b=normalizarBoasVindas(c.boasVindas);if(!b.pixAtivo)return '';
 const logo='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 11.5A8 8 0 0 1 8.3 18.6L4 20l1.4-4.1A8 8 0 1 1 20 11.5Z"/><path d="M9 9.5c.3 2 2 3.7 4 4.2l1.2-1.2-1.6-.9-.8.6c-.7-.3-1.3-.9-1.6-1.6l.6-.8-.9-1.6L9 9.5Z"/></svg>';
 const completo=/^\d{10,15}$/.test(b.numero);
 return `<aside class="bio-pix-presente" aria-label="Presente de WhatsApp"><span class="bio-pix-presente-icone" aria-hidden="true">${logo}</span><div><b>${esc(b.pixTitulo)}</b><small>${esc(b.pixTexto)}</small><span class="bio-pix-presente-aviso">Disponível após a confirmação do pagamento</span>${completo?`<a class="bio-pix-presente-wa" data-bio-presente-contato hidden href="https://wa.me/${b.numero}" target="_blank" rel="noopener noreferrer">Abrir meu WhatsApp ${logo}</a>`:''}</div></aside>`;
}
const p='public/js/bio-welcome.mjs';let s=fs.readFileSync(p,'utf8');const start=s.indexOf('export function vPresentePix'),end=s.indexOf('export function iniciarBoasVindasBio',start);
s=s.slice(0,start)+'export '+vPresentePix.toString()+'\n'+s.slice(end);
s=s.replace('O cartão aparece na página publicada quando o número e o link estão preenchidos.','O destaque verde no Pix fica ativo por padrão e usa o texto acima. Complete o número iniciado em +551193 para liberar o botão após o pagamento. O presente de entrada exige número completo e link.');fs.writeFileSync(p,s);
const ui='public/js/bio-pix-ui.mjs';s=fs.readFileSync(ui,'utf8').replace('codigoAtivo=codigo;pago=false;',"codigoAtivo=codigo;pago=false;const contato=doc.querySelector?.('[data-bio-presente-contato]');if(contato)contato.hidden=true;").replace('pago=true;atualizar();',"pago=true;const contato=doc.querySelector?.('[data-bio-presente-contato]');if(contato)contato.hidden=false;atualizar();");fs.writeFileSync(ui,s);
const tpl='public/js/bio-template.mjs';s=fs.readFileSync(tpl,'utf8').replace('bio-public.css?v=36','bio-public.css?v=37');fs.writeFileSync(tpl,s);
