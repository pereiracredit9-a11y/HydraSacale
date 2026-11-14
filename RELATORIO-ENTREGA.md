# Relatório de entrega do Seu Estúdio

## Remoção de integrações — 08/11/2026

- Cada cartão em Ajustes tem **Remover integração**, com confirmação que identifica a integração e a chave mascarada.
- A remoção exclui a credencial salva e os dados privados associados no estúdio, validando o dono da sessão. Posts, mensagens e agendamentos já existentes no provedor permanecem.
- Ao remover a integração ativa, a interface limpa o contexto anterior e seleciona outra conta disponível; ao remover a última, limpa a seleção salva. Envios e salvamentos em andamento impedem a remoção.
- No modo local, a pasta privada da integração é removida com validação de caminho e a integração legada não é importada novamente. Na nuvem, os contextos vinculados são excluídos pela chave estrangeira da migração existente.
- 26 testes focados passaram, incluindo autorização, origem HTTP, isolamento entre usuários, falha de banco, cancelamento, troca da conta ativa e remoção da última integração. Modal conferido por DOM em largura de 390 px, sem transbordamento.
- Prévia oficial na porta 4750 reiniciada com a nova rota. Esta alteração permanece local até o commit/push do usuário; nenhuma integração real foi excluída durante a implementação.

Revisão de 7 de novembro de 2026. O código e o pacote para GitHub Desktop/Vercel foram preparados. O deploy público não foi executado. As configurações privadas devem ser preenchidas no ambiente de hospedagem; o pacote não leva tokens nem arquivos pessoais.

## Conversas

- Lista compacta: 80 px por conversa no desktop e 76 px no mobile, com avatar, nome e uma linha de prévia. A seleção mantém a mesma altura.
- A última mensagem é consultada quando a lista do Zernio não informa quem enviou. Mensagens próprias mostram **Você:** e não geram bolinha nem contador de nova mensagem, mesmo com um contador antigo do provedor.
- Estados Enviado, Entregue e Visualizado são apresentados quando confirmados pelo envio ou pelos dados recebidos. Sem confirmação de leitura, não aparece Visualizado.
- Histórico em ordem, paginação de mensagens anteriores, busca de conversas, links clicáveis e anexos de imagem, vídeo e áudio.
- Ações para reações, resposta a uma mensagem e gravação com prévia antes do envio. A gravação produz WAV mono de 16 kHz e termina em dois minutos para caber no envio serverless.
- A resposta citada usa texto com a citação, pois a integração consultada não documenta resposta nativa encadeada para Instagram. Reações e envio continuam sujeitos às permissões e à janela de mensagens da plataforma.
- Abas reorganizadas: DMs, Respostas automáticas, Comentários.

## Publicações e interface

- Nova publicação em tela inteira, com mídia, legenda e hashtags por arquivo; legenda/hashtags padrão e botões para repetir em todo o lote. Calendário próprio, intervalo entre posts e publicação imediata ou agendada.
- Validação de conta conectada e horário; resultados por arquivo e bloqueio de reenvio dos arquivos já enviados na mesma sessão.
- Upload direto ao armazenamento do Zernio para fotos e vídeos, evitando transportar arquivos grandes pelo corpo da função Vercel.
- Player com transmissão de mídia e suporte a Range/206. Fotos e carrosséis têm tratamento próprio e navegação entre slides. Comentários e respostas abrem pelo post.
- Posts e Feed foram unificados em Posts; a navegação duplicada foi retirada. O feed usa as publicações retornadas para a conta e a sincronização externa, com distinção entre métrica indisponível e zero.
- A lixeira aparece ao arrastar no desktop e ao segurar/arrastar no celular. Também aceita Delete no post focado. A remoção local pode ser restaurada; agendamentos são cancelados antes de ir para a lixeira.
- Os três itens locais chamados “Post de teste da publicação em massa” foram movidos para a lixeira. Arquivos preservados para recuperação. Não foram apagadas outras publicações no Instagram.
- Post ausente de uma listagem recente não é considerado automaticamente excluído: listagens podem ser parciais. O feed acompanha os dados retornados pelo provedor; a limpeza local automática exige uma indicação explícita de exclusão.
- Prévia do Story com formato vertical organizado; seções Sua marca e Grade de horários ocultadas. O sticker final de link depende do fluxo disponível no Instagram/Companion.
- Botões e barras receberam vidro por CSS. `expo-glass-effect` não foi instalado: sua implementação nativa não corresponde a este aplicativo web sem Expo. A interface usa backdrop-filter, com alternativa para redução de transparência.

## Marca, mobile e PWA

Marca atualizada em 13/11/2026: raposa laranja com bochechas creme e fundo azul-marinho, aplicada no topo, login, abertura animada, páginas públicas, ícones instaláveis e Story Companion. A animação respeita redução de movimento. Fonte vetorial compartilhada: `public/js/brand-logo.mjs`; ícones em `public/img/raposa.svg` e versões PNG de 180, 192, 512 e 1024 px. Os arquivos antigos do mascote foram removidos. Detalhes em `docs/identidade-visual-prompt.txt`.

Manifest, service worker, atalhos e página offline incluídos. A página offline não guarda mensagens nem conteúdo privado em cache. Notificações são ativadas pelo usuário por conta e dispositivo, com marcos proporcionais ao número de seguidores e uma consulta inicial que evita alertar conquistas antigas.

Com servidor local ativo, a verificação roda periodicamente. Na Vercel, o cron incluído é diário; notificações frequentes com o app fechado exigem um agendador mais frequente, conforme o plano. A função `/api/cron` exige CRON_SECRET. O simples fato de instalar o PWA não mantém um servidor ligado.

## Métricas e várias contas

Panorama com até cinco melhores e cinco vídeos de menor desempenho entre os vídeos recentes com visualizações disponíveis; seguidores, variação de seguidores, DMs não lidas e ranking de automações por cliques/envios. Os números de automações são acumulados; contagens parciais são sinalizadas. Seguidores atribuídos a cada automação permanecem indisponíveis quando a integração não oferece essa atribuição. Confirmações de “já sigo” não são contadas como novos seguidores.

É possível adicionar vários tokens Zernio, identificar cada integração e trocar de conta no seletor do topo. Posts, mensagens, automações, marca, rascunhos e notificações são separados por usuário, integração e conta. Atualizar contas não amplia silenciosamente a seleção para outros perfis. Painéis agregados por perfil são evitados quando podem misturar contas da mesma rede.

Tokens e snapshots são cifrados com AES-256-GCM no servidor. A chave service_role não é enviada ao navegador. O armazenamento cloud usa revisão para recusar sobrescritas de outra sessão. A migração `supabase/migracao-004-integracoes.sql` foi aplicada no Supabase conectado; a consulta ao catálogo confirmou as três tabelas com RLS ativo.

## Verificações

- Suíte: **126 testes, 125 aprovados, uma falha de ambiente**. O teste existente “carrossel formato story: 1080x1920 e um post por slide” falhou porque o Chrome headless encerrou com erro de GPU/acesso neste computador. A geração de carrossel por captura Chrome precisa ser revalidada fora dessa restrição.
- Testes cobrem ID correto de conta, prévias próprias/recebidas, leitura confirmada, isolamento de tokens e conteúdo, reidratação cloud, conflito de revisão, áudio WAV, upload/publicação, Range/206 e ausência de repetição automática de POST.
- Web Push: cifragem foi decifrada pelo destinatário simulado e assinatura VAPID verificada. Não foi realizado envio push real a um celular.
- DOM/layout conferidos em 390 × 844 e 1440 × 900, sem rolagem horizontal indevida. Chat mobile com compositor dentro da tela; lista com altura uniforme. Nova publicação, calendário e controles de repetição conferidos no mobile.
- A captura de tela do portal não ficou disponível por janela sem renderização. A revisão de dimensões/interação utilizou o DOM; falta uma conferência visual final em aparelhos físicos.
- Não foram enviadas DMs reais, reações ou novas publicações para contatos/seguidores durante os testes. Esses fluxos precisam de uma validação controlada após reiniciar/publicar, com permissão válida da conta.

## Para colocar esta versão no ar

1. No computador, reinicie o servidor por `Abrir Estudio.cmd` e atualize a página. O processo que já estava em 4747 não foi substituído por um processo sem acesso à rede.
2. Use a pasta limpa de entrega no GitHub Desktop, seguindo o README. Dependências são reinstaladas com `npm ci`; não inclua `.env.local`, `dados`, `conteudo` ou `.lixeira` no repositório.
3. Na Vercel, configure as variáveis de `.env.example`, o domínio HTTPS e os redirects do Supabase Auth. Preserve a chave de criptografia entre deploys.
4. Entre pelo domínio publicado e cadastre os tokens em Ajustes. A entrega não transporta credenciais locais. Ative notificações nos dispositivos e contas desejados.
5. Confira uma foto, um carrossel, um vídeo, comentários, áudio e leitura com uma conta de teste. A confirmação de que todo o histórico da conta foi retornado depende das permissões e dos dados disponibilizados pelo Zernio/Meta.

## Referências técnicas

[Mensagens e comandos de inbox do Zernio](https://docs.zernio.com/cli/inbox), [sincronização externa](https://docs.zernio.com/analytics/sync-external-posts), [Expo Glass Effect](https://docs.expo.dev/versions/latest/sdk/glass-effect/), [limites da Vercel](https://vercel.com/docs/limits), [Web Push RFC 8291](https://www.rfc-editor.org/rfc/rfc8291), [VAPID RFC 8292](https://www.rfc-editor.org/rfc/rfc8292).

## Ajustes finais da revisão de interface — 07/11/2026

- O topo e Ajustes identificam a conexão ativa pelo nome da integração, rede e usuário; conexões legadas também exibem a conta atualmente conectada.
- O campo para dar nome à integração agora usa estilo escuro coerente com a tela, foco visível e exemplo ligado ao perfil Instagram.
- Ao abrir uma conversa, o histórico agora vai para a mensagem mais recente depois que os dados chegam. Se a pessoa rolar para cima, o carregamento não a puxa de volta; mídia que termina de carregar mantém o fim visível quando ela já estava acompanhando as mensagens novas.
- Horário e estado de entrega/leitura aparecem dentro do balão, em tipografia discreta. Respostas e reações continuam nas ações da mensagem.
- Para aplicar estas alterações no navegador local, reinicie `Abrir Estudio.cmd` e atualize a página; a instância antiga já aberta continua servindo o código anterior.

## Publicação Vercel e tela de login — 07/11/2026

A captura do domínio publicado mostra que as rotas da aplicação respondem, porém o cliente não recebe uma sessão. A rota protegida retorna “Entre na sua conta do Estúdio”, mas a inicialização anterior só mostrava login quando o Supabase estava detectado; com variáveis faltando, ela tentava abrir o app e acabava nessa tela genérica. A publicação agora mostra uma página explícita listando as variáveis Supabase e armazenamento/criptografia ausentes, antes de acessar conteúdo.

O login de produção requer `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, uma chave administrativa (`ESTUDIO_SUPABASE_SERVICE_ROLE_KEY` ou `SUPABASE_SECRET_KEY`) e `ZERNIO_TOKEN_ENCRYPTION_KEY` (mínimo 32 caracteres). `SITE_URL` deve apontar para o domínio publicado e `CRON_SECRET` protege a rota de cron. Após salvar variáveis na Vercel, é necessário um deploy novo. Consulte o passo a passo no README da entrega. Não tive acesso às configurações privadas do projeto Vercel para confirmar quais variáveis estão definidas lá.

## Correções solicitadas nas capturas — 07/11/2026

- Ajustes recebeu um cartão próprio para adicionar a integração. Nome e token têm campos escuros, legíveis e com foco visível; o formulário se adapta ao celular.
- O inbox interpreta o campo `direction` (`outgoing`/`incoming`) e variações booleanas do provedor. Uma última mensagem enviada pela conta zera o marcador de não lidas.
- A abertura de conversa reposiciona no fim após dois quadros de layout e depois do carregamento de mídia. Rolagem manual para mensagens antigas continua respeitada.
- Balões têm cantos e contraste distintos para mensagens enviadas e recebidas; horários compactos, alinhados e dentro do balão.
- Feed de publicações consulta até cinco páginas recentes (250 itens) e sincroniza posts externos a cada atualização. Fotos e carrosséis são inferidos também pela quantidade e pelo tipo das mídias; a capa usa a primeira mídia como alternativa. A disponibilidade de miniaturas e histórico depende do que a API do Instagram/Zernio retorna.
- Verificação focada após as alterações: **13 testes aprovados, zero falhas** (`tests/inbox-publication.test.mjs` e `tests/integrations-push-dm.test.mjs`). Inclui paginação, deduplicação de sincronização, foto, carrossel e remoção de marcador em conversa cuja última mensagem foi enviada pela conta.
- Para ver no navegador local, reinicie `Abrir Estudio.cmd` e atualize a página; uma instância já aberta continua servindo o código antigo.
