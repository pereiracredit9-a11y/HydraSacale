// Shared identity and media normalization for live posts and analytics.
export function isStory(p) {
  return /stor(y|ies)/i.test([p.tipo,p.mediaProductType,p.media_product_type,p.contentType,p.type,p.platformSpecificData?.contentType,p.platformPostUrl,p.permalink].filter(Boolean).join(" "));
}
export function mediaType(p) {
  if (isStory(p)) return "story";
  const type=[p.mediaType,p.media_type,p.mediaProductType,p.type].filter(Boolean).join(" ");
  return /carousel|album/i.test(type) ? "carrossel" : /video|reel/i.test(type) ? "reels" : "foto";
}
export function identities(p,accountId) {
  const a=p.platformAnalytics?.filter(a=>!accountId||a.accountId===accountId)||[];
  return [p.id,p._id,p.platformPostId,p.platformPostUrl,p.permalink,...a.flatMap(a=>[a.platformPostId,a.platformPostUrl])]
    .filter(Boolean).map(x=>String(x).replace(/[?#].*$/,"").replace(/\/$/,""));
}
export function matchPost(a,b,accountId) {
  const ids=new Set(identities(a,accountId));return identities(b,accountId).some(id=>ids.has(id));
}
export function reconcilePosts(analytics,live,accountId,{complete=false}={}) {
  const times=live.map(p=>Date.parse(p.createdTime||p.timestamp||p.publishedAt)).filter(Number.isFinite);
  const oldest=times.length?Math.min(...times):Infinity;
  return analytics.flatMap(p=>{
    const found=live.find(l=>matchPost(p,l,accountId));
    if(found)return [{...p,...found,_id:p._id,analytics:p.analytics,platformAnalytics:p.platformAnalytics}];
    // Stories expire naturally. Absence from the feed is not proof of deletion.
    if(isStory(p))return [p];
    const time=Date.parse(p.publishedAt||p.timestamp||p.createdTime);
    return complete || (Number.isFinite(time)&&time>=oldest) ? [] : [p];
  });
}
