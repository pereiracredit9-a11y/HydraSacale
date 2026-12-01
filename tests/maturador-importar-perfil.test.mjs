import test from 'node:test';
import assert from 'node:assert/strict';
import {lerPerfilImportado,aplicarPerfilImportado,vImportarPerfilMaturador} from '../public/js/maturador-importar.mjs';
import {vWizardInstagram} from '../public/js/maturador-instagram-wizard.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const JPG=new Uint8Array([0xff,0xd8,0xff,0xe0,1,2,3]);
const arquivo=(nome,dados,type='')=>new File([dados],nome,{type});
const manifesto=(perfil)=>arquivo('perfil-estudio.json',JSON.stringify({formato:'seu-estudio-perfil',versao:1,perfil,posts:[]}));

// ZIP "sem compressão" mínimo, no formato que o leitor do Estúdio aceita.
async function zip(entradas){
  const {crcArquivo}=await import('../public/js/profile-archive.mjs');const locais=[],central=[];let pos=0;
  for(const [nome,dados] of entradas){const n=Buffer.from(nome),d=Buffer.from(dados),h=Buffer.alloc(30),c=Buffer.alloc(46),crc=crcArquivo(d);
    h.writeUInt32LE(0x04034b50,0);h.writeUInt32LE(crc,14);h.writeUInt32LE(d.length,18);h.writeUInt32LE(d.length,22);h.writeUInt16LE(n.length,26);
    c.writeUInt32LE(0x02014b50,0);c.writeUInt32LE(crc,16);c.writeUInt32LE(d.length,20);c.writeUInt32LE(d.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(pos,42);
    locais.push(h,n,d);central.push(c,n);pos+=30+n.length+d.length;}
  const dir=Buffer.concat(central),fim=Buffer.alloc(22);fim.writeUInt32LE(0x06054b50,0);fim.writeUInt16LE(entradas.length,8);fim.writeUInt16LE(entradas.length,10);fim.writeUInt32LE(dir.length,12);fim.writeUInt32LE(pos,16);
  return arquivo('perfil.zip',Buffer.concat([...locais,dir,fim]),'application/zip');
}

test('lê foto, nome, @usuário e bio de um ZIP do Estúdio',async()=>{
  const z=await zip([['perfil-estudio.json',JSON.stringify({formato:'seu-estudio-perfil',versao:1,perfil:{usuario:'Ana.Lima',nome:'Ana Lima',bio:'Receitas',foto:'foto.jpg'},posts:[]})],['foto.jpg',JPG]]);
  const p=await lerPerfilImportado([z]);
  assert.equal(p.usuario,'ana.lima');assert.equal(p.nome,'Ana Lima');assert.equal(p.bio,'Receitas');
  assert.equal(p.foto,'data:image/jpeg;base64,'+Buffer.from(JPG).toString('base64'));
});

test('lê arquivos soltos do Instaloader',async()=>{
  const json=arquivo('ana.json',JSON.stringify({instaloader:{node_type:'Profile'},node:{username:'ana',full_name:'Ana',biography:'Oi'}}));
  const p=await lerPerfilImportado([json,arquivo('2026_profile_pic.jpg',JPG)]);
  assert.deepEqual([p.usuario,p.nome,p.bio],['ana','Ana','Oi']);assert.match(p.foto,/^data:image\/jpeg;base64,/);
});

test('limita nome a 80 e bio a 150 caracteres e descarta @usuário fora do formato',async()=>{
  const p=await lerPerfilImportado([manifesto({usuario:'x'.repeat(31),nome:'n'.repeat(200),bio:'😀'.repeat(200)})]).catch(e=>e);
  assert.ok(p instanceof Error);
  const q=await lerPerfilImportado([arquivo('p.json',JSON.stringify({node:{username:'<script>',full_name:'n'.repeat(200),biography:'😀'.repeat(200)}}))]);
  assert.equal(q.usuario,'');assert.equal(q.nome.length,80);assert.equal([...q.bio].length,150);
  assert.ok(q.avisos.some(a=>/usuário/.test(a)));
});

test('ignora valores que não são texto',async()=>{
  const q=await lerPerfilImportado([arquivo('p.json',JSON.stringify({node:{username:{a:1},full_name:['x'],biography:'ok'}}))]);
  assert.deepEqual([q.usuario,q.nome,q.bio],['','','ok']);
});

test('recusa foto acima de 5 MB ou que não é JPG/PNG de verdade, mantendo os textos',async()=>{
  const perfil={usuario:'ana',nome:'Ana',foto:'foto.jpg'};
  const grande=new Uint8Array(5*1024*1024+1);grande.set(JPG);
  for(const dados of [grande,new TextEncoder().encode('<svg onload=alert(1)>')]){
    const p=await lerPerfilImportado([manifesto(perfil),arquivo('foto.jpg',dados)]);
    assert.equal(p.foto,'');assert.equal(p.nome,'Ana');assert.ok(p.avisos.some(a=>/foto/i.test(a)));
  }
});

test('sem nada de perfil nos arquivos, avisa em vez de mostrar prévia vazia',async()=>{
  await assert.rejects(lerPerfilImportado([arquivo('video.mp4',new Uint8Array([0]))]),/Não encontrei/);
  await assert.rejects(lerPerfilImportado([]),/Escolha/);
});

test('aplicar só preenche o que veio: conta nova usa nome e base do @ (20); existente usa os campos de troca',()=>{
  const p={usuario:'abcdefghij.klmnopqrstuvwx',nome:'Ana',bio:'',foto:''};
  const nova=aplicarPerfilImportado({modo:'nova',nome:'',usuarioBase:'',bio:'antiga',username:'zz'},p);
  assert.deepEqual([nova.config.nome,nova.config.usuarioBase,nova.config.bio,nova.config.username],['Ana','abcdefghij.klmnopqrs','antiga','zz']);
  assert.equal('foto' in nova,false);
  const ex=aplicarPerfilImportado({modo:'existente',username:'dona',nomePerfil:'',novoUsuario:'',bio:''},{...p,usuario:'dona',foto:'data:image/png;base64,AA'});
  assert.deepEqual([ex.config.nomePerfil,ex.config.novoUsuario,ex.config.username],['Ana','','dona']);assert.equal(ex.foto,'data:image/png;base64,AA');
});

test('a prévia escapa todo texto do arquivo e só aplica com confirmação',()=>{
  const mau='<img src=x onerror=alert(1)>';
  const html=vImportarPerfilMaturador({config:{modo:'nova'},importado:{usuario:'ana',nome:mau,bio:mau,foto:'',avisos:[mau]},importErro:mau},esc);
  assert.ok(!html.includes('<img src=x'));
  assert.match(html,/data-mat-auto="importado-aplicar"/);assert.match(html,/data-mat-auto="importado-descartar"/);
});

test('passo Perfil oferece as duas opções e mantém o formulário no HTML',()=>{
  const base={config:{modo:'nova',contas:[],bio:'',username:'',quantas:1},passo:1,abas:[]};
  const manual=vWizardInstagram({},base,esc);
  assert.match(manual,/Configurar manualmente/);assert.match(manual,/Importar perfil/);
  assert.match(manual,/data-perfil-importar hidden/);assert.match(manual,/name="nome"/);
  const imp=vWizardInstagram({},{...base,perfilModo:'importar'},esc);
  assert.match(imp,/data-perfil-manual hidden/);assert.match(imp,/id="matPerfilArquivos"[^>]*multiple/);assert.match(imp,/name="nome"/);
});

test('opção de usar fotos do feed fica visível nos dois modos e mostra a foto escolhida',()=>{
 const foto='data:image/jpeg;base64,YWJj';
 for(const perfilModo of ['manual','importar']){
 const html=vWizardInstagram({},{config:{modo:'nova',contas:[],bio:'',username:'',quantas:1,fotoFonte:'feed',fotosFeed:[foto]},passo:1,abas:[],perfilModo,fotosFeed:[{foto}],foto:'data:image/jpeg;base64,ZGVm'},esc);
 assert.match(html,/name="usarFotosFeed" checked/);
 assert.ok(html.indexOf('name="usarFotosFeed"')<html.indexOf('<div data-perfil-importar'));
 assert.match(html,/src="data:image\/jpeg;base64,YWJj"/);
 }
});
