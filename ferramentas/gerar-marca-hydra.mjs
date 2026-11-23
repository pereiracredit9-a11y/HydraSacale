// Fonte única da marca Hydra Scale: gera os SVGs e rasteriza os PNGs (favicon, app instalado, notificações, extensão) com o Edge/Chrome local.
import {writeFile,mkdir,rm,copyFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {marcaHydra} from '../public/js/brand-logo.mjs';
const raiz=new URL('../',import.meta.url),rel=p=>new URL(p,raiz);
const navegador=['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
if(!navegador)throw new Error('Edge ou Chrome não encontrado para gerar os PNGs.');
const estilo=`<style>.logo-chifre{fill:#fff}.logo-testa{fill:#0b0b0e}.logo-olho{fill:#ff2a3d}</style>`;
const estiloMono=`<style>.logo-aura{display:none}.logo-t,.logo-tentaculos{stroke:#fff!important}.logo-head,.logo-chifre{fill:#fff!important}.logo-testa{fill:none}.logo-olho{fill:none}</style>`;
const svgIcone=(tam=200,escala=1)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${tam}" height="${tam}"><title>Hydra Scale</title><rect width="200" height="200" fill="#0b0b0e"/>${estilo}<g transform="translate(${100-100*escala} ${100-100*escala}) scale(${escala})">${marcaHydra}</g></svg>`;
const svgSimbolo=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="24 30 152 156"><title>Hydra Scale</title>${estilo}${marcaHydra}</svg>`;
for(const f of ['public/img/hydra.svg','public/img/icone.svg','extensao-story/icon.svg'])await writeFile(rel(f),svgIcone());
await writeFile(rel('public/img/hydra-simbolo.svg'),svgSimbolo);
const tmp=path.join(os.tmpdir(),'hydra-marca');await mkdir(tmp,{recursive:true});
function png(svg,tam,destino,{transparente=false}={}){
  const arq=path.join(tmp,path.basename(destino)+'.html');
  return writeFile(arq,`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:${transparente?'transparent':'#0b0b0e'}}svg{display:block}</style>${svg}`).then(()=>{
    execFileSync(navegador,['--headless','--disable-gpu','--hide-scrollbars',...(transparente?['--default-background-color=00000000']:[]),`--screenshot=${new URL(destino,raiz).pathname.replace(/^\/([A-Za-z]:)/,'$1').replaceAll('%20',' ')}`,`--window-size=${tam},${tam}`,'file:///'+arq.split(path.sep).join('/')],{stdio:'ignore'});
  });
}
const sv=(tam,escala)=>svgIcone(tam,escala);
await png(sv(180,1),180,'public/img/estudio-180.png');
await png(sv(192,1),192,'public/img/estudio-192.png');
await png(sv(512,1),512,'public/img/estudio-512.png');
await png(sv(512,.74),512,'public/img/hydra-maskable-512.png');
await png(svgIcone(512,1),512,'extensao-story/logo.png');
const mono=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="24 30 152 156" width="96" height="96">${estiloMono}${marcaHydra}</svg>`;
await png(mono,96,'public/img/hydra-badge.png',{transparente:true});
await rm(tmp,{recursive:true,force:true});
console.log('Marca Hydra Scale gerada: SVGs, ícones do app, badge de notificação e logo da extensão.');

// Mascote das páginas de venda: o monstro dos mares emergindo, com bolhas e ondas.
const bolhas=[[34,300,7],[58,262,4],[352,280,6],[330,236,3.5],[70,120,3],[340,110,4.5],[300,60,3]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#ff6b78" stroke-opacity=".55" stroke-width="1.6"/>`).join('');
const ondas=`<path d="M0 372c28-14 56-14 84 0s56 14 84 0 56-14 84 0 56 14 84 0 56-14 84 0V400H0Z" fill="#12090c"/><path d="M0 384c28-10 56-10 84 0s56 10 84 0 56-10 84 0 56 10 84 0 56-10 84 0" fill="none" stroke="#ff2a3d" stroke-opacity=".5" stroke-width="2"/>`;
const mascote=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><title>Hydra Scale</title>${estilo}<g transform="translate(30 20) scale(1.7)">${marcaHydra}</g>${bolhas}</svg>`;
await writeFile(rel('public/landing-v2/img/hydra-mascote.svg'),mascote);
