# 🟣 Design — Pincel (Sonnet)

Levantamento inicial de 27/11/2026.

## Medido
- 50 arquivos CSS (~741 KB); `index.html` carrega 49 folhas de estilo.
- 303 usos de `!important`; 37 valores diferentes de breakpoint (mais comuns: 760, 700, 900, 560).
- JavaScript em `public/js` (nível principal): ~1,6 MB sem empacotamento.

## Visto na prévia
- Tela Semana abre bem em desktop e celular, com aviso de conta desconectada no topo.
- O Chrome mostrou o tema azul e o portal do Maestri o tema vermelho (cada navegador guarda o seu): conferir os dois.

## Pendências
- 3 testes do Machine Studio falham: esperam `4 nós`, `ms-no-proc` e `Processando…`, que a tela nova não gera. Decidir se muda a tela ou o teste.
- Consolidar CSS por área antes de criar folhas novas.

## Maturador (27/11) — feito
**Pedido:** testes antigos, cartão "Conectado via API", Importar perfil no passo 2 e retirada da Zernio do Maturador.

**Feito**
- Testes: `tests/maturador-conectadas.test.mjs` (extensão preservada + cartão via API), `maturador-lote.test.mjs` (1 conta por e-mail), novos `maturador-sem-zernio` e `maturador-importar-perfil`.
- Importar perfil: `public/js/maturador-importar.mjs` (novo), `maturador-instagram-wizard.mjs:24`, `maturador-instagram.mjs:97-101,128,186`.
- Zernio fora do Maturador: `maturador-autosave.mjs:4`, `maturador-instagram.mjs:105`, rotina e resumo. A publicação não mudou.
- Texto de autorização (trocar/adicionar conta): `maturador-instagram-wizard.mjs:18,29`.
- Corrigido: em "Criar conta", Continuar ia para um passo inexistente (`maturador-instagram.mjs:183`).
- CSS: `maturador-hydra.css:91` (largura em tela pequena), `:122` (via API), `:130+` (Importar perfil); regras de contas conectadas/pool removidas.
- Ações sem botão (pool, em massa, por e-mail, conectadas) removidas do controlador.

**Testes:** `node --test tests/maturador*.test.mjs` 197/197. Suíte inteira: 1150, 1143 ok, 3 falhas antigas do Machine Studio, 4 pulados. Prévia nos dois temas.

**Não testado:** arrastar e soltar de verdade, extensão real, compra, cadastro no Instagram.

**Pendências**
- Bolso: em 390 px os cartões de conta ainda passam uns 11 px da tela (um contêiner pai alarga).
- Execução antiga parada na etapa Zernio não tem mais botão: cancelar.
- Arquivos soltos só dão foto se o nome tiver `profile_pic` ou houver manifesto; pasta arrastada não é lida.
- Sem uso: `email-pool-view.mjs` e CSS antigo em `maturador-polish`, `maturador-console` e `clients-workspace`.

Voltar: [[Início]] · Junto com: [[Mobile]]

## Mono Bots: conferência visual (28/11)
- Corrigido: abertura (sem brilho vermelho), login (botão branco sumia no cartão claro; polvo e vermelho), ícone de toque no iPhone, Admin cortado em 390 px (`admin.css:146`) e vermelho do Admin.
- Testes: `node --test` 1329, 1324 ok, 0 falhas, 5 pulados. Sem commit, push ou deploy.
- Pendências: `docs/mono-bots/design.md`.

## Telegram: cards, abas, Dados e Financeiro (02/12) - feito
- Cards com ícones no topo (pausar/ativar, excluir, editar, pasta=fluxo), selo Online/Offline, foto redonda central. Abas em uma linha (grade 3x2 no celular) + aba Financeiro.
- Novo public/js/telegram-dados-view.mjs (GET /api/telegram/dados): carregando, erro, 404 "Dados indisponíveis", vazio; gráfico SVG próprio com tabela alternativa. CSS no fim de telegram-painel.css.
- Testes: node --test 1703, 1693 ok, 4 falhas (CSS neutro: falta rodar o gerador; 2 integration-removal; vercel-peso), 6 pulados. Prévia foxpriv, dark, monobots e 390 px (iframe). Sem commit.
- Pendente: subir versão/?v= e rodar o gerador; testar em celular real; Bolso conferir toque.

## Redirecionador da Hydra Priv (05/12) - feito
- Painel: aba "Redirecionador" (`bio-redirect-view.mjs`, `bio-redirect.css`). Público: `/r/<página>/<link>` (`lib/bio-redirect.mjs`, `redir-public.mjs`, `redir-idiomas.mjs`).
- 3 idiomas (en, es "Europa", pt), bandeiras em SVG, textos editáveis por link, botão manual sempre visível.
- Cliques sem tabela nova: `estudio_plataforma_config` (migração 020). Sem ela o link funciona e o painel mostra "contagem indisponível".
- Bolso: conferido em 360 px sem estouro; `.priv-abas` quebra "Minha página" em duas linhas.

### Redesenho (adendos 2 a 4)
- Página: verificação automática (sem caixinha), anel com contagem e check verde, foto com aro e selo 18+, cor de destaque livre. HTML/CSS único em `redir-pagina.mjs`, usado também pela prévia do painel (iframe sem scripts).
- Painel: blocos à esquerda e celular com prévia ao vivo à direita; até 980 px vira botão "Ver prévia". Em iframe com sandbox o autoplay é bloqueado: o painel chama `play()`.
- Vídeo de fundo minúsculo (`redir-video.mjs`): 160 px, sem áudio, até 4,5 s, máx. 400 KB; com "ofuscar" o desfoque é gravado no arquivo. Servido em `/r/_m/` com nome por hash e cache de 1 ano.
- Endereço curto vem do nome, nunca do destino; Telegram Web (`#@usuario`) vira `t.me/usuario`.
- Bolso: conferido em 390 px (página, formulário e prévia) sem estouro; revisar toque em aparelho real.

## Push no celular: views e rodadas (05/12) - feito
- Marcos de views sem cron: o painel chama `POST /api/dashboard/marcos` (`push-marcos.mjs`), no máximo 1 vez a cada 5 min por dono. Total do dia agora soma todas as contas.
- Um push por rodada de campanha (campanha + hora), em `lib/push-dono.mjs`: sai quando todas postam, ou 10 min depois com atrasadas/erros (70 min se alguma conta não foi conferida).
- Títulos com ✅ ⚠️ 🔥 📈 a pedido do dono (só no texto do push; a interface segue sem emoji).
- Com o app fechado, views ainda dependem de cron. Bolso: conferir o corte do título em Android e iPhone.

- Relógio de views: `GET /api/cron/views`, agendado por `supabase/migracao-028-views-push-cron.sql` (minutos 15 e 45; rodar uma vez depois do deploy). Só regrava conta com aviso, dia ou vídeo novo; pula conta publicando; dono sem aparelho é olhado 1x/dia.

## Dashboard: erro com @, forçar por conta e repor horário (05/12)
- Avisos de forçar/parar mostram o @ (`errosPorConta`). Botão "Forçar só esta conta" no cartão atrasado.
- Chave "Repor horário perdido com outro post" (desligada por padrão): `lib/campaign-repor.mjs`. Só repõe após olhar o perfil; 1 por vez, 30 min entre reposições, máx. 8/dia; para se a reposição falhar.
- Bolso: conferir os dois botões nos cartões em 390 px.

## Ranking geral: troféu dourado no canto (05/12)
- `public/js/ranking-flutuante.mjs` + `public/css/ranking-flutuante.css`: mono bot dourado, abre painel com Dia e Mês; engrenagem muda nome, foto e "Aparecer no ranking".
- Dados: `lib/ranking-geral.mjs`; views vêm da soma diária do motor de avisos (`ranking-views/<dono>`), cache de 5 min. Mês acumula a partir da publicação.
- Quem já tinha desligado o ranking de faturamento fica de fora até ligar na engrenagem. Nunca sai e-mail, @ nem id.
- Bolso: conferir posição do botão sobre a barra inferior no celular.

## Reposição: um post por vez (05/12)
- Regra do dono: último horário sem post -> sai UM outro conteúdo; nunca vários de uma vez. Forçar manda só o atrasado mais recente; os antigos ficam "pronto" em Posts.
- Painel aberto pede a reposição sozinho (chave ligada, no máx. a cada 30 min por conta).
- Conta desconectada: avisos mostram o @ e dizem para reconectar; Zernio só aparece em integração Zernio.

## Ranking em vidro prisma com pódio (05/12)
- Vidro com blur + borda prisma + reflexo; alternativa opaca sem backdrop-filter. Troféu ouro, medalhas prata/bronze em SVG; 4º+ em chip.
- Cores do prisma fora da faixa que o gerador do Mono Bots acinzenta.
