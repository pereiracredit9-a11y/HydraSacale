// Redirecionador da Hydra Priv: idiomas da página /r/ (usado no servidor, no navegador e no painel).
export const IDIOMAS=["en","es","pt"];
export const NOMES={en:"English",es:"Europa (español)",pt:"Português"};
// Textos que o dono pode trocar por idioma. {n} vira os segundos que faltam.
export const TEXTOS={
  pt:{aguarde:"Aguarde {n} segundos… Já já você será redirecionado.",verificando:"Verificando…",verificado:"Verificado ✓",botao:"Não foi redirecionado? Toque aqui"},
  en:{aguarde:"Please wait {n} seconds… You will be redirected shortly.",verificando:"Verifying…",verificado:"Verified ✓",botao:"Not redirected? Tap here"},
  es:{aguarde:"Espera {n} segundos… En breve serás redirigido.",verificando:"Verificando…",verificado:"Verificado ✓",botao:"¿No fuiste redirigido? Toca aquí"},
};
export const FIXOS={pt:{selo:"Verificação Hydra"},en:{selo:"Hydra verification"},es:{selo:"Verificación Hydra"}};
// Português fica em português; as demais línguas europeias vão para “Europa” (espanhol); o resto, inglês.
const EUROPA=new Set("es ca gl eu fr it de nl lb pl ro el sv da fi no nb nn is cs sk hu bg hr sl sr bs mk sq lt lv et uk be ga mt".split(" "));
export function idiomaDe(lingua){
  const base=String(lingua||"").toLowerCase().split(/[-_]/)[0];
  return base==="pt"?"pt":EUROPA.has(base)?"es":"en";
}
export function textosDe(proprios){
  return Object.fromEntries(IDIOMAS.map(i=>[i,{...TEXTOS[i],...proprios?.[i]}]));
}
export const aguardeTexto=(modelo,n)=>String(modelo).split("{n}").join(String(n));
