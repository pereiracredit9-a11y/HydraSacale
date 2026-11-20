# Continuidade para Claude — Instagram oficial / 4.21.0

Pedido do usuário em 19/11/2026: quando uma conta estiver conectada pela API oficial, usar essa API nas telas existentes de publicação, agenda, automações, comentários, conversas e métricas. Zernio permanece para as demais contas/redes. A conta real @costacleidson002 já apareceu conectada no cartão OAuth. O usuário pediu agora que Claude finalize. Não afirmar que a integração inteira já está funcionando em produção.

## Estado do checkout

Tudo está no checkout atual, sem commit/push/deploy desta alteração. Preservar alterações existentes. A versão anterior 4.20.0 pertence ao OAuth já corrigido; esta entrega sobe para 4.21.0 conforme AGENTS.md. Manifesto, bridge, identificadores, UI, testes, PWA v71 e aliases server/Vercel atualizados. ZIPs 4.21.0 gerados; históricos preservados. Não aumentar novamente só por continuar esta mesma entrega.

## Implementado

- `lib/instagram-provider.mjs`: adaptador oficial no contrato das telas atuais. Revalida dono, conexão, expiração e permissões antes de Graph. Token só no servidor. Publicação de foto, Reel, Story, carrossel, primeiro comentário, trial Reels, agendamento persistido no contexto criptografado; processamento retomável e reserva CAS antes de efeitos externos. Envio incerto não é repetido automaticamente.
- `lib/integration-manager.mjs`: sincroniza metadados de `instagram_connections` para o seletor da plataforma. Conexão oficial tem prioridade sobre Zernio do mesmo perfil, preservando contexto antigo quando possível. Conta isolada por usuário; sem fallback de publicação para Zernio.
- Adaptador cobre feed, comentários/moderação com verificação de propriedade, conversas e mensagens com destinatário validado, leitura local, reações, seguidores e insights. Métricas ausentes ficam indisponíveis, sem histórico inventado.
- Automações salvas no contexto oficial. Receptor HMAC em `lib/instagram-webhook.mjs`, deduplicação/reserva antes de DM, respostas privadas por comentário, Story/live e confirmação de seguir. Notificações de leads por webhook integradas.
- `server.mjs`: rotas públicas autenticadas por assinatura/segredo `/api/instagram/webhook` e `/api/instagram/cron`; restante das telas usa o mesmo contexto HTTP anterior. Injeção de dependências para testes HTTP isolados.
- UI do seletor, integrações, publicação e Story reconhece API oficial. Removido formulário de publicação oficial separado: usa telas existentes. Story com sticker de link é explicitamente indisponível pela API oficial.
- Storage privado `estudio-oficial-midia`, upload assinado e renovação de URLs de mídias agendadas. Fotos do navegador convertidas via canvas para JPEG, máx.1440x4096, fundo branco. Arquivos PNG/WebP locais podem ser convertidos com o FFmpeg do editor (`lib/instagram-media.mjs`, `FFMPEG_PATH` opcional); esse caminho precisa teste real onde o binário estiver acessível. Neste sandbox FFmpeg instalado não pode ser executado.
- `lib/instagram-publisher.mjs` agora preserva IDs numéricos longos pelo parser seguro, inclui trial_params e timeout configurável (10s por chamada no adaptador).
- Worker novo `supabase/functions/instagram-official-tick/index.ts`, `supabase/config.toml`, migração `010`: cron por minuto invocando fila oficial. Fonte pronta, NÃO aplicada no Supabase.

## Evidência de testes

- 25 testes focados passaram em `tests/instagram-provider.test.mjs`, `instagram-platform-routes.test.mjs`, `instagram-tick.test.mjs`, `instagram-publisher.test.mjs`. Incluem conta no seletor sem demo, isolamento, prioridade sobre Zernio, HTTP real com Graph simulado, publicação única, carrossel retomável, resposta perdida, fila reaberta, propriedade entre namespaces, webhook assinado/deduplicado e autenticação do worker.
- Suíte completa: 740 testes, 734 passaram, 2 falharam, 4 ignorados. Log `C:/Users/devzxx/Documents/Codex/video-analysis/official-release-tests.log`.
- Uma falha era alias novo do ZIP 4.21 não interceptado; CORRIGIDA em server.mjs/vercel.json após essa execução. Arquivo `tests/story-extension-download.test.mjs` foi reexecutado: 6/6 passaram. Log `official-download-final.log` no mesmo diretório.
- Falha restante conhecida anterior: Chrome/GPU ao renderizar `carrossel formato story: 1080x1920 e um post por slide`. Não atribuir à API oficial sem investigar; não foi corrigida.
- QA local usa fixture, NÃO conta real Meta: script `C:/Users/devzxx/Documents/Codex/video-analysis/qa-official-platform.mjs`, servidor `http://127.0.0.1:55489/painel`, portal Maestri `Instagram oficial — revisão`. Sidebar mostrou @perfil/API oficial sem demo; troca para segundo_perfil funcionou; ajustes e Story foram inspecionados. Story mobile390x844 mostrou campos e botão dentro da largura. Verificar ainda compositor, canvas real, console e demais telas. Não fechar portais sem pedido.

## Pendências que Claude deve concluir

1. Revisar comportamentos do adaptador frente às telas existentes. Conhecidos: `buttons` das automações ainda não vira template Meta (o link já vem no texto via corpoDirect); gate usa resposta textual JÁ SIGO em vez de botão; `typoTolerance` ainda não fuzzy; curvas históricas ainda indisponíveis de forma explícita. Implementar o que for necessário com documentação primária e testes, sem inventar sucesso. Validar status de entrega/leitura das automações se esses números forem exibidos.
2. Limitar duração total da execução de cron. Atualmente processa um job pendente e depois `estudio.sincronizar()` pode visitar vários itens; garantir orçamento Vercel60s. Alertas por webhook funcionam no código; coleta periódica/entrega no cron ainda precisa decisão e validação. Evitar publicar o mesmo item duas vezes.
3. Avaliar guardas quando serviço oficial estiver indisponível mas referência oficial persistir, em especial `remover`/`conectar` do manager. Não cair para Zernio.
4. Validar conversão PNG/WebP local com FFmpeg real, upload real de Storage/CORS e publicação através das telas existentes após deploy, com autorização do usuário para conteúdo real. Não confundir teste fixture com teste em produção.
5. Aplicar/revisar implantação no Supabase/Vercel e cadastro de webhook Meta. Aqui não havia Supabase CLI/token nem conectores Supabase/Vercel/GitHub. Shell/Node não acessam rede externa (EACCES). Uma sugestão de conexão Supabase foi exibida anteriormente, mas não confirmada. Não imprimir segredos de `.env.local`.
6. Worker exige `INSTAGRAM_REFRESH_SECRET` existente, `CRON_SECRET` igual ao Vercel, `SITE_URL=https://seuestudio.vercel.app`, URL e chave administrativa do mesmo Supabase. Migração010 usa Vault `escallehot_instagram_refresh_secret`; não alterar cron antigo de refresh nem outro sistema. Conferir nome real do projeto `jholpqvnsobwghsbhwrt` nos arquivos antes de deploy.
7. Meta callback de eventos novo: `https://seuestudio.vercel.app/api/instagram/webhook`, com `INSTAGRAM_WEBHOOK_VERIFY_TOKEN`. Assinatura usa `INSTAGRAM_WEBHOOK_APP_SECRET || IG_APP_SECRET`. Revisar callback existente do app antes de alterar: outro sistema depende de callback antigo e NÃO pode ser sobrescrito sem análise. `conectarEventos` preserva subscribed_fields existentes quando consegue lê-los.
8. Finalizar testes/QA, guia de implantação e pacote Edge se usuário precisar colar pelo dashboard. Não colar arquivo errado em `instagram-refresh`: esse incidente já ocorreu antes. Indicar claramente cada função de destino. Não fazer commit geral de trabalho alheio.

## Ferramentas

Node: `C:/Program Files/nodejs/node.exe`.
Git: `C:/Users/devzxx/AppData/Local/GitHubDesktop/app-3.6.11/resources/app/git/cmd/git.exe`.
Repo: `C:/Users/devzxx/Documents/CLAUDE CODE/estudio-de-conteudo02/SEUESTUDIO`.
Maestri: `maestri list` primeiro. Em falha de comando Maestri executar `maestri debug` antes de recuperar. No PowerShell, refs entre aspas e preferir JS em arquivo/escape seguro para evitar perda de aspas internas em evaluate.

O usuário quer ser avisado quando estiver concluído. Avisar somente com estado honesto, sem declarar produção validada antes de validar. Ao terminar, informar Codex via `maestri ask "Codex" "resultado e limitações"` e o usuário diretamente.

## Atualizacao Claude (19/11/2026)
- Cron: prazo de 35s em sincronizar (lib/estudio.mjs, server.mjs). Guardas 503 em conectar/remover sem servico oficial (integration-manager.mjs) + tests/instagram-official-guards.test.mjs.
- Suite completa: 741 testes, 737 ok, 0 falhas, 4 ignorados (fixtures, NAO producao).
- Ainda pendentes (sem acesso a rede/Supabase/Vercel/Meta aqui): itens 1 (buttons/typoTolerance/curvas), 4, 5, 6, 7, 8. Nada commitado/implantado.

## Atualizacao Claude 2 (19/11/2026)
- lib/instagram-provider.mjs: buttons -> template de botoes Meta (web_url, ate 3, texto <=640; link legado removido do texto); se a Meta recusar o formato (HTTP 400/422) reenvia so texto, falha de rede nunca reenvia. Gate agora usa botao postback (payload follow:<id>) com conferencia is_user_follow_business; texto "JA SIGO"/rotulo continua aceito. typoTolerance fuzzy (5+ letras: 1 erro, 9+: 2). Leitura real via messaging_seen -> dmsRead; entrega nao e informada pela API (fica indisponivel). followGateSent/Passed contados.
- Curvas: observar() (cron, max 1x/h) grava engajamento dos posts recentes e seguidores do dia; vidaDosPosts calcula so de observacoes reais (>=1 post com ponto ~6h e ponto >=48h); senao indisponivel.
- Docs primarias conferidas (developers.facebook.com, Instagram Login: button/generic template, quick replies, webhooks, user-profile). Titulo de botao <=20 nao esta na doc de button template (usado 20 por precaucao).
- Testes: tests/instagram-automation-meta.test.mjs (6). Suite: 747, 743 ok, 0 falhas, 4 ignorados. Fixtures, NAO producao.
- Deploy: Vercel CLI 65.12.1 instalado mas SEM login; sem .vercel; sem Supabase CLI; sem tokens SUPABASE_ACCESS_TOKEN/VERCEL_TOKEN/GH_TOKEN. Producao https://seuestudio.vercel.app/api/instagram/webhook responde 401 sem assinatura (ainda sem confirmar se a rota nova existe la).
