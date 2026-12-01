// O <details> externo é recriado pelo dashboard. O DOM atual é a fonte da escolha,
// inclusive antes de o evento toggle (assíncrono no navegador) ser entregue.
export function lembrarPainelAvancado(u,el){if(!u||!el||el.isConnected===false||!el.dataset||el.dataset.matPainel!==u.chave||typeof el.open!=='boolean')return false;u.avancadoAberto=el.open;return true;}
export function painelAvancadoAberto(u,root=globalThis.document){lembrarPainelAvancado(u,root?.querySelector?.('details[data-mat-painel]'));return u.avancadoAberto??!!u.instagram?.aberto;}
