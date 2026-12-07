import {decisaoGmail,guardaLote,motivoPausa,quantidadeSirius,USOS_POR_GMAIL,limiteContas} from './sirius-lote.mjs';
import {prepararCodigoSirius,preparacaoSirius,liberarCodigoAutomaticoSirius,renovarEsperaSirius} from './maturador-sirius.mjs';
import {SIRIUS_GMAIL,cotacaoSirius,servidorSirius} from './sirius-mail.mjs';
// Cadastro com e-mail comprado no Hydra SMS: o painel busca o código no servidor e entrega ao Companion.
const SEM_VOLTA=new Set(['refund','canceled','failed','recusado']);
export const emailHydra=email=>/^[a-z0-9.+_-]+@(?:mail|email|yandex|icloud)\.com$/.test(String(email||'').trim().toLowerCase());

export function escolherPedido(pedidos,email){
  const alvo=String(email||'').toLowerCase();
  const todos=(pedidos||[]).filter(p=>String(p.email||'').toLowerCase()===alvo).sort((a,b)=>String(b.criadoEm).localeCompare(String(a.criadoEm)));
  return todos.find(p=>p.status!=='recusado')||todos[0]||null;
}
export const GMAIL_COMPRA='gmail.com';
export const TEMP_TF='temp.tf',YANDEX_COMPRA='yandex.com';
export const DOMINIOS_COMPRA=[YANDEX_COMPRA,'icloud.com','mail.com','email.com',GMAIL_COMPRA,SIRIUS_GMAIL,TEMP_TF];
// Escolha salva antiga ou vazia vale como mail.com; o envio sempre diz o domínio.
export const dominioDe=v=>{const d=typeof v==='string'?v:v?.dominioCompra;return DOMINIOS_COMPRA.includes(d)?d:'mail.com';};
// Gmail comprado no Hydra SMS é reconhecido pela marca da conta; um Gmail da própria lista não.
export const compradoHydra=c=>!!c?.hydra||emailHydra(c?.email);
// Centavos que a pessoa paga; null = indisponível. 0 (administrador) é um preço válido.
export function precoEmail(dominio,precos,servidor=1){
  if(dominio===TEMP_TF)return 0;
  if(dominio===SIRIUS_GMAIL){const f=cotacaoSirius(precos,servidor);return f?.permitido&&f.configurado&&f.disponivel&&Number.isInteger(f.precoCadastroGmail)?f.precoCadastroGmail:null;}
  const v=dominio===GMAIL_COMPRA?precos?.precoCadastroGmail:precos?.precoCadastro??50;
  return Number.isInteger(v)&&v>=0?v:null;
}
export const reais=c=>'R$ '+(c/100).toFixed(2).replace('.',',');
const escapar=s=>String(s??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';');
// Por que não há preço: ainda consultando, consulta falhou, servidor sem o campo ou motivo dado pelo servidor.
export function motivoSemPreco(precos){
  if(precos===undefined)return 'consultando preço…';
  if(precos===null)return 'indisponível: não consegui consultar o preço agora';
  if(precos.configurado===false)return 'indisponível: Hydra SMS não configurado';
  return 'indisponível: '+(precos.motivoGmail||'o servidor não informou o preço (publique ou reinicie o servidor)');
}
export function vEscolhaEmail(c,precos){
  const marcado=dominioDe(c); // marcado e desabilitado não é lido do formulário: a escolha salva fica
  const opcao=valor=>{const preco=precoEmail(valor,precos,servidorSirius(c));return '<label><input type="radio" name="dominioCompra" value="'+valor+'"'+(marcado===valor?' checked':'')+(preco===null?' disabled':'')+'><span><b>'+(valor===TEMP_TF?'Temp.tf · grátis':valor===SIRIUS_GMAIL?'Gmail · Sirius Mail':valor===GMAIL_COMPRA?'Gmail':valor==='icloud.com'?'iCloud':valor)+'</b>'+(valor===YANDEX_COMPRA?'<em class="mat-email-recomendado">Recomendado</em>':'')+'<small>'+(preco===null?escapar(valor===SIRIUS_GMAIL?(cotacaoSirius(precos,servidorSirius(c))?.configurado===false?'Configure a chave Sirius Mail no servidor':cotacaoSirius(precos,servidorSirius(c))?.erro||(cotacaoSirius(precos,servidorSirius(c))?.disponivel===false?'Gmail indisponível no Sirius Mail agora. Atualize para consultar novamente.':'Consultando preço e estoque Sirius Mail…')):motivoSemPreco(precos)):reais(preco)+' por e-mail')+'</small></span></label>';};
  return '<fieldset class="mat-escolha-email mat-full" data-escolha-email><legend>E-mail comprado para o cadastro</legend>'+DOMINIOS_COMPRA.map(opcao).join('')+(marcado===TEMP_TF?'<label>Provedor Temp.tf<select name="provedorTemp">'+['gmail','outlook','hotmail'].map(p=>'<option value="'+p+'"'+((c.provedorTemp||'gmail')===p?' selected':'')+'>'+p+'</option>').join('')+'</select></label><small>Caixa temporária pública, disponível nesta sessão do Chrome. Para recuperar a conta depois, use um e-mail permanente.</small>':'')+(precos?.sirius?.servidores?.length?'<label class="mat-full">Servidor Sirius Mail<select name="servidorSirius">'+precos.sirius.servidores.map(s=>'<option value="'+s.servidor+'" '+(s.servidor===servidorSirius(c)?'selected':'')+'>Servidor '+s.servidor+' · '+(s.precoCadastroGmail!==null?reais(s.precoCadastroGmail):'Sem preço')+' · '+(s.disponivel?(s.estoque!==null?s.estoque+' em estoque':'Disponível'):'Indisponível')+'</option>').join('')+'</select></label>':'')+'<button type="button" class="btn sm" data-mat-auto="sirius-atualizar">Atualizar Sirius Mail</button></fieldset>';
}
export function acaoHydra({pedido,enviados}){
  if(!pedido)return {tipo:'sem-pedido'};
  if(SEM_VOLTA.has(pedido.status))return {tipo:'expirado'};
  const codigo=/^\d{6}$/.test(pedido.codigo||'')?pedido.codigo:(String(pedido.mensagem||'').match(/\b\d{6}\b/)||[])[0];
  if(pedido.status!=='received'||!codigo)return {tipo:'esperar'};
  return enviados.has(pedido.id+':'+codigo)?{tipo:'novo-codigo'}:{tipo:'enviar',codigo};
}

export const textoCompra=(c,precos)=>{
  const d=dominioDe(c),preco=precoEmail(d,precos,servidorSirius(c));
  if(d===SIRIUS_GMAIL)return {texto:'Gmail para Instagram via Sirius Mail, disponível para todos os usuários. Primeiro código incluído; os próximos são solicitados antes de continuar no Instagram e liberados automaticamente pelo preço do pedido. '+(Number.isInteger(precos?.sirius?.centavos)?'Saldo Sirius Mail: '+reais(precos.sirius.centavos)+'.':''),botao:preco===null?'Sirius Mail indisponível':'Comprar Gmail · Sirius Mail ('+reais(preco)+' · Servidor '+servidorSirius(c)+')',desabilitado:preco===null};
  if(d===TEMP_TF)return {texto:'Gere um endereço grátis antes de iniciar. Ele entra na lista e o Companion consulta o código pela API do Temp.tf.',botao:'Gerar e-mail grátis · Temp.tf',desabilitado:false};
  return {texto:'Compre um '+(d===GMAIL_COMPRA?'Gmail':d)+' agora, antes de iniciar: ele entra na lista e o código chega sozinho. Se o código não chegar, o valor volta para o seu saldo. Mantenha esta tela aberta durante o cadastro.',botao:preco===null?'Preço indisponível':'Comprar e-mail via Hydra SMS ('+reais(preco)+')',desabilitado:preco===null};
};
export const vComprarEmailHydra=(c={},precos)=>{
  const t=textoCompra(c,precos);
  return `<section class="mat-bulk mat-full" aria-label="E-mail do Hydra SMS" data-compra-email><div class="mat-bulk-head"><div><b>Não tem e-mail?</b><small data-compra-texto>${t.texto}</small></div><button type="button" class="btn sm prim" data-mat-auto="hydra-comprar"${t.desabilitado?' disabled':''}>${t.botao}</button></div></section>`;
};
// Compra antecipada (botão): a chave fica guardada até o e-mail chegar, então repetir o clique não cobra de novo.
export async function comprarEmailAgora({api,dominio,dono='',storage=globalThis.localStorage,servidor=1,centavos}){
  const domain=dominioDe(dominio),nome='hydrasms-chave-avulsa:'+dono+':'+domain+(domain===SIRIUS_GMAIL?':s'+servidor:'');
  let chave=storage.getItem(nome);if(!chave){chave=crypto.randomUUID();storage.setItem(nome,chave);}
  const r=await api(domain===SIRIUS_GMAIL?'sirius-mail/comprar':'hydrasms/email/comprar',{metodo:'POST',corpo:{uso:'cadastro',domain:domain===SIRIUS_GMAIL?'gmail.com':domain,chave,...(domain===SIRIUS_GMAIL?{servidor,centavos}:{})}});
  if(r.email||SEM_VOLTA.has(r.status))storage.removeItem(nome);
  return r;
}
export const vNovoCodigoHydra=job=>job?.codigoHydra?`<p class="ajuda">O código deste e-mail chega sozinho. Se o Instagram pedir outro, <button type="button" class="btn sm" data-mat-auto="hydra-novo-codigo">Gerenciar novo código</button></p>`:'';
export function adicionarContaHydra(config,email,username){
  config.contas=[...(config.modo==='nova'?config.contas||[]:[]).filter(c=>c.email),{email,username,pulaLogin:true,...(emailHydra(email)?{}:{hydra:true})}];config.modo='nova';
}

export const loteEmailApi=j=>!!(j?.precisaEmail||j?.lote?.contas?.some(c=>compradoHydra(c)));
export const temLista=c=>!!c.contas?.some(x=>x.email);
export const usaMesmoSirius=c=>c.modo==='nova'&&c.dominioCompra===SIRIUS_GMAIL&&c.fonteEmail!=='proprio';
// Lista só com Gmails Sirius comprados pelo Hydra: eles entram como "Gmails salvos" e quem manda é a quantidade escolhida.
export const listaSoSirius=c=>{const l=(c?.contas||[]).filter(x=>x.email);return usaMesmoSirius(c)&&l.length>0&&l.every(x=>compradoHydra(x)&&/@gmail\.com$/i.test(x.email));};
// Lista fixa = a pessoa definiu os e-mails à mão; nada é comprado e a quantidade não aparece.
export const listaFixa=c=>temLista(c)&&!listaSoSirius(c);
export function comprasPendentes(c){const lista=(c.contas||[]).filter(x=>x.email);if(c.modo!=='nova'||c.dominioCompra!==SIRIUS_GMAIL||c.fonteEmail==='proprio'||lista.some(x=>!compradoHydra(x)))return 0;return lista.length?0:1;}
// Limite do lote: 20, ou 50 com a extensão nova.
const quantidade=(n,max=limiteContas())=>Math.min(max,Math.max(1,Math.trunc(Number(n))||1));
export const resumoCompra=(n0,dominio='',precos,servidor=1)=>{
  const n=n0,q=quantidade(n),p=precoEmail(dominio,precos,servidor),d=dominioDe(dominio),tipo=(d===SIRIUS_GMAIL?'Gmail Sirius · Servidor '+servidor:d===GMAIL_COMPRA?'Gmail':d)+': ';
  if(d===SIRIUS_GMAIL){const n=quantidadeSirius(n0),g=Math.ceil(n/USOS_POR_GMAIL);return tipo+n+' conta(s) · '+g+' Gmail(s), 5 contas por Gmail · '+(p===null?'preço indisponível agora':reais(p)+' por Gmail = até '+reais(g*p))+'. Códigos extras cobrados pelo preço do pedido.';}
  return p===null?tipo+q+' e-mail(s), preço indisponível agora.':tipo+q+' e-mail(s) × '+reais(p)+' = '+reais(q*p)+', comprados um por vez, na hora de cada conta.';
};
// Contas sem e-mail ainda: o endereço "comprar-N" é trocado pelo comprado quando a conta começa.
export const baseUsuario=nome=>String(nome||'').normalize('NFD').toLowerCase().replace(/[^a-z0-9_]/g,'').slice(0,20);
export function contasParaComprar(n,nome,rnd=Math.random,max=limiteContas()){
  const base=baseUsuario(nome)||'conta',usados=new Set();
  return Array.from({length:quantidade(n,max)},(_,i)=>{let username;do username=base+Math.floor(rnd()*900+100);while(usados.has(username));usados.add(username);return {email:'comprar-'+(i+1)+'@mail.com',username,senha:'',pulaLogin:true};});
}

// Ao refazer um lote, endereço provisório nunca volta como e-mail: vira quantidade a comprar.
export function semProvisorios(c){
  const reais=(c.contas||[]).filter(x=>!/^comprar-\d+@mail\.com$/.test(x.email)),provisorias=(c.contas||[]).length-reais.length;
  if(!provisorias)return c;
  if(!reais.length){c.quantas=quantidade(provisorias);c.contas=[{email:'',username:''}];c.email='';c.username='';}else c.contas=reais;
  return c;
}

// Código pago retido de uma conta anterior (que falhou ou foi pulada) travava a próxima para sempre:
// libera esse código pelo preço do pedido (o mesmo extra de toda conta) e prepara de novo, uma vez.
export async function prepararSemPendente({job,pedido,api,storage=globalThis.localStorage}){
  try{return await prepararCodigoSirius({job,pedido,api,storage});}
  catch(e){
    if(!/código pago pendente/i.test(e.message||''))throw e;
    const det=await api('hydrasms/email/pedido/'+encodeURIComponent(pedido.id));
    if(!Number.isInteger(det.precoExtraCentavos))throw e;
    await api('sirius-mail/pedidos/'+pedido.id.slice(7)+'/liberar',{metodo:'POST',corpo:{chave:crypto.randomUUID(),centavos:det.precoExtraCentavos}});
    return prepararCodigoSirius({job,pedido,api,storage});
  }
}
// Compra o e-mail da conta que está começando. A chave guardada impede cobrar de novo se a tela recarregar.
export async function comprarEmailDaVez({job,api,enviar,entregarCodigo,enviados,pausar,storage=globalThis.localStorage,dominio='',servidor=1,centavos}){
  if(job?.status!=='aguardando'||!job.precisaEmail)return null;
  const {indice}=job.precisaEmail;
  if(job.precisaEmail.reutilizar&&job.sirius){
    const email=job.lote.contas[indice].email,p=escolherPedido((await api('hydrasms/pedidos')).pedidos,email);
    if(p?.provedor!=='sirius')throw Error('Não achei o pedido Sirius deste e-mail. Confira a compra antes de continuar.');
    // Reenvio pedido, mas o código desta conta já chegou (às vezes retido como extra): libera e entrega, sem preparar de novo.
    if(job.precisaEmail.reenvio&&entregarCodigo){
      const prep=preparacaoSirius(job,storage);let ped=await api('hydrasms/email/pedido/'+encodeURIComponent(p.id));
      if(prep?.pronto&&prep.pedido===ped.id){
        if(ped.lockedCodes>0)ped=await liberarCodigoAutomaticoSirius({job,pedido:ped,api,storage});
        if(ped.codigo&&!(prep.anteriores||[]).includes(ped.codigo)&&!enviados?.has(ped.id+':'+ped.codigo)){await entregarCodigo(ped.codigo);enviados?.add(ped.id+':'+ped.codigo);return 'O código desta conta chegou. Enviado ao Instagram sem pedir outro.';}
      }
    }
    await prepararSemPendente({job,pedido:p,api,storage});
    await enviar(indice,email);return 'Sirius pronta para receber outro código. Continuando no Instagram.';
  }
  const nome='hydrasms-chave-'+job.id+':'+indice;
  let chave=storage.getItem(nome);if(!chave){chave=crypto.randomUUID();storage.setItem(nome,chave);}
  // O domínio fica preso ao pedido: repetir a compra não troca o que já foi pedido.
  const guardado='hydrasms-dominio-'+job.id;let domain=storage.getItem(guardado);if(domain===null){domain=dominioDe(dominio);storage.setItem(guardado,domain);}
  const ks='sirius-servidor-'+job.id+':'+indice;if(domain===SIRIUS_GMAIL){const salvo=storage.getItem(ks);if(salvo!==null)servidor=Number(salvo);else storage.setItem(ks,String(servidor));}
  // Sirius: 1 Gmail rende 5 contas. Reaproveita o último enquanto tiver uso; acabou, compra o próximo dentro da autorização do lote.
  const marca=nome+':pedido';let lote=null;
  if(domain===SIRIUS_GMAIL){
    lote=guardaLote(storage,job.id);
    // Gmails do lote que a Sirius encerrou (cancelado/estornado/expirado): não reaproveita e, se estornado, libera a vaga no limite.
    const fechados=new Set(),antes=(job.lote?.contas||[]).slice(0,indice).filter(c=>c?.hydra&&/@gmail\.com$/i.test(c.email||''));
    if(antes.length){const pedidos=(await api('hydrasms/pedidos')).pedidos||[];
      for(const email of new Set(antes.map(c=>String(c.email).trim().toLowerCase()))){const p=escolherPedido(pedidos,email);
        if(p?.provedor==='sirius'&&(p.expirado||p.final||SEM_VOLTA.has(p.status))){fechados.add(email);if(p.estornado){const i=(job.lote.contas||[]).findIndex(c=>String(c.email||'').trim().toLowerCase()===email);if(i>=0)lote.estornou(i);}}}}
    const d=decisaoGmail(job.lote?.contas,indice,{fechados,autorizacao:lote.autorizacao()||{max:1,centavos},compradas:lote.compradas(),jaPedido:storage.getItem(marca)==='1',usoAntes:lote.usoAntes()});
    if(d.acao==='pausar'){await pausar?.();return d.motivo;}
    if(d.acao==='reutilizar'){
      const p=escolherPedido((await api('hydrasms/pedidos')).pedidos,d.email);if(p?.provedor!=='sirius')throw Error('Não achei o pedido Sirius de '+d.email+'.');
      await prepararSemPendente({job,pedido:p,api,storage});await enviar(indice,d.email);return 'Sirius preparada. Usando o mesmo e-mail '+d.email+' na próxima conta.';
    }
    if(Number.isInteger(d.centavos))centavos=d.centavos;
    // Servidor escolhido na hora da compra: o da conta primeiro; sem Gmail ou com recusa recente, o outro (1 ↔ 2),
    // até 50% acima do preço autorizado. Sem nenhum disponível, o lote espera e tenta de novo, sem pausar.
    const e=await api('sirius-mail/estado').catch(()=>null),teto=Number.isInteger(centavos)?Math.floor(centavos*1.5):null;
    const ok=n=>{const x=e?.servidores?.find(v=>v.servidor===n);return x?.disponivel===true&&Number.isInteger(x.precoCadastroGmail)&&(teto===null||x.precoCadastroGmail<=teto)?x:null;};
    if(e?.servidores){
      const outro=servidor===1?2:1,atual=ok(servidor),alt=atual?null:ok(outro);
      if(!atual&&!alt)return 'Não consegui comprar o Gmail agora: Servidores 1 e 2 da Sirius sem Gmail no momento. O lote espera e tenta de novo sozinho.';
      if(alt){servidor=outro;storage.setItem(ks,String(servidor));chave=crypto.randomUUID();storage.setItem(nome,chave);}
      centavos=(atual||alt).precoCadastroGmail;
    }
    storage.setItem(marca,'1');
  }
  let r;try{r=await api(domain===SIRIUS_GMAIL?'sirius-mail/comprar':'hydrasms/email/comprar',{metodo:'POST',corpo:{uso:'cadastro',chave,...(domain===SIRIUS_GMAIL?{servidor,centavos}:{}),...(domain?{domain:domain===SIRIUS_GMAIL?'gmail.com':domain}:{})}});}catch(e){if(lote){storage.removeItem(marca);if(motivoPausa(e.message)||/recusou a compra|gerar o e-mail/i.test(e.message))return 'Não consegui comprar o Gmail agora ('+e.message+') O lote espera e tenta de novo sozinho, trocando de servidor se precisar.';}return /saldo insuficiente/i.test(e.message)?'Saldo insuficiente para a próxima conta: '+(domain===SIRIUS_GMAIL?'recarregue sua conta Sirius Mail':'recarregue na aba Hydra SMS')+'. O lote espera por aqui.':'Não consegui comprar o e-mail agora: '+e.message;}
  if(SEM_VOLTA.has(r.status)){storage.removeItem(nome);if(lote){storage.removeItem(marca);return 'Não consegui comprar o Gmail agora: o Servidor '+servidor+' da Sirius não gerou o e-mail'+(r.estornado?' (valor estornado)':'')+'. Tentando de novo, trocando de servidor se precisar.';}return r.provedor==='sirius'?'O pedido Sirius Mail foi encerrado. '+(r.estornado?'O valor foi estornado.':'Confira o pedido no fornecedor.'):'A compra do e-mail não foi concluída e nada foi descontado. Tentando de novo.';}
  if(!r.email)return 'A compra do e-mail ainda está sendo confirmada.';
  lote?.comprou(indice);
  await enviar(indice,r.email);return 'E-mail '+r.email+' comprado. Abrindo o cadastro desta conta.';
}

// Varredura do lote: o Gmail Sirius da conta da vez com código retido é liberado na hora (pago pelo preço do pedido),
// esteja a conta "aguardando" ou "rodando". Assim nenhum código fica preso esperando alguém clicar.
export async function liberarRetidosDoLote({job,api,storage=globalThis.localStorage}){
  const conta=job?.lote?.contas?.[job.lote.indice];
  if(!job?.sirius||!conta?.email||!/@gmail\.com$/i.test(conta.email)||['concluido','concluido-com-erros','cancelado'].includes(job.status))return null;
  // A lista guarda o último estado salvo; só a consulta do pedido traz o código retido atualizado (no máximo a cada 12 s).
  const k='sirius-varredura:'+job.id,ultima=Number(storage?.getItem(k))||0;if(Date.now()-ultima<12000)return null;storage?.setItem(k,String(Date.now()));
  const achado=escolherPedido((await api('hydrasms/pedidos')).pedidos,conta.email);
  if(achado?.provedor!=='sirius'||SEM_VOLTA.has(achado.status))return null;
  const pedido=await api('hydrasms/email/pedido/'+encodeURIComponent(achado.id));
  if(!(pedido?.lockedCodes>0))return null;
  await liberarCodigoAutomaticoSirius({job,pedido,api,storage});
  return 'Código extra da Sirius liberado (R$ '+(pedido.precoExtraCentavos/100).toFixed(2).replace('.',',')+').';
}
// Um passo da entrega do código: consulta o pedido do e-mail da conta atual e age.
export async function entregarCodigoHydra({job,api,enviados,enviar,reenviar,storage=globalThis.localStorage,agora}){
  const email=job?.lote?.contas?.[job.lote.indice]?.email;
  if(!job?.codigoHydra||job.status!=='aguardando'||!email)return null;
  const achado=escolherPedido((await api('hydrasms/pedidos')).pedidos,email);
  let pedido=achado;
  if(achado&&!SEM_VOLTA.has(achado.status))pedido=await api('hydrasms/email/pedido/'+encodeURIComponent(achado.id));
  if(job.sirius&&pedido?.provedor==='sirius'){
    // Código extra retido: paga e libera primeiro, sempre. Só depois decide se precisa pedir outro.
    if(pedido.lockedCodes>0&&!SEM_VOLTA.has(pedido.status))pedido=await liberarCodigoAutomaticoSirius({job,pedido,api,storage});
    const preparacao=preparacaoSirius(job,storage);
    if(!preparacao?.pronto||preparacao.pedido!==pedido.id){if(pedido.codigo&&!(preparacao?.anteriores||[]).includes(pedido.codigo)&&!enviados.has(pedido.id+':'+pedido.codigo)){await enviar(pedido.codigo);enviados.add(pedido.id+':'+pedido.codigo);return 'Código extra liberado e enviado ao Instagram.';}if(reenviar)await reenviar(1);return 'Preparando o novo código na Sirius antes de continuar.';}
    if((preparacao.anteriores||[]).includes(pedido.codigo)||!pedido.codigo){if(await renovarEsperaSirius({job,pedido,reenviar,storage,agora}))return 'Preparando novamente a Sirius antes de reenviar o código no Instagram.';return 'Aguardando um código novo da Sirius para esta conta.';}
  }
  const acao=acaoHydra({pedido,enviados});
  if(acao.tipo==='enviar'){await enviar(acao.codigo);enviados.add(pedido.id+':'+acao.codigo);return 'Código do e-mail recebido e enviado ao Instagram.';}
  return {esperar:'Aguardando o código do e-mail '+email+'. Mantenha esta tela aberta.',expirado:pedido?.provedor==='sirius'?'O pedido Sirius Mail de '+email+' foi encerrado. '+(pedido.estornado?'O valor foi estornado.':'Este e-mail não recebe novos códigos; confira a compra no Sirius Mail.'):'O e-mail '+email+' expirou sem código e o valor voltou para o saldo. Compre outro e refaça esta conta.','sem-pedido':'Não achei a compra de '+email+' no Hydra SMS. Digite o código manualmente ou compre outro e-mail.','novo-codigo':'O Instagram pediu outro código. Use o botão para pedir um novo.'}[acao.tipo];
}

// Códigos já entregues ficam guardados: recarregar o painel (ou repetir o e-mail em outra conta) não reenvia código antigo.
export function codigosEnviados(storage=globalThis.localStorage){
  const CHAVE='hydrasms-codigos-enviados',memoria=new Set();
  const ler=()=>{try{const a=JSON.parse(storage?.getItem(CHAVE)||'[]');return Array.isArray(a)?a:[];}catch{return [];}};
  return {has:v=>memoria.has(v)||ler().includes(v),add(v){memoria.add(v);try{storage?.setItem(CHAVE,JSON.stringify([...ler().filter(x=>x!==v),v].slice(-100)));}catch{}}};
}
const expirado=(pedidos,email)=>{const p=escolherPedido(pedidos,email);return p?.expirado===true||SEM_VOLTA.has(p?.status);};
export async function emailsExpirados(contas,api){
  const alvos=(contas||[]).filter(compradoHydra).map(c=>String(c.email||'').toLowerCase());if(!alvos.length)return [];
  const {pedidos}=await api('hydrasms/pedidos');return alvos.filter(e=>expirado(pedidos,e));
}
// Antes do envio do cadastro: se o e-mail da vez já expirou, pausa o lote para não criar conta com endereço perdido.
export async function conferirEmailHydra({job,api,pausar,storage=globalThis.localStorage}){
  const conta=job?.lote?.contas?.[job.lote.indice],email=conta?.email;
  const hydra=compradoHydra(conta)||/@gmail\.com$/i.test(email||'')&&storage?.getItem('hydrasms-dominio-'+job?.id)===GMAIL_COMPRA;
  if(job?.status!=='ativo'||job.emailPendente||job.cadastroEnviado||!hydra)return null;
  if(!(await emailsExpirados([{email,hydra}],api)).length)return null;
  await pausar();return 'O e-mail '+email+' expirou ou foi encerrado antes do cadastro. O lote foi pausado: confira o pedido e o estorno no fornecedor antes de comprar outro.';
}
