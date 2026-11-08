# Diagnóstico da publicação na Vercel

Revisão de 07/11/2026 (America/Sao_Paulo).

## Origem oficial

`C:\Users\devzxx\Documents\CLAUDE CODE\estudio-de-conteudo02\SEUESTUDIO`

Prévia local: `http://127.0.0.1:4750/#semana`, portal `SEUESTUDIO atualizado` no Maestri.
Publicação investigada: `https://seuestudio.vercel.app/`.
Repositório confirmado por `.git/config`: `https://github.com/userclei/SEUESTUDIO.git`, branch `main`.

## Evidências coletadas antes da correção

- SHA-256 do `public/js/app.mjs`, normalizado para LF, idêntico localmente e na publicação: `3266f8ddb11acc34450bd58349799ff010c0772ee46ea80aafc4b47298caa6ad`. Isso confirma igualdade desse arquivo, sem afirmar igualdade de todos os arquivos ou variáveis.
- Na sessão autenticada da publicação, `/api/auth/estado` retorna 200; `/api/supabase` retorna 200 com ping conectado.
- `/api/estado` e `/api/integracoes` retornam 503 com erro genérico de armazenamento.
- Console da publicação: acesso a `demo` e `contas` de estado nulo ao trocar abas. A aba selecionada mudava antes da falha de renderização, conservando a tela anterior.
- Supabase do Estúdio: tabelas `estudio_integracoes` e `estudio_contextos` existentes, colunas compatíveis, permissões administrativas de leitura e uso do schema verificadas. O usuário autenticado do site existe nesse banco.
- Atualização do cache PostgREST executada, sem resolver o 503.
- Logs do Supabase: chamada de `node` a `/rest/v1/estudio_integracoes` retorna **401**, com mensagem **Invalid API key**. O bloqueio observado é a credencial administrativa recusada, não uma conclusão de migração ausente.
- Nenhuma credencial foi copiada para este documento.

## Alterações nesta revisão

- Frontend trata o estado inicial indisponível antes de renderizar componentes dependentes dele.
- Cada aba mostra seu próprio título e a falha, sem conservar a tela anterior.
- Botão Tentar novamente refaz a consulta e recupera a interface após o restabelecimento do serviço.
- Navegação sem estado não inicia a consulta do feed.
- Integrações passam a priorizar `NEXT_PUBLIC_SUPABASE_URL`, da mesma forma que login e OAuth. A diferença anterior podia selecionar outro projeto quando as duas variáveis existiam.
- Erros de credencial, permissão e tabelas ausentes têm mensagens distintas, sem incluir o erro bruto ou valores secretos.
- README passa a orientar publicação da pasta oficial `SEUESTUDIO` e descreve a configuração necessária.

## Validação

- 22 testes focados passaram, incluindo 5 testes novos de navegação/recuperação e configuração da nuvem.
- Suíte completa: 132 testes, 131 passaram. Única falha: captura de carrossel formato Story pelo Chrome headless/GPU, já registrada no histórico anterior. Não foi marcada como corrigida.
- Teste em portal com falha 503 simulada: navegação em Posts, Conversas e Ajustes sem exceções; recuperação pela ação Tentar novamente abre a interface real de Ajustes.
- Teste automatizado percorre as sete abas após falha de inicialização e verifica o título, seleção, mensagem escapada e ausência de novas consultas dependentes do estado.

## Pendências para concluir a produção

1. Conferir a variável administrativa no ambiente Production da Vercel. O portal `Configuração Vercel SEUESTUDIO` requer login do usuário; a sessão do site não autentica o painel da Vercel.
2. Corrigir `ESTUDIO_SUPABASE_SERVICE_ROLE_KEY`, se definida, ou o fallback utilizado, com uma credencial válida do mesmo projeto do login. Não publicar seus valores no GitHub. Preservar as chaves de criptografia existentes.
3. Usuário faz commit/push dos arquivos desta pasta; aguardar o deploy conectado ao GitHub. Alterações de variáveis também exigem novo deploy.
4. Validar novamente `/api/integracoes` e `/api/estado` em produção, depois as abas. Confirmar o novo código publicado.
5. Conectar as integrações na conta do site, se ainda não houver registros. Dados e tokens locais não são transferidos pelo GitHub.
6. Validar DMs, feed e métricas com a conta real. Não foram enviadas DMs, publicações ou agendamentos reais nesta revisão.

O ambiente publicado ainda não foi declarado operacional: continua dependente da correção da credencial e do novo deploy.

## Configuração da Vercel — revisão seguinte

- Acesso ao painel do projeto `seuestudio` confirmado.
- `SUPABASE_SECRET_KEY` substituída em **Production** por uma credencial administrativa existente, do mesmo projeto `jholpqvnsobwghsbhwrt`, com papel `service_role` e prazo válido. Nenhum valor secreto foi incluído no código ou neste documento.
- Antes de salvar, a credencial passou em uma consulta real de leitura à API `estudio_integracoes`: **HTTP 200**.
- A interface da Vercel confirmou **Updated Environment Variable successfully**.
- Login, sessão, ping do banco e presença/comprimento das configurações obrigatórias passaram no ambiente publicado. Isso não comprova o valor de todos os secrets nem substitui a validação funcional após o redeploy.
- A chave de criptografia existente foi preservada para não perder acesso a registros cifrados.
- Redeploy iniciado pela interface; a Vercel exigiu verificação de identidade por e-mail. Código solicitado para o usuário preencher diretamente na Vercel, sem enviá-lo no chat.
- Até a confirmação da identidade e a conclusão do deploy, a produção ainda pode usar a credencial antiga. Não foi declarada pronta.
- O fluxo opcional de Instagram Login direto segue com a configuração incompleta descrita em `instagram-oauth-implantacao.md`; não foi marcado como verificado e o callback de outro sistema não foi substituído.
