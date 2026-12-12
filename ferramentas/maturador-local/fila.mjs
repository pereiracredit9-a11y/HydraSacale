import {randomUUID} from 'node:crypto';
import {canonicoEmail} from '../../public/js/maturador-lote.mjs';

// Only one registration may request codes from a mailbox at a time. Its profile
// routine can overlap the next registration after the identity was confirmed.
export class FilaLocal {
  constructor({limite,contas,executar,agora=Date.now,intervaloConfirmacoesMs=3000}) {
    if(!Number.isInteger(limite)||limite<1||limite>50)throw Error('Escolha de 1 a 50 sessões.');
    this.id=randomUUID();this.limite=limite;this.executar=executar;this.agora=agora;
    this.itens=contas.map((c,i)=>({id:randomUUID(),indice:i,email:c.email,username:c.username,proxy:String(c.proxy||'').slice(0,400),dispositivo:String(c.dispositivo||'').slice(0,20),status:'pendente',nota:'Na fila',job:null}));
    this.ativos=new Map();this.caixas=new Map();this.caixasBloqueadas=new Set();this.encerrada=false;this.pausada=false;
    this.proximaConfirmacao=new Map();this.intervaloConfirmacoesMs=intervaloConfirmacoesMs;
  }
  adquirir(item){
    const chave=canonicoEmail(item.email),dono=this.caixas.get(chave);
    if(this.caixasBloqueadas.has(chave))throw Error('Este e-mail precisa de conferência: um cadastro anterior terminou com código pendente.');
    if(dono&&dono!==item.id)return false;
    if(!dono&&this.agora()<(this.proximaConfirmacao.get(chave)||0))return false;
    if(this.itens.some(antes=>antes.indice<item.indice&&canonicoEmail(antes.email)===chave&&!['concluido','concluido-com-erros','cancelado'].includes(antes.status)&&!antes.job?.etapas?.some(e=>e.id==='cadastro'&&e.status==='concluido')))return false;
    this.caixas.set(chave,item.id);return true;
  }
  liberar(item){const k=canonicoEmail(item.email);if(this.caixas.get(k)===item.id){this.caixas.delete(k);this.proximaConfirmacao.set(k,this.agora()+this.intervaloConfirmacoesMs);}}
  atualizar(item,job){
    item.job=job;item.status=job.status;item.nota=item.esperandoCaixa?(item.cadastroPreparado?'Dados preenchidos. Aguardando a vez de solicitar o código.':'Aguardando a confirmação da outra conta deste e-mail.'):job.nota;
    if(typeof job.username==='string'&&/^[a-z0-9._]{1,30}$/.test(job.username))item.username=job.username;
    if(job.etapas?.some(e=>e.id==='cadastro'&&e.status==='concluido'))this.liberar(item);
  }
  bombear(){
    if(this.encerrada||this.pausada)return;
    for(const item of this.itens){
      if(this.ativos.size>=this.limite)break;
      if(item.status!=='pendente')continue;
      item.status='ativo';item.nota='Abrindo sessão isolada…';
      const p=Promise.resolve().then(()=>this.executar(item,this));this.ativos.set(item.id,p);
      p.then(()=>{if(!['concluido','concluido-com-erros','cancelado'].includes(item.status)){item.status='concluido';item.nota='Rotina concluída.';}},e=>{item.status=this.encerrada?'cancelado':'concluido-com-erros';item.nota=this.encerrada?'Cancelado por você.':e.message==='Este e-mail precisa de conferência: um cadastro anterior terminou com código pendente.'?e.message:'A sessão foi interrompida: '+String(e.message||'falha no navegador').replace(/https?:\/\/[^\s]+/g,'[endereço]').slice(0,180)+'. Confira esta conta antes de repetir.';}).finally(()=>{
        // A failed registration keeps its mailbox quarantined: delayed codes
        // cannot be handed to another signup without an explicit human review.
        if(item.job?.etapas?.some(e=>e.id==='cadastro'&&e.status==='concluido')||item.status==='concluido'||item.envioIniciado===false&&!item.job?.confirmacaoEmail&&!item.job?.cadastroEnviado||item.job&&!item.job.confirmacaoEmail&&!item.job.cadastroEnviado)this.liberar(item);
        else if(item.status!=='cancelado')this.caixasBloqueadas.add(canonicoEmail(item.email));
        this.ativos.delete(item.id);this.bombear();
      });
    }
  }
  resumo(){return {id:this.id,limite:this.limite,status:this.encerrada?'cancelado':this.itens.every(i=>['concluido','concluido-com-erros','cancelado'].includes(i.status))?(this.itens.some(i=>i.status==='concluido-com-erros')?'concluido-com-erros':'concluido'):this.pausada?'pausado':'ativo',itens:this.itens.map(({id,indice,email,username,status,nota,job,sessaoMantida,cloaker})=>({id,indice,email,username,status,nota,job,sessaoMantida:!!sessaoMantida,cloaker:cloaker||null})),atualizadoEm:this.agora()};}
  cancelar(){this.encerrada=true;for(const i of this.itens)if(i.status==='pendente')i.status='cancelado';}
}
