# Relatório de entrega — Seu Estúdio Pro

Atualizado em 11/11/2026. Projeto: https://seuestudio.vercel.app

## Contas criadas e verificadas

| Conta | Nome | Acesso | Email | Login real |
|---|---|---|---|---|
| lucasximenes177@gmail.com | Lucas | Pro, em teste | Confirmado | HTTP 200 |
| 722oficiall@gmail.com | 722 Oficial | Pro, em teste | Confirmado | HTTP 200 |

As senhas iniciais são entregues separadamente na conversa; não estão neste relatório nem nos arquivos publicados.

## Novas funções

1. Login com opção Manter conectado neste dispositivo. Cookies HttpOnly e Secure em HTTPS; renovação por refresh token separado e encerramento da sessão ao sair.
2. Boas-vindas personalizadas pelo nome da conta, com explicação da fase de testes e orientação inicial. O aceite é lembrado por usuário e dispositivo.
3. Ajustes → Editar vídeos com seu Claude ou Codex: download de kit ZIP individual, vinculado à conta.
4. Preparar-Estudio.bat: prepara as pastas editar/editados, configura os clientes e acompanha os resultados prontos.
5. Servidor MCP local para listar brutos, ler as instruções de edição, executar as receitas existentes, enviar resultados e consultar a biblioteca.
6. Skill e referências do projeto incluídas, com estilos clássico, premium, real e caixinha. Os originais ficam no computador.
7. Biblioteca privada de vídeos editados, com player, paginação e atualização automática a cada 15 segundos enquanto Ajustes estiver aberto.
8. Upload direto por URL assinada ao Supabase Storage. O acompanhamento envia arquivos estáveis de editados/ e conteudo/*/video.mp4; falhas tentam novamente e entregas concluídas ficam registradas localmente.

## Como usar

1. Entre na plataforma e abra Ajustes.
2. Em Editar vídeos com seu Claude ou Codex, baixe o kit.
3. Extraia o ZIP em uma pasta sua e execute Preparar-Estudio.bat.
4. Coloque os vídeos brutos em editar.
5. Abra essa pasta no Claude Code ou Codex, aprove a conexão MCP e siga LEIA-ME.md.
6. Peça: “Leia a skill, edite os meus vídeos no estilo premium, confira o resultado e envie os vídeos prontos à biblioteca”.
7. Abra Biblioteca no menu principal (https://seuestudio.vercel.app/#biblioteca). Há também um botão de acesso no topo de Ajustes. O envio à biblioteca não publica nas redes.

## Requisitos e limites

- Node.js 20+, FFmpeg/FFprobe, Python com transcrição local e Chrome/Edge são requisitos das receitas. O kit instala dependências Node e inclui a receita ferramentas/video/ferramentas.mjs para conferir o restante no computador de cada pessoa.
- Formatos de entrega: MP4, MOV e WebM, até 50 MB por arquivo. Comprima vídeos maiores antes do envio.
- Vínculo do kit: 30 dias. Baixe um novo kit para renovar. Não compartilhe o ZIP ou vinculo.json.
- Para acompanhamento automático, mantenha a janela do BAT aberta. A ferramenta MCP enviar_editado permite envio imediato.
- Não foi executada uma edição completa por uma conta Claude/Codex de outro usuário: depende da instalação e autorização no computador dessa pessoa. A integração foi testada separadamente conforme abaixo.

## Evidências de validação

- Commit de implementação: e066ff0180ca9d3bc49693d8b3f05f011dd271aa, publicado em produção na Vercel, status Ready.
- Endpoint de biblioteca autenticada: HTTP 200.
- Download do kit em produção: HTTP 200, ZIP de aproximadamente 3,9 MB, com 133 arquivos, incluindo BAT, MCP e referências da skill.
- Upload real de vídeo de verificação: assinatura HTTP 200 e envio ao Storage HTTP 200; 90.813 bytes.
- Reprodução pela biblioteca: player carregou vídeo 1080 × 1920, duração de 8 segundos, readyState 4 e sem erro de mídia.
- 21 testes focados passaram: autenticação, cookies, isolamento da biblioteca, kit, MCP por processo stdio real, configuração dos clientes, tentativa de reenvio e prevenção de duplicidade.
- A última suíte completa executada teve 168 testes: 165 passaram. Permanecem três falhas fora destas funções: captura de carrossel pelo Chrome/GPU e dois cenários de notificações. O código de notificações não foi alterado nesta tarefa.

## Conferência final de publicação

A chamada de boas-vindas foi corrigida e protegida por teste de inicialização autenticada. A Biblioteca ganhou aba própria no menu principal e acesso no topo de Ajustes, com teste de navegação. Os fontes Edge Deno do Supabase foram excluídos da compilação Node/Vercel. Os commits complementares estão no histórico da branch main.
