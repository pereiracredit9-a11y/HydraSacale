import fs from 'node:fs';
const buf=fs.readFileSync('dados/geo-natural-earth.tmp.json');
const data=JSON.parse(buf.toString(buf[0]===255&&buf[1]===254?'utf16le':'utf8').replace(/^\uFEFF/,''));
const rings=data.features.flatMap(f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates).map(r=>({r,minX:Math.min(...r[0].map(p=>p[0])),maxX:Math.max(...r[0].map(p=>p[0])),minY:Math.min(...r[0].map(p=>p[1])),maxY:Math.max(...r[0].map(p=>p[1]))}));
function dentro(x,y,r){let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[c,d]=r[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;}return hit;}
const pontos=[];for(let lat=-78;lat<84;lat+=1.65){const step=1.65/Math.max(.35,Math.cos(lat*Math.PI/180));for(let lon=-179.8;lon<180;lon+=step){if(rings.some(p=>lon>=p.minX&&lon<=p.maxX&&lat>=p.minY&&lat<=p.maxY&&dentro(lon,lat,p.r[0])&&!p.r.slice(1).some(r=>dentro(lon,lat,r))))pontos.push([Math.round(lon*100)/100,Math.round(lat*100)/100]);}}
fs.writeFileSync('public/js/bio-globe-land.mjs','// Natural Earth 1:110m land, public domain. https://www.naturalearthdata.com/about/terms-of-use/\n// Generated offline with scripts/gerar-pontos-globo.mjs; no geographic service is called by the panel.\nexport const LAND='+JSON.stringify(pontos)+';\n');console.log(pontos.length+' pontos terrestres');
