// Histórico local de cadastros confirmados. Não armazena senhas nem códigos.
(() => {
  const PREFIX='estudio-cadastro-uso-v1:',limite=5;
  const canonical=email=>{email=String(email||'').trim().toLowerCase();const [local,domain]=email.split('@');return /^(gmail|googlemail)\.com$/.test(domain)?'gmail:'+local.split('+')[0].replaceAll('.',''):local.split('+')[0]+'@'+domain;};
  // O histórico pertence ao usuário do Hydra Scale nesta origem, independente da integração selecionada.
  const key=owner=>PREFIX+String(owner).replace(/(https?:\/\/[^:]+):(.+)$/,(_,origin,id)=>origin+':'+id.split('/')[0]);
  async function listar(owner){return(await chrome.storage.local.get(key(owner)))[key(owner)]||{};}
  async function conferir(owner,contas){const usos=await listar(owner),pedidos=new Map();for(const c of contas){const k=canonical(c.email),n=(pedidos.get(k)||0)+1;pedidos.set(k,n);if((usos[k]?.contas?.length||0)+n>limite)throw Error(c.email+': limite de 5 cadastros confirmados por e-mail neste Chrome.');}return usos;}
  let fila=Promise.resolve();
  function registrar(owner,{email,username,registro}){const op=fila.catch(()=>{}).then(async()=>{const usos=await listar(owner),k=canonical(email),linha=usos[k]||{email,contas:[]};if(linha.contas.some(c=>c.registro===registro||c.username===username))return; if(linha.contas.length>=limite)throw Error('Este e-mail já tem 5 cadastros confirmados.');linha.contas.push({username,registro,criadoEm:Date.now()});usos[k]=linha;await chrome.storage.local.set({[key(owner)]:usos});});fila=op;return op;}
  globalThis.EstudioEmailUsage={listar,conferir,registrar,canonical,limite};
})();
