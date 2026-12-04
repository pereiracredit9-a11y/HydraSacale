export const REGIOES_MATURADOR = Object.freeze({
  br: {nome:'Brasil', bandeira:'🇧🇷', perfis:['anitta','neymarjr','metropoles']},
  us: {nome:'Estados Unidos', bandeira:'🇺🇸', perfis:['nasa','nba','nytimes']},
  global: {nome:'Global', bandeira:'🌐', perfis:['instagram','natgeo','nasa']},
});

export const regiaoMaturador = valor => REGIOES_MATURADOR[valor] ? valor : 'global';
export const perfisDaRegiao = valor => REGIOES_MATURADOR[regiaoMaturador(valor)].perfis.join('\n');
