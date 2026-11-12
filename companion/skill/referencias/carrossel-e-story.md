# R8 Carrossel · R9 Story · Legenda

## R8 Carrossel

1. Escreva o roteiro num arquivo JSON (pasta temporária, ex.: `dados/tmp/roteiro.json`) e rode `node ferramentas/carrossel.mjs roteiro.json`. Ele gera os PNGs 1080×1350 com a marca, cria o post no estúdio e devolve o `id`.
2. Formato e exemplo completo: `referencias/roteiro-exemplo.json`.
3. Estilos:
   - `tweet`: fundo branco, cara de post do X, grifo amarelo. Bom pra opinião, dado e dica.
   - `escuro`: fundo escuro com a cor da marca. Bom pra passo a passo, lista e “prompts”.
   - `urgente`: “URGENTE:” em vermelho. Só pra novidade real do nicho, com fonte.
4. Tipos de slide: `capa`, `texto` (com `numero` opcional), `lista` (até 5 itens), `cta`. `*asteriscos*` destacam. O texto encolhe sozinho pra caber, mas escreva curto: capa até 12 palavras, texto até 45.
5. Estrutura que funciona: capa com gancho forte → 3 a 6 slides de conteúdo (um ponto por slide) → CTA. Total de 5 a 8 slides.
6. **Confira** 2 ou 3 PNGs (acento, palavra cortada, cor). Algo feio: ajuste o roteiro, gere de novo e apague a pasta do post anterior em `conteudo/`.
7. Mostre: `node ferramentas/abrir.mjs posts/<id>`. Dica de professor, ex.: “O primeiro slide é a capa: ele decide se a pessoa arrasta. Por isso a promessa vai nele, curta.”

## R9 Story (some em 24 h, só Instagram)

**Na linha GoHighLevel não existe Story agendado.** Se ela pedir Story nessa linha: faça a arte mesmo assim (roteiro com `"formato": "story"`; o comando avisa da linha), diga que o estúdio não agenda Story pelo GHL e mostre onde estão as imagens (`ESTUDIO/conteudo/<id>/01.png`) pra ela mandar pro celular e postar. Não desligue “Story” pra transformar a arte em post do feed sem perguntar: a arte em pé fica estranha no feed. Ofereça trocar pra linha Zernio se ela quiser Story agendado.


Story é uma imagem ou um vídeo por vez, em pé (1080×1920), sem legenda visível, sem primeiro comentário e sem “comentou a palavra”. Não existe no TikTok. Não ocupa horário da grade e o `encaixar` não mexe em Story: agende cada um com `node ferramentas/estudio.mjs agendar <id> AAAA-MM-DDTHH:mm` (ou pela tela).

- **Sequência de Stories com texto**: roteiro do carrossel com `"formato": "story"`. Cada slide vira **um Story** (“<titulo> (1/N)”), com espaço livre em cima e embaixo pra interface do Instagram. Com `"quando"`, cada um sai 1 minuto depois do anterior. O comando devolve `ids`.
- **Story de foto ou vídeo pronto**: pasta `conteudo/<id>/` com **1 arquivo** e um `item.json` `{ "titulo": "…", "story": true }`. Vídeo editado: `"story": true` no `edicao.json`.
- **Limites**: 1 mídia, vídeo de 3 a 60 s e até 100 MB. Fora de 9:16 ele só avisa.
- **Resposta automática pra quem responde o Story**: Conversas → Respostas automáticas → Nova resposta → Resposta no Story (ou `direct-novo` com `"tipo": "story"`, veja `direct-e-comentarios.md`). Combine com um Story que diga “me responde LINK”.
- Na tela, post de 1 mídia com Instagram tem o interruptor **Publicar como Story**.

## Legenda (vale pra todo post)

- **Primeira linha = gancho**, até 125 caracteres (o Instagram esconde o resto no “mais”).
- Depois: 2 a 4 linhas curtas de valor, a chamada (CTA) e 3 a 5 hashtags do nicho.
- CTA com palavra (“Comenta QUERO…”) liga a resposta no direct: preencha `automacao` no roteiro ou no `edicao.json`. **A mensagem do direct entrega o que a legenda promete.** Se a pessoa não tem o que entregar, use outra CTA (salvar, mandar pra alguém, link na bio).
- TikTok: legenda mais curta em `legenda.tiktok`. Só marque `redes.tiktok: true` em vídeo ou quando ela pedir carrossel no TikTok.
