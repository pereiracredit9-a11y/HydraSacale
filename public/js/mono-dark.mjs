import {criarBot,FORMAS} from './mono-bots.mjs?v=5';

// O mesmo corpo de pelúcia, com olhar angular próprio da Operação Dark.
export function criarBotDark(forma,cor,tamanho){
  const bot=criarBot(forma,cor,tamanho),[,,x,y]=FORMAS[forma];
  bot.classList.add('mb-dark');
  bot.querySelector('.mb-piscar').innerHTML=`<g fill="#fff0d2" stroke="#2a0710" stroke-width=".65" stroke-linejoin="round"><path d="M${x-13} ${y-7} Q${x-8} ${y-7} ${x-3} ${y-2} L${x-4} ${y+3} Q${x-10} ${y+3} ${x-12} ${y-1}Z"/><path d="M${x+13} ${y-7} Q${x+8} ${y-7} ${x+3} ${y-2} L${x+4} ${y+3} Q${x+10} ${y+3} ${x+12} ${y-1}Z"/></g><path d="M${x-5} ${y+9} Q${x} ${y+12} ${x+6} ${y+7}" fill="none" stroke="#2a0710" stroke-width="1.4" stroke-linecap="round"/>`;
  return bot;
}
