const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function fotoConta(c){try{const u=new URL(c.foto||'');return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
export function vAvatarConta(c){const foto=fotoConta(c);return `<span class="perfil-conta-avatar"><span>${esc((c.usuario||'?').replace(/^@/,'')[0].toUpperCase())}</span>${foto?`<img src="${esc(foto)}" alt="Foto de @${esc(c.usuario)}" loading="lazy" referrerpolicy="no-referrer">`:''}</span>`;}
