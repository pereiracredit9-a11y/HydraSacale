# TikTok e YouTube pelo Zernio

Implementação de 11/11/2026, no projeto SEUESTUDIO.

## O que foi preparado

- Integrações Zernio com botões de conexão para Instagram, TikTok e YouTube, inclusive quando o token ainda não tem uma conta ativa.
- Autorização OAuth pelo provedor, retorno para o Estúdio, atualização das contas e seleção da rede recém-conectada. Cada integração e seus dados continuam separados por usuário e conta.
- Publicação imediata ou agendamento de vídeos YouTube, incluindo Shorts (a classificação é feita pelo YouTube), título por arquivo, descrição até 5.000 caracteres, visibilidade, indicação de conteúdo infantil, categoria, tags e declaração de mídia sintética. Miniatura do vídeo no formato do provedor quando houver capa; validação de até 2 MB.
- Campos de YouTube também no editor de posts, com prévia própria e persistência no agendador.
- TikTok: consulta às permissões atuais do criador, privacidade selecionada explicitamente, escolhas de comentários/duetos/costura, revisão da mídia e consentimento sem marcação automática. Limites de duração e interações respeitam as informações da conta. Erro na consulta não assume publicação pública.
- TikTok: vídeo único ou fotos, descrição própria de fotos, divulgação comercial quando permitida e entrega ao Creator Inbox como rascunho.
- Feed, métricas, comentários e saúde de conexão aceitam YouTube. As consultas de métricas seguem a rede da conta ativa; detalhes exclusivos de Instagram não são consultados para canais YouTube/TikTok. YouTube não recebe funções de DM.

## Como ativar suas redes

1. Abra Ajustes → Integrações Zernio.
2. Na integração do token desejado, clique Conectar TikTok ou Conectar YouTube.
3. Entre na conta correta e conceda as permissões no TikTok/Google. Para YouTube, escolha a identidade proprietária do canal (pessoal ou Brand Account).
4. Ao retornar ao Estúdio, as contas são atualizadas. Também é possível clicar Atualizar contas.
5. Selecione a conta no topo e abra Nova publicação. Revise os campos da rede, a mídia e o horário antes de confirmar.

O aplicativo aceita arquivos de até 400 MB no compositor. O YouTube exige somente um vídeo por publicação; os limites adicionais de duração dependem da verificação do canal e do provedor. Ao publicar em várias redes, vale o menor limite de legenda indicado pelo Estúdio.

## Validação e limites da verificação

- 34 testes focados passaram, cobrindo credenciais de sessão, isolamento, conexão sem conta ativa, montagem do payload de YouTube, consentimentos e privacidade de TikTok, formulário, persistência de descrição longa na API e compatibilidade com as funções anteriores.
- Suíte completa executada antes dos dois últimos testes: 178 testes, 175 passaram. As três falhas são as já registradas em notificações e captura de carrossel pelo Chrome/GPU; seus módulos não foram alterados nesta mudança.
- Na sessão de produção conferida durante a implementação, a integração somosvynta tinha apenas Instagram conectado. Não havia uma conta TikTok nem um canal YouTube autorizados para fazer publicação real.
- Nenhum vídeo foi publicado ou agendado em uma rede real durante os testes. O titular precisa concluir a autorização OAuth para ativar cada rede; sem isso, não afirmar que os canais estão conectados nem que uma publicação real foi validada.

## Fontes oficiais utilizadas

- https://docs.zernio.com/platforms/youtube
- https://docs.zernio.com/platforms/youtube/posts
- https://docs.zernio.com/platforms/tiktok
- https://docs.zernio.com/platforms/tiktok/posts
