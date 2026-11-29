export const EMAIL_ORIGINS={gmail:['https://mail.google.com/*','https://accounts.google.com/*'],outlook:['https://outlook.live.com/*','https://login.live.com/*','https://login.microsoftonline.com/*','https://account.live.com/*']};
export async function iniciarAcessoEmail({doc=document,api=chrome,search=location.search}={}){
 const provedor=new URLSearchParams(search).get('provedor'),origins=EMAIL_ORIGINS[provedor];
 const botao=doc.getElementById('authorize'),status=doc.getElementById('accessStatus');
 if(!origins){botao.disabled=true;status.textContent='Abra esta tela pelos botões Gmail ou Outlook no Maturador.';return;}
 const nome=provedor==='gmail'?'Gmail':'Outlook';doc.getElementById('providerName').textContent=nome;doc.getElementById('providerIcon').textContent=provedor==='gmail'?'G':'O';
 const atualizar=ok=>{doc.body.dataset.state=ok?'allowed':'pending';botao.disabled=ok;botao.textContent=ok?'✓ Acesso permitido':'Permitir acesso ao '+nome;status.textContent=ok?'Tudo certo. Volte ao Maturador e clique em Identificar contas.':'Clique para abrir o pedido de permissão do Chrome.';};
 botao.addEventListener('click',async()=>{botao.disabled=true;try{const ok=await api.permissions.request({origins});atualizar(ok);if(!ok)status.textContent='Acesso não concedido. Você pode tentar de novo ou inserir o código manualmente.';}catch{botao.disabled=false;status.textContent='Não foi possível pedir acesso. Reabra esta tela pela extensão e tente novamente.';}});
 try{atualizar(await api.permissions.contains({origins}));}catch{botao.disabled=false;status.textContent='Não foi possível conferir a permissão. Tente permitir o acesso.';}
}
if(typeof document!=='undefined'&&typeof chrome!=='undefined')iniciarAcessoEmail();
