## Companion 4.158.0 — Carregar mídias do funil Telegram

- Novo botão Carregar todas as mídias: percorre o histórico, aciona controles locais de mídia e tenta iniciar vídeos e áudios sem som. Restaura players e rolagem; permite interromper e repetir pendências. Não aciona respostas do bot.
- Play, metadados e mudanças de src passam a disparar coleta também com gravação desligada. Arquivos incompletos, HTML, playlists, erros e bloqueio de autoplay ficam pendentes, com motivo por mensagem; ZIP completo permanece bloqueado. Limites de 150 MB por arquivo e 600 MB por captura.
- Interface reorganizada em captura e revisão/download, com botões compactos e lista de pendências.
- Validado com testes locais simulados. Homologação com Telegram Web real e revisão visual pendentes; a marcação do player pode variar entre Web A/K e mídia indisponível continua exigindo conferência. Sem commit, push ou deploy.

# Seu Estúdio

Aplicação web para publicações, conversas e automações do Instagram e TikTok via Zernio, com login Supabase, várias integrações por usuário e PWA.

## Abrir no computador

Instale Node.js 20 ou superior, execute `npm ci` (no PowerShell, `npm.cmd ci`) e copie `.env.example` para `.env.local`, preenchendo suas próprias variáveis. Abra `Abrir Estudio.cmd` e acesse a URL indicada no navegador. Reinicie o servidor depois de atualizar os arquivos JavaScript do backend.

Em Ajustes, adicione cada token Zernio com um nome. O seletor no topo troca a conta gerenciada. Tokens ficam cifrados no servidor; arquivos locais de contas não entram no repositório.

## GitHub Desktop e Vercel

Esta pasta `SEUESTUDIO` é a fonte oficial das alterações. No GitHub Desktop, selecione o repositório desta pasta antes de fazer commit/push. Não use outra cópia do projeto para publicar estas correções. Credenciais, conteúdo pessoal e dependências instaladas ficam fora do Git conforme `.gitignore`.

Importe o repositório na Vercel com preset **Other**, raiz na pasta que contém `package.json` e sem comando de build personalizado. O `vercel.json` já define arquivos públicos, função Node, mídia autenticada e cron diário. Configure as variáveis listadas em `.env.example` no painel da Vercel. `service_role`, chaves de criptografia e segredos nunca recebem prefixo `NEXT_PUBLIC`.

No Supabase utilizado pelo login, aplique `supabase/schema.sql` e as migrações necessárias ao seu projeto. Para várias integrações, use especificamente `supabase/migracao-004-integracoes.sql`. No projeto conectado durante esta revisão, essa migração foi aplicada e as três tabelas tiveram RLS conferido. Em um projeto diferente, aplique-a novamente. Preserve a chave de criptografia para conseguir abrir os tokens salvos.

Configure Site URL e Redirect URLs do Supabase Auth para o domínio HTTPS publicado. Se usar a autorização Instagram direta, siga também `docs/instagram-oauth-implantacao.md`. Depois do deploy, entre no Estúdio e adicione seus tokens em Ajustes; eles não são transportados no GitHub.

### Se a Vercel abrir sem login

Publique as alterações desta pasta `SEUESTUDIO`. Em Vercel > Project > Settings > Environment Variables, cadastre no ambiente Production `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `ESTUDIO_SUPABASE_SERVICE_ROLE_KEY` e `ZERNIO_TOKEN_ENCRYPTION_KEY` (32 caracteres ou mais). O projeto também aceita os nomes automáticos `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`. O URL e a publishable key vêm do projeto Supabase; a secret/service role e a chave de criptografia são segredos e ficam somente no servidor. Preserve a chave de criptografia entre deploys. Cadastre também `SITE_URL` com o domínio HTTPS publicado e `CRON_SECRET` para habilitar o cron protegido; use `.env.example` como lista completa.

No Supabase, aplique `schema.sql`, `migracao-002-eventos-auth.sql` e `migracao-004-integracoes.sql` no SQL Editor. Em Authentication > URL Configuration, defina Site URL como `https://seuestudio.vercel.app` e inclua essa URL em Redirect URLs. Faça commit/push no GitHub Desktop e um novo deploy na Vercel; variáveis novas só entram em deploys posteriores. Quando `/api/auth/estado` mostrar `supabase: true` e `logado: false`, a tela de login deve aparecer. Na primeira visita, use **Criar agora** para registrar seu usuário; confirme o email se o Supabase solicitar.

### Se o login funcionar, mas Posts, Conversas ou Ajustes não carregarem

Confira `/api/estado` e `/api/integracoes` na sessão autenticada. Se responderem 503, confira os logs do Supabase e da Vercel. `Invalid API key` significa que a credencial administrativa foi recusada; reenviar somente os arquivos do GitHub não corrige esse valor.

Em Production, a variável `ESTUDIO_SUPABASE_SERVICE_ROLE_KEY` deve conter uma secret key ou service_role válida do mesmo projeto escolhido por `NEXT_PUBLIC_SUPABASE_URL` (ou `SUPABASE_URL` quando o nome explícito não existir). Uma variável explícita inválida prevalece sobre o fallback `SUPABASE_SECRET_KEY`: corrija o valor explícito. Não use a publishable/anon key no lugar da chave administrativa. Salve o ajuste e faça um novo deploy. Não publique os valores no GitHub ou no chat.

Login, OAuth e integrações agora priorizam a mesma URL. Quando o carregamento inicial falha, as abas apresentam a falha na seção correta e permitem tentar novamente, sem conservar o conteúdo da aba anterior. O diagnóstico desta revisão está em `docs/diagnostico-vercel.md`.

## PWA e notificações

Abra o endereço HTTPS no celular e use **Instalar aplicativo** em Ajustes ou o menu do navegador. No iPhone, use Safari > Compartilhar > Adicionar à Tela de Início. Ative os avisos separadamente para cada conta desejada.

As notificações comparam novas consultas com uma linha de base, adaptam os marcos ao número de seguidores e evitam avisar conquistas antigas. No computador, a verificação ocorre a cada dois minutos com o servidor ativo. Com a página aberta, a sincronização também verifica novidades. Na Vercel, o cron incluído é diário às 12h UTC, para manter compatibilidade com Hobby. Para avisos frequentes com o aplicativo fechado, configure um agendador compatível com seu plano para chamar `GET /api/cron` com `Authorization: Bearer CRON_SECRET` a cada 2–5 minutos. A configuração diária não equivale a notificações em tempo real.

## Validação e entrega

Execute `npm test` ou `npm.cmd test`. Consulte `RELATORIO-ENTREGA.md` para os recursos entregues, as verificações realizadas e os pontos que precisam de confirmação no ambiente publicado.


## Companion 4.151.0 — seus códigos

No ícone do Companion, abra **Central de códigos do Instagram**. Mantenha a central e suas caixas Gmail/Outlook abertas neste perfil do Chrome, com permissão concedida. A central mostra os códigos identificados nas mensagens carregadas, o e-mail de origem, o tempo e o botão Copiar. Se não aparecer, abra a mensagem e expanda o remetente. O histórico fica só na aba; fechar apaga. A identificação do Outlook ganhou suporte a novos botões de conta. Validação automatizada; sem leitura real de caixas ou deploy.


## Companion 4.152.0

Corrige a confirmação do cadastro quando o DOM ainda não respondeu após o login e mantém o auxiliar no quadro principal após navegações. Identificação Outlook consulta também as contas que a Microsoft expõe no seletor oficial, sem trocar o login da caixa aberta. Contas lembradas podem exigir login. Atualize extensão, auxiliar e painel juntos; o pacote local não publica o painel de produção.


## Companion 4.153.0

Foto de perfil convertida diretamente dos bytes selecionados, sem fetch no Instagram. Falhas ordinárias depois do cadastro não descartam as demais etapas. A extensão acompanha a fila local por alarme com licença ativa, reduzindo a dependência da aba do painel. Pausa por conexão ausente é distinguida da pausa manual. Validação automatizada; sem deploy ou teste em conta real.


## Companion 4.154.0

Foto de perfil limitada ao campo acionado por Alterar foto em Editar perfil. O uploader global de publicação não é usado e um compositor de post aberto interrompe a etapa. Troca confirmada pelo avatar da sessão; resultado incerto não provoca reenvio automático. Confirmação profissional reconhece também Continuar em link/texto no modal, inclusive após retomar. Testes automatizados, sem publicação ou alteração real de perfil. Atualize extensão, auxiliar e painel juntos.


### Maturador 4.155.0
Novo espaço Contas → Perfil → Revisão: escolha perfis conectados no Chrome, puxe uma referência de identidade e importe pastas/ZIPs com legendas. Identidade é aplicada em sequência pela extensão; conteúdo usa as conexões de publicação existentes. Criação e rotinas anteriores ficam em Preparação avançada. Pacotes locais atualizados; sem deploy automático.


## Companion 4.156.0 — Estúdio de bots Telegram

Bots, Fluxos e Grupos com visual padronizado; o editor abre em Fluxo completo, com mídias reais, mensagens, pausas, botões e destinos. Mudar variações cria uma cópia editável sem ativar bots. Base de três planos gera Pix por escolha, mantém a jornada bloqueada até pagamento confirmado e aplica downsell por porcentagem após espera configurável. Confirmações dos três planos convergem para a mesma entrega.

Na extensão: grave enquanto percorre o bot para preservar escolhas e tempos; Capturar histórico recupera mensagens carregáveis da conversa. Ver fluxo e mídias abre prévia local; o ZIP inclui visualizar-fluxo.html e arquivos originais disponíveis. Arquivos parciais ou ausentes bloqueiam o download completo. Caminhos não visitados e mensagens sem horário precisam de revisão. Pacotes históricos preservados.

Nome e foto de perfil do bot escolhido podem ser aplicados pela Bot API oficial. O username principal de um bot existente não pode ser renomeado: crie outro bot no BotFather para usar outro @ e conecte-o ao fluxo. Não é necessário enviar a foto como mensagem para atualizar o perfil. Implementação local, sem deploy automático.


## Companion 4.157.0 — Acervo no Perfil do Maturador

A etapa Perfil aceita pasta/ZIP do Tracker e mostra foto, nome, bio e prévias reais dos posts sem trocar de seção. A mesma seleção pode fornecer identidade e conteúdo. Usar fotos do feed como perfil distribui imagens na ordem das contas; em acervo só de Reels, pode usar quadros dos vídeos. A revisão mostra o avatar de cada destino.

Publicação em rodadas: todos os arquivos são preparados antes do primeiro envio; post 1 para todas as contas, depois post 2 e seguintes nos horários solicitados pelo intervalo por conta (padrão de 3 minutos). Datas são reconferidas após upload, importações anteriores são verificadas para evitar duplicação e respostas incertas interrompem a fila. Publicações reais dependem da integração e da confirmação do provedor. Pacotes locais; sem deploy automático.
