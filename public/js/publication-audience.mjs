import {nomePublico} from './fila-view.mjs';

export function orientacaoPublico({audio='',publico=''}={}){
  const regiao=publico?(nomePublico(publico)||'Não definido'):'Não definido';
  const texto=audio==='br'
    ? 'Voz ou legenda informada em português do Brasil. Para conversar com brasileiros, confira também o texto na tela e a legenda do post.'
    : audio==='musica'
      ? 'Vídeo informado como só música, sem fala. A música sozinha não identifica um país ou idioma de público.'
      : audio==='outro'
        ? 'Vídeo informado como falado em outro idioma. Confira se a fala e as legendas combinam com o público escolhido.'
        : 'Informe como é o áudio deste vídeo para receber a orientação. O Hydra Scale não analisa automaticamente a fala do arquivo.';
  return {regiao,texto,aviso:'O país escolhido é uma intenção de público. A entrega orgânica é definida pelo Instagram e pode alcançar outras regiões.'};
}

export function vOrientacaoPublico(it,i,np,esc){
  const audio=it.audioPublico??np.audio??'',o=orientacaoPublico({audio,publico:np.publico});
  return `<section class="pub-publico-aviso" aria-label="Orientação de público deste vídeo"><label for="npAudioVideo${i}">Áudio deste vídeo<select id="npAudioVideo${i}" data-np-audio="${i}" ${np.publicando||it.enviado?'disabled':''}>${[['','Não informado'],['br','Voz/legenda em português do Brasil'],['musica','Só música, sem fala'],['outro','Falado em outro idioma']].map(([v,t])=>`<option value="${v}" ${audio===v?'selected':''}>${t}</option>`).join('')}</select></label><b>Público pretendido: ${esc(o.regiao)}</b><p>${esc(o.texto)}</p><small>${esc(o.aviso)}</small></section>`;
}
