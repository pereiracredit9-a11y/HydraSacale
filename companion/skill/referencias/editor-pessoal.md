# R14 Editor pessoal · do zero ao vídeo final

Use quando a pessoa disser "quero meu editor de vídeo", "meu vídeo tem que ficar com essa cara", "ensina seu gosto", "usa esses vídeos como referência", "monta meu guia de estilo" ou mandar 3 ou mais links de criadores que ela gosta.

**O que muda em relação às outras receitas:** as receitas R5/R6/R7 escolhem entre 4 estilos prontos (`classico`, `premium`, `real`, `caixinha`). Esta cria um **estilo próprio da pessoa**, salvo em `GUIA_DE_ESTILO.md`, que vale para **todos os vídeos seguintes**. O estilo pronto continua mandando na estrutura técnica; o guia pessoal manda no gosto (cor, fonte, ritmo, som).

São 4 passos. O 1 e o 2 acontecem **uma vez**. O 3 só quando ela quer ensinar gosto novo. O 4 é toda edição.

---

## Passo 1 · As três pastas (uma vez)

O pedido que a pessoa traz costuma ser "cria videos-brutos, referencias e exportacao". **Não crie pastas novas paralelas**: o estúdio já tem as dele, e vídeo em dois lugares vira lixo. Use este mapa e explique em uma frase:

| Pedido da pessoa | Pasta do estúdio | Para que serve |
|---|---|---|
| `videos-brutos` | `ESTUDIO/editar` | vídeos brutos esperando edição |
| `referencias` | `ESTUDIO/referencias` | vídeos que ela gosta, para estudo |
| `exportacao` | `ESTUDIO/postar` | vídeo pronto: vira post sozinho |

- `ESTUDIO/editar` e `ESTUDIO/postar` já existem. Só `ESTUDIO/referencias` precisa ser criada (uma vez).
- Mostre as pastas: `node ferramentas/abrir.mjs --pasta editar` (e `postar`).
- Se a pessoa insistir nos nomes dela, crie as três **dentro** de `ESTUDIO/referencias`? Não. Se insistir, crie as três na raiz e explique que `postar` e `editar` continuam sendo as do estúdio, porque são elas que fazem o post nascer sozinho.

## Passo 2 · As 4 ferramentas grátis (uma vez)

As quatro são gratuitas, sem conta e sem cartão. Instale, **teste uma por uma** e diga em uma linha o que passou e o que falhou. Nunca diga "instalado" sem ver o teste responder.

| Ferramenta | Para que | Windows | Teste |
|---|---|---|---|
| **FFmpeg** | cortes, juntar, som, tirar quadro | `winget install Gyan.FFmpeg` | `ffmpeg -version` |
| **Whisper** (OpenAI) | legenda e transcrição automática | precisa Python 3.9+ (`winget install Python.Python.3.12`), depois `pip install -U openai-whisper` | `whisper --help` |
| **yt-dlp** | baixar os vídeos de referência | `winget install yt-dlp.yt-dlp` | `yt-dlp --version` |
| **HyperFrames** | motion graphics (HTML → MP4) | precisa Node 22+ e FFmpeg: `npx hyperframes init video-hf` | `npx hyperframes --version` |

Depois de instalar pelo `winget`, o terminal aberto não vê o comando: **feche e abra de novo** antes de testar. Se pedir reinício do Windows, peça a ela.

- **FFmpeg é obrigatório**: o motor do estúdio (`ferramentas/video/`) não corta nem renderiza sem ele. Se já existe, pule.
- **Whisper é reforço**: o estúdio já transcreve. Instale quando a transcrição sair ruim, quando ela quiser legenda em outro idioma ou legenda palavra a palavra fora do motor.
- **Whisper baixa muito** (PyTorch, ~2 GB). Avise: "vai demorar uns 10 minutos e baixar uns 2 GB."
- **HyperFrames é para peça curta**: motion graphic de 3 a 15 s (abertura, cartela, transição animada). Não é para o vídeo inteiro — para isso já existe o `montar.mjs`. Ele serve quando ela quer uma animação que o motor não faz.
- Nada de instalador que pede cartão, licença ou conta paga. Se o site oficial pedir, não instale e explique.

## Passo 3 · O guia de estilo dela (quando ela quer ensinar o gosto)

1. **Peça 3 a 5 vídeos.** Se ela mandar link, baixe com `yt-dlp` para `ESTUDIO/referencias`:
   `yt-dlp -f "bv*+ba/b" -o "referencias/%(uploader)s-%(id)s.%(ext)s" "<link>"`
   Se o link não abrir (privado, bloqueio, região): **peça o arquivo**, não invente o que tem dentro.
2. **Assista de verdade**, um por um, e meça 7 coisas:

| Eixo | O que olhar |
|---|---|
| Ritmo | duração média de cada plano (conte os cortes em 10 s) |
| Enquadramento | rosto grande ou plano médio, quanto respiro no topo e embaixo |
| Legenda | fonte (serifa ou sem), tamanho, cor, contorno, posição |
| Cor | claro ou escuro, quente ou frio, contraste |
| Animação | o que entra/sai, quão rápido, zoom, elemento gráfico |
| Som | música (tem?), volume, batida no corte, efeito de transição |
| Gancho | como abre nos 3 primeiros segundos, e como fecha |

3. **Escreva `ESTUDIO/GUIA_DE_ESTILO.md`** a partir de `skill/referencias/GUIA_DE_ESTILO.modelo.md`. Cada regra em **uma linha, no imperativo** ("corte a cada 2 s", "legenda branca sem contorno"), com a referência de onde veio (`veio de: <arquivo>`).
4. **Mostre o guia pronto** em 5 linhas, não o arquivo inteiro, e pergunte se ele traduz o gosto dela.
5. **Direito autoral, sem exceção:** a referência serve para **estudar**. Nunca reaproveite clipe, música, fonte paga, logo ou rosto de terceiro no vídeo dela. Copie a ideia, não o material. Se ela pedir "usa esse trecho", avise que não pode e ofereça gravar igual.

Depois de existir, **o guia vale em toda edição**. Antes de montar qualquer vídeo, releia `GUIA_DE_ESTILO.md` — ele tem prioridade sobre as preferências padrão do estilo, mas **nunca** sobre as regras de ouro (fala dela manda, nada inventado, publicar só com o sim).

> Na prática, o guia pessoal vira um ajuste fino por cima do `estilo` escolhido: as cores e a fonte dele entram no `edicao.json`; o ritmo e o som seguem o que o guia manda.

## Passo 4 · Storyboard antes de renderizar (toda edição)

1. **Prepare** normalmente (`preparar.mjs`), leia a transcrição, escolha o estilo.
2. **Escreva o storyboard** e mostre antes de qualquer render. Formato fixo, uma linha por cena:

| # | Segundo | Fala (trecho real) | O que aparece na tela | Duração |
|---|---|---|---|---|
| 1 | 0.0–3.2 | "Seu cliente some depois do orçamento?" | gancho em 2 linhas + rosto cheio | 3,2 s |
| 2 | 3.2–9.0 | "Quase sempre é um destes três" | bolha + "5 MIN" grande | 5,8 s |

3. **Pare e espere aprovação explícita** ("pode montar", "aprovado", "manda ver"). Isso vale mesmo que ela já tenha dito "edita esse vídeo": o storyboard é a aprovação do **como**, não do **se**.
4. Ela pediu mudança? Mude o storyboard, mostre de novo, **e acrescente a regra no `GUIA_DE_ESTILO.md`** (passo 5).
5. Aprovado: escreva o `edicao.json` a partir do storyboard e rode `node ferramentas/video/montar.mjs <projeto>`.
6. **Confira com os olhos**: `conferencia.jpg` e `capa.jpg`. Diferente do storyboard? Corrija e monte de novo, sem mostrar a versão ruim.
7. **Entregue em 1080×1920** no `ESTUDIO/postar/` (é o que faz o post nascer sozinho), abra a tela (`node ferramentas/abrir.mjs posts/<id>`) e diga o que fez.

## Passo 5 · O loop: toda correção vira regra

Este é o passo que faz o guia melhorar sozinho. Serve a frase que ela aprende a falar: **"atualize o GUIA_DE_ESTILO.md com isso"**.

- Toda correção **aprovada** entra no guia na mesma hora, em uma linha, com a data: `- (12/11) legenda sempre na metade de baixo → veio de: correção no vídeo clínica`.
- Toda correção **rejeitada** não entra: sem "não faça X" inventado.
- Regra nova que briga com antiga: não apague a antiga sozinho. Marque a nova com `substitui a regra de <data>` e avise.
- A cada 5 regras novas, mostre o guia em 5 linhas e pergunte se ainda está certo.
- O guia **não guarda opinião sobre a pessoa**: nada de preço, cliente, dado sensível ou resultado. Só o jeito de editar.

## Regras de ouro desta receita

1. **Storyboard sempre antes do render.** Ele é barato; o render não.
2. **A fala dela manda.** O guia muda cor, corte e som — nunca a ordem do que ela disse.
3. **Nada de material de terceiro** no vídeo (clipe, música, logo, rosto). Referência é estudo.
4. **Nada inventado** no guia nem na tela: só o que ela disse, mostrou ou aprovou.
5. **Publicar é decisão dela.** Entregar em `postar` é entregar, não publicar.
6. **Ferramenta que falha não trava o trabalho:** diga o erro real e siga com o que existe (o `montar.mjs` cobre corte, legenda, cena, capa e som sem o HyperFrames).
7. **Confira antes de mostrar.** Versão feia não se mostra.

## Limites (o estúdio já confere)

- 1080×1920, em pé. Reels até 90 s pela API; TikTok de 3 s a 10 min; Story de 3 a 60 s.
- Vídeo acima de 100 MB o motor comprime.
- HyperFrames: peça de 3 a 15 s. Passar disso, use o motor do estúdio.
- Guia é texto curto: no máximo ~30 regras. Mais que isso ninguém segue, nem você.
