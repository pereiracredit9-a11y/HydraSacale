// Referência oficial: https://nxgate.com.br/doc#webhooks (API v2, modelo multi-cliente).
export class ErroNxGate extends Error{constructor(message,status=502){super(message);this.status=status;}}
export class NxGate{
 constructor(chave,{ambiente='producao',fetcher=fetch}={}){this.chave=chave;this.base=ambiente==='sandbox'?'https://sandbox.nxgate.com.br':'https://api.nxgate.com.br';this.fetcher=fetcher;}
 async pedir(rota,body={},idempotencia){
  let r,j;
  try{r=await this.fetcher(this.base+rota,{method:'POST',headers:{'Content-Type':'application/json',...(idempotencia?{'X-Idempotency-Key':idempotencia}:{})},body:JSON.stringify({...body,api_key:this.chave}),signal:AbortSignal.timeout(8000),redirect:'error'});j=await r.json();}
  catch{throw new ErroNxGate('A NxGate não respondeu a tempo. Tente consultar novamente; não gere uma cobrança diferente.',503);}
  if(!r.ok||j.status==='error'||j.error){const status=r.status===200?422:r.status;throw new ErroNxGate(({401:'A chave NxGate foi recusada. Confira a chave e o ambiente.',403:'Esta chave não tem permissão para cobrança ou consulta Pix.',404:'Transação não encontrada nesta conta NxGate.',409:'A NxGate ainda está processando esta mesma cobrança. Tente novamente.',422:'A NxGate recusou os dados. Confira valor, aprovação cadastral e limites da conta.',429:'Limite de consultas da NxGate atingido. Aguarde.'})[status]||'A NxGate não conseguiu concluir esta solicitação.',status>=500?503:status);}
  return j;
 }
 criar({centavos,pedido,webhook,descricao}){return this.pedir('/v2/cobranca',{valor:centavos/100,moeda:'BRL',magic_id:pedido,webhook,descricao},pedido);}
 consultar(id){return this.pedir('/v2/consultar',{transaction_id:id});}
 async testar(){try{await this.consultar('estudio-verificacao-sem-cobranca-'+crypto.randomUUID());}catch(e){if(e.status===404)return{ok:true};throw e;}return{ok:true};}
}
export function classificarEventoNxGate(body){
 if(body?.type==='QR_CODE_COPY_AND_PASTE_PAID')return{tipo:'pix-pago',nome:'Venda paga',referencia:String(body.data?.tx_id||'').slice(0,200)};
 if(body?.status==='pending'&&!body.type)return{tipo:'pix-gerado',nome:'Pix gerado',referencia:String(body.transaction_id||'').slice(0,200)};
 const known={PIX_CASHOUT_PAID:['saque-pago','Saque pago'],PIX_CASHOUT_ERROR:['saque-falhou','Falha no saque'],PIX_CASHOUT_REFUND:['saque-estornado','Saque estornado']};
 const [tipo,nome]=known[body?.type]||['desconhecido',body?.type?'Evento '+String(body.type).replace(/[^a-zA-Z0-9_ .-]/g,'').slice(0,60):'Evento não reconhecido'];
 return{tipo,nome,referencia:String(body?.idTransaction||body?.transaction_id||body?.data?.tx_id||'').slice(0,200)};
}
