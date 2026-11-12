// BR Code estático conforme Manual de Padrões para Iniciação do Pix (Banco Central).
const bytes=s=>new TextEncoder().encode(s).length;
const campo=(id,s)=>{s=String(s);const n=bytes(s);if(n>99)throw Error("Campo Pix excede o tamanho permitido.");return id+String(n).padStart(2,"0")+s;};
export function crcPix(s){let crc=0xffff;for(const b of new TextEncoder().encode(s)){crc^=b<<8;for(let i=0;i<8;i++)crc=((crc&0x8000)?(crc<<1)^0x1021:crc<<1)&0xffff;}return crc.toString(16).toUpperCase().padStart(4,"0");}
export function gerarPix({chave,nome,cidade,centavos,txid="***"}){
  chave=String(chave || "").trim();
  if(!/^(?:\d{11}|\d{14}|\+[1-9]\d{9,14}|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(chave)||bytes(chave)>77)throw Error("Informe uma chave Pix em formato válido: CPF, CNPJ, e-mail, telefone com +55 ou chave aleatória.");
  const texto=(s,max)=>String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9 $%*+\-./:]/g,"").trim().slice(0,max);
  nome=texto(nome,25);cidade=texto(cidade,15);if(!nome||!cidade)throw Error("Preencha nome do recebedor e cidade do Pix.");
  if(!Number.isInteger(centavos)||centavos<1||centavos>100_000_000)throw Error("Informe um valor Pix entre R$ 0,01 e R$ 1.000.000,00.");
  if(txid!=="***"&&!/^[a-zA-Z0-9]{1,25}$/.test(txid))throw Error("Identificador Pix inválido.");
  const valor=`${Math.floor(centavos/100)}.${String(centavos%100).padStart(2,"0")}`;
  const codigo=campo("00","01")+campo("26",campo("00","br.gov.bcb.pix")+campo("01",chave))+campo("52","0000")+campo("53","986")+campo("54",valor)+campo("58","BR")+campo("59",nome)+campo("60",cidade)+campo("62",campo("05",txid))+"6304";
  return codigo+crcPix(codigo);
}
