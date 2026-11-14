const fail=(m,status=400)=>Object.assign(Error(m),{status});
export async function gerarConteudoMaturador(m,id,slotId,{fetcher=fetch,key=process.env.OPENAI_API_KEY}={}) {
  if(!key)throw fail('A geração com IA precisa de OPENAI_API_KEY configurada no servidor. Você pode enviar suas próprias mídias enquanto isso.',503);
  const {f}=await m.encontrar(id),s=f.slots.find(s=>s.id===slotId);
  if(!s||!['rascunho','pausado'].includes(f.status))throw fail('Prepare a mídia em um fluxo pausado ou em rascunho.',409);
  if(!f.nicho)throw fail('Informe o nicho do fluxo antes de gerar conteúdo.');
  const schema={type:'object',additionalProperties:false,required:['titulo','legenda','slides'],properties:{titulo:{type:'string'},legenda:{type:'string'},slides:{type:'array',minItems:3,maxItems:5,items:{type:'object',additionalProperties:false,required:['titulo','texto'],properties:{titulo:{type:'string'},texto:{type:'string'}}}}}};
  let r;
  try{r=await fetcher('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:AbortSignal.timeout(55000),body:JSON.stringify({model:process.env.MATURADOR_OPENAI_MODEL||'gpt-4.1-mini',store:false,max_output_tokens:2200,instructions:'Crie conteúdo original para Instagram. Responda no idioma solicitado. Produza 3 a 5 telas: gancho, conteúdo útil e fechamento. Títulos com até 65 caracteres; texto de cada tela até 180 caracteres; legenda até 1800 caracteres. Não invente fatos, testemunhos ou resultados. Não prometa crescimento nem prevenção de bloqueios. Para Reels, as telas viram um vídeo tipográfico sem narração; para carrossel, imagens de leitura rápida.',input:JSON.stringify({nicho:f.nicho,estilo:f.estilo,idioma:f.idioma,formato:s.tipo,dia:s.dia,etapa:s.id,variacao:f.id}),text:{format:{type:'json_schema',name:'conteudo_instagram',strict:true,schema}}})});}
  catch{throw fail('A geração demorou ou perdeu a conexão. Tente novamente antes de iniciar o fluxo.',503);}
  if(!r.ok)throw fail(r.status===429?'O provedor de IA atingiu seu limite. Confira a cota e tente mais tarde.':'A geração com IA foi recusada. Confira a configuração do provedor no servidor.',502);
  const j=await r.json(),raw=(j.output||[]).flatMap(o=>o.content||[]).filter(c=>c.type==='output_text').map(c=>c.text).join('');
  let out;try{out=JSON.parse(raw);}catch{throw fail('A IA não retornou um roteiro utilizável. Tente novamente.',502);}
  if(!out||typeof out.titulo!=='string'||typeof out.legenda!=='string'||!Array.isArray(out.slides)||out.slides.length<3||out.slides.length>5||out.slides.some(s=>typeof s.titulo!=='string'||typeof s.texto!=='string'))throw fail('O roteiro gerado está incompleto.',502);
  if(s.tipo!=='story'&&!/(^|\s)#[\p{L}\p{N}_]+/u.test(out.legenda))out.legenda=out.legenda.slice(0,2100)+'\n\n#Conteudo #Inspiracao';
  return {titulo:out.titulo.slice(0,120),legenda:out.legenda.slice(0,2200),slides:out.slides.map(s=>({titulo:s.titulo.slice(0,65),texto:s.texto.slice(0,180)}))};
}
