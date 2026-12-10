import fs from "node:fs";
const lerEnv=(f)=>{const o={};for(const l of fs.readFileSync(f,"utf8").split(/\r?\n/)){const m=l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);if(!m)continue;o[m[1]]=m[2].trim().replace(/^"|"$/g,"");}return o;};
const a=lerEnv(".env.migracao-vercel-secrets.local");
const b=lerEnv(".env.prod-check");
const url=b.NEXT_PUBLIC_SUPABASE_URL, key=a.ESTUDIO_SUPABASE_SERVICE_ROLE_KEY;
console.log("url:",url,"| key prefix:",key.slice(0,10),"len:",key.length);
const r=await fetch(url+"/rest/v1/estudio_pagamento_integracoes?select=id,usuario_id,provedor,nome,ambiente,ativa,mascara,criado_em,atualizado_em,verificada_em&limit=50",{headers:{apikey:key,Authorization:"Bearer "+key}});
console.log("status:",r.status);
console.log((await r.text()).slice(0,2000));
