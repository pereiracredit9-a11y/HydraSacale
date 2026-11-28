# Mono Bots: tema 3 do painel

Etapa atual: **somente prévia** (`docs/mono-bots/previa.html`). Nenhum arquivo do produto foi alterado, sem versão e sem ZIP.

## Resumo aprovado pelo dono

- Fundo preto, cinzas e texto branco. Sem vermelho e sem imagem de polvo.
- Botão principal branco com texto preto.
- Menu lateral com um bonequinho no lugar de cada ícone (áreas reais do painel); o nome aparece no hover e no foco.
- Bonequinhos: formas simples variadas (bola, gota, triângulo, nuvem, pílula, quadrado arredondado, trevo), cada área com sua cor viva e dois olhos em cápsula com leve brilho e volume.
- Movimento: piscar em tempos diferentes, balançar de leve; o da página ativa dá um pulinho e tem destaque; os olhos acompanham o mouse no hover.
- Aparecem também em tela vazia, carregamento e topo de página.
- São só decorativos, sem função.
- Respeitar `prefers-reduced-motion`, contraste, foco por teclado, menu recolhido/expandido e largura de celular.
- Inspiração: personagens arredondados coloridos com olhos em cápsula sobre preto, sem copiar nenhum. Personagens próprios; não usar nome nem logos de Grok, xAI ou OpenBot.

## Complemento: inspiração 1 do dono

Referência descrita: seletor de avatar sobre fundo quase preto.

- Textura felpuda e macia, com volume 3D: gradientes, borda suave e ruído leve em SVG.
- Olhos **creme** em cápsula **inclinada** (substituem os olhos brancos).
- 12 formas e paleta de 18 cores.
- Um bonequinho grande em destaque e uma demonstração de escolher cor e forma (só visual, sem salvar).
- Formas próprias, sem copiar imagens.

### Vermelho

O resumo inicial diz "sem vermelho" e a inspiração 1 inclui vermelho na paleta. Na prévia, vermelho e vinho existem **apenas como opções do seletor de avatar**. Nenhuma área, botão ou destaque do tema usa vermelho. Falta o dono confirmar.

## Cores base

| Token | Valor | Uso |
|---|---|---|
| `--mb-fundo` | `#000000` | fundo |
| `--mb-sup1` | `#0e0e10` | menu e cartões |
| `--mb-sup2` | `#18181b` | hover, item ativo, campos |
| `--mb-linha` | `#2a2a2f` | divisórias decorativas |
| `--mb-borda` | `#6e6e77` | borda de campos e botões secundários (3:1 ou mais) |
| `--mb-texto` | `#ffffff` | texto principal e `--marca` |
| `--mb-texto2` | `#c2c2c9` | texto secundário |
| `--mb-texto3` | `#9a9aa3` | legendas e títulos de grupo |
| `--mb-olho` | `#fff3d8` | olhos creme |

## Formas

Círculo, Quadrado macio, Quadrado, Triângulo, Losango, Pentágono, Hexágono, Pílula, Bolha, Gota, Nuvem, Trevo.

## Paleta do avatar

Vermelho `#e5484d`, Laranja `#f76b15`, Amarelo `#e8ad00`, Limão `#8fbf14`, Verde `#2bb24c`, Esmeralda `#00a878`, Turquesa `#12b5b0`, Ciano `#14a8dc`, Azul `#2f80f5`, Cobalto `#4a62e8`, Índigo `#6a55d9`, Violeta `#9a55e8`, Magenta `#d344c9`, Rosa `#f0649f`, Vinho `#9c2f55`, Marrom `#96613f`, Areia `#c9a877`, Cinza `#8a8f9a`.

## Elenco do menu

| Área | Forma | Cor |
|---|---|---|
| Semana | Círculo | `#2f8cff` |
| Conversas | Nuvem | `#12b5a5` |
| Pauta | Quadrado macio | `#f29100` |
| Posts | Quadrado | `#8b5cf6` |
| Story com link | Gota | `#e547c4` |
| Clonador | Trevo | `#22b455` |
| Biblioteca | Pílula | `#5b6cff` |
| Importar perfil | Triângulo | `#00a8e8` |
| Maturador | Bolha | `#4fbf26` |
| Canvas | Losango | `#b44cf0` |
| Bot Telegram | Pentágono | `#1d9bf0` |
| Machine Studio | Hexágono | `#ff7a1a` |
| Resultados | Quadrado macio | `#00b878` |
| Ranking | Triângulo | `#e0a800` |
| Campanhas | Trevo | `#d95bf5` |
| Painel Priv | Hexágono | `#7c7cff` |
| Hydra Priv | Círculo | `#f05bb5` |
| Remarketing | Gota | `#00bcd4` |
| Clientes | Bolha | `#8fb800` |
| Cofre | Quadrado | `#c99a2e` |
| Integrações | Losango | `#26c6a0` |
| Ajustes | Pílula | `#8d99ae` |
| Hydra SMS | Nuvem | `#3d7bff` |
| Admin | Pentágono | `#a78bfa` |

Painel Priv, Hydra Priv, Remarketing e Clientes ficam ocultos no menu real conforme o acesso; aparecem na prévia para mostrar o elenco completo.

## Movimento

- Piscar: cada personagem tem duração e atraso próprios.
- Balanço: rotação de poucos graus.
- Página ativa: pulinho periódico, barra branca à esquerda, fundo mais claro e `aria-current="page"`.
- Olhos: seguem o ponteiro apenas enquanto ele está sobre o item ou o cartão.
- Com `prefers-reduced-motion: reduce`, nada se mexe; o destaque do item ativo continua.

## Como a prévia desenha

- Um script pequeno, sem biblioteca, monta os SVGs, move os olhos e posiciona o nome no menu recolhido.
- Corpo e olhos ficam em camadas separadas: o filtro de textura não é recalculado pelo piscar.

## Aberto para decisão

- Vermelho na paleta (ver acima).
- Marca no topo do menu: a prévia usa só o nome "Hydra Scale" em texto, sem o desenho atual.
- Layout de celular (gaveta) precisa ser combinado com o Bolso antes de ir para o produto.
- Desempenho da textura em aparelho fraco precisa ser medido antes de ir para o produto.
