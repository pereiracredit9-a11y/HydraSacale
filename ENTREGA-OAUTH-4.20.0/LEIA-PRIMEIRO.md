# Publicação do Instagram Login — 4.20.0

Os arquivos desta pasta estão prontos para publicar. Esta revisão não foi publicada remotamente pelo agente nem validada com uma autorização real.

## Vercel

Faça commit e push no repositório Seu Estúdio. Aguarde o deployment de produção terminar. O commit não publica as funções do Supabase.

## Supabase — projeto escalehot

Projeto: `jholpqvnsobwghsbhwrt`. Em cada função, abra **Code > index.ts**, substitua todo o conteúdo pelo arquivo correspondente e clique em **Deploy updates**.

| Função aberta no Supabase | Arquivo para copiar |
| --- | --- |
| `meta-oauth-callback` | `01-SOMENTE-META-OAUTH-CALLBACK.txt` |
| `instagram-refresh` | `02-SOMENTE-INSTAGRAM-REFRESH.txt` |

Confira a primeira linha do arquivo antes de colar: ela informa a função de destino. Reabra os arquivos para evitar copiar uma versão antiga que ficou no Bloco de notas. Os pacotes não contêm credenciais. Preserve as configurações de secrets, autenticação e agendamento existentes.

## Teste final

1. Depois dos dois deployments, recarregue o Seu Estúdio.
2. Entre na sua conta e clique em **Conectar Instagram**, iniciando uma autorização nova.
3. Confira se a conta aparece conectada com o @ correto e permanece após recarregar a página.
4. Se falhar, abra **meta-oauth-callback > Logs** e consulte a linha `[instagram-oauth]` da mesma tentativa. A divergência de IDs agora tem o código `PROFILE_ID_MISMATCH`.

## Validação realizada

- Suíte completa: 719 testes, 714 aprovados, 4 ignorados e 1 falha no renderizador de carrossel, pois o processo GPU do Chrome não funciona neste ambiente.
- O pacote real entregue ao editor do Supabase foi executado com APIs e banco simulados: troca de código, token longo, IDs exatos, perfil envelopado, armazenamento cifrado, vínculo ao usuário e bloqueio de replay.
- Também verificados: identidade incompatível recusada, permissões, isolamento, renovação, desconexão, download do Companion e versões.
- Hashes SHA-256 dos dois arquivos em `SHA256.json`; nenhum valor de credencial local foi encontrado neles.
- Os testes simulados não comprovam funcionamento na Meta real. A checagem remota pelo shell retornou `EACCES`; o acesso aos endpoints pela ferramenta web também não foi possível. O teste final acima permanece pendente.

Log completo local: `C:/Users/devzxx/Documents/Codex/video-analysis/oauth-full-review-final.log`.
