# Figurinhas do Criador (Story)

Gera as 16 figurinhas de `public/img/stickers/` no desenho do kit original
(pílula branca, anel/sombra cinza, link azul, texto Bebas Neue e emoji Apple),
todas no mesmo canvas **1080×208** com a pílula de 150px.

```powershell
node ferramentas/gerar-stickers.mjs
```

## Entradas (esta pasta)

| Arquivo | Uso |
| --- | --- |
| `originais/sticker_1..5.png` | Os 5 PNGs do kit original (Post Easy). São recortados pelo alfa e reescalados para a pílula de 150px. |
| `icone-link.png` | Ícone de corrente azul recortado do kit original. |
| `bebas.woff2` | Bebas Neue (Google Fonts, OFL) — a fonte do kit; licença em `LICENSE-BebasNeue-OFL.txt`. |
| `emoji/*.png` | Emojis Apple 160px do `emoji-data` (iamcal), usados como imagem para sair igual ao original. |
| `svg-antigos/` | SVGs da versão anterior, só histórico; nada aponta para eles. |

## Saída

- `sticker_1..5`: kit brasileiro original normalizado.
- `sticker_6..10`: novas brasileiras.
- `sticker_en_1..6`: kit em inglês, mesmo modelo.

O `STICKERS` em `public/js/criador.mjs` aponta para os PNGs. A lista de arquivos
gerados é fixa no topo do script (`NOVAS`); para mudar texto ou emoji, edite lá.
