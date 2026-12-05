# 🔵 Mobile — Bolso (Sonnet)

Medição de 27/11/2026 no portal `Hydra Mobile` (390 px), modo demonstração. Não é aparelho real. Tabela completa por tela em [[Telas]].

## Piores telas (elementos menores que 44 px)
| Tela | Pequenos |
|---|---|
| Story com link | 24 de 32 |
| Semana | 19 de 21 |
| Resultados | 19 de 25 |
| Ajustes | 9 de 12 |
| Canvas | 7 de 13 |

- Rolagem lateral: nenhuma nas telas medidas.
- Canvas tem 1 campo com fonte menor que 16 px (zoom no iOS).
- Botões sem rótulo acessível: nenhum encontrado nas telas verificadas na primeira medição.
- As telas de Negócio não abrem fora do modo "hot": ainda sem medição.
- `viewport-fit=cover` e manifesto PWA presentes.
- `public/machine-media/motion-clone/personagem.png` tem 18 MB: pesado para celular.

## Maturador no celular (corrigido 27/11)
Medido no portal `Hydra Mobile`, em iframe de 360/390/430 px (área útil 345/375/415 por causa da barra de rolagem). Dados fictícios, apagados depois.

| Começar (360 / 390 / 430) | Antes | Depois |
|---|---|---|
| Cartão de conta além do conteúdo (px) | 113 / 83 / 43 | 0 (31 de folga) |
| Cartão além da tela (px) | 87 / 57 / 17 | 0 |
| Alvos < 44 px | 16 de 18 | 0 de 18 |
| Campos < 16 px | 9 | 0 |

- Alvos < 44 px: Perfil manual 4→0, Importar 2→0, prévia 4→0, rodapé 1→0, Ações 16→0 de 33 (14→0 em 360). Campos < 16 px em Ações 12→0.
- Causa: `.mat-lote` sem `grid-template-columns`; a coluna crescia pelo conteúdo. Correção no fim de `public/css/maturador-hydra.css`.
- `node --test tests/maturador*.test.mjs`: 197 de 197.
- Não testado: iPhone/Android reais; Safari; extensão conectada e execução; importação por arquivo real (prévia desenhada pelo módulo); tamanho das caixas de marcar em si; cabeçalho do painel (Recolher, Testar conexão, Baixar extensão: 30 px de altura).
- Link do CSS segue `?v=1` (sem subir versão); o service worker busca a rede primeiro.

## Próximo passo
Levar os alvos a 44 px (começar por `.btn`, `.slot`, `.filtro`, `.ajt-tab`) e medir de novo.

Voltar: [[Início]] · Junto com: [[Design]]

## Egress do Storage na campanha (05/12)
- Novo `public/js/library-media-cache.mjs`: cada mídia é baixada 1 vez (memória + Cache Storage `hydra-midias-v1`, chave = path, teto 1 GB, validade 7 dias, limpa ao concluir). `sw.js` v279 preserva esse cache.
- Medido em simulação 14 contas x 54 posts: no caminho de um post por vez, 270 downloads antes → 54 depois. Em lote saudável já eram 54.
- Testes: 262 de 262 (30 arquivos de campanha, biblioteca, perfil e PWA), sendo 14 novos.
- Não testado: navegador real, iPhone/Android, cota do Safari. Não publicado.
- Em aberto: a Meta busca a mídia publicada por link assinado (egress por publicação); conferir no painel do Supabase qual bucket consome.

## Story com link diário na Biblioteca (05/12)
- Novos `public/js/story-diario.mjs` (regras) e `story-diario-view.mjs` (tela e relógio). Reaproveita o envio de `story-replicas.mjs` pelo Companion. Extensão não mudou.
- Rascunhos (IndexedDB) e campanhas (localStorage `hydra-story-diario/<login>`) ficam no navegador: nada de Storage, sem egress.
- Limite: precisa de Chrome + Companion + aba do Estúdio abertos; um Instagram logado por vez. Conta que não aparece em 6 h perde o dia.
- sw v280. Não testado: publicação real no Instagram, iPhone/Android.

## Botão de link gravado no vídeo/foto (05/12)
- Novo `public/js/story-botao.mjs`: ao escolher a mídia, amostra 8 quadros no navegador, acha a pílula branca parada e põe a área do link real em cima (contorno na prévia, arrastar, "Não tem botão no vídeo"). Link do dono lembrado em `hydra-story-meu-link/<login>`.
- Extensão não mudou: posição e escala já iam em `style`. A largura da área vem do texto (escala 70 a 160%) e a altura é fixa do Companion.
- Vídeo de exemplo no portal: caixa x 48,5% y 53,8% largura 50,8% altura 4,2%.
- sw v282. Não testado: publicação real no Instagram (se o toque abre o link no app), iPhone/Android.

## Dispensar aviso de atrasadas no cartão da campanha (05/12)
- Botão × na pill (26 px visíveis, toque 44 px). Guarda em localStorage `hydra-atraso-dispensado/<login>/<campanha>` os ids `conta@horário` sem post; só volta com id novo. Contagem e Forçar publicação iguais.
- Novo `public/js/campaign-late.mjs`. dashboard.mjs ?v=r29, sw v290. Editado ao mesmo tempo que `dashboard-ocultas.mjs` (outra sessão): revisar o diff junto antes de publicar.

## SAMUCA: postado falso, fila presa e remover conta (05/12)
- Publicação: pg_cron por minuto → /api/instagram/cron → um post por conta por chamada. Envio preso em confirmação segurava a fila; agora rodízio. "Pode ter chegado" é conferido (contêiner + perfil) antes de reenviar o mesmo contêiner.
- Painel: horário só conta como postado com publicação própria depois dele; Stories não contam. Botão "Remover conta da campanha" em "Ver onde e quando foi postado" (pvf NÃO foi removida).
- Falhas rápidas de algumas contas: texto do erro ainda não visto; agora sai no log `[instagram-publicar]`.
- ANTES DE PUBLICAR: falhas das últimas 24 h passam a ser conferidas e, com "Forçar postagem" ligado, reenviadas sozinhas.

## Conferência de toque do painel (05/12)
- CSS: botões do cartão da campanha, X ocultar, ranking e confirmações com 44 px no celular; painel do ranking não sai mais pela esquerda; @ comprido quebra dentro do cartão.
- Atenção: `mobile-hydra.css` carrega depois e força `width:auto!important` nos filhos do cartão de conta; use seletor mais específico.
- Pendente (comportamento, não CSS): "Forçar só esta conta" envia sem pedir confirmação.
