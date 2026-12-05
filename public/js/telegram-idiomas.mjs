// Idioma e moeda de um fluxo do bot. Português cobra em reais (Pix); os outros idiomas cobram pela Revolut.
export const IDIOMAS = {
  en: { nome: 'Inglês', moeda: 'USD', local: 'en-US' },
  es: { nome: 'Espanhol', moeda: 'EUR', local: 'es-ES' },
  fr: { nome: 'Francês', moeda: 'EUR', local: 'fr-FR' },
  it: { nome: 'Italiano', moeda: 'EUR', local: 'it-IT' },
  de: { nome: 'Alemão', moeda: 'EUR', local: 'de-DE' },
};
export const MOEDAS = { USD: 'Dólar (US$)', EUR: 'Euro (€)', GBP: 'Libra (£)' };

export function localeDe(config) {
  const idioma = Object.hasOwn(IDIOMAS, config?.idioma || '') ? config.idioma : 'pt';
  if (idioma === 'pt') return { idioma, moeda: 'BRL', local: 'pt-BR' };
  const moeda = Object.hasOwn(MOEDAS, config.moeda || '') ? config.moeda : IDIOMAS[idioma].moeda;
  return { idioma, moeda, local: IDIOMAS[idioma].local };
}
export const emOutraMoeda = (config) => localeDe(config).moeda !== 'BRL';
// Uma cobrança pode ter moeda própria (ex.: fluxo com ramo English em US$ e ramo Europa em €).
// Devolve a configuração com idioma e moeda dessa cobrança; sem moeda própria, a do fluxo vale.
export function configDaCobranca(config, no) {
  const m = no?.moeda;
  if (!['BRL', 'USD', 'EUR', 'GBP'].includes(m)) return config;
  if (m === 'BRL') return { ...config, idioma: 'pt' };
  const l = localeDe(config), idioma = Object.hasOwn(IDIOMAS, no.idioma || '') ? no.idioma : l.idioma !== 'pt' ? l.idioma : m === 'EUR' ? 'es' : 'en';
  return { ...config, idioma, moeda: m };
}
// Moedas cobradas pelo fluxo: a do fluxo e as moedas próprias dos blocos de cobrança.
export function moedasDoFluxo(config) {
  const nos = (config?.grafo?.nos || []).filter((n) => n?.tipo === 'pix');
  return new Set(nos.length ? nos.map((n) => localeDe(configDaCobranca(config, n)).moeda) : [localeDe(config).moeda]);
}
export function dinheiro(config, centavos) {
  const { moeda, local } = localeDe(config);
  return (centavos / 100).toLocaleString(local, { style: 'currency', currency: moeda });
}

// Frases que o próprio bot envia (não fazem parte do texto que o dono escreveu).
const FRASES = {
  pt: {
    pagar: 'Para liberar o acesso, pague o Pix abaixo.\nToque no código para copiar e cole no app do seu banco.', valor: 'Valor', jaPaguei: 'Já paguei', pagarAgora: 'Pagar agora',
    falhaCobranca: 'Não consegui gerar o Pix agora. Escolha de novo em instantes.', escolha: 'Escolha uma opção:', bumpSim: 'Sim, adicionar (+{v})', bumpNao: 'Não, obrigado', quero: 'Quero! ({v})', agoraNao: 'Agora não', dias: '{n} dias',
    aindaDisponivel: 'Seu Pix ainda está disponível:', voltarRenove: 'Para voltar ao grupo, renove com o Pix:', renovaAviso: 'Seu acesso VIP vence em breve. Renove agora com o Pix abaixo:', renovadaGrupo: 'Assinatura renovada! Entre de novo no grupo:\n{link}\n\nO link serve só para você e expira em 24 horas.', renovadaAte: 'Assinatura renovada até {data}.',
    vipLink: 'Pagamento confirmado! Seu acesso ao grupo VIP:\n{link}\n\nO link serve só para você e expira em 24 horas.', vipBotao: 'Pagamento confirmado! Toque no botão para entrar no grupo. O link serve só para você e expira em 24 horas.', entrarGrupo: 'Entrar no grupo', acessarSite: 'Acessar site', usuario: 'Usuário', liberado: 'Pagamento confirmado! Seu acesso está liberado.',
    expirou: 'Seu acesso ao grupo VIP terminou. Para voltar, envie /start.', jaTemAcesso: 'Você já tem acesso ativo. Se tiver algum problema, fale com o suporte.', naoIdentificado: 'Ainda não identificamos o pagamento. Assim que o banco confirmar, você recebe o acesso aqui. Pode levar alguns instantes.',
  },
  en: {
    pagar: 'To unlock your access, complete the payment using the button below.', valor: 'Amount', jaPaguei: "I've paid", pagarAgora: 'Pay now',
    falhaCobranca: "I couldn't create the payment right now. Please choose again in a moment.", escolha: 'Choose an option:', bumpSim: 'Yes, add it (+{v})', bumpNao: 'No, thanks', quero: 'I want it! ({v})', agoraNao: 'Not now', dias: '{n} days',
    aindaDisponivel: 'Your payment link is still available:', voltarRenove: 'To get back into the group, renew here:', renovaAviso: 'Your VIP access is about to expire. Renew now using the link below:', renovadaGrupo: 'Subscription renewed! Join the group again:\n{link}\n\nThis link is just for you and expires in 24 hours.', renovadaAte: 'Subscription renewed until {data}.',
    vipLink: 'Payment confirmed! Your VIP group access:\n{link}\n\nThis link is just for you and expires in 24 hours.', vipBotao: 'Payment confirmed! Tap the button to join the group. This link is just for you and expires in 24 hours.', entrarGrupo: 'Join the group', acessarSite: 'Open website', usuario: 'Username', liberado: 'Payment confirmed! Your access is unlocked.',
    expirou: 'Your VIP group access has ended. To come back, send /start.', jaTemAcesso: 'You already have active access. If you need help, contact support.', naoIdentificado: "We haven't received the payment yet. As soon as it is confirmed, your access will arrive here. It may take a moment.",
  },
  es: {
    pagar: 'Para liberar tu acceso, completa el pago con el botón de abajo.', valor: 'Importe', jaPaguei: 'Ya pagué', pagarAgora: 'Pagar ahora',
    falhaCobranca: 'No pude generar el pago ahora. Elige de nuevo en un momento.', escolha: 'Elige una opción:', bumpSim: 'Sí, añadir (+{v})', bumpNao: 'No, gracias', quero: '¡Lo quiero! ({v})', agoraNao: 'Ahora no', dias: '{n} días',
    aindaDisponivel: 'Tu enlace de pago sigue disponible:', voltarRenove: 'Para volver al grupo, renueva aquí:', renovaAviso: 'Tu acceso VIP está por vencer. Renueva ahora con el enlace de abajo:', renovadaGrupo: '¡Suscripción renovada! Entra de nuevo al grupo:\n{link}\n\nEl enlace es solo para ti y caduca en 24 horas.', renovadaAte: 'Suscripción renovada hasta el {data}.',
    vipLink: '¡Pago confirmado! Tu acceso al grupo VIP:\n{link}\n\nEl enlace es solo para ti y caduca en 24 horas.', vipBotao: '¡Pago confirmado! Toca el botón para entrar al grupo. El enlace es solo para ti y caduca en 24 horas.', entrarGrupo: 'Entrar al grupo', acessarSite: 'Abrir sitio', usuario: 'Usuario', liberado: '¡Pago confirmado! Tu acceso está liberado.',
    expirou: 'Tu acceso al grupo VIP terminó. Para volver, envía /start.', jaTemAcesso: 'Ya tienes acceso activo. Si tienes algún problema, habla con soporte.', naoIdentificado: 'Todavía no identificamos el pago. En cuanto se confirme, recibirás el acceso aquí. Puede tardar un momento.',
  },
  fr: {
    pagar: 'Pour débloquer votre accès, effectuez le paiement avec le bouton ci-dessous.', valor: 'Montant', jaPaguei: "J'ai payé", pagarAgora: 'Payer maintenant',
    falhaCobranca: "Je n'ai pas pu créer le paiement. Choisissez à nouveau dans un instant.", escolha: 'Choisissez une option :', bumpSim: 'Oui, ajouter (+{v})', bumpNao: 'Non, merci', quero: 'Je le veux ! ({v})', agoraNao: 'Pas maintenant', dias: '{n} jours',
    aindaDisponivel: 'Votre lien de paiement est toujours disponible :', voltarRenove: 'Pour revenir dans le groupe, renouvelez ici :', renovaAviso: 'Votre accès VIP expire bientôt. Renouvelez avec le lien ci-dessous :', renovadaGrupo: 'Abonnement renouvelé ! Rejoignez le groupe :\n{link}\n\nCe lien est réservé à vous et expire dans 24 heures.', renovadaAte: "Abonnement renouvelé jusqu'au {data}.",
    vipLink: 'Paiement confirmé ! Votre accès au groupe VIP :\n{link}\n\nCe lien est réservé à vous et expire dans 24 heures.', vipBotao: 'Paiement confirmé ! Touchez le bouton pour rejoindre le groupe. Le lien expire dans 24 heures.', entrarGrupo: 'Rejoindre le groupe', acessarSite: 'Ouvrir le site', usuario: 'Identifiant', liberado: 'Paiement confirmé ! Votre accès est débloqué.',
    expirou: 'Votre accès au groupe VIP est terminé. Pour revenir, envoyez /start.', jaTemAcesso: 'Vous avez déjà un accès actif. En cas de problème, contactez le support.', naoIdentificado: "Nous n'avons pas encore reçu le paiement. Dès qu'il sera confirmé, l'accès arrivera ici.",
  },
  it: {
    pagar: 'Per sbloccare il tuo accesso, completa il pagamento con il pulsante qui sotto.', valor: 'Importo', jaPaguei: 'Ho pagato', pagarAgora: 'Paga ora',
    falhaCobranca: 'Non sono riuscito a creare il pagamento. Scegli di nuovo tra poco.', escolha: 'Scegli un’opzione:', bumpSim: 'Sì, aggiungi (+{v})', bumpNao: 'No, grazie', quero: 'Lo voglio! ({v})', agoraNao: 'Non ora', dias: '{n} giorni',
    aindaDisponivel: 'Il tuo link di pagamento è ancora disponibile:', voltarRenove: 'Per rientrare nel gruppo, rinnova qui:', renovaAviso: 'Il tuo accesso VIP sta per scadere. Rinnova con il link qui sotto:', renovadaGrupo: 'Abbonamento rinnovato! Rientra nel gruppo:\n{link}\n\nIl link è solo per te e scade tra 24 ore.', renovadaAte: 'Abbonamento rinnovato fino al {data}.',
    vipLink: 'Pagamento confermato! Il tuo accesso al gruppo VIP:\n{link}\n\nIl link è solo per te e scade tra 24 ore.', vipBotao: 'Pagamento confermato! Tocca il pulsante per entrare nel gruppo. Il link scade tra 24 ore.', entrarGrupo: 'Entra nel gruppo', acessarSite: 'Apri il sito', usuario: 'Utente', liberado: 'Pagamento confermato! Il tuo accesso è attivo.',
    expirou: 'Il tuo accesso al gruppo VIP è terminato. Per tornare, invia /start.', jaTemAcesso: 'Hai già un accesso attivo. Se hai problemi, contatta il supporto.', naoIdentificado: 'Non abbiamo ancora ricevuto il pagamento. Appena confermato, riceverai l’accesso qui.',
  },
  de: {
    pagar: 'Um deinen Zugang freizuschalten, bezahle über den Button unten.', valor: 'Betrag', jaPaguei: 'Ich habe bezahlt', pagarAgora: 'Jetzt bezahlen',
    falhaCobranca: 'Die Zahlung konnte gerade nicht erstellt werden. Bitte wähle gleich erneut.', escolha: 'Wähle eine Option:', bumpSim: 'Ja, hinzufügen (+{v})', bumpNao: 'Nein, danke', quero: 'Will ich! ({v})', agoraNao: 'Jetzt nicht', dias: '{n} Tage',
    aindaDisponivel: 'Dein Zahlungslink ist noch verfügbar:', voltarRenove: 'Um wieder in die Gruppe zu kommen, verlängere hier:', renovaAviso: 'Dein VIP-Zugang läuft bald ab. Verlängere über den Link unten:', renovadaGrupo: 'Abo verlängert! Tritt der Gruppe wieder bei:\n{link}\n\nDer Link ist nur für dich und läuft in 24 Stunden ab.', renovadaAte: 'Abo verlängert bis {data}.',
    vipLink: 'Zahlung bestätigt! Dein Zugang zur VIP-Gruppe:\n{link}\n\nDer Link ist nur für dich und läuft in 24 Stunden ab.', vipBotao: 'Zahlung bestätigt! Tippe auf den Button, um der Gruppe beizutreten. Der Link läuft in 24 Stunden ab.', entrarGrupo: 'Gruppe beitreten', acessarSite: 'Website öffnen', usuario: 'Benutzer', liberado: 'Zahlung bestätigt! Dein Zugang ist freigeschaltet.',
    expirou: 'Dein Zugang zur VIP-Gruppe ist abgelaufen. Sende /start, um zurückzukommen.', jaTemAcesso: 'Du hast bereits einen aktiven Zugang. Bei Problemen wende dich an den Support.', naoIdentificado: 'Wir haben die Zahlung noch nicht erhalten. Sobald sie bestätigt ist, bekommst du den Zugang hier.',
  },
};
export function frase(config, chave, valores = {}) {
  const t = FRASES[localeDe(config).idioma][chave] ?? FRASES.pt[chave];
  return t.replace(/\{(v|n|link|data|suporte)\}/g, (_, k) => valores[k] ?? '');
}

// Mensagem de cobrança: Pix copia e cola em reais; link de pagamento nas outras moedas.
export function mensagemCobranca(config, intro, centavos, codigo, etapa) {
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const base = `${esc(intro)}\n\n<b>${frase(config, 'valor')}:</b> ${esc(dinheiro(config, centavos))}`;
  const paguei = [{ text: frase(config, 'jaPaguei'), callback_data: `p:${etapa}` }];
  if (!emOutraMoeda(config)) return { texto: `${base}\n\n<code>${esc(codigo)}</code>`, opcoes: { parse_mode: 'HTML', reply_markup: { inline_keyboard: [paguei] } } };
  return { texto: base, opcoes: { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: frase(config, 'pagarAgora'), url: codigo }], paguei] } } };
}
