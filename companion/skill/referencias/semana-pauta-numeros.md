# R10 Semana · R11 Pauta · R13 Resultados · Outros comandos

## R10 Montar a semana

1. Leia `dados/marca.json` (vazio: R3 antes) e a **Pauta** (`node ferramentas/estudio.mjs pauta`): as ideias anotadas entram primeiro. Com o Zernio conectado, rode `node ferramentas/estudio.mjs resultados 30` e use os dados: repita o formato e o tema que mais renderam, use os melhores horários.
2. Proponha a semana numa lista (dia, formato, tema, gancho) e espere o “ok”. As ideias que ela não escolher vão pra Pauta. Misture formatos; nunca duas capas parecidas em seguida.
3. Produza cada peça (vídeo: `video.md`; carrossel/Story: `carrossel-e-story.md`) com legenda e, quando fizer sentido, resposta no direct.
4. `node ferramentas/estudio.mjs encaixar`: coloca os prontos nos próximos horários livres da grade. **Leia `falhas`**: o que estiver ali não foi agendado. Posts de Exemplo e Stories nunca entram.
5. `node ferramentas/estudio.mjs listar` e mostre a agenda numa tabela (dia, hora, post, rede). Abra a tela na Semana (`node ferramentas/abrir.mjs semana`) e diga que dá pra arrastar a capa pra trocar o dia.
6. Conta não conectada: R4. Modo demonstração: avise que nada sai de verdade.

**Na linha GoHighLevel** (`linha` diz qual está ligada): a semana é igual, com três diferenças. Sem Story (faça post ou Reels; Story agendado não sai pelo GHL), sem `automacao` no roteiro (o “comenta QUERO” vai na legenda e o direct é um Workflow no GHL, veja R12) e sem primeiro comentário (link e hashtags extras vão na legenda). `resultados` só traz os últimos 7 dias e não tem melhores horários: use a grade de Ajustes. A capa do Reels não vai junto (o Instagram usa o primeiro quadro; ela troca no app, se quiser).

## R11 Pauta (ideias de post)

A aba **Pauta** guarda as ideias que ainda não viraram post. **Você anota sozinho, sem esperar pedido**, sempre que uma ideia aparecer na conversa: pesquisa de virais, pergunta de cliente, lançamento, data comemorativa, assunto comentado de passagem, ou quando ela pedir “me dá ideias”. Depois avise em uma linha (“Anotei 3 ideias na sua Pauta.”) e siga a conversa. Não comece a produzir se ela não pediu.

- **Anotar**: JSON numa pasta temporária (ex.: `dados/tmp/ideias.json`) e `node ferramentas/estudio.mjs pauta-add ideias.json`:
  `[{ "titulo": "3 mitos sobre aparelho invisível", "gancho": "O número 2 quase todo mundo acredita", "formato": "carrossel", "notas": "por que é bom, o que mostrar", "fonte": "https://… (opcional)", "prazo": "AAAA-MM-DD (opcional)" }]`
  - `formato`: `reels`, `carrossel`, `foto`, `story` ou vazio.
  - `prazo`: quando a ideia tem data; ponha alguns dias ANTES, pra dar tempo de gravar. A tela avisa quando está perto.
  - Gancho sem “mês que vem”/“amanhã” (envelhece): use a data ou o fato. Título curto e concreto. Ideia repetida não duplica (`jaExistiam`).
- **“Me lembra depois”**: você não chama ninguém sozinho. Anote com prazo e diga: “Não consigo te chamar sozinho, mas deixei na Pauta com prazo; quando abrir o estúdio ou me perguntar o que tem na pauta, está lá.”
- **Ler**: `node ferramentas/estudio.mjs pauta` (`pauta todas` inclui descartadas). Veio `prazoPerto`: avise no começo da conversa.
- **Fazer o post de uma ideia** (a tela tem “Pedir pro Claude”, que copia “Faz o post da ideia … (id p…)”): `pauta-mover <id> produzindo`, produza e ponha `"pauta": "<id>"` no roteiro ou no `edicao.json`. Quando o post nasce, a ideia vai sozinha pra “Virou post”. Feito por outro caminho: `pauta-ligar <id da ideia> <id do post>`.
- **Descartar**: `pauta-mover <id> descartada` (recupera depois). `pauta-excluir <id>` apaga de vez.
- Estúdio ainda não instalado: mostre as ideias na conversa e ofereça instalar.
- Saúde, dinheiro ou lei: nas notas, marque o que ela precisa confirmar. Nunca escreva número técnico que ela não deu.

## R13 Resultados (números)

`node ferramentas/estudio.mjs resultados 30` (ou 7, 90). Traz seguidores, visualizações, alcance, engajamento, salvos e envios, comparação com o período anterior, os melhores posts, qual formato rende mais, os melhores horários e, quando a conta tem 100+ seguidores, quando o público está online e quem ele é. A mesma coisa aparece na aba **Resultados** (no celular, “Números”).

Como responder “como estão meus posts?”:
1. Comece pelo que melhorou ou piorou (com o número e a comparação).
2. Diga o melhor post e **por que** ele funcionou (formato, gancho, tema).
3. Termine com 2 ou 3 ações pra semana (mais do formato que rende, horário melhor, repostar o campeão) e ofereça fazer.
4. Ensine uma métrica por vez (“Alcance é quantas pessoas diferentes viram; engajamento é quantas interagiram”).

`node ferramentas/estudio.mjs horarios-na-grade` troca a grade pelos melhores horários dos últimos 90 dias. Pergunte antes: substitui a grade atual.

**Na linha GoHighLevel** os números vêm das estatísticas do Social Planner e são básicos: **sempre os últimos 7 dias** (o número do período é ignorado), comparados com os 7 dias antes. `resultados` traz `seguidoresGanhos` (o GHL não dá o total), visualizações, alcance, interações (curtidas + comentários + envios), engajamento, posts, `melhores` e `posts` com curtidas, comentários e envios. Não tem salvos, formatos, melhores horários (`horarios-na-grade` responde com erro), mapa de calor nem público. Responda do mesmo jeito (o que mudou, o melhor post, 2 ou 3 ações) e diga uma vez que é o que o GHL dá.

## Outros comandos

- `node ferramentas/estudio.mjs editar <id> mudancas.json`: muda um post que já existe. Escreva o JSON com a sua ferramenta de arquivo (UTF-8, por causa dos acentos), só com o que muda: `{ "legenda": { "instagram": "…", "tiktok": "…" } (ou um texto só, que vale pras duas redes), "titulo": "…", "redes": { "instagram": true, "tiktok": false }, "automacao": { "ativa": true, "palavra": "QUERO", "mensagem": "…", "link": "https://…", "textoBotao": "…", "exigirSeguir": true }, "primeiroComentario": "…" }`. Se o post já estiver agendado, ele devolve o comando pra reenviar.

- `node ferramentas/estudio.mjs agendar <id> 2026-10-20T19:00`: agenda num horário (no fuso de Ajustes).
- `node ferramentas/estudio.mjs agora <id>`: publica agora (**só com o “sim” dela**).
- `node ferramentas/estudio.mjs cancelar <id>`: cancela o agendamento (o post volta pra Prontos).
- `node ferramentas/estudio.mjs sincronizar`: confere no Zernio (ou no GoHighLevel, na linha GHL) o que já saiu.
- `node ferramentas/estudio.mjs linha` / `linha zernio|ghl`: qual linha de publicação está ligada / trocar (só com o “ok” dela, veja `instalar.md`).
- `node ferramentas/estudio.mjs proximo`: próximo horário livre.
- `node ferramentas/estudio.mjs saude`: alguma conta desconectou ou não consegue postar? Rode quando um post der erro, quando ela perguntar se está tudo funcionando e antes de montar a semana.
- `node ferramentas/abrir.mjs <aba ou posts/id>` / `--fechar`: abre ou desliga a tela.
- `node ferramentas/video/entrada.mjs` / `--feito <arquivo>`: vídeos esperando na pasta editar.
- `node ferramentas/estudio.mjs postar`: puxa agora o que estiver na pasta postar (o estúdio aberto já faz isso sozinho a cada poucos segundos).

Antes de agendar, o estúdio confere o post (quantidade de imagens, proporção, duração, legenda, hashtags, palavra do direct). Se voltar `conferencia` com erro, corrija e tente de novo; não force.
