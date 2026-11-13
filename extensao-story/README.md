# Estúdio Story Companion

Prepara e publica um Story com link pelo Chrome, usando a conta já conectada ao Instagram. O Companion apresenta uma prévia própria na aba Instagram; não depende de o menu Postar oferecer um editor de Story.

## Usar

1. Extraia o ZIP e carregue a pasta com `manifest.json` em `chrome://extensions`, com Modo do desenvolvedor ativado.
2. Abra o Instagram e o Seu Estúdio no mesmo perfil do Chrome. Recarregue as duas páginas depois de atualizar a extensão.
3. Em Story com link, teste a conexão, escolha um JPEG vertical 9:16 de até 10 MB, informe o link HTTPS e o texto do botão.
4. Clique em Preparar no Instagram. A extensão valida a conta e o link, compõe a imagem com as opções escolhidas e envia a imagem ao armazenamento do Instagram sem publicá-la.
5. Confira conta, imagem e destino na prévia aberta no Chrome. Volte ao Estúdio, escolha Publicar agora ou Agendar e confirme.

## Agendar

Depois de preparar e revisar, escolha Agendar, informe data e hora no fuso do computador e confirme. Os agendamentos aparecem em Agendamentos neste Chrome, com status e cancelamento. A imagem é guardada localmente e reenviada no horário escolhido; a fila não depende de manter a aba do Estúdio aberta.

Mantenha o computador ligado, o Chrome aberto e a conta correta conectada no horário do envio. O Chrome não acorda o computador. Se o atraso superar cinco minutos, o job fica como horário perdido e não publica automaticamente. Depois de um envio interrompido, o status pede conferência manual para evitar duplicatas. A fila é restaurada quando o serviço da extensão reinicia; ela pertence a este perfil do Chrome e não é sincronizada entre computadores.

A posição, tamanho, cores e texto são desenhados na imagem; a publicação inclui uma região interativa `story_link` nas mesmas coordenadas. Uma imagem desenhada sem essa região não é considerada Story com link.

## Sessão e confirmação

As permissões `cookies` e `declarativeNetRequestWithHostAccess` permitem usar a sessão conectada e o transporte de mídia do Instagram. `alarms` executa os agendamentos e `unlimitedStorage` guarda as imagens da fila local. A extensão lê somente os cookies necessários de `instagram.com`, mantém a autenticação em memória e envia as requisições de publicação diretamente ao Instagram. Senhas e cookies não são enviados ao Seu Estúdio nem gravados nos rascunhos. A regra de compatibilidade de rede se limita às requisições da própria extensão para `i.instagram.com`.

O transporte usa a interface de sessão do Instagram, que não é a API pública Graph e pode mudar. Erros de login, desafios ou rejeições interrompem a operação; a extensão não resolve desafios automaticamente.

Cada publicação fica vinculada à conta, rascunho e imagem preparados. O sucesso exige um identificador de mídia retornado pelo Instagram. A extensão consulta a mídia e os Stories publicados para conferir o destino clicável. Se o envio ficar incerto, bloqueia uma nova tentativa: confira o perfil antes de preparar outra publicação. Não há repetição automática de envios.

Uma prévia preparada comprova validação de conta/link e recebimento da imagem, mas não comprova a publicação nem que o link já está clicável para seguidores. A validação completa exige a publicação e a leitura de volta do Story.
