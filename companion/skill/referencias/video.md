# R5 Vídeo · R6 Cortes de vídeo longo · R7 Narrado

> A pessoa tem gosto próprio (mandou vídeos de referência, quer “a cara dela”)? Leia `editor-pessoal.md` (R14) **antes** de montar: lá estão as 4 ferramentas extras, o `GUIA_DE_ESTILO.md` dela e o storyboard que se aprova antes do render. O guia pessoal vale por cima do `estilo`.

Toda edição acontece aqui, com as ferramentas de `ESTUDIO/ferramentas/video/`. O vídeo pronto entra no estúdio sozinho, com legenda do post, capa e resposta no direct. A pessoa só revisa e agenda na tela.

## Os 3 formatos

| Formato | Quando | Primeiro comando |
|---|---|---|
| **Falando pra câmera** | ela gravou falando (celular, em pé ou deitado), até uns 3 min | `preparar.mjs` |
| **Corte de vídeo longo** | live, aula, reunião, podcast (5 min a 2 h) | `transcrever.mjs`, depois `preparar.mjs` por trecho |
| **Narrado sem rosto** | só um roteiro, ou uma gravação de voz | `narrar.mjs` |

`node ferramentas/video/entrada.mjs` lista o que está na pasta **editar** e já sugere o formato e o comando de cada arquivo.

## O método (o que faz um vídeo prender)

1. **A fala dela manda.** O corte tira silêncio, respiro longo, gaguejo e take repetido. Nunca corta ideia, nunca muda a ordem.
2. **Gancho nos primeiros 2 a 3,5 s**: 2 linhas grandes; a linha 2 é a promessa (“3 ajustes resolvem”). Use `referencias/ganchos.md`.
3. **Sempre algo mudando**: troque o que está na tela a cada 3 a 6 s. Alterne **3 modos**:
   - **rosto** (câmera cheia, com a legenda);
   - **bolha** (a câmera vira uma bolha no canto e o conteúdo entra no fundo);
   - **tela cheia** de conteúdo (no narrado, é o modo principal).
   Zoom e selo só nas 3 a 6 frases mais fortes, não em tudo.
4. **A cena entra junto com a palavra que ela ilustra**, nunca antes. Palavra repetida: use a ocorrência certa (a do CTA costuma ser a última).
5. **Um foco por vez**: no máximo 1 ideia por cena e 8 palavras na tela além da legenda. Nada cobrindo o rosto nas frases fortes.
6. **Texto nunca sai da tela.** O motor encolhe sozinho; mesmo assim confira na folha. Sem emoji na tela, sem travessão em texto pro público, acentos sempre.
7. **Som com moderação** (o motor já faz assim): o som só reforça o que se vê, a voz fica sempre na frente, e são 3 famílias, nunca mais que ~0,8 som por segundo:
   - **movimento** (whoosh): troca de cena e zoom;
   - **evento** (clique, pop, impacto): coisa aparecendo;
   - **expectativa**: riser que termina na entrada do CTA.
8. **CTA com pelo menos 3,5 s no fim**, pedindo pra comentar a palavra, com a resposta no direct ligada (`automacao`).
9. **Nada inventado na tela** (número, cliente, resultado). Nada de rosto, nome de cliente ou dado sensível de terceiros em corte de reunião.
10. **Confira com os olhos antes de mostrar**: `conferencia.jpg` (8 quadros com o segundo marcado) e `capa.jpg`. Se tiver dúvida num momento: `ffmpeg -ss <segundo> -i final.mp4 -frames:v 1 quadro.png` e olhe.

## Passo a passo do R5 (falando pra câmera)

1. **Preparar**: `node ferramentas/video/preparar.mjs "<vídeo>" --nome "<assunto>"`
   - Deixa em pé (1080×1920), corrige a cor do iPhone (HDR), corta silêncios pelas palavras, nivela o som em -14 LUFS e transcreve.
   - Só uma parte: `--de` e `--ate` em segundos.
   - Celular gravado em pé às vezes aparece como 1920×1080 com “rotação -90”: **é em pé**, ele entende sozinho. Use `--x` (0 = esquerda, 0,5 = meio, 1 = direita: onde está o rosto) só pra vídeo realmente deitado.
   - Câmera frontal espelhada (texto da camiseta ao contrário): avise; o resto da edição não muda.
2. **Olhe a folha.jpg** (8 quadros com o segundo exato do vídeo no canto): onde está o rosto, as mãos, o fundo. Isso define o `rosto` e onde cabe a bolha.
3. **Leia `palavras.json`** (cada palavra com o segundo exato, já no vídeo cortado) e escreva o **plano** `edicao.json` na pasta do projeto. Modelos comentados: `referencias/edicao-camera.json` e `referencias/edicao-narrado.json`. O cabeçalho de `ferramentas/video/montar.mjs` lista todos os campos.
4. **Monte**: `node ferramentas/video/montar.mjs <id do projeto>` (uns 3 a 4 minutos pra um vídeo de 1 minuto; avise antes). Ele confere o plano (avisa em português o que está errado), passa pela conferência de layout, renderiza, nivela o som, gera `conferencia.jpg`, faz a **capa** com a marca e **cria o post no estúdio**. Pra um teste rápido sem entregar: `--rascunho`.
5. **Confira** `conferencia.jpg` e `capa.jpg`. Erro de plano ou de conferência: corrija o `edicao.json` e rode de novo. Não desista no primeiro erro e não mostre versão ruim.
6. **Mostre**: `node ferramentas/abrir.mjs posts/<id do post>` (o `id` vem no JSON do montar, campo `item`).

### Peças do plano (`edicao.json`)

- `gancho`: `{ "linha1": "SEU CLIENTE SOME?", "linha2": "FAZ *ISSO* HOJE", "ate": 3.5 }`. `*asteriscos*` destacam.
- `cenas` (cada uma com `de` e `ate` em segundos, ou `em` pra zoom e selo):
  - `bolha` (só câmera): a câmera vira bolha e o conteúdo entra no fundo; volta pra tela cheia no fim.
  - `tela` (narrado): conteúdo em tela cheia.
  - Modelos de conteúdo: `numero` (número gigante + título), `frase`, `lista` e `passos` (até 5 itens; cada item pode ter `em` = segundo da palavra), `comparacao` (esquerda ruim × direita boa), `imagem` (print ou foto dela, `arquivo`).
  - `zoom` (só câmera): aproxima o rosto na frase forte.
  - `selo`: etiqueta que pula (“ERRO CLÁSSICO”); só com a câmera em tela cheia; cor `vermelho`, `verde`, `amarelo`, `azul`, `roxo`, `preto` ou `marca`.
- `cta`: `{ "de": 40.2, "titulo": "COMENTA A PALAVRA", "palavra": "QUERO", "presente": "MODELO GRÁTIS" }`, com **pelo menos 3,5 s até o fim**. Se a frase principal está no fim e não sobra tempo, deixe a chamada só na legenda.
- `rosto`: `{ "x": 540, "y": 760 }` = centro do rosto no vídeo em pé (1080 × 1920). Ajuste pela folha.
- `correcoes`: palavras que a transcrição errou (`{"Cloud": "Claude"}`), troca em todo o vídeo; confira nomes de marca e termos do nicho. **Só uma ocorrência**: `"palavra@segundo"` troca só a palavra que começa perto daquele segundo (`{"com@18.4": "Kommo,"}`), sem estragar os outros “com”. Termo separado em dois (“5” e “.0”): `{"5": "5.0", ".0": ""}` (vazio apaga). O que você não conseguiu entender no áudio: não invente; deixe como está ou pergunte.
- `destaques`: palavras que ganham fundo colorido na legenda (2 a 6 por vídeo, as que carregam a ideia).
- `capa` (opcional): sai sozinha com um quadro sem legenda + o texto do gancho nas cores da marca + o @. Pra escolher: `{ "em": 4.2, "linha1": "…", "linha2": "…" }`; com foto: `"imagem": "C:/caminho/foto.jpg"`; sem capa: `false`. **Escolha sempre o segundo na folha** (olhos abertos, boca fechada ou sorrindo, sem nada na frente da boca) e já ponha `capa.em` no plano antes de montar: a capa automática pega um quadro logo depois do gancho, que pode sair ruim. Refazer só a capa: `node ferramentas/video/capa.mjs <id do projeto> --em 6.5` (grava o segundo no plano, troca a capa no post e, se o post já estiver agendado, devolve o comando pra reenviar).
- `titulo`, `legenda` (`instagram` e `tiktok`), `redes`, `automacao` (`{ "ativa": true, "palavra": "QUERO", "mensagem": "…", "link": "https://…", "textoBotao": "…", "exigirSeguir": false }`), `pauta` (id da ideia, se veio da Pauta), `story: true` (vira Story: até 60 s, só Instagram, sem capa).

## Os 4 estilos de edição (campo `estilo` do plano)

O estilo muda a cara do vídeo inteiro. **Você escolhe e explica numa frase**; ela pode pedir outro depois. Sem `estilo` = `classico`.

| Estilo | Cara | Quando usar | Peças típicas |
|---|---|---|---|
| `classico` | gancho em blocos, legenda amarela palavra a palavra, bolha | dica rápida, público que gosta de energia | bolha, zoom, selo |
| `premium` | cor de cinema, legenda limpa no topo, gancho e frases em **serifa itálica** nas cores da marca, cartão de vidro sobre o rosto desfocado | conteúdo de autoridade, aula, produto caro: “cara de caro” | vidro, dupla, tela, titulo |
| `real` | **imagem de verdade** em cima (print, foto, vídeo da tela dela) com caixas de detecção, rosto embaixo, legenda curta com tarja, cortes secos | explicar ferramenta, mostrar tela, prova (“olha aqui”) | dividida, titulo, dupla, logo |
| `caixinha` | a caixinha de pergunta do Instagram fixa no topo, rosto limpo, legenda branca | ela respondendo uma pergunta de seguidor | logo (e só) |

**Regras de ouro dos estilos** (aprendidas na edição da Metrik):
- **Troque o que está na tela a cada 2 a 4 s** no `real` e no `premium`: rosto → dividida → rosto com dupla → título → vidro. Nunca 2 cenas iguais seguidas.
- **Imagem real vale mais que desenho.** No `real`, use print da tela dela, foto do produto, página oficial da ferramenta. Nunca imagem de outra pessoa ou de cliente sem permissão, nunca dado pessoal ou senha na tela. Print de site: recorte fora de aviso de cookies.
- **Nada solto no canto.** Logo só quando ela cita a ferramenta e só se a imagem já não mostra a marca. Na dúvida, não põe.
- **Dupla = a frase mais forte**, uma a cada 5 a 8 s no máximo. A palavra grande tem até 22 letras e entra no segundo exato em que ela fala. A legenda some sozinha enquanto a dupla está na tela.
- **Caixinha igual à do Instagram.** Não redesenhe: o motor já copia a caixinha real (faixa escura, texto “Manda sua pergunta! Sobre qualquer coisa”, pergunta em preto). Se ela usa outro texto no pedido, passe `"pedido": "…"`. Pergunta com até ~70 letras; mais que isso, resuma sem mudar o sentido.

### Peças novas (valem em qualquer estilo)

- `vidro` (só gravado): `{ "tipo": "vidro", "de", "ate", "modelo": "lista", … }` mesmos modelos da bolha, mas num cartão de vidro por cima do rosto desfocado e escurecido. Use quando o conteúdo é o assunto e o rosto pode sair de cena por uns segundos.
- `dividida` (só gravado): `{ "tipo": "dividida", "de", "ate", "arquivo": "C:/…/print.png" }` (ou um `.mp4` curto da tela dela). A imagem ocupa a metade de cima (1080×960; o motor preenche e recorta, então mande imagem nessa proporção ou maior). `caixas`: até 3 `{ "em", "x", "y", "w", "h", "rotulo" }` em pixels **da imagem de 1080×960** (y de 50 a 900), cada uma entrando no segundo da palavra que ela aponta. Pra achar x/y: abra a imagem, meça onde está o botão ou número que ela cita.
- `titulo`: `{ "tipo": "titulo", "de", "ate", "nome": "Kommo", "sub": "CRM DE VENDAS", "rede": "kommo" }` (ou `"icone": "C:/…/logo.png"`). Cartão preto de 1,5 a 2,5 s pra apresentar uma ferramenta, um método ou um capítulo.
- `dupla`: `{ "tipo": "dupla", "em": 9.1, "ate": 11, "pequena": "o segredo é", "grande": "responder rápido" }`. No `premium` fica no topo com degradê da marca; nos outros, no peito, branca. Só com a câmera em tela cheia (não em cima de outra cena).
- `logo`: `{ "tipo": "logo", "em", "ate", "rede": "whatsapp" }`. Redes prontas: whatsapp, instagram, tiktok, facebook, messenger, github, claude, chatgpt, gohighlevel, kommo. Outra ferramenta: `"arquivo"` com o logo oficial (site oficial da marca, nunca logo inventado).
- `tela` agora também funciona no vídeo gravado: vira uma **cena cheia escura** por cima do rosto (no `premium` é o “modo cena cheia”).

Modelos prontos pra copiar: `referencias/edicao-premium.json`, `referencias/edicao-real.json`, `referencias/edicao-caixinha.json`.

## R6 Cortes de vídeo longo

1. `node ferramentas/video/transcrever.mjs "<vídeo>"`: lista as frases com tempo.
2. Escolha de 3 a 8 trechos de 30 a 60 s que **se sustentam sozinhos** (começam com uma ideia forte, terminam fechando a ideia). Mostre a lista (início, fim, gancho proposto) e espere o “ok”.
3. `preparar.mjs` uma vez por trecho com `--de` e `--ate`, e siga o R5 a partir do passo 2 pra cada um.
4. Corte de reunião: sem nome de cliente, sem rosto de outros participantes, sem tela com dado pessoal ou senha.
5. Ensine: “Por que 30 a 60 s: é o tamanho que a maioria assiste até o fim, e assistir até o fim é o que faz o vídeo ser mostrado pra mais gente.”

## R7 Narrado sem rosto

1. Escreva o roteiro (35 a 55 s falados, frases curtas, gancho na primeira, CTA na última) num .txt e mostre pra ela antes.
2. `node ferramentas/video/narrar.mjs roteiro.txt --nome "<assunto>"`. Voz, do melhor pro mais simples:
   - a própria pessoa gravando lendo o roteiro (`--audio gravacao.m4a`);
   - OpenAI, se tiver a chave;
   - voz local grátis (`--voz local`). Ela é mais robótica: avise.
3. Plano com cenas `tela` cobrindo quase o vídeo todo (no narrado não tem rosto: a tela é o vídeo) e siga o R5 do passo 4.

## Limites que o estúdio confere

Reels até 90 s pela API, vídeo em pé 9:16, TikTok de 3 s a 10 min, Story de 3 a 60 s. Vídeo acima de 100 MB o motor já comprime.
