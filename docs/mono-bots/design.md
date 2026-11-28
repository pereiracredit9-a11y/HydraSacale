# Mono Bots: tema 3 do painel

Etapa atual: **aplicado no painel** como terceiro tema opcional (Ajustes > Aparência e sons > Mono Bots). Os temas Azul noturno e Vermelho e preto continuam iguais. Sem versão nova, ZIP, commit ou push. A prévia isolada segue em `previa.html`.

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

## Complementos: inspirações 2 e 3 (material de terceiros)

Os arquivos que o dono enviou em Downloads pertencem a terceiros (OpenBot e Grok/xAI). Servem **somente como referência de estilo**.

- Nada deles foi copiado, embutido, decalcado ou convertido, e nenhum arquivo deles está no repositório.
- A textura é gerada na própria prévia com filtros SVG; nada é carregado da rede.
- Ideias aproveitadas: textura felpuda, volume e luz; silhuetas orgânicas irregulares, cabeça de uma cor só, dois olhos em cápsula levemente inclinados e deslocados do centro, piscar e olhar.
- Todos os contornos foram desenhados do zero. Nenhum personagem pode ficar reconhecível como os dessas marcas.

### Vermelho

O resumo inicial diz "sem vermelho" e a inspiração 1 inclui vermelho na paleta. Vermelho e vinho existem **apenas como opções do seletor de avatar na prévia**. No painel, nenhum bonequinho, botão ou destaque do tema usa vermelho, e o aviso de erro é laranja. Falta o dono confirmar.

## Cores base

| Token | Valor | Uso |
|---|---|---|
| `--mb-fundo` | `#000000` | fundo |
| `--mb-sup1` | `#0e0e10` | menu e cartões |
| `--mb-sup2` | `#18181b` | hover, item ativo, campos |
| `--mb-linha` | `#2a2a2f` | divisórias decorativas |
| `--mb-borda` | `#6e6e77` | borda de campos e botões secundários (3:1 ou mais) |
| `--mb-texto` | `#ffffff` | texto principal |
| `--mb-texto2` | `#c2c2c9` | texto secundário |
| `--mb-texto3` | `#9a9aa3` | legendas e títulos de grupo |
| `--mb-olho` | `#fff3d8` | olhos creme |

No painel as mesmas cores usam os nomes já existentes (`--fundo`, `--superficie`, `--texto`...). `--marca` é o cinza `#63636d`, para o texto branco continuar legível em tudo que usa a cor da marca; o botão principal é branco com texto preto.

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
- Olhar: de vez em quando os olhos olham para os lados sozinhos.
- Olhos: seguem o ponteiro apenas enquanto ele está sobre o item ou o cartão.
- Com `prefers-reduced-motion: reduce`, nada se mexe; o destaque do item ativo continua.

## Como é desenhado

- Pelúcia original feita por código em canvas: base, milhares de fios curtos com luz de cima à esquerda e um brilho suave. Cada combinação de forma, cor e tamanho é desenhada uma vez e reaproveitada.
- Olhos em SVG, em uma camada própria: o piscar não redesenha a pelúcia.
- Nenhuma imagem, biblioteca ou chamada de rede.

## No painel

| Arquivo | Papel |
|---|---|
| `public/js/mono-bots.mjs` | desenho e decoração (menu, marca, título da página, estados vazios e de carregamento) |
| `public/css/mono-bots.css` | cores e movimento, tudo preso a `:root[data-theme="monobots"]` |
| `public/js/app.mjs`, `public/js/sale-push-view.mjs` | opção no seletor de tema |
| `public/index.html`, `public/ranking.html` | carregam o tema desde a abertura |
| `public/css/foxpriv-ui.css` | três cartões de tema e a miniatura do novo |
| `tests/tema-mono-bots.test.mjs` | testes do tema |

O trecho marcado com `<desenho>` é igual no módulo e na prévia, e um teste confere.

Ao sair do tema, os bonequinhos são removidos e os ícones originais voltam. No tema, o fundo ilustrado e o desfoque dos cartões são desligados.

## Pendências

- Vermelho na paleta da prévia (ver acima).
- Os ícones que eram azuis fixos agora são neutros no tema. Continuam azuis partes que não são ícones: cartão e botão do Cofre, cartão da chave em Story com link, blocos e ligações do Canvas, textos e bordas do Maturador e cores de gráficos.
- A tela de abertura esconde o desenho da marca; a página de apresentação e a operação dark não mudam com o tema.
- Estados vazios com classes fora da lista ficam sem bonequinho.
- Testar em celular real (iOS e Android) e com o Bolso; medir em aparelho fraco.
- Cache do app em `estudio-shell-v170`, com `mono-bots.css`, `mono-bots.mjs` e `foxpriv-ui.css` na pré-carga. Sem versão nova do Companion; `app.mjs` manteve o mesmo endereço.
