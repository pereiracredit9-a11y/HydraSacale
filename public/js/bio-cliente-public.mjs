import {pagamentoDoPlano} from './bio-plan-payment.mjs';
// SavagePay exige os dados reais de quem paga (nome, e-mail, celular e CPF). Pedimos só no momento de gerar o Pix.
let memo=null;
export const gatewayPix=(d,plano)=>{const b=typeof plano==='string'?d.botoes?.find(b=>b.id===plano):plano,p=pagamentoDoPlano(d,b);return p.provedor==='nxgate'&&p.gateway==='savagepay';};
export function pedirCliente(){
  return new Promise(resolve=>{
    const dlg=document.getElementById('bioCliente');if(!dlg)return resolve(undefined);
    if(memo)return resolve(memo);
    const form=dlg.querySelector('form'),erro=dlg.querySelector('[data-erro]');let feito=false;
    const fim=v=>{if(feito)return;feito=true;form.removeEventListener('submit',ok);dlg.removeEventListener('close',fechou);resolve(v);};
    const ok=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(form));
      if(String(v.nome||'').trim().split(/\s+/).length<2){erro.textContent='Informe seu nome completo.';return;}
      if(String(v.cpf||'').replace(/\D/g,'').length!==11){erro.textContent='O CPF precisa ter 11 números.';return;}
      if(String(v.telefone||'').replace(/\D/g,'').length<10){erro.textContent='Informe o celular com DDD.';return;}
      memo={nome:v.nome,email:v.email,telefone:v.telefone,cpf:v.cpf};fim(memo);dlg.close();};
    const fechou=()=>fim(null);
    erro.textContent='';form.addEventListener('submit',ok);dlg.addEventListener('close',fechou);dlg.showModal();
  });
}
// Pixel do Live View: imagem 1x1 invisível na tela do QR, com a URL exata devolvida pela SavagePay.
export function colocarPixel(dialog,url){
  try{const u=new URL(url);if(u.protocol!=='https:'||!['api.savagepays.com.br','api-production-eb1e.up.railway.app'].includes(u.hostname)||!u.pathname.startsWith('/api/public/live-view-pixel/'))return;
    dialog?.querySelector('.bio-live')?.remove();const img=document.createElement('img');img.className='bio-live';img.src=u.href;img.width=1;img.height=1;img.alt='';img.setAttribute('aria-hidden','true');img.style.cssText='position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';dialog?.append(img);}catch{}
}
