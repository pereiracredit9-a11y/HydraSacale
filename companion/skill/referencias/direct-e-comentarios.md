# R12 Respostas no direct e Comentários

> **Linha GoHighLevel?** (`node ferramentas/estudio.mjs linha` diz qual está ligada.) Lá o direct automático e os comentários não ficam no estúdio: vá direto pra parte **“Na linha GoHighLevel”** no fim. Os comandos `direct`, `direct-*`, `comentarios`, `comentarios-post` e `responder` respondem com erro explicando.

## Respostas automáticas no direct (comentou a palavra, recebe no direct)

É o que faz o post vender: quem comenta a palavra recebe a mensagem no direct na hora, sozinho, uma vez por pessoa, e embaixo do comentário sai “Te mandei no direct!”. Só Instagram.

- **Ligar num post**: no roteiro do carrossel ou no `edicao.json`, preencha `automacao`: `{ "ativa": true, "palavra": "QUERO", "mensagem": "…", "link": "https://… (opcional)", "textoBotao": "Pegar material (até 20 letras, opcional)", "exigirSeguir": false }`. A legenda pede pra comentar a mesma palavra. A resposta fica esperando e arma sozinha quando o post sai.
- **A mensagem entrega o que a legenda promete.** Até 1.000 caracteres sem link; com link, até 640. O link vai no texto e num botão (quem não segue a conta recebe só o texto, por isso vai nos dois).
- **Palavra**: uma só, sem espaço. Maiúscula e minúscula tanto faz (Quero, quero, QUERO). **Prefira palavra sem acento** (QUERO, LINK, AGENDA, HORARIO): muita gente digita sem acento, e a palavra com acento pode não bater. Se a marca usa uma palavra com acento (AVALIAÇÃO), sugira trocar pela versão sem acento na legenda e na resposta (AVALIACAO) ou por uma curta sem acento (AGENDA).
- **Exigir que siga antes de mandar** (`"exigirSeguir": true`): quem ainda não segue recebe antes “Pra eu te mandar, é só seguir o perfil e tocar no botão aqui embaixo” com o botão **Já sigo**; tocou e segue, a mensagem chega na hora. É assim porque o Instagram só mostra se a pessoa segue depois que ela fala com a conta.
  - Recomende **ligado** pra material gratuito (ganha seguidor) e **desligado** quando o objetivo é venda rápida (é um passo a mais). Explique isso pra ela decidir.
  - Na tela, o bloco **“Exigir que siga o perfil antes de mandar”** fica à vista no card de cada resposta (Conversas → Respostas automáticas), no post e em Nova resposta, com um interruptor e a prévia do “Já sigo”.
  - Pelo Claude: `node ferramentas/estudio.mjs direct-seguir <id> sim|nao` (é uma resposta que já está rodando: pergunte antes).
- **Fora de um post** (Story, qualquer post, menção): na tela, Nova resposta; ou um JSON e `node ferramentas/estudio.mjs direct-novo resposta.json`:
  `{ "tipo": "story", "palavra": "LINK", "mensagem": "…", "link": "https://…", "textoBotao": "Ver a aula", "exigirSeguir": false }`
  - `story`: quem responde qualquer Story com a palavra (sem palavra = qualquer resposta).
  - `conta`: quem comenta a palavra em **qualquer** post da conta, inclusive os antigos. Palavra obrigatória.
  - `mencao`: quem marca a conta no Story (sem palavra). Bom pra agradecer e mandar cupom ou link.
- **Ver e controlar**: `node ferramentas/estudio.mjs direct` (lista e uso do mês), `direct-registro <id>` (quem comentou e o que aconteceu), `direct-pausar <id>`, `direct-ativar <id>`, `direct-excluir <id>`. Excluir a resposta não tira o post do ar. Mexer numa resposta que já está rodando: só com o “sim” dela.
- **Limites (diga com clareza)**: o Instagram só responde comentários de até 7 dias e uma vez por comentário. O Zernio grátis dá 10.000 directs por mês; passando disso, os envios param até o mês virar, a não ser que ela cadastre um cartão no Zernio (US$ 1 a cada 10 mil). A resposta pública no comentário não conta.

## Comentários (ler e responder)

A aba **Conversas → Comentários** junta os comentários do Instagram e do TikTok: ela responde, oculta, mostra e apaga por lá. Você faz o mesmo **quando ela pedir** (“responde os comentários”, “quem comentou no último post?”):

1. `node ferramentas/estudio.mjs comentarios`: posts com comentário (cada um com `postId` e `accountId`). `maisPosts` = comando da próxima página.
2. `node ferramentas/estudio.mjs comentarios-post <postId> <accountId>`: `respondido: true` = a conta já respondeu; `meu: true` = comentário da própria conta; `semResposta` = quantos faltam.
3. **Responder é público.** Escreva as respostas, **mostre o texto exato e espere o ok**. Nunca responda sozinho. Depois do ok, grave cada resposta num .txt (acentos no Windows) e rode `node ferramentas/estudio.mjs responder <postId> <accountId> <commentId> resposta.txt` (`-` no lugar do commentId comenta direto no post).

- Resposta curta, no tom da marca, começando com `@usuario`. Sem preço, prazo ou promessa que ela não deu. Pergunta de preço ou caso pessoal: convide pro direct.
- Responder comentário não conta nos 10 mil directs. Até 2.200 caracteres. A lista atualiza a cada ~10 min.
- TikTok: comentários só aparecem com a conta conectada pelo app TikTok for Business; só dá pra apagar comentário da própria conta; ocultar só existe no Instagram.
- Ensine: “Responder rápido nos primeiros minutos faz o Instagram entender que o post gerou conversa e mostrar ele pra mais gente.”

## Na linha GoHighLevel

No GoHighLevel, comentários e direct automático são feitos nos **Workflows** (gatilho Instagram Comment). O estúdio agenda, publica e acompanha; a aba Conversas só explica isso.

- **“Comenta QUERO, recebe no direct”**: continue escrevendo o “comenta QUERO” na legenda (não preencha `automacao`: na linha GHL ela é ignorada). Ensine a montar no GHL: Automação → Workflows → novo workflow → gatilho de comentário no Instagram (Instagram Comment), filtrando pela palavra → ação de mandar mensagem no Instagram com o texto e o link. A palavra do workflow tem que ser a mesma da legenda. Sem o workflow ligado, quem comentar não recebe nada: avise.
- Nomes de menu do GHL mudam de uma versão pra outra: se ela não achar, peça um print e guie pelo que aparece na tela dela.
- **Responder comentários**: ela responde pelo próprio GHL ou pelo app do Instagram. Você pode escrever as respostas aqui pra ela copiar (mostre o texto; o estúdio não envia).
- **Story, menção e “qualquer post”**: também ficam nos Workflows do GHL (se a versão dela tiver esses gatilhos).
- Quer tudo isso dentro do estúdio? A linha Zernio tem. Troca só pelo Claude (`instalar.md`, “Trocar de linha depois”), explicando o que muda.
