// Configurações antigas continuam herdando o padrão da página. Uma escolha
// explícita pertence somente ao plano e nunca altera o padrão ou os irmãos.
export function normalizarPagamento(p={}){
 return {provedor:p?.provedor==='nxgate'?'nxgate':'estatico',gateway:p?.gateway==='savagepay'?'savagepay':'nxgate',ambiente:p?.gateway==='savagepay'?'producao':p?.ambiente==='sandbox'?'sandbox':'producao'};
}
export function pagamentoDoPlano(config,plano){return normalizarPagamento(plano?.pagamento||config?.pagamento);}
export function escolherPagamentoPlano(config,index,valor){
 const plano=config?.botoes?.[index];if(!plano)return false;
 if(valor==='link'){plano.pagamento=pagamentoDoPlano(config,plano);plano.tipo='link';return true;}
 if(valor!=='estatico'&&!/^(nxgate|savagepay):(producao|sandbox)$/.test(valor))return false;
 const [gateway,ambiente]=valor.split(':');
 plano.tipo='pix';plano.pagamento=normalizarPagamento({provedor:valor==='estatico'?'estatico':'nxgate',gateway,ambiente});return true;
}
export function planoDaCobranca(config,body={}){
 const botoes=config?.botoes||[],oferta=body.oferta===true||['upsell','downsell'].includes(body.oferta);
 if(body.mimo===true)return null;
 if(oferta){const cfg=['upsell','downsell'].includes(body.oferta)?config[body.oferta]:config.saida;return botoes.find(b=>b.id===cfg?.botaoId&&b.ativo!==false)||(body.oferta===true?botoes.find(b=>b.ativo!==false):null);}
 return botoes.find(b=>b.id===body.plano&&b.ativo!==false&&b.tipo==='pix');
}
// Resolve só no servidor a partir da configuração publicada. O corpo recebido
// do comprador não pode escolher gateway, ambiente ou credenciais.
export function paginaDaCobranca(pagina,body,pagamento){
 const plano=planoDaCobranca(pagina.config,body);
 const forcado=pagamento&&plano&&plano.tipo==='pix'?normalizarPagamento(pagamento):null;
 return plano?{...pagina,config:{...pagina.config,pagamento:forcado||(plano.tipo==='pix'?pagamentoDoPlano(pagina.config,plano):normalizarPagamento())}}:pagina;
}
export function temGateway(config,gateway){
 const automatico=p=>p.provedor==='nxgate'&&(!gateway||p.gateway===gateway);
 return automatico(normalizarPagamento(config?.pagamento))||(config?.botoes||[]).some(b=>b.tipo==='pix'&&b.ativo!==false&&automatico(pagamentoDoPlano(config,b)));
}
