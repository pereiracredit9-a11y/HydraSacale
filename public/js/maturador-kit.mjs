export const KIT_ID='essencial-v1';
const carrosseis=[
 ['Uma rotina mais leve começa aqui.','Escolha uma prioridade.','Reserve espaço para uma pausa.'],
 ['3 hábitos para começar melhor.','Prepare o ambiente na véspera.','Comece pelo que cabe hoje.'],
 ['Faça menos. Faça com presença.','Uma tarefa de cada vez.','Feche o dia reconhecendo um avanço.'],
 ['Sua manhã merece um respiro.','Fique alguns minutos longe da tela.','Escolha uma intenção para o dia.'],
 ['Constância é um passo de cada vez.','Uma rotina simples é mais fácil de repetir.','Retome no seu próximo momento.'],
 ['Um pequeno ritual para a noite.','Anote o que ficou para amanhã.','Dê espaço ao descanso.'],
 ['Crie espaço para o que importa.','Desligue uma distração.','Reserve tempo para algo que você gosta.'],
 ['Seu tempo também merece cuidado.','Planeje intervalos entre tarefas.','Deixe uma margem para o inesperado.'],
 ['Uma semana com mais intenção.','Escolha três prioridades possíveis.','Ajuste o plano ao seu ritmo.'],
 ['O simples também transforma a rotina.','Organize um pequeno canto.','Repita o gesto que fez bem.'],
 ['Continue no seu ritmo.','Reconheça o que funcionou.','Leve um hábito para a próxima semana.']
];
const reels=[['Comece pequeno.','Escolha um passo possível.','Repita no seu ritmo.'],['Uma pausa também faz parte.','Respire. Observe o momento.','Volte com mais presença.'],['Sua rotina, do seu jeito.','Menos comparação.','Mais intenção.'],['Amanhã começa nas escolhas de hoje.','Prepare o essencial.','Deixe o resto respirar.'],['O próximo passo não precisa ser grande.','Só precisa caber no seu dia.','Continue.']];
const stories=['Um novo começo.','Qual é sua intenção para hoje?','Um passo de cada vez.','Reserve um momento para você.','O simples também importa.','Hoje, escolha estar presente.','Reconheça um pequeno avanço.','Leve o que fez bem para amanhã.'];
export function conteudoKit(slot){
  const dia=Math.min(slot.dia,8),n=Number(slot.id.split('-').at(-1))||0;
  const index=slot.tipo==='carrossel'?Math.min(10,(dia===3?0:1+(dia-4)*2)+n):slot.tipo==='reels'?Math.min(4,(dia-5)+n):Math.max(0,dia-1);
  const linhas=slot.tipo==='carrossel'?carrosseis[index]:slot.tipo==='reels'?reels[index]:[stories[index],'Uma rotina com mais presença.'];
  const stem=`${slot.tipo}-${index+1}`;
  return {stem,titulo:linhas[0],legenda:slot.tipo==='story'?'':linhas.join('\n\n')+'\n\nQual pequeno hábito você quer levar para a sua rotina? #Rotina #Inspiracao',slides:linhas.map((titulo,i)=>({titulo,texto:slot.tipo==='story'?'Salve um momento para o que importa.':i===0?'Um convite para viver o dia com mais intenção.':i===linhas.length-1?'Guarde esta ideia para voltar quando precisar.':'Pequenas escolhas também abrem espaço para uma rotina mais leve.'})),foto:index%2?'origem-mesa.png':'origem-mar.png',arquivos:slot.tipo==='reels'?[stem+'.mp4']:Array.from({length:slot.tipo==='story'?1:linhas.length},(_,i)=>`${stem}-${i+1}.jpg`),capa:stem+'-capa.jpg'};
}
export function modeloKit(){return {id:KIT_ID,nome:'Essencial · Rotina & Inspiração',descricao:'9 dias de conteúdo original, com imagens, carrosséis, Stories e vídeos prontos.',duracao:9,nicho:'Rotina e inspiração',estilo:'Editorial, acolhedor e contemplativo',idioma:'Português do Brasil'};}
