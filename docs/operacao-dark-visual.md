# Operação Dark — página personalizada

Rota preservada: `/operacao-dark.html`. HTML gerado por `node ferramentas/gerar-operacao-dark.mjs`. Estilos e interações isolados em `public/landing-v2/operacao-dark.css` e `operacao-dark.mjs`; as outras páginas de soluções continuam usando seus próprios arquivos.

A composição reúne direção grega/renascentista, azul do Seu Estúdio, tema claro/escuro persistido, conteúdo para páginas Dark e nicho Hot, Instagram e Threads, proteção Anti-Clone, tracking, Bio Priv, Telegram, mascotes geométricos, quatro passos, acompanhamento pelo celular e grupo com os desenvolvedores.

Os oito blocos do módulo Telegram contemplam bots, funis, CRM, campanhas, disparos para base com permissão, multicontas, métricas e segurança. Bot e gateways permanecem com status “em breve”, como na página anterior; não foram implementadas integrações de pagamento, sistemas de cloaking ou automações de Telegram nesta tarefa de apresentação. Os painéis são identificados como ilustrativos.

A proteção é descrita como filtragem sujeita a configuração, sem garantia de distinguir 100% de pessoas e bots. Tracking server-side não é apresentado como forma de contornar consentimento. Não foram inventadas taxas, garantias de aprovação ou ausência de alertas bancários. O significado de “Pix duplicados” e “contas sem avisos de fraude” foi solicitado ao usuário e ainda não confirmado. A página usa cobranças Pix com identificação clara do recebedor e do valor.

Verificação local: 1440 × 1000 e 390 × 844, sem rolagem horizontal. Tema e menu móvel verificados; Escape fecha o menu. Recursos locais e âncoras verificados sem falhas. JavaScript passou em `node --check`; `git diff --check` sem erros. O brilho retangular do topo foi removido. Não houve publicação no Vercel.

## Artes

Ferramenta: ImageGen integrada. Arquivos finais no projeto:

- `public/landing-v2/img/raposa-capivara-grega.png`: topo da Operação Dark.
- `public/landing-v2/img/maos-telegram.png`: ilustração do módulo Telegram.
- `public/landing-v2/img/raposa-atena-hero.png`: topo da landing principal.
- `public/landing-v2/img/raposa-classica-transparente.png`: final em largura total nas duas páginas.

### Raposa e capivara

> Create a new companion hero illustration matching this reference's exquisite Renaissance ink engraving and warm colored-pencil technique. A majestic imposing copper-orange fox with cream cheeks, sharp pointed ears and voluminous tail stands confidently on an ornate ancient Greek marble pedestal. One front paw rests firmly on the back of a clearly recognizable carved ivory-marble capybara statue below it, a symbolic triumphant classical composition. The capybara is a stone sculpture, not a living injured animal: peaceful neutral face, short broad rounded muzzle, small round ears, squat capybara proportions, subtle marble veins and carved texture. Fox turns three-quarters toward viewer with dignified focused gaze. A short flowing cobalt-blue cloth drapes across pedestal, with Ionic decorative relief and a few small elegant laurel details carved in marble. Full fox, capybara statue and pedestal visible, approximately portrait 4:5 composition, isolated true transparent background. Natural orange fur and warm ivory stone, subtle rich blue accents. No text, no watermark, no scene background, no gore, wounds, blood, or animal distress. Antique classical editorial illustration, not cartoon, not 3D. Designed as a premium website hero for Seu Estúdio Operação Dark.

### Mãos e Telegram

> Create a companion Renaissance editorial illustration matching the reference hand's detailed ink engraving and warm colored-pencil technique. Two beautifully drawn classical human hands reach inward from the far left and right, grasping a large vivid cobalt/cyan blue rounded Telegram emblem in the center. The emblem is a sculptural thick paper disk with the crisp recognizable white paper-airplane Telegram glyph; the hands squeeze and crease its outside edges as if forming a slightly crumpled handmade paper object, while the white airplane remains clearly legible and centered. Flowing ivory and cobalt-blue robe cuffs at wrists, elegant classical anatomy and detailed engraved hatching, warm ivory skin. Strong confident grip, refined artistic composition, beautiful tactile folds. Balanced wide approximately 3:2 isolated composition with genuine transparent background and generous negative space between fingers. No text or lettering, no frame, no background scene, no avocado, no gore, no cartoon or 3D rendering. Intended for a Greek/Renaissance themed premium Telegram automation landing page.

### Atena e raposa

> Create a new companion hero illustration in exactly this reference's Renaissance engraved ink and warm colored-pencil artistic technique, rich natural orange fox fur and ivory marble with cobalt-blue details. Main subject: a magnificent dignified copper-orange fox with cream cheeks, sharp pointed ears and voluminous tail, seated upright atop an ornate ancient Greek Ionic column pedestal. Beside the fox a classical white marble bust of Athena with elegant helmet and subtle cobalt-blue fabric draped behind its shoulder. A narrow flowing blue ribbon arcs lightly around the base, visually connecting wisdom and creativity. Fox is the commanding focal point, looking toward viewer, bust slightly behind to the left. Entire illustration isolated on genuine transparent background, full sculpture and fox visible, approximately portrait 4:5 composition, highly detailed antique natural-history engraving, balanced beautiful editorial illustration for premium creative platform Seu Estúdio. No text, no lettering, no logos, no avocado, no greenery, no halo disk, no background scene, no cartoon or 3D rendering. Match the companion reference's delicate hatching and gorgeous classical feeling.

### Final transparente

> Create a transparent-background version of this Renaissance editorial illustration for a website footer. Preserve the panoramic arrangement, fox on a shell in center, two classical figures at far left, standing muse at far right, warm engraved colored-pencil technique and relative scale. All human figures must be fully clothed in opaque classical draped robes covering their chests and bodies. Keep elegant artistic gestures and flowing fabric. Remove the pale ivory and green background entirely so the subjects and shell are isolated on genuine alpha transparency, including spaces between figures. No scene or rectangle behind them. No border or text. Do not add objects. Match the original antique editorial character as closely as possible, with a majestic copper-orange fox in the center.

## Revisão da pose e transparência de Pix

O usuário esclareceu que deseja domínio simbólico sobre a capivara, com a pata no pescoço. A imagem final do topo é agora `public/landing-v2/img/raposa-capivara-dominio.png`, gerada com ImageGen integrada e salva sem substituir os originais. A referência foi a versão anterior da cena. O HTML e seu gerador foram atualizados.

Prompt final:

> Edit the supplied Renaissance website hero illustration to make its symbolic competitive dominance unmistakable. Preserve the gorgeous antique ink engraving and colored-pencil technique, copper-orange fox, ivory Greek Ionic pedestal and cobalt drapery. CHANGE THE POSE: the fox stands tall and powerful, much larger than the capybara, chest raised, shoulders muscular, ears sharp, eyes narrowed in a fierce commanding gaze, mouth slightly snarling with a few visible canine teeth. Its near front leg reaches DOWN with a firm straight dominant stance, its large paw planted directly on the capybara's NECK just behind the head, visibly pinning it below the fox. The capybara is smaller and crouched very low against the pedestal, head lowered sideways, an unequivocally subordinate heraldic pose. This must read as a triumphant Greek mythological victory emblem, NOT as two calm animals posing together, and NOT merely paw resting on its back. Keep anatomy coherent and show clear contact of paw on neck. Non-graphic: no blood, cuts, wounds, gore, or exposed tissue. Keep full figures and pedestal in frame in approximately portrait 4:5 layout. Isolate on genuine transparent background. No words, labels, logos, watermark or background scene.

Também foi acrescentado o destaque “Sua taxa de aprovação verdadeira. Sem desvio de Pix.”, explicado como medição por confirmações do gateway, identificação de valor e recebedor e preservação do destino da cobrança. Não há uma porcentagem inventada ou uma implementação nova de gateway nesta alteração de texto.
