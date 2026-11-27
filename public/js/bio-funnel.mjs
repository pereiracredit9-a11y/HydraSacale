const num = n => Number(n || 0).toLocaleString('pt-BR');
export function vFunil(f, {pagamento = false} = {}) {
  const etapas = [['visitas','Entraram'],['planos','Escolheram um plano'],['pixGerados','Geraram Pix'],...(pagamento ? [['pagos','Pagamento aprovado']] : [])];
  return `<section class="bio-funnel" aria-label="Funil de conversão"><ol>${etapas.map(([k,n],i)=>{
    const valor=Number(f[k]||0),anterior=i?Number(f[etapas[i-1][0]]||0):valor;
    const taxa=anterior?Math.round(valor/anterior*1000)/10:0;
    return `<li style="--f-width:${100-i*16}%;--f-tone:${i}"><div><small>0${i+1}</small><span>${n}</span><strong>${num(valor)}</strong></div><p>${i?anterior?num(taxa)+'% da etapa anterior':'Sem base para conversão':'Pessoas únicas no período'}</p></li>`;
  }).join('')}</ol><p class="bio-funnel-note">${num(f.pixCopiados)} pessoas copiaram o Pix. Copiar não confirma pagamento e é opcional: também é possível pagar pelo QR Code.${pagamento?` ${num(f.pagosSemJornada)} compradores sem vínculo com esta jornada ficam fora da conversão.`:''}</p></section>`;
}
