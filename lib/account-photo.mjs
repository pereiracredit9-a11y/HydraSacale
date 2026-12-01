const falha=(m,status=400)=>Object.assign(Error(m),{status});
export function validarFotoConta(foto){
 if(typeof foto!=='string'||foto.length>512*1024)throw falha('A foto do painel deve ter até 384 KB.');
 const m=/^data:image\/(jpeg|png|webp);base64,([a-z0-9+/]+={0,2})$/i.exec(foto);if(!m)throw falha('Foto de perfil inválida.');
 const b=Buffer.from(m[2],'base64');if(!b.length||b.toString('base64')!==m[2])throw falha('Foto de perfil inválida.');
 const tipo=m[1].toLowerCase(),ok=tipo==='jpeg'?b[0]===255&&b[1]===216&&b[2]===255:tipo==='png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';
 if(!ok)throw falha('O arquivo não corresponde ao tipo da foto.');return 'data:image/'+tipo+';base64,'+m[2];
}
