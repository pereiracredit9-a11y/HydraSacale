import {fotosFeed,fotoDoAcervo} from './maturador-estudio-media.mjs';
// Passo Perfil do Maturador: "Importar perfil". Lê um ZIP ou arquivos soltos, mostra a prévia
// e só preenche o formulário depois da confirmação. Todo texto do arquivo é dado não confiável.
import {organizarPerfis} from './profile-archive.mjs';

const MAX_FOTO=5*1024*1024;
const LIMITES={nome:80,usuario:30,usuarioBase:20,bio:150};

// Remove caracteres de controle e de inversão de direção, e corta no limite.
const texto=(v,max)=>typeof v==='string'
  ?Array.from(v.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f‪-‮⁦-⁩]/g,'').trim()).slice(0,max).join('').trim()
  :'';

// O tipo vem dos primeiros bytes, não da extensão do nome.
const tipoFoto=b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff?'image/jpeg':[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((x,i)=>b[i]===x)?'image/png':'';

async function lerFoto(pacote,avisos){
  const nome=pacote.perfil.foto;if(!nome)return '';
  const arquivo=await pacote.abrir(nome);
  if(arquivo.size>MAX_FOTO){avisos.push('A foto passa de 5 MB e não foi usada.');return '';}
  const bytes=new Uint8Array(await arquivo.arrayBuffer()),tipo=tipoFoto(bytes);
  if(!tipo){avisos.push('A foto não é um JPG ou PNG válido e não foi usada.');return '';}
  let binario='';for(let i=0;i<bytes.length;i+=0x8000)binario+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return 'data:'+tipo+';base64,'+btoa(binario);
}

export async function lerPerfilImportado(files){
  const lista=Array.from(files||[]);if(!lista.length)throw Error('Escolha um ZIP ou os arquivos do perfil.');
  const pacotes=await organizarPerfis(lista);return lerIdentidadePacote(pacotes[0],pacotes.length);
}

export async function lerIdentidadePacote(pacote,quantidade=1){
  const dados=pacote?.perfil||{},avisos=[];
  const usuarioBruto=typeof dados.usuario==='string'?dados.usuario.trim().replace(/^@/,'').toLowerCase():'';
  const usuario=/^[a-z0-9._]{1,30}$/.test(usuarioBruto)?usuarioBruto:'';
  if(usuarioBruto&&!usuario)avisos.push('O @usuário do arquivo está fora do formato do Instagram e foi ignorado.');
  const nome=texto(dados.nome,LIMITES.nome),bio=texto(dados.bio,LIMITES.bio);
  if(typeof dados.bio==='string'&&Array.from(dados.bio.trim()).length>LIMITES.bio)avisos.push('A bio foi cortada em 150 caracteres.');
  const foto=pacote?await lerFoto(pacote,avisos):'';
  if(!usuario&&!nome&&!bio&&!foto)throw Error(avisos[0]||'Não encontrei foto, nome, @usuário nem bio nesses arquivos.');
  if(quantidade>1)avisos.push('Há '+quantidade+' perfis nos arquivos. A prévia mostra só o primeiro.');
  const avatares=[];for(const fonte of fotosFeed({pacotePerfil:pacote}).slice(0,20)){try{avatares.push({nome:fonte.nome,foto:await fotoDoAcervo(fonte)});}catch{avisos.push('Uma mídia do feed não pôde ser preparada para o avatar.');}}return {usuario,nome,bio,foto,avisos,fotosFeed:avatares};
}

// Campos que não vieram no arquivo continuam como estão.
export function aplicarPerfilImportado(config,p){
  const c={...config};
  if(p.bio)c.bio=p.bio;
  if(c.modo==='nova'){
    if(p.nome)c.nome=p.nome;
    if(p.usuario)c.usuarioBase=p.usuario.slice(0,LIMITES.usuarioBase);
  }else{
    if(p.nome)c.nomePerfil=p.nome;
    if(p.usuario&&p.usuario!==String(c.username||'').trim().replace(/^@/,'').toLowerCase())c.novoUsuario=p.usuario;
  }
  return {config:c,...(p.foto?{foto:p.foto}:{})};
}

function vPrevia(p,nova,esc){
  const linha=(rotulo,valor)=>`<div><dt>${rotulo}</dt><dd>${valor?esc(valor):'<span class="mat-import-vazio">Não veio no arquivo</span>'}</dd></div>`;
  return `<div class="mat-import-previa"><div class="mat-import-foto">${/^data:image\/(jpeg|png);base64,/.test(p.foto)?`<img src="${esc(p.foto)}" alt="Foto encontrada no arquivo">`:'<span>Sem foto</span>'}</div>
<dl>${linha('Nome',p.nome)}${linha(nova?'@usuário base':'@usuário',p.usuario&&'@'+(nova?p.usuario.slice(0,LIMITES.usuarioBase):p.usuario))}${linha('Bio',p.bio)}</dl>
${p.avisos?.length?`<ul class="mat-import-avisos">${p.avisos.slice(0,5).map(a=>'<li>'+esc(String(a).slice(0,200))+'</li>').join('')}</ul>`:''}
<div class="mat-actions"><button type="button" class="btn prim sm" data-mat-auto="importado-aplicar">Aplicar ao perfil</button><button type="button" class="btn sm" data-mat-auto="importado-descartar">Descartar</button></div></div>`;
}

export function vImportarPerfilMaturador(a,esc){
  return `<label class="mat-import-solte" data-mat-drop><input id="matPerfilArquivos" type="file" multiple accept=".zip,.json,.txt,image/jpeg,image/png">
<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"/></svg>
<b>Solte o ZIP ou os arquivos aqui</b><small>Ou clique para escolher. Puxamos foto, nome, @usuário e bio.</small></label>
${a.importando?'<p class="mat-import-status" role="status">Lendo os arquivos…</p>':''}${a.importErro?`<p class="mat-import-status mat-import-erro" role="alert">${esc(a.importErro)}</p>`:''}${
a.importado?vPrevia(a.importado,a.config.modo==='nova',esc):'<p class="mat-ig-hint">Nada é preenchido antes de você conferir a prévia e confirmar.</p>'}`;
}
