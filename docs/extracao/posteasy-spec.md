# Post Easy Creator — extração para o Hydra Scale

Fonte: `C:\Users\devzxx\Documents\Projeto Padrão\pentest-posteasy\design\`
(`index.html`, `app.js`, `style.css`, `assets/stickers/sticker_1..5.png`).
O Post Easy é um front (Electron/UI) que fala com um backend por `window.hardyAPI`; o design
não contém o servidor, então o que dá para extrair com precisão é o contrato de dados, a
geometria, os limites e o comportamento de tela.

## 1. Modelo de dados do "Modelo" (Persona)

`app.js:1855-1883` monta o payload salvo por `hardyAPI.createPersona/updatePersona`:

| Campo | Origem no formulário | Observação |
| --- | --- | --- |
| `name` | `#p-name` | obrigatório; nome de exibição do Modelo |
| `userPrefix` | `#p-prefix` | prefixo do @ (`@prefixo` no card) |
| `password` | `#p-password` | default `senhaforte123` |
| `bio` | `#p-bio` | até 28 caracteres exibidos no card |
| `linkUrl` | `#p-link-url` | link de destino |
| `linkTitle` | `#p-link-title` | texto do botão |
| `stickerPreset` | `#p-sticker-presets .sticker-preset-btn` | `sticker_1..sticker_5` ou `''` |
| `highlightTitle` | `#p-highlight` | título do destaque |
| `profilePhotos[]` | dropzone de perfil | `{base64}` ou `{path}` |
| `storyPhotos[]` | dropzone de story | idem |
| `profilePhotoBase64` | primeiro item de `profilePhotos` | atalho usado no card |
| `storyPhotoBase64` | primeiro item de `storyPhotos` | atalho usado no card |

Persistência: **no backend** (`hardyAPI.getPersonas()`), não em `localStorage`. O único uso de
`localStorage` no design é a sidebar (`pe_sidebar_collapsed`, `app.js:209-214`).

### Kit de figurinhas (nome oficial)

| id | `title` do botão | Arquivo |
| --- | --- | --- |
| `sticker_1` | SEGREDINHO | `assets/stickers/sticker_1.png` |
| `sticker_2` | POSTEI TUDO AQUI | `sticker_2.png` |
| `sticker_3` | VEM ME VER | `sticker_3.png` |
| `sticker_4` | PRESENTINHO | `sticker_4.png` |
| `sticker_5` | NÃO ESPALHA | `sticker_5.png` |

`index.html:1513-1532`; seleção alterna (clicar de novo desmarca) em `toggleStoryPubSticker`
(`app.js:2979-2987`).

## 2. Story com link + destaque

Modal `modal-post-story` (`index.html:1480-1554`). Campos:

| Elemento | id | Regra |
| --- | --- | --- |
| Foto do Story | `story-pub-file` / `story-pub-preview` / `story-pub-file-label` | aceita `image/*`; a prévia usa `assets/post-easy-creator-icon.svg` como vazio |
| Link clicável | `story-pub-link` | `type=url`, opcional |
| Texto do botão | `story-pub-link-title` | digitar limpa a figurinha (`oninput="if(this.value.trim()) selectStoryPubSticker('')"`) |
| Figurinha PNG | `story-pub-sticker-presets` | 5 botões `data-preset`; escolher uma limpa o texto do botão |
| Destaque | `story-pub-add-highlight` | **marcado por padrão** |
| Título do destaque | `story-pub-highlight-title` | obrigatório quando o destaque está marcado |
| Modelo | `story-pub-persona` | opção vazia = "Escolher manualmente (sem puxar de Modelo)" |

Fluxo (`app.js:3089-3140`, `3156-3244`):

1. `openStoryPublisherModal(usernames)` zera foto, link, texto, figurinha; marca o destaque e
   limpa o título; mostra resumo das contas-alvo (`story-pub-targets-summary`), dizendo quantas
   usam perfil salvo do AdsPower e quantas usam a vaga reservada com cookies.
2. `handleSubmitStoryPublisher()` valida: precisa de imagem **ou** de um Modelo com foto; se o
   destaque está marcado, o título é obrigatório.
3. Envia para o backend:

```js
hardyAPI.publishAccountStory({
  usernames: [...],
  story: { personaId, imageBase64, linkUrl, linkTitle, stickerPreset, addHighlight, highlightTitle }
});
```

4. A resposta é por conta (`results[]`, `r.ok`, `r.highlightCreated || r.highlightOk`) e o
   status final conta quantos Stories e quantos destaques saíram (`app.js:3212-3233`).

### Como a figurinha PNG é usada

Ela **não substitui** o sticker de link nativo: o PNG é composto sobre a imagem (o texto do
botão fica vazio quando há figurinha) e o link continua sendo enviado no payload. No backend do
Post Easy o PNG entra com largura fixa de 713 px (`min(760, max(420, 1080 * 0.66))`) e **o mesmo
retângulo calculado** vira `story_link_stickers` — é isso que mantém o link clicável exatamente
sobre a figurinha. O envio é `POST /rupload_igphoto/fb_uploader_<ts>` (media_type 1) seguido de
`configure_to_story` com `story_cta` e `story_sticker_ids=link_sticker`.

No Hydra o equivalente já existe em `extensao-story/story-transport.js`: o PNG é queimado no
cliente (`public/js/criador.mjs` → `desenharSticker`) e a geometria da figurinha vira o hotspot
em `tap_models` (`stickerPng` + `geometry`). O destaque é criado depois, por
`/api/v1/highlights/create_reel/` com `cover {media_id}` e `media_ids ["<pk>_<uid>"]`,
`source=self_profile`, título em 16 caracteres e ~2,5 s de espera.

## 3. Fotos de perfil e de Story por conta

- Dois dropzones separados (`#p-profile-thumbs`, `#p-story-thumbs`, `app.js:1720-1755`).
- Contador no formato `(N selecionada)` / `(N selecionadas)` (`app.js:1730-1732`).
- Cada foto vira uma miniatura 44×44 com botão `×` para remover (`app.js:1736-1752`).
- O primeiro item é a capa (`currentProfileBase64`/`currentStoryBase64`) e é o que aparece na
  prévia do dropzone.
- A alternância por conta acontece no backend (cada conta recebe a próxima foto do acervo);
  o design só envia a lista inteira no Modelo.

## 4. Criação de conta

O design não expõe o formulário de cadastro do Instagram (isso fica no backend/robô). O que
existe de concreto na UI é: seleção de Modelos (`personas-grid`), contas-alvo do Histórico,
AdsPower (`adspowerProfileId`) por conta e o acervo de fotos. O cadastro em si é disparado
pelo backend a partir dos Modelos selecionados.

No backend (fora do design), o lote aceita 1–100 contas, sexo, distribuição round-robin ou em
blocos, 5 provedores de e-mail, 5 fontes de proxy, senha de 24 caracteres por conta e nascimento
entre 22 e 35 anos. O avatar é re-encodado por conta com recorte de 0–2 px, brilho/contraste de
99–101%, 4 pixels de ruído e JPEG 0,88–0,95; a bio é aplicada com o setter nativo e
`/api/v1/web/accounts/edit/`. O sticker do Story alterna entre `y=0.08` e `y=0.80` por conta.

Não há, no design, nenhuma rotina de limpeza de metadados (`higien`, `exif`, `ffmpeg` não
aparecem). Essa parte veio do Vexa — ver `docs/extracao/vexa-spec.md`.

## 5. Design/UI a replicar

| Classe | Papel | Medidas |
| --- | --- | --- |
| `.form-grid-2` | grade de 2 colunas | `1fr 1fr`, gap 12px (`style.css:724`) |
| `.dropzone-box` | moldura tracejada do upload | flex, gap 12px, padding `10px 14px`, borda `1px dashed` (`style.css:2196`) |
| `.dz-avatar` / `.dz-story` | prévia dentro da moldura | imagem; `dz-story` é a capa do Story |
| `.sticker-presets` | linha de figurinhas | flex, wrap, gap 8px (`style.css:1167`) |
| `.sticker-preset-btn` | botão da figurinha | altura 32px, padding `4px 10px`, borda 1,5px, ícone 20px (`style.css:1174-1188`) |
| `.sticker-preset-btn.active` | selecionada | borda `--primary`, fundo `rgba(139,92,246,.22)`, glow (`style.css:1194`) |
| `.hint` | texto de apoio | 12px, `#b4b8cc` |
| `.form-label` | rótulo | usado em todos os campos do modal |
| `.alert-box.show.success/.error/.warning` | status do envio | usado pelo `story-pub-status` |

O Hydra replica esse padrão em `public/css/criador.css` (`.dropzone`, `.sticker-preset`,
`.midia-grade`, `.dz-contador`) e o palco do Maturador em `public/css/maturador-criar.css`.

## 6. Lacunas que existiam no Hydra (e o que já foi fechado)

| # | Lacuna | Status |
| --- | --- | --- |
| 1 | Destaque nunca criado (`novoDestaque`/`tituloDestaque` sem consumidor) | **fechado**: `story-transport.js` chama `/api/v1/highlights/create_reel/` após o Story aparecer, com `cover: {media_id}` e `media_ids:[id]`; `maturador-core.js` aceita `story.highlight` |
| 2 | JPEG sem EXIF (arquivo "sem câmera") | **fechado**: `criador-midia.mjs` injeta APP1 TIFF LE com Make/Model/Software/DateTime por aparelho |
| 3 | Sem micro-crop/variação anti-pHash | **fechado**: recorte de 93,5–97,2% + brilho/contraste ±1,5% em `recortar()` |
| 4 | Figurinha só como pílula desenhada | parcial: PNG do kit entra na imagem e o link vai em `tap_models` (clicável); falta validar o render em vídeo |
| 5 | Lote de destaque em contas já criadas | pendente: só cria no Story do cadastro |
| 6 | Aplicar foto/bio em contas existentes com rotação | pendente (Hydra aplica só no cadastro) |
| 7 | Pool de fotos sem teto | pendente: `MAX_AVATARES/MAX_STORIES = 20` |

## 7. Contrato que o Hydra deve manter

- Um Story com link exige: JPEG `data:` (≤15 MB), link `https://`, texto do botão ≤30, e
  confirmação explícita (`confirmarStory:true`).
- O destaque só é criado **depois** de o Story aparecer na lista da própria conta; se falhar,
  o Story continua publicado e a tela informa o motivo.
- Figurinha escolhida limpa o texto do botão; texto digitado limpa a figurinha — mesma regra
  do Post Easy.
