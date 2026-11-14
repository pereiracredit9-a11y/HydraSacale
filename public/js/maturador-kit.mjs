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
const reels=[['Comece pequeno.','Escolha um passo possível.','Repita no seu ritmo.'],['Uma pausa também faz parte.','Respire. Observe o momento.','Volte com mais presença.'],['Sua rotina, do seu jeito.','Menos comparação.','Mais intenção.'],['Amanhã começa nas escolhas de hoje.','Prepare o essencial.','Deixe o resto respirar.'],['O próximo passo não precisa ser grande.','Só precisa caber no seu dia.','Continue.'],['Encontre o seu ponto de partida.','Uma ideia. Um pequeno gesto.','Coloque seu plano em movimento.'],['Transforme intenção em presença.','Escolha o que merece sua atenção.','Comece por aí.']];
const stories=['Um novo começo.','Qual é sua intenção para hoje?','Um passo de cada vez.','Reserve um momento para você.','O simples também importa.','Hoje, escolha estar presente.','Reconheça um pequeno avanço.','Leve o que fez bem para amanhã.'];
export function conteudoKit(slot){
  const dia=Math.min(slot.dia,8),n=Number(slot.id.split('-').at(-1))||0;
  const index=Number.isInteger(slot.assetIndex)?slot.assetIndex:slot.tipo==='carrossel'?Math.min(10,(dia===3?0:1+(dia-4)*2)+n):slot.tipo==='reels'?Math.min(4,(dia-5)+n):slot.tipo==='foto'?(dia===2?0:1):Math.max(0,dia-1);
  const linhas=slot.tipo==='carrossel'?carrosseis[index%carrosseis.length]:slot.tipo==='reels'?reels[index%reels.length]:slot.tipo==='foto'?[[ 'Um momento só seu.','Continue no seu ritmo.','Dê espaço para o que importa.' ][index%3]]:[stories[index%stories.length]];
  const stem=`${slot.tipo}-${index+1}`;
  return {stem,titulo:linhas[0],legenda:slot.tipo==='story'?'':linhas.join('\n\n')+'\n\nQual pequeno hábito você quer levar para a sua rotina? #Rotina #Inspiracao',slides:linhas.map((titulo,i)=>({titulo,texto:slot.tipo==='story'?'Salve um momento para o que importa.':i===0?'Um convite para viver o dia com mais intenção.':i===linhas.length-1?'Guarde esta ideia para voltar quando precisar.':'Pequenas escolhas também abrem espaço para uma rotina mais leve.'})),foto:index%2?'origem-mesa.png':'origem-mar.png',arquivos:slot.tipo==='reels'?[stem+'.mp4']:Array.from({length:slot.tipo==='story'?1:linhas.length},(_,i)=>`${stem}-${i+1}.jpg`),capa:stem+'-capa.jpg'};
}
export function modeloKit(modelo='essencial'){return modelo==='raposa'?{id:'raposa-v1',modelo:'raposa',nome:'Fluxo Raposa',descricao:'25 publicações em 3 dias, com 8, 8 e 9 etapas de conteúdo.',total:25,carrosseis:9,stories:6,reels:7,posts:3,duracao:3,nicho:'Rotina e inspiração',estilo:'Editorial e direto',idioma:'Português do Brasil'}:{id:KIT_ID,modelo:'essencial',nome:'Fluxo Essencial',descricao:'9 dias de conteúdo original, com imagens, carrosséis, Stories e vídeos prontos.',total:26,carrosseis:11,stories:8,reels:5,posts:2,duracao:9,nicho:'Rotina e inspiração',estilo:'Editorial, acolhedor e contemplativo',idioma:'Português do Brasil'};}
