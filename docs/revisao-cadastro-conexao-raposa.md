# Cadastro, conexão e raposa — 13/11/2026

## Comportamento

- Cadastro bem-sucedido retorna ao formulário de login, remove `cadastro=1` da URL e aguarda a entrada com email e senha. Não marca uma sessão autenticada antes do login.
- Supabase `jholpqvnsobwghsbhwrt`: `Confirm email` desativado, salvo e conferido após recarregar o painel. Novos cadastros continuam permitidos. Usuários antigos não foram alterados.
- Sem conta social ativa, o início e o menu lateral mostram “Conta desconectada” e “Conectar”, com destino a Ajustes. Contas de demonstração não aparecem como conexões reais. Conexões reais existentes continuam disponíveis.
- Ajustes inclui o guia: abrir Zernio, criar conta, conectar Instagram/TikTok/YouTube, criar/copiar API Key com permissão de leitura e escrita, colar token e conectar a integração no Estúdio.
- Raposa aplicada à animação do login e splash, páginas públicas, menu, favicons, ícones PWA e Story Companion. Mesma geometria vetorial em `public/js/brand-logo.mjs` e nos SVGs/PNGs. Ícones antigos removidos, caches versionados e ZIPs da extensão regenerados.

## Validação

- 31 testes focados passaram: cadastro/onboarding, autenticação, remoção de integrações, navegação sem estado e download/pacote do Companion.
- Verificações de sintaxe de app, login, marca, sidebar e service worker passaram; `git diff --check` sem problemas.
- Prévia isolada com APIs simuladas em `http://127.0.0.1:57841/painel`: cadastro retornou ao login com mensagem de sucesso; login abriu início sem conta; Conectar abriu Ajustes com links da Zernio e campo de token. Não foram criados usuários reais nem conectadas redes nesta validação.
- DOM conferido em 1900×1191 e 390×844. Guia e token sem transbordamento horizontal no celular. Captura de tela do portal indisponível por timeout; PNG final da raposa inspecionado diretamente.

## Publicação pendente

As alterações de código e imagens estão na pasta local SEUESTUDIO e ainda precisam ser enviadas ao GitHub e publicadas pela Vercel. A consulta `git ls-remote origin refs/heads/main` falhou por impossibilidade de conexão a github.com:443 neste terminal. Nenhum deploy desta revisão foi feito. A configuração de confirmação por email do Supabase já foi salva independentemente do deploy.

O arquivo `tests/story-transport.test.mjs` já estava modificado antes desta revisão e foi preservado.

## Refinamento da marca e Ajustes

A pedido do usu?rio, a raposa recebeu geometria angular, olhar firme e planos em cobre e dourado. ?cones e pacotes foram regenerados. A se??o Sua marca, seu atalho e o texto de personaliza??o de nome/cor/logo foram retirados da tela de Ajustes, mantendo os dados j? salvos. Verifica??o de sintaxe e 13 testes focados passaram.

## Sidebar e prévia do Companion

Sidebar redesenhada com logo transparente maior e centralizada, sem nome/subtítulo visíveis. Navegação com estados de foco, hover e seleção, dicas no modo compacto e logo com atalho para o início. Layout adaptado para celular, mantendo navegação por teclado e redução de movimento.

Prévia do Story no Instagram reorganizada em duas colunas: imagem, status, conta, destino e texto do botão. Informações e botão alinhados; aviso flutuante redundante removido durante a revisão. Inclui fechamento por Escape e contenção do foco no diálogo. A prévia continua sem publicar: a confirmação acontece no Estúdio. Pacotes da extensão regenerados.

Validação: 25 testes focados passaram. DOM em desktop e 390×844 sem transbordamento horizontal na prévia; logo centralizada no cabeçalho do celular; recolher/expandir menu e dicas conferidos. É necessário recarregar a extensão e a aba do Instagram para a nova prévia. Alterações locais ainda precisam ser publicadas no site.
