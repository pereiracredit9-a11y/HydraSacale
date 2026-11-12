# Edição local e acesso de teste — 11/11/2026

## Entregue no Supabase / produção atual

- Conta lucasximenes177@gmail.com criada no Supabase jholpqvnsobwghsbhwrt, UUID 3a461ef9-435f-44b4-9fc6-6cc38543ed6d.
- Nome Lucas, plano pro e assinatura_status trial conferidos por consulta ao banco; nome também retornado pela sessão real do site. Confirmação de email verificada no painel. Login testado em https://seuestudio.vercel.app: POST /api/auth/entrar retornou 200, ok:true; estado, integrações e estado do app retornaram 200 na sessão do Lucas.
- Bucket videos-editados criado privado, limite 50 MB, tipos video/mp4, video/quicktime e video/webm. Nenhuma política pública adicionada.

## Implementação local

- Login: opção Manter conectado. Cookies HttpOnly/SameSite com Secure em HTTPS; refresh token separado; renovação com cliente isolado por requisição; logout limpa ambos e revoga a sessão identificada pelo JWT.
- Boas-vindas por usuário/dispositivo com aviso da fase de testes e nome do perfil. Aparece mesmo antes de carregar integrações.
- Ajustes: kit ZIP individual com vínculo limitado à biblioteca por 30 dias, BAT, MCP stdio, configuração local de Claude/Codex, skill/referências e ferramentas de vídeo existentes.
- O BAT prepara editar/editados, instala dependências Node e acompanha entregas prontas. FFmpeg/FFprobe, Python/transcrição e Chrome/Edge continuam requisitos locais e são conferidos pela receita ferramentas/video/ferramentas.mjs.
- MCP: listar_brutos, ler_skill_edicao, executar_receita, enviar_editado, listar_editados. Agentes editam localmente; não há edição automática no servidor.
- Upload direto por URL assinada ao Storage, sem atravessar o limite de corpo da Vercel. Brutos permanecem locais. Biblioteca privada por prefixo de usuário, URLs de leitura de uma hora, paginação e atualização de 15 segundos.
- Cada arquivo é marcado como enviado somente após resposta de sucesso; acompanhamento tenta novamente em caso de falha. Entregas: editados/* e conteudo/*/video.mp4.

## Validação

- 19 testes focados passaram (auth, biblioteca/kit/MCP, configuração cloud e navegação).
- ZIP gerado, extraído e configuração local executada com vínculo fictício; servidor MCP testado por processo stdio real. Configuração dos dois clientes e tentativa de reenvio após falha também verificadas, com transporte simulado e diário de entrega real.
- Suíte completa: 168 testes, 165 passaram. Falhas: captura de carrossel pelo Chrome/GPU e dois casos de notificações em tests/integrations-push-dm.test.mjs. Código de notificações não foi alterado nesta tarefa.
- Não houve renderização de um vídeo real nem upload real pelo novo endpoint: dependem do deploy e da configuração administrativa válida nesse ambiente.

## Pendente para finalizar

- Publicar o código local e verificar o novo deploy da Vercel.
- Portal GitHub do repositório está sem autenticação (404 com Sign in). Solicitada entrada do usuário; nenhuma credencial solicitada pelo chat.
- Após deploy, testar download do ZIP na sessão do Lucas, envio real de um vídeo de teste e reprodução na biblioteca; conferir popup e persistência/renovação da sessão no site publicado.

Não declarar a nova integração publicada ou operacional antes dessas verificações.
