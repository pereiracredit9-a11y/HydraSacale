# Seu Estúdio Pro — edição no seu computador

1. Extraia o ZIP inteiro em uma pasta sua. Execute Preparar-Estudio.bat.
2. Coloque os vídeos brutos na pasta editar. Node.js 20+, FFmpeg, FFprobe, Python e Chrome/Edge são necessários às receitas. Peça ao seu Claude/Codex para verificar `node ferramentas/video/ferramentas.mjs` e preparar as dependências que faltarem (transcrição local pode exigir faster-whisper).
3. Abra esta pasta no Claude Code e autorize o servidor seu-estudio do .mcp.json. Se o Claude Desktop estiver instalado, o BAT já registra o servidor nele também (acrescenta o seu-estudio sem apagar outros): feche e abra o Claude e confira em Configurações → Desenvolvedor. O BAT gera .codex/config.toml para o Codex ao confiar nesta pasta. Como alternativa, execute no Prompt de Comando dentro desta pasta: `codex mcp add seu-estudio -- node "%CD%\companion.mjs"` (ou copie codex-mcp.toml para sua configuração).
4. Peça: “Use o MCP seu-estudio, leia a skill, veja meus vídeos brutos e edite no estilo premium. Confira a capa e o resultado e envie o vídeo pronto à biblioteca.”
5. As receitas estão em ferramentas/video e os estilos em skill/referencias/video.md. Use esta pasta como ESTUDIO, em vez do caminho antigo mencionado na skill. Preserve os originais. Não publique nas redes automaticamente.
6. A ferramenta enviar_editado envia imediatamente. A janela do BAT envia automaticamente arquivos estáveis de editados/ e conteudo/*/video.mp4 a cada 15 segundos. Não coloque renders parciais em editados: copie o arquivo final depois da conferência. O upload só é marcado como concluído depois da resposta do servidor; falhas tentam novamente.
7. Abra Ajustes → Biblioteca de vídeos editados na plataforma e clique Atualizar. Upload privado de MP4/MOV/WebM até 50 MB; comprima arquivos maiores. Os brutos ficam no computador.

O vínculo vale 30 dias. Baixe um novo kit para renovar. Não compartilhe vinculo.json ou o ZIP: permitem enviar vídeos à sua conta, sem acesso às suas outras integrações. Os arquivos .mcp.json e codex-mcp.toml são gerados para o caminho em que você extraiu o kit; execute o BAT novamente se mudar a pasta.

Referência oficial da configuração MCP no Codex: https://learn.chatgpt.com/docs/extend/mcp?surface=cli
