export function normalizarReels(d = {}) { return { trial:d.trial===true, graduationStrategy:d.graduationStrategy || "MANUAL", shareToFeed:d.shareToFeed!==false }; }
export function opcoesInstagram(item) {
  const d=normalizarReels(item.instagram);
  if(d.trial && (item.story || item.midias?.length!==1 || item.midias[0]?.tipo!=="video")) throw Error("Reels de teste aceita somente um vídeo por publicação, fora dos Stories.");
  if(d.trial && !["MANUAL","SS_PERFORMANCE"].includes(d.graduationStrategy)) throw Error("Escolha como o Reel de teste poderá ser compartilhado com os seguidores.");
  return item.story ? {contentType:"story"} : {
    ...(item.midias?.length===1 && item.midias[0]?.tipo==="video" ? {shareToFeed:d.shareToFeed} : {}),
    ...(d.trial ? {trialParams:{graduationStrategy:d.graduationStrategy}} : {}),
    ...(item.primeiroComentario?.trim() ? {firstComment:item.primeiroComentario.trim()} : {})
  };
}
export function vReels(item,esc,p="np") {
  const d=normalizarReels(item.instagram);
  if(!item.redes?.instagram || item.story) return "";
  return `<section class="np-reels-opcoes campo"><span class="rotulo">INSTAGRAM REELS</span><label for="${p}IgTrial">Como publicar os vídeos?</label><select id="${p}IgTrial" ${item.publicando?"disabled":""}><option value="normal" ${!d.trial?"selected":""}>Reel normal</option><option value="teste" ${d.trial?"selected":""}>Reel de teste · público inicial de não seguidores</option></select><label for="${p}IgGraduacao">Compartilhar o teste com seguidores</label><select id="${p}IgGraduacao" ${item.publicando?"disabled":""}><option value="MANUAL" ${d.graduationStrategy==="MANUAL"?"selected":""}>Somente quando eu decidir no Instagram</option><option value="SS_PERFORMANCE" ${d.graduationStrategy==="SS_PERFORMANCE"?"selected":""}>Autorizar o Instagram a decidir pelo desempenho</option></select><label class="np-check"><input id="${p}IgFeed" type="checkbox" ${d.shareToFeed?"checked":""} ${item.publicando?"disabled":""}> Compartilhar Reels normais também no feed</label><p class="ajuda">O modo de teste aplica-se aos vídeos. Imagens continuam no feed. A disponibilidade depende da conta e da aprovação do Instagram; não convertemos um teste recusado em Reel normal.</p></section>`;
}
