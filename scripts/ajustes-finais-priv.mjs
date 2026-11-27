import fs from 'node:fs';
let p='public/js/bio-welcome.mjs',s=fs.readFileSync(p,'utf8');
s=s.replace("pixTexto:String(v?.pixTexto||'Parabéns,", "pixTexto:String((v?.pixTexto==='Ao concluir o pagamento, você ganha uma conversa direta comigo no WhatsApp. É um presente meu para você.'?'':v?.pixTexto)||'Parabéns,");fs.writeFileSync(p,s);
p='public/js/bio-pix-view.mjs';s=fs.readFileSync(p,'utf8').replace('<div class="bio-pix-qr-card">','${vPresentePix(c)}<div class="bio-pix-qr-card">').replace('<p id="bioPixStatus" role="status"></p>${vPresentePix(c)}','<p id="bioPixStatus" role="status"></p>');fs.writeFileSync(p,s);
p='lib/bio-growth.mjs';s=fs.readFileSync(p,'utf8');
const marker='    const unicos=xs=>new Set(xs.map(e=>e.visitante)).size,pixGer=';
const idx=s.indexOf(marker,s.indexOf('async dashboard('));if(idx<0)throw Error('Dashboard não encontrado');
s=s.slice(0,idx)+`    let recentes=eventos;
    if(Date.parse(ate)<agora-1000||Date.parse(desde)>agora-86400000){
      const recenteDesde=new Date(agora-86400000).toISOString();
      recentes=this.m.cloud?await this.banco(this.m.db.from("estudio_bio_eventos").select("visitante,criado_em").eq("usuario_id",owner).gte("criado_em",recenteDesde).order("criado_em",{ascending:false}).limit(20000)):(await lerJSON(this.file,{eventos:[]})).eventos.filter(e=>e.usuario_id===owner&&e.criado_em>=recenteDesde);
    }
`+s.slice(idx);
s=s.replace('ativosAgora:vis.filter(v=>agora-v.ult<300000).length,ativos24h:unicos(eventos.filter(e=>Date.parse(e.criado_em)>=agora-86400000))','ativosAgora:unicos(recentes.filter(e=>Date.parse(e.criado_em)>=agora-300000)),ativos24h:unicos(recentes.filter(e=>Date.parse(e.criado_em)>=agora-86400000))');
s=s.replace(',diaDe=s=>String(s).slice(0,10);',';');fs.writeFileSync(p,s);
