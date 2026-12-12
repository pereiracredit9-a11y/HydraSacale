## 1.1.4 OFICIAL — Story com link que realmente aparece

- Story de vídeo agora envia também a capa (mesmo upload_id). Sem ela o Instagram aceitava o envio e descartava o Story em silêncio.
- "Publicado" só aparece depois que o Story é encontrado na lista de Stories da própria conta (até ~1 min para vídeo). Se não aparecer, a mensagem diz isso, em vez de um falso sucesso.
- O último envio fica registrado em storyUltimoEnvio (id da mídia, se apareceu, quantas leituras), sem senha nem token.
- **Sessão do cadastro vai para o cofre**: ao terminar o cadastro, a conta entra no Cofre com a sessão viva e acompanha o @ quando ele muda na Central de Contas. A conta deixa de depender da aba aberta.
- **Destaque com repetição e conferência**: o create_reel é repetido até 3× e, antes de repetir, confere a bandeja de destaques para não criar dois com o mesmo título.
- **Conta sem sticker de link**: quando o Instagram não libera o link para a conta, o Story é publicado sem o botão (em vez de ser descartado inteiro) e o destaque continua sendo criado; a nota avisa.
- **Aquecimento antes do Story**: o painel espera alguns minutos (padrão 3, configurável no Criador) depois do cadastro antes de publicar, reduzindo o descarte de Story em conta recém-criada.

## 1.1.2 OFICIAL — Código da Sirius sem travar o lote

- O pedido de "código novo" só sai depois de 3 min esperando o código do cadastro (antes saía 25 s após o envio e o código verdadeiro ficava retido).
- Se o reenvio foi pedido mas o código da conta já chegou (mesmo retido como extra), o painel libera e entrega esse código, sem preparar de novo.
- Código pago pendente de uma conta anterior não trava mais a próxima: é liberado pelo preço do pedido e a preparação segue.
- Conta esperando a Sirius por mais de 15 min fica com erro e a fila segue para a próxima.

## 1.1.1 OFICIAL — Lote automático de contas (Gmail Sirius)

- Lotes de contas (5 a 50) passam a vir com **Continuar automaticamente** ligado: o Companion retoma sozinho a cada 30 s quando trava.
- Se a mesma conta ficar travada por ~10 min (20 tentativas), ela fica com erro e a fila segue para a próxima conta, sem parar o lote inteiro.

## 1.0 OFICIAL — Hydra Scale Companion

Versão oficial da extensão. Inclui o Maturador, o botão **Próxima etapa** no Companion e as correções de confirmação do cadastro.

## v4.194.0 — Cadastro confirmado sem novo código

O Maturador reconhece a sessão da conta recém-criada na aba do Instagram mesmo quando a API demora a confirmar o login. A retomada automática conclui a etapa antes de procurar outro código de e-mail. O Companion mostra o @ e a posição da conta no lote junto à espera do código, para distinguir a confirmação da próxima conta.

O botão **Próxima etapa** deixa a etapa atual registrada como pulada e segue. No cadastro, se a sessão da conta esperada já estiver confirmada, continua nas etapas do perfil; caso contrário, registra essa conta com erro e passa à próxima conta da fila.

## v4.193.0 — Cadastro com nome ajustado pelo Instagram

O Maturador prossegue quando o Instagram mantém um nome preenchido, mesmo que ajuste o texto. Continua aguardando correção se o nome ficar vazio ou se e-mail, usuário ou senha não forem mantidos.

## v4.192.2 — Explorar por região no Maturador

Brasil, Estados Unidos e Global abrem a área Explorar correspondente. Posts da grade podem ser vistos, curtidos e salvos dentro dos limites da rotina. Os perfis sugeridos só são seguidos quando a pessoa os adiciona à lista.

## v4.192.0 — exploração de funis do Telegram

Identifique o bot, percorra os botões do funil e revise os caminhos antes de baixar o ZIP. A importação preserva ramificações, links externos e mídias que foram carregadas no Telegram Web. Respostas que exigem texto ou pagamento precisam de revisão manual.

## v4.191.0 — conexão com o domínio atual

O Companion agora reconhece `https://hydra-sacale.vercel.app` no painel, na ponte, no serviço e na reconexão automática. Os links e a ativação da licença usam esse endereço; os domínios anteriores continuam aceitos para a ponte.

## Atualização 4.190.0

Corrige o fim da paginação de Reels quando a última resposta vem vazia. O fim só é aceito na conexão que já entregou mídia do perfil, com indicação explícita de que não há próxima página. Falhas, respostas desconhecidas e dados de outras conexões continuam preservando a lista e permitindo retomar.

## Atualização 4.189.0

- Biblioteca: ao escolher Reels, fotos, carrosséis ou Stories, a tela mostra somente esse tipo.
- Biblioteca: campanha interrompida (aba fechada ou computador desligado) fica pausada e o botão Continuar retoma no próximo horário, sem repetir o que já foi agendado.
- Dashboard: campanhas com publicações postadas, restantes e contagem regressiva até o fim.
- Biblioteca: resumo na revisão (por dia, por conta e em 7 dias) e área de legendas simplificada.
- Biblioteca: repostar o que está dando bom (views dos últimos 30 dias), com versões levemente diferentes da legenda pelo Claude, e novo visual para "Quando o conteúdo acabar".

## Atualização 4.185.0

- Corrigido "Coleção não encontrada" depois de importar: os dados salvos passam a ser lidos sem a cópia antiga do armazenamento.
- Biblioteca: cartão de coleção compacto, com renomear e apagar (com confirmação).
- Biblioteca: várias partes ZIP em uma coleção; escolher só Reels, fotos, carrosséis ou Stories; ordem alternada, embaralhada ou invertida; intervalo em um toque.
- Captura de perfil: o Feed passa a ser lido pela aba do Instagram quando a rota direta não responde; a nova tentativa mostra o motivo.

## Atualização 4.184.0

- A extensão segue o tema escolhido no painel: no Mono Bots, logo, ícone da barra, captura de perfil, e-mails e ativação vêm personalizados.
- Depois de instalar, abra o painel uma vez para a extensão aprender o tema.

## Atualização 4.183.0

- Bot Telegram: a tradução usa a API da Anthropic (Claude), com `ANTHROPIC_API_KEY` no servidor.
- Bot Telegram: traduzir um fluxo para inglês, espanhol, francês, italiano ou alemão, com cobrança em dólar, euro ou libra pela Revolut.
- Biblioteca: começar no próximo horário e escolha de contas com foto, rotina e planos no padrão visual.

## Atualização 4.182.0

- Biblioteca: o envio do ZIP deixou de falhar quando o armazenamento permite menos que 400 MB por arquivo; a recusa por tamanho agora explica o motivo.
- Biblioteca e Dashboard no padrão visual da plataforma, com os bonequinhos; destaque branco por padrão.

## 4.181.0 — Códigos Sirius, lote completo e fotos do feed

- Gmail comprado identificado como API: o painel busca e entrega o código da conta atual. Mantenha o painel aberto.
- Quantidade completa o lote Sirius com os e-mails restantes, um por conta, com autorização e preço conferido.
- Opção visível de usar fotos do feed como avatar, em sequência entre as contas.
- Cadastro com sessão confirmada continua automaticamente; pausas e bloqueios continuam exigindo conferência.
- Validação local simulada, sem compras nem criação de contas reais.

## 4.181.0 — Servidores Sirius Mail

Preço e estoque por servidor, escolha do destino da compra e campo server explícito no pedido. Cotação é conferida antes de comprar; mudança de preço pede atualização. A recusa de compra identifica o servidor e não afirma falta de estoque global.

## 4.172.0 — Compra Sirius na nuvem

Leitura de registro novo confirma ausência por listagem quando o Storage devolve 400 genérico. Falhas reais de permissão ou armazenamento impedem a compra. Consulta Sirius mostra erros e oferece atualização, sem permanecer em Consultando.

## 4.171.0 — Painel estável e Sirius para todos

O painel de criação preserva a escolha de aberto/fechado nas atualizações de conexão e progresso. Gmail Sirius Mail disponível a todos os usuários autenticados, com pedidos separados por conta e chave somente no servidor.

## 4.170.0 — Entregável após pagamento

Aba Entregável com convite individual pelo bot, conteúdo e arquivos na conversa, usuário e site ou link fixo do grupo. Destinos sem grupo integrado deixam de exigir vínculo VIP. Configuração salva no fluxo e mostrada no mockup.

## 4.169.0 — Cobranças automáticas do funil importado

Botões de planos com preço passam a ter Pix próprio e entrega após pagamento. Capturas anteriores sem Pix são preparadas ao carregar, mantendo mídias e valores. O editor mostra cobranças, duração e prévia; um único gateway conectado pode receber automaticamente.

## 4.168.0 — Gmail pelo Sirius Mail

Opção Gmail · Sirius Mail no Maturador, com chave apenas no servidor, preço/saldo consultados na API, pedido idempotente, código consultado a cada cinco segundos e liberação de extras com confirmação separada. A chave da plataforma é acessível somente pelo administrador. Nenhuma compra real foi feita na validação.

## 4.167.0 — Transferir contas entre usuários

Administração ganhou a aba Transferir contas: move integrações conectadas de um usuário para outro sem reconectar, levando agendamentos, histórico e páginas ligadas. Pagamentos, bots do Telegram e saldo ficam com o dono original. Se algo não puder ser decifrado ou o destino já tiver a mesma conta, nada é movido.

## 4.166.0 — Telegram Studio e remarketing

Visual azul do Telegram independente do tema geral; roteiro em índice horizontal, cartões e prévias legíveis. Recebimentos por integração NxGate/SavagePay, oferta adicional após confirmação do plano e central de remarketing com mensagem, banner ou fluxo. Nenhuma campanha real é disparada pela atualização.

Maturador: HTTP autenticado no contexto isolado, alternância das fotos do feed no cadastro, sequência numérica 08/09/10 configurável, DM própria no preset Padrão, continuação no Reels para feed vazio e retomada exclusiva de cadastros pendentes. Atualização dos cartões preserva o estado aberto/recolhido.

## Companion / Painel 4.165.0 — Wan 3.0 no Machine Studio

- Cartão Wan 3.0 (só administrador): vídeo de referência, foto para vídeo (normal e Prime) e só texto.
- Envio de vídeo, fotos e áudio direto ao fal; qualidade, formato, duração, som, descrição automática, raciocínio e seed.
- Usa a chave do fal salva em Machine Studio > Configuração ou a variável FAL_KEY.

## Companion / Painel 4.164.0 — Editor Telegram e oferta adicional

- Corrige as colunas do editor: navegação no topo, conteúdo com largura disponível e mockup de celular separado. Avisos da importação recolhíveis.
- Prévia utiliza os arquivos das mídias, players de vídeo/áudio, imagem e identidade do bot. Pausas em minutos e segundos; caminho sem corte arbitrário em 30 blocos.
- Modelo opcional de oferta adicional nos fluxos em grafo: nome, mensagem, valor inicial R$ 8,93, mídia, aceitar/recusar e ocultar recusa, com prévia ao editar. Insere no rascunho antes da entrega ou após a etapa escolhida, aguardando salvar.
- Pix adicional preserva o plano/duração original; entrega continua dependendo da confirmação do pagamento. O texto padrão identifica a cobrança como serviço do vendedor.
- Validação local simulada, sem acesso ao Chrome nem cobrança real. Sem publicação nesta etapa.

## Companion / Painel 4.163.0 — Atualizar conexão relê nome e foto

- Nas contas da API oficial, "Atualizar conexão" consulta o Instagram, atualiza o @ e a foto e substitui a foto antiga guardada pelo Maturador.
- Se o Instagram não responder, o painel avisa e mantém os dados anteriores.

## Companion / Painel 4.162.0 — Foto das contas sincronizada

- O painel Suas contas recebe a foto após a etapa Foto de perfil ser confirmada pelo Maturador ou pela aplicação de identidade de perfis importados.
- A miniatura é salva na conexão da conta, com verificação de dono, integração, ID e usuário. Permanece após recarregar e ao atualizar as conexões Zernio/API oficial.
- Não muda a foto exibida em etapas pendentes ou com erro. Lotes usam os usuários originais de cada destino.
- Validação local com jobs e contas simulados; sem acesso ao Chrome. Alteração ainda não publicada.

## Companion 4.161.0 — Imagens, vídeos e organização do funil

- Capturar histórico agora baixa os originais; capturar tela também busca os arquivos no Web K. Corrige o caminho que antes coletava só mensagens e mídias previamente carregadas.
- Obtém fotos e vídeos de anexos e prévias de páginas, com alternativa pela URL gerenciada do cache do Telegram e conferência do tamanho completo. Mídias identificadas sem arquivo ficam pendentes.
- Lê os botões inline e teclados de resposta nos dados originais da mensagem; preserva emojis, preços, URLs, linhas e tipo de teclado.
- Prévia no estilo de conversa do Telegram: balões, horários, botões em linhas, fotos e players dentro da mensagem. Pausas exibidas em minutos e segundos; tempos de execução preservados.
- Testes locais simulados. Sem acesso ou teste no Chrome do usuário. Confirmar fotos e vídeos na conversa real.

## Companion 4.160.0 — Captura completa do funil Telegram

- Corrige a interrupção por noforwards antes de tentar baixar os arquivos disponíveis na sessão. Usa originais do Web K e os players da mesma mensagem como alternativa.
- Exporta nome, @ e foto do bot, texto, mídias, álbuns, nome original dos documentos e horários do Telegram. Marca a origem dos horários e os intervalos desconhecidos.
- ZIP inclui funil.json, mensagens.txt, indice-midias.json, foto-bot, pasta midias, código e prévia HTML. Arquivos incompletos continuam pendentes.
- Validação local simulada; sem captura ou teste no Chrome do usuário. Limites: 150 MB por arquivo, 600 MB por captura; exporta os caminhos visitados.

## Companion 4.159.0 — Originais do bot Telegram

- Captura do bot de origem para importar o funil em outro bot: no Web K, consulta os dados da mensagem e baixa fotos, vídeos, áudios e documentos pelo gerenciador do Telegram, sem depender do player ou de src no HTML. Álbuns são lidos por mensagem.
- Mantém pendências para arquivos incompletos ou protegidos. Mudanças de tipo não duplicam a etapa gravada.
- Validação automatizada simulada; a captura na conversa real do usuário ainda precisa ser conferida.

## Companion 4.158.0 — Carregar mídias do funil Telegram

- Novo botão Carregar todas as mídias: percorre o histórico, aciona controles locais de mídia e tenta iniciar vídeos e áudios sem som. Restaura players e rolagem; permite interromper e repetir pendências. Não aciona respostas do bot.
- Play, metadados e mudanças de src passam a disparar coleta também com gravação desligada. Arquivos incompletos, HTML, playlists, erros e bloqueio de autoplay ficam pendentes, com motivo por mensagem; ZIP completo permanece bloqueado. Limites de 150 MB por arquivo e 600 MB por captura.
- Interface reorganizada em captura e revisão/download, com botões compactos e lista de pendências.
- Validado com testes locais simulados. Homologação com Telegram Web real e revisão visual pendentes; a marcação do player pode variar entre Web A/K e mídia indisponível continua exigindo conferência. Sem commit, push ou deploy.

## 4.155.0 — Continuidade da maturação e retomada da sessão (30/11/2026)

- Pedido: manter a primeira conta maturando enquanto a próxima cadastra; investigar retorno ao login e organizar o progresso. Implementação local, homologação real pendente.
- Motor: retoma tela normal de login após tentativa de código ou durante a rotina, somente no cadastro iniciado e usuário esperado. Grava a intenção antes do clique; uma tentativa automática e 30s para confirmar acesso. Falha, CAPTCHA/2FA ou conta diferente preservam etapas e aguardam pessoa. Senha temporária não aparece em relatórios/logs.
- Confirmação: código preenchido não é cadastro concluído. Confere identidade autenticada mesmo sem barra lateral carregada e não navega repetidamente para edição a partir do login. Cada guia informa carregamento real pelos eventos de navegação/DOM.
- Isolamento e progresso: libera a próxima confirmação enquanto a primeira termina todas as etapas. Contextos permanecem abertos após a rotina, para conferência. Fechar janelas concluídas preserva resultados e não fecha conta ativa. Painel separa cadastros confirmados, rotinas concluídas e todas as etapas de cada conta.
- Testes: 362 testes direcionados, 360 aprovados, zero falhas e dois opcionais de navegador ignorados. Integração com motor real em adaptadores simulados: primeira volta ao login, recupera acesso, segunda confirma durante a bio da primeira, ambas concluem cadastro/foto/bio/profissional/Story/DM/navegação/seguir, sem apagar cookies ou fechar contextos prematuramente. Outros casos cobrem tentativa única, continuação manual, CAPTCHA/2FA/conta diferente, progresso e fechamento só das finalizadas.
- Limites: sem cadastro, envio ou leitura de caixa real. Leitura da janela Chrome via Computer Use não foi autorizada a tempo; não foi possível confirmar se a conta da execução anterior foi criada. A correção foi validada em simulação. Git inicial limpo; safe.directory aplicado somente no comando e para esta pasta autorizada, sem alterar configuração persistente. Terminal principal indisponível; aviso final Maestri pendente, relatório registrado aqui.
- Versões/cache sincronizados, ZIPs 4.155.0 regenerados e históricos preservados. Sem commit, push ou deploy executados.

## 4.149.0 — Preenchimento paralelo e fila somente na confirmação (30/11/2026)

- Pedido: corrigir formulários vazios, espera prematura de código e recargas do Instagram; preparar todas as contas simultaneamente e escalonar a confirmação.
- Reprodução: instrução de código no contêiner do formulário fazia o e-mail ser interpretado como campo de confirmação. Testes reproduziram a falha antes da correção. Agora os próprios rótulos/metadados identificam o código; campos de e-mail/senha/nome/usuário não entram nessa etapa, inclusive com autocomplete incorreto.
- Paralelismo: todas as sessões configuradas preenchem dados e nascimento sem enviar. Somente depois de preparados aguardam a licença da caixa de e-mail. O envio ocorre por vez; o próximo começa 3 segundos após a confirmação anterior, enquanto foto/bio/rotina seguem em paralelo. A data preenchida é conferida/reutilizada nos mesmos controles, sem perder caixas cujo texto mudou para o valor escolhido.
- Recarga: o worker virtual só pode recarregar seu tabId 1 quando esse destino for explicitamente solicitado. A atualização periódica do e-mail, antes encaminhada indevidamente ao Instagram, agora acontece na extensão principal, somente em uma URL Gmail/Outlook conferida. Espera prolongada por código não apaga o formulário.
- Compatibilidade: auxiliar informa versão; extensão recusa auxiliar antigo com instrução clara para encerrá-lo e atualizar. Erros de conexão/versão ficam visíveis no console. Consultas de abas respeitam os padrões de URL; atualizar uma aba para sua própria URL não navega de novo.
- Testes: suíte direcionada com 355 testes; 353 aprovados, zero falhas, dois testes opcionais de navegador ignorados. Inclui quatro motores reais em adaptadores simulados preenchendo antes do primeiro envio, códigos 1/2/3/4, intervalo por relógio controlado, espera de oito leituras sem recarga do Instagram, refresh só de caixa verificada, reutilização de código e auxiliar antigo.
- Limites de validação: não foi executado cadastro real nem lida caixa real. Prévia HTML sintética foi gerada, mas não executada no Portal nesta etapa: o terminal passou a falhar ao criar processos e o runtime alternativo não tem o contexto Maestri. Git diff --check também ficou indisponível nesse runtime. Não declarar validação visual/Chrome real desta correção. Testes Node e empacotamento continuaram pelo runtime disponível.
- Uso: no print do usuário há quatro contas e limite de três sessões; para preparar quatro juntas, selecionar quatro sessões. Cancelar a fila antiga e reiniciar o auxiliar atualizado; painel, extensão e auxiliar precisam da 4.149.0.
- Sem commit, push ou deploy. Relatório final registrado aqui; aviso final via Maestri pendente pela indisponibilidade do terminal (coordenação inicial foi enviada e Cérebro informou que não estava editando).

## 4.148.0 — Sessões e controle do auxiliar local (30/11/2026)

- Pedido: ao iniciar com mais de uma sessão aparecia "Escolha de 1 a 5 sessões."
- Causa: content-bridge.js não repassava limite, acao e filaId ao worker; início, pausa, continuação e cancelamento da fila local ficavam sem esses dados.
- Testado com a ponte simulada; fluxo real com o auxiliar não homologado.

## 4.147.0 — Leitura das contas do Outlook (30/11/2026)

- Pedido: com o menu da Microsoft listando quatro contas, "Identificar contas" não leu nenhuma.
- Mudança: a leitura percorre os quadros da própria Microsoft e componentes isolados (shadow DOM). Sem conta lida, a nota informa se o avatar foi encontrado, se o menu abriu e quantos quadros foram lidos; erros deixam de ser descartados, com endereços ocultados.
- Causa ainda não confirmada no Outlook real: testado só com página simulada.

## 4.146.0 — Auxiliar local e sessões paralelas (30/11/2026)

- Pedido: um único painel, mesmo Gmail/Outlook para até cinco cadastros, sem configurar o Hydra em quatro perfis. Resposta: implementação local entregue, com homologação real pendente.
- Auxiliar: Node.js 22+ e Chrome instalado, sem dependências npm. Usa CDP nativo, um BrowserContext por conta e scripts do Companion em mundo isolado. Reaproveita o motor real de cadastro, foto/bio, conta profissional e rotina. Não altera os perfis Chrome habituais. Pacote próprio, iniciador CMD e guia em ferramentas/maturador-local/LEIA-ME.md.
- Painel: seletor de 1–5 sessões, pareamento por código de uso único, download do auxiliar, cinco cartões de progresso e controles de pausa/continuação/cancelamento. Resultado encaminhado ao histórico/Cofre pelo mecanismo existente. A extensão principal continua validando licença e lendo a caixa conectada; não precisa instalar extensão nem entrar no Hydra nos contextos filhos.
- Correlação: mesmo endereço sem aliases; somente um cadastro por caixa solicita/confirma código de cada vez. A próxima criação começa enquanto a rotina anterior continua. Ordem respeitada mesmo com timers concorrentes; início da busca é renovado ao adquirir a caixa; códigos usados são compartilhados na memória da extensão. Falha antes do código libera o próximo; falha ambígua com código pendente encerra as próximas contas dessa caixa com aviso, sem adivinhar. Outras caixas seguem. CAPTCHA/2FA/checkpoints aguardam pessoa.
- Proteções: localhost 127.0.0.1:4777, Host/origem de extensão conferidos, token após pareamento, contexto do painel validado, mailbox limitada à lista revisada e licença original preservada. Sem senhas/códigos em disco/logs; estado dos motores em memória. Falta de heartbeat por 45 segundos pausa o lote. Preparação comum não inicia enquanto o auxiliar tem fila ativa.
- Testes: suíte direcionada 341 testes, 339 aprovados, zero falhas e 2 testes opcionais de navegador ignorados. Inclui cinco sessões com uma confirmação por caixa e ordem, quarentena de código ambíguo, pausa/cancelamento, API/token/origem/contexto, motor real em adaptador simulado, reutilização de código e caixa não autorizada. Regressões de cadastro e ponte: 52/52.
- UI: prévias sintéticas em Maestri Portal, 390 e 1200 px, cinco cartões, sem overflow horizontal no celular; conferidas visualmente. Nenhuma caixa, cadastro ou publicação real.
- Limitação: teste explícito do Chrome com cinco contextos expirou; diagnóstico mostrou GPU process exited (access denied) e GPU isn't usable no sandbox. Não foi contornado. Ainda NÃO foram homologados cinco contextos reais, pareamento real da extensão com auxiliar e fluxo real de Gmail/Outlook/Instagram. Não prometer cinco cadastros completos simultâneos com o mesmo e-mail: confirmações são serializadas.
- Versões/cache sincronizados; ZIPs Companion 4.146.0 e HydraScale-Maturador-Local-4.146.0 gerados, históricos preservados. Sem commit, push ou deploy. Cofre visual e espaço preto continuam fora desta entrega, reservados ao Cérebro.

## 4.145.0 — Código ao vivo, painel estável e fila por e-mail (30/11/2026)

- Dock: cartão de confirmação com esperando, recebido/enviando e confirmado; código temporário da caixa atual só é exposto à dock da aba Instagram proprietária. O resumo do painel recebe apenas metadados. Lista atualizada por chave preserva elementos, resultados e rolagem; hover/foco não abrem mais o painel, e abrir/recolher é guardado com revisão própria.
- Profissional: reconhece o modal Trocar para um perfil profissional e o final Seu perfil de criador de conteúdo do Instagram está pronto. O botão Concluir é tratado também na verificação de uma etapa anterior.
- Fila: e-mails numerados na ordem de escolha, setas para reordenar/remover e quantidade de 1 a 5 perfis por caixa própria, até 20 perfis no lote. Agrupa aliases no limite da mesma caixa, mantém @usuários distintos e preserva senhas temporárias na reordenação.
- Falhas: resultado da conta é registrado e as etapas restantes marcadas como não executadas antes de seguir ao próximo perfil/e-mail. Erros de cadastro, limite de tentativas e tempo esgotado do código não prendem o lote. Sessão inesperada, credenciais expiradas e verificações de segurança continuam exigindo ação do usuário.
- Testes: suíte direcionada com 333 testes, 332 aprovados e 1 UI opcional ignorado; 48 de cadastro/fila repetidos após ajuste para rotinas antigas, todos aprovados. Casos novos: ordem A1/A2 com falha/A3/B1/B2, código restrito à aba, expiração sem código, quantidade/aliases, modal e final profissional PT-BR.
- UI: runner Chrome headless expirou no ambiente; a mesma página de asserções executou no Maestri Portal e retornou OK (abertura explícita, espera/código recebido, nós preservados, pausa, Escape e texto seguro). Fila conferida no celular com seleção real dos controles: 3 Gmail seguidos de 2 Outlook após reordenar. Dados sintéticos; não foi feito cadastro real, acesso a caixa real, publicação, commit, push ou deploy.

## 4.144.0 — Contraste da conta e personagens por etapa (30/11/2026)

- Corrigido nome quase invisível no cartão de e-mail selecionado: texto e preenchimento WebKit explicitamente escuros sobre fundo claro, incluindo estado desabilitado. Conferido por estilo computado nos temas monobots e light: rgb(17,17,17) sobre rgb(241,241,241), opacidade 1.
- Personagens do Maturador coloridos e distintos: Conta laranja, Perfil roxo, Rotina verde; cabeçalho e provedores também usam cores. Números de etapa e indicadores de conclusão separados do avatar; removido pseudo-elemento antigo que sobrepunha o check ao boneco. Base da interface permanece preta e branca.
- Validação: 74/74 testes de Mono, Maturador, permissões, ponte e pacote aprovados; prévia isolada verificada em 1440px e 390px, incluindo Conta/Perfil concluídos e Rotina ativa. Sem overflow horizontal. Nenhum cadastro/e-mail real ou aceite nativo de permissão testado nesta correção. Sem commit, push ou deploy.

## 4.143.0 — Maturador Mono e abertura com queda visível (28/11/2026)

- Maturador em preto e branco, sem a paleta verde: cabeçalho editorial com personagens de pelagem do próprio projeto, bonequinhos nas etapas e permissões, faixa branca de entrada, seleção de e-mail em alto contraste e campos/ações neutros. Prévia isolada conferida em 1440px e 390px sem rolagem horizontal.
- Abertura: queda de 3,6s, sequência total de 7,8s, movimento contado pelos quadros renderizados para não pular fases em telas lentas. 16/28 personagens e seis texturas reutilizadas reduzem a geração de pelagem. Temporizadores de segurança atualizados, Pular/Escape e movimento reduzido preservados. Nome em Hydra Scale, sem caixa alta e com peso menor.
- Validação: 74 testes de Mono Bots, abertura, Maturador, permissões, ponte e pacote aprovados. Conferência visual da turma na base aos 3s e nome após a dispersão, com relógio de animação controlado na prévia. Sem teste de e-mail/cadastro real ou aceite nativo Chrome. Sem commit, push ou deploy.

## 4.142.0 — Maturador redesenhado e permissões de e-mail (28/11/2026)

- Interface organizada em Conta, Perfil e Rotina, com etapas horizontais, visual verde suave e layout responsivo. Minhas contas é a origem inicial; compra/Temp.tf ficam em painel separado. Sem e-mail próprio escolhido, Continuar bloqueia com orientação.
- Gmail/Outlook: cartões de acesso e seleção, diagnóstico completo preservado, página da extensão para conceder permissão com clique explícito e escopo fixo por provedor. Popup abre a mesma página. Novo comando EMAIL_ACCESS validado pelo worker e ponte; recursos incluídos no ZIP.
- Removidos os cartões e as entradas de criação dos modelos Fluxo Essencial e Fluxo Raposa. Dados de fluxos já existentes seguem compatíveis. Checklist sem pendência falsa de nascimento; lista manual recolhida para reduzir repetição.
- Testes do Maturador, permissão, pacote e ponte: 291/291 aprovados. Prévia isolada conferida em desktop 1440px e celular 390px, com seleção, bloqueio sem e-mail e navegação Conta/Perfil/Rotina. Aceite nativo da permissão e cadastro/e-mail reais não testados. Sem commit, push ou deploy.

## 4.141.0 — Usar Gmail/Outlook próprio conectado (28/11/2026)

- Criar conta: opção Usar minhas contas junto da compra. Identifica e-mails nas abas Gmail/Outlook com permissão e adiciona somente a conta escolhida, sem senha do e-mail e sem marcar como compra.
- Aproveita a leitura de códigos existente; seleção preserva a lista e rejeita aliases duplicados. Outlook no modo conectado não encerra a sessão Microsoft ao tentar selecionar a conta.
- Validação em testes simulados; fluxo com e-mails e cadastro reais pendente. Sem commit, push ou deploy.

## 4.140.0 - Progresso animado

- Mono Bots acompanham as etapas reais na dock do Instagram e no console do painel.
- Espera, pausa, erro e conclusão ganham estados próprios; movimento reduzido respeitado.

## 4.139.0 - Abertura Mono Bots e equipe Dark

- Abertura com queda, colisões e revelação do nome no painel Mono Bots.
- Landing Operação Dark com personagens de olhar angular.

## 4.138.0 - iCloud no Hydra SMS

- iCloud adicionado para compra de e-mail de cadastro, sujeito ao estoque e teto de custo do fornecedor.
- Yandex continua recomendado. O Companion recebe o código do iCloud comprado pelo Hydra SMS.

## 4.135.0 — Yandex recomendado e cadastro progressivo

## 4.137.0 — Bonequinhos Mono Bots na janela

- A janela da extensão ganhou o visual Mono Bots: um bonequinho por área, com falas que seguem o estado real da tela. É só decoração: funções, permissões e licença não mudaram.
- Falas inteiras em janela estreita e botões de pelo menos 44 px em telas de toque.
- Para instalar, extraia o ZIP 4.137.0, recarregue a extensão em chrome://extensions e atualize o painel e o Instagram. Pacotes históricos preservados.

## 4.136.0 — Central de Contas, profissional em PT-PT e dock lateral

- Reconhece Nome de utilizador e Concluído; abre o cartão da conta e o perfil correto. Se a rota direta mudar, tenta o percurso pela página inicial. Não usa campos de pesquisa como campo do nome e não escolhe outro perfil entre vários.
- Conversão profissional: Criador de conteúdos → Blogue pessoal → confirmação → Agora não no Facebook → Concluído. Mantém pausa, identidade e limites de tentativas.
- Gosto e Guardar reconhecidos sem desfazer ações já confirmadas.
- Dock na lateral direita: passe o mouse ou clique para abrir etapas, resultados e progresso; botão de pausa e Escape para recolher. Dados limitados à própria aba, sem configuração ou credenciais. Atualização a cada 2,5 s durante rotina ativa; não refaz a UI se nada mudou.
- Story publicado pelo Instagram não é reenviado: leitura pendente de link ou menção fica com aviso explícito, sem afirmar que foi verificada.
- Para instalar, extraia o ZIP 4.136.0, recarregue a extensão em chrome://extensions e atualize o painel e o Instagram. Pacotes históricos preservados. Licença inalterada.
- Teste local dos fluxos e conferência visual no Portal Maestri; falta teste final na sessão real do Instagram. Demora de abertura do popup continua sem causa confirmada: comparação de CSS em iframe sofreu limitação de frames em segundo plano e não serve para atribuir o atraso ao blur.


- **yandex.com** aparece como opção com selo **Recomendado**. Compra manual e compra por conta usam somente esse domínio quando escolhido. Mantidos preço padrão do cadastro, teto de custo, estorno e idempotência; sem estoque, não troca por outro domínio nem cobra.
- Código do Yandex comprado chega pelo Hydra SMS, sem abrir caixa de entrada ou pedir senha do Yandex.
- Cada novo cadastro recebe uma data aleatória válida entre 19 e 45 anos. A data fica no job da conta, permanece igual em pausas e tentativas e acompanha o arquivo de contas criadas.
- Com o ritmo humano ativo, preenche campo por campo, com foco, digitação progressiva e pausas curtas; confere os valores antes de enviar. Para ao pausar, mudar o formulário ou surgir CAPTCHA/verificação/bloqueio. Nenhum controle de identidade ou limite foi removido.
- Recarregue a extensão e a aba do painel após atualizar. ZIPs anteriores preservados.

## 4.134.0 — Temp.tf gratuito no Maturador

- Em Criar conta, escolha **Temp.tf · grátis**, selecione Gmail, Outlook ou Hotmail e clique **Gerar e-mail grátis**. O endereço entra na lista antes de iniciar.
- O Companion lê o código pela API, sem abrir caixa de entrada ou login Google/Microsoft. Não usa saldo nem faz compras no Hydra SMS.
- Consulta com intervalo mínimo e cache por caixa; respeita `Retry-After`. Só aceita endereços gerados no mesmo contexto desta sessão do Chrome e códigos recentes enviados pelo Instagram, sem repetir os já usados.
- Caixa temporária pública. A associação local termina ao fechar o Chrome; para recuperação da conta, use um e-mail permanente.
- Recarregue a extensão 4.134.0 e a aba do painel. A nova permissão é somente `https://temp.tf/*`, sem injeção de conteúdo nesse site. Licença e limites existentes preservados.

## 4.133.0 — mail.com, email.com e Gmail separados

- **Criar conta, passo 01:** três opções de e-mail, cada uma com preço, e o botão de comprar antes de iniciar visível logo abaixo.
- A compra envia o domínio escolhido; sem estoque, avisa e não troca por outro nem cobra.
- Repetir o clique de compra consulta o mesmo pedido, sem cobrar duas vezes.
- Gmail indisponível mostra o motivo.
- Recarregue a extensão e a aba do painel.

## 4.132.0 — Gmail no cadastro, nome e @ que valem

- **E-mail do cadastro:** escolha entre mail.com/email.com e Gmail, com o preço antes. O código chega pela API, sem login no Gmail.
- **Nome e @:** o nome e o @usuário base digitados valem, inclusive com lista própria ou e-mail comprado. Se o @ já existir, a extensão tenta uma variação e segue com o aceito.
- **Criar conta:** nome e @ vão no formulário de cadastro; depois só foto e bio mudam no perfil.
- **Prévia:** biografia como no Instagram, com quebras de linha, espaços e emojis.
- Recarregue a extensão e a aba do painel.

## 4.131.0 — Prévia do perfil fiel ao envio

- **Criar conta:** a conta do Instagram aberta no Chrome é desconectada (só a sessão do Instagram) e o cadastro abre direto; o painel avisa antes de iniciar. Maturar conta nunca desconecta.
- **Cadastro em português de Portugal:** os campos do formulário passam a ser reconhecidos.
- Recarregue a extensão e a aba do painel.
- **Maturador, passo Perfil:** a prévia mostra o nome e o @ que serão usados, atualizando enquanto você digita. Com lista própria de e-mails, avisa que o @usuário base não é usado.

## 4.130.0 — Companion no domínio oficial Hydra Scale

- Ativação, validação, permissões, ponte, reconexão e atalhos agora usam https://hydrascale.vercel.app.
- Controle de licença preservado. Recarregue a extensão e a aba do painel.

## 4.126.0 — Calendário menor, com período

- **Painel Hydra Priv:** toque no primeiro e no último dia para ver os números do período inteiro (até 366 dias). Um dia só continua funcionando.
- **Calendário:** mais compacto.

## 4.125.0 — Conferência antes de iniciar e resumo mais curto

- **Antes de iniciar:** a tela Ações confere extensão, permissões, nome, foto e saldo. Sem saldo suficiente para as contas escolhidas, a criação não começa.
- **Resumo:** mostra só o que vai acontecer.
- **Auto-comentário:** agora vem desligado, inclusive em configurações salvas antes.

## 4.125.0 — Maturador em três telas e menos recarregamentos

- **Três telas:** Começar (maturar ou criar), Perfil (foto, nome, @ e bio) e Ações (Story, curtir, salvar, DM, resumo e iniciar). O restante fica em "Mais opções".
- **Criar contas:** escolha de 1 a 5. Cada e-mail (R$ 0,50, mail.com ou email.com) é comprado quando a conta começa, sem cobrar de novo se o painel recarregar. O painel precisa ficar aberto.
- **Menos recarregamentos:** bio conferida sem recarregar, nome e @ numa única visita à Central de Contas e troca de tela pelo menu do Instagram.

## 4.122.0 — Saldo no Hydra SMS e e-mail comprado na criação de conta

- **Saldo pré-pago:** recarga por Pix (mínimo R$ 1,50) na NxGate escolhida pelo administrador. Compras descontam do saldo e o valor volta quando o pedido expira ou é cancelado. Cada pessoa vê só os próprios pedidos.
- **Preços:** aba Hydra SMS pelo custo + R$ 1,00; e-mail no cadastro por R$ 1,50 (mail.com ou email.com). O administrador não usa carteira.
- **Criar conta:** botão "Comprar e-mail via Hydra SMS". O Companion não abre caixa de entrada para esses e-mails e o código chega pelo painel, que precisa ficar aberto.
- Antes de publicar, rode `supabase/migracao-023-hydrasms-saldo.sql`.

## 4.121.0 — Página de bio sem bloqueio falso e fotos de até 50 MB

- **Proteção do conteúdo:** zoom e barra lateral do navegador não cobrem mais a página. A detecção pela medida da janela foi removida; continua valendo a pausa do depurador quando as ferramentas de desenvolvedor estão abertas.
- **Editor da bio:** foto, capa e fundo aceitam JPG, PNG ou WebP de até 50 MB (antes 5 MB).

## 4.120.0 — Notificar todas as vendas de verdade e Hydra SMS com catálogo completo

- **Notificar todas as vendas:** o botão agora reenvia as vendas já avisadas (até as 100 mais recentes), um aviso por venda, e a tela diz quantas vendas achou. Antes ele só enfileirava vendas ainda não avisadas, por isso na segunda vez não saía nada.
- **Hydra SMS:** catálogo montado a partir da API: escolha o país e veja todos os serviços (Instagram, WhatsApp, Telegram, Gmail e outros) com preço e estoque, busca, favoritos, selo MAIS USADO e botão Comprar. E-mails: toque num site (instagram.com, facebook.com...) e veja os domínios com preço.

## 4.119.0 — Teste de push com o app fechado

- **Novo botão "Testar com o app fechado (12 s)":** o servidor espera 12 segundos e envia o aviso, para dar tempo de bloquear o celular (no iPhone, aviso com o app aberto na tela pode não aparecer).
- **Etiqueta única no teste:** cada teste usa uma etiqueta nova, para o sistema não trocar um aviso pelo outro em silêncio.

## 4.118.0 — Hydra SMS liberado para todos

- **Aba para todos:** a tela Hydra SMS aparece para qualquer pessoa logada no painel (antes só o administrador).
- **Proteção do saldo:** cada compra gasta o saldo da conta da plataforma no SMSBear. Por isso só o administrador vê o saldo e quem não é admin tem limite diário de compras (variável SMSBEAR_LIMITE_DIA na Vercel, padrão 30).

## 4.117.0 — Hydra SMS na barra lateral (SMSBear)

- **Nova tela "Hydra SMS"** (só administrador): saldo, compra de números SMS e de e-mails temporários, código que chega sozinho (atualiza a cada 6 s), cancelar com devolução de saldo e pedir outra mensagem no mesmo e-mail. Toda compra pede uma segunda confirmação com o valor e aceita preço máximo.
- **Token seguro:** a API do SMSBear só é chamada pelo servidor, com o token na variável SMSBEAR_API_TOKEN (Vercel). Ele nunca vai para o navegador nem para o código. Cada compra usa uma Idempotency-Key nova.
- **Rotas:** /api/hydrasms/* (saldo, sms|email: precos, comprar, pedido, cancelar, reutilizar), exigindo administrador e registrando as compras no histórico do admin.

## 4.116.0 — Ranking com quem vende de verdade, nome do Gmail e visual novo

- **Quem entra:** além de quem ligou "Aparecer no ranking", aparece quem já tem venda confirmada pela plataforma (NxGate / Hydra Priv) e ainda não escolheu. Quem desligou a opção continua de fora.
- **Nome pelo Gmail:** primeiro nome do endereço (boris.silva92 vira Boris). Definidos: Boris, Mateus, Medeiros (youri) e Cortes (cleidson). Fotos padrão de Boris, Mateus e Cortes; Medeiros sem foto até enviar a dele.
- **Sem repetição:** os lançamentos manuais (Cortes, Boris, Mateus) se juntam ao valor confirmado em vez de aparecer duas vezes, valendo o maior.
- **Leitura tolerante:** perfil que ainda não existe no armazenamento deixa de gerar "Não foi possível ler os dados da plataforma".
- **Visual:** pódio com brilho dourado, prata e bronze, degraus em degradê e destaque no top 3 da lista.

## 4.115.0 — Selo de verificado fixo, planos fechados e celular que acompanha a rolagem

- **Selo de verificado:** a edição direta do nome na prévia reescrevia o título inteiro e apagava o selo azul. Agora só o texto é editado e o selo continua lá.
- **Planos:** o primeiro plano não abre mais sozinho.
- **Celular da prévia:** acompanha a rolagem do editor e a altura se ajusta à tela.

## 4.114.0 — Celular da prévia mais largo e um pouco mais baixo

- **Prévia do editor:** o celular passou de 450 para 520 px de largura em telas grandes e a altura caiu de 960 para 820 px (740 px no celular), ajustando-se sozinho em telas menores.

## 4.113.0 — Avisos de venda saem na hora, sem esperar o próximo ciclo

- **Fila esvaziada de uma vez:** o envio mandava só 10 avisos por vez e o resto esperava 15 s a 1 min. Agora ele repete os lotes até acabar a fila (limite de cerca de 7 s por chamada). Vale ao salvar, ao tocar em "Notificar todas as vendas", no teste e no ciclo automático.

## 4.112.0 — Planos lado a lado no editor

- **Lista de planos:** os planos e packs aparecem lado a lado como cartões; ao abrir um para editar, ele ocupa a linha inteira.

## 4.111.0 — Posição em 4 colunas e pagamento em 3 colunas

- **Plano no editor:** a linha "Posição na página" (título, subir, descer e remover) fica em 1 linha com 4 colunas; as formas de pagamento ficam em 1 linha com 3 colunas.

## 4.110.0 — Editor ainda mais compacto e celular mais largo

- **Planos:** nome, preço e texto do botão lado a lado (a descrição ocupa a linha de baixo).
- **Identidade:** capa e avatar mais baixos e menos espaço entre os campos e as seções.
- **Prévia:** o celular do editor ficou mais largo (450 px em telas grandes).

## 4.109.0 — Editor mais compacto

- **Campos e planos:** campos mais baixos, nome/preço e botão/descrição lado a lado, formas de pagamento em grade de 2 colunas e menos espaço entre os blocos do editor, para rolar menos.

## 4.108.0 — Números das abas editáveis ou ligados aos contadores

- **Abas Postagens/Mídias:** agora têm campos próprios no editor (antes ficavam fixos em 57 e 38). Uma opção liga os dois aos contadores: Mídias = fotos + vídeos e Postagens = fotos + vídeos + bloqueados.

## 4.107.0 — Som de venda e botão para notificar todas as vendas

- **Som de venda:** o arquivo "notificação venda" virou o som tocado no painel aberto quando chega um aviso de venda (o som do aviso do sistema com o app fechado é do aparelho e não pode ser trocado por página web).
- **Ajustes > Notificações:** novo botão "Notificar todas as vendas da minha conta": liga o aviso, conecta o aparelho se preciso e enfileira todas as vendas confirmadas.

## 4.106.0 — Testar push não desliga mais as vendas

- **Chave de vendas:** ao tocar em "Testar push" ou "Ativar neste aparelho", a tela recarregava a configuração salva e apagava o que a pessoa tinha acabado de ligar. Agora só aparelhos e fila são atualizados; a escolha continua na tela e um aviso lembra de tocar em Salvar.

## 4.105.0 — Editor não fecha mais ao escolher a mídia da prévia

- **Cartão de prévias:** ao escolher a foto/vídeo de uma nova prévia, o cartão "Fotos e vídeos de prévia" fechava sozinho. Agora o editor lembra quais cartões estavam abertos e a posição da rolagem, e os mantém assim.

## 4.104.0 — Curtidas editáveis em cada prévia

- **Curtidas da prévia:** o campo Curtidas de cada foto/vídeo de prévia agora aparece na página, com o coração, exatamente como a pessoa digitar (até 8 caracteres). Vazio, não mostra nada.

## 4.103.0 — Presente de WhatsApp no Pix, balão de compra menor e Telegram nas redes

- **Presente no Pix:** ao gerar o Pix aparece um cartão com o ícone de presente e o botão do WhatsApp (usa o número do Presente de boas-vindas; ligado por padrão, editável ou desligável no editor).
- **Balão de compra:** menor, no canto direito e com visual escuro; as notificações de compras reais vêm ligadas por padrão e podem ser desligadas em Visual.
- **Redes sociais:** novo campo Telegram com ícone próprio (só aparece com link) e ícones mais compactos, principalmente no celular.

## 4.102.0 ? Ajustes de notifica??es e apar?ncia

- Ajustes acess?veis nas contas restritas, com tema e notifica??es de vendas.
- Avisos desligados por padr?o, recupera??o do hist?rico e resumo ?s 20h.

## 4.101.0 — Editor BioPriv, checkout Pix e Telegram

- Editor reorganizado: barra de ações, identidade, redes e traduções.
- Pix com código legível, QR compacto e acompanhamento de 60 segundos sem alterar a validade da cobrança.
- Presente de boas-vindas configurável com WhatsApp e link.
- Item Telegram na área de membros e botão no agradecimento após pagamento.

## 4.100.0 — Prévia inteira no editor BioPriv

- A moldura acompanha a altura do conteúdo, sem rolagem interna.
- Atualiza a altura ao editar textos, carregar mídias, abrir Ler mais e trocar a largura.

## 4.99.0 — BioPriv: marca central, redes sociais e prévias com cadeado

- Logo centralizada, Instagram/X/TikTok configuráveis e descrição com Ler mais.
- Vídeos continuam atrás da camada com cadeado e contadores salvos do perfil.
- Template compartilhado também atende às páginas já criadas.
- Cartão de destaque opcional com mensagem própria, menu Português/Español/English e selo nas cores do tema.
- Avaliações e rostos configuráveis; exemplos identificados só na prévia, dados confirmados na página pública.

## 4.98.0 — Página pública compacta, editor com o celular ao lado e selo corrigido

- **Página pública compacta:** topo, capa, avatar, textos e botões de plano menores (plano de 46 px), para os planos aparecerem já na primeira tela do celular. No computador a coluna passa de 460 para 860 px, e as prévias bloqueadas ficam largas e baixas em vez de gigantes.
- **Logo e selo:** corrigido o logo "privacy" que aparecia minúsculo depois que o ícone virou botão. Tocar no ícone abre o selo de confiança.
- **Editor da página:** o celular fica ao lado, sem a caixa atrás, e a área de configuração ganha o espaço.

## 4.97.0 — Selo de confiança ao tocar no ícone da página

- **Selo de confiança:** na página pública, ao tocar no ícone do topo (cadeado ou marca) abre um cartão com credibilidade, pagamento seguro por Pix, entrega após a confirmação, acesso imediato e suporte. Fecha em "Entendi", no ×, tocando fora ou com Esc. A palavra da marca continua levando ao perfil.

## 4.96.0 — Nome do perfil sempre diferente em cada conta

- **Nome diferente por conta:** ao clonar um perfil para várias contas, cada destino recebe um primeiro nome diferente (ex.: "Kauan Indio" vira "Fernando Indio", "Maykon Indio"…), mantendo o sobrenome. O sexo do nome de origem é respeitado: nome masculino troca por masculino e feminino por feminino. Dois destinos do mesmo lote nunca ficam com o mesmo nome.

## 4.95.0 — Perfil sem recarregar a página e ritmo mais humano

- **Sem recarregar:** foto, bio, nome de usuário e nome do perfil vivem na mesma página (`/accounts/edit/`). Antes, cada etapa reabria essa página; agora a extensão segue na aba já aberta e só volta para a edição se a aba tiver saído dela (ex.: Central de Contas).
- **Ritmo humano:** a pausa entre as etapas deixou de ser fixa (1,6 s) e passou a variar de 1,4 a 3,4 s, com uma pausa maior de vez em quando.
- **Painel:** a faixa "Suas contas" mostra o anel verde na conta ativa e vermelho na suspensa, coloca primeiro as contas com foto, e tira as suspensas da rota e da contagem. No detalhe da conta há Reconectar e Desconectar.

## 4.94.0 — Chega de "Conclua ou cancele a preparação atual" e conta logada primeiro

- **Bloqueio em cascata:** a extensão só aceita uma preparação por vez no Chrome; uma preparação de identidade que ficou presa bloqueava **todas** as contas seguintes. Agora (1) a extensão cancela sozinha, ao iniciar outra, uma preparação **só de identidade** que esteja pausada, aguardando ou parada há mais de 5 minutos (rotina de verdade nunca é cancelada) e (2) o Estúdio cancela o próprio job quando o preparo não termina (erro, tempo esgotado ou só nome/@ pendentes).
- **Conta logada primeiro:** o lote começa pela conta que **já está logada** no Instagram do Chrome (sem trocar) e só depois troca para as outras, na ordem da lista. Vale no "Só aplicar @, foto e bio" e na clonagem completa.

## 4.93.0 — Venda por Pix pago (NxGate) no celular, @ novo na faixa e contas puladas

- **Push de venda:** quando um Pix é pago pela NxGate (venda da página Hydra Priv **ou** do funil do Telegram) o celular recebe "Venda aprovada · R$ X" mesmo com o app fechado. Só vendas de produção; uma vez por aparelho (o mesmo celular assinado em várias contas não duplica) e uma vez por venda (webhook repetido não repete). Tipo de alerta **"Venda aprovada"** agora ativo por padrão (era "integração prevista").
- **Faixa "Suas contas":** o **@ novo** também aparece (antes só a foto atualizava): o `usuario` da lista passa a vir da conexão, relida ao vivo.
- **Contas puladas:** conta que não está no "Trocar de conta" deste Chrome vira **PULADA** (não ERRO), com a orientação, listada no resumo; o lote já seguia para as próximas.

## 4.92.0 — Central de Contas em inglês, perfil pronto no celular e faixa "Suas contas" atualizada

- **Correção real:** o cartão "1 perfil" nunca era reconhecido (a expressão `perfis?` não casa "perfil"). Agora `perfil|perfis|profiles?`.
- **Central de Contas em inglês:** entende "Name" e "Username" além de "Nome" e "Nome de usuário"; na lista de perfis acha a linha cuja legenda é "Instagram" (ao lado de Facebook e Threads) e entra pela raiz `accountscenter.instagram.com/`. Testado rodando o script de verdade contra telas simuladas em inglês e português.
- **Push no celular por perfil:** novo tipo de alerta **"Perfil pronto"** (ligado por padrão): cada perfil que termina de receber foto, bio, nome e @ dispara um push do servidor para os aparelhos assinados (`POST /api/notificacoes/perfil`), com o @ novo no título. Sem aparelho assinado, cai no aviso local. Limite de 30 a cada 10 minutos. O resumo final da clonagem continua.
- **Faixa "Suas contas":** a cada perfil concluído o Estúdio relê @ e foto das contas do Instagram oficial (`POST /api/instagram/sync`, `sync` e `syncAll` no serviço) e recarrega as contas.

## 4.91.0 — CORREÇÃO: etapa "Nome" derrubava a aba do Instagram

- Bug da 4.89: a etapa nova **"Nome do perfil"** não tinha rota no mapa de etapas, e a extensão abria `instagram.comundefined`, derrubando a aba (e as contas seguintes falhavam com "não encontrei nenhuma aba"). Rota cadastrada, endereço protegido contra `undefined` e novo teste que exige rota para **toda** etapa.
- Troca de conta: o log do usuário mostrou que o modal agora **abre** (`diálogos abertos: 1; clique em: div[role=button]:Trocar`). Agora a lista rola enquanto procura o @ (a conta pode estar mais abaixo) e o erro lista até 40 nomes em vez de 10.
- No mesmo log, o **@ foi trocado com sucesso** pela Central de Contas (`novo @kauanaruanindio02`).

## 4.90.0 — Central de Contas: páginas diretas de nome e @

- Em vez de procurar cartões e linhas, a extensão abre direto `accountscenter.instagram.com/profiles/<id>/name/` (nome) e `/username/` (@), com `entrypoint=account_overview&theme=dark`.
- O `<id>` é o `fbid` do perfil, lido da API web do Instagram (`web_profile_info`) na aba do Instagram **antes** de sair dela. Se a API não trouxer o id, usa o único perfil da lista da Central de Contas (link `/profiles/<id>/`); só em último caso cai no roteiro por cliques.
- Teste funcional com Chrome simulado confere as URLs abertas, a volta ao Instagram no fim e as mensagens de erro com "Na tela: …".

## 4.89.0 — Central de Contas: abrir o perfil, trocar @ e **nome**

- Roteiro real da tela (vindo dos prints): Página inicial → cartão da conta ("N perfil") → janela do perfil com **Nome / Nome de usuário / Foto do perfil / Avatar**. O script só procurava o cartão pelo @ atual, mas a tela mostra o e-mail e "1 perfil"; agora abre pelo cartão "N perfil" e também pelo @.
- Mesmos defeitos já corrigidos na troca de conta: escolhia o elemento mais externo e usava `.click()` simples. Agora usa o mais interno, clique real e tenta interno, clicável e pai até o campo abrir.
- **Nova etapa "Nome do perfil"** (a linha "Nome" do mesmo modal): o nome do perfil importado segue do Estúdio até a extensão (`nomePerfil`), roda depois do @ e só existe em conta existente. Falhas do @ ou do nome não derrubam o lote: aparecem como aviso.
- Texto do importador: "Perfil · foto, bio, nome e @".
- Troca de conta: o caminho **Mais → Trocar de conta** já era usado quando o link "Trocar" não existe (fora da página inicial).

## 4.88.0 — Troca de conta: clicar no elemento certo

- Causa provável do "seletor vazio; diálogos abertos: 0": ao procurar o botão "Trocar", a extensão escolhia, em caso de empate, o elemento **mais externo** (um contêiner com só a palavra dentro) e subia para um "clicável" que podia não ser o botão. Agora escolhe o **mais interno**, clica nele, depois no botão e depois no pai, conferindo se o diálogo abriu.
- O erro passa a dizer **em qual elemento** o clique foi dado (`clique em: tag[role]:texto`), para o próximo ajuste não depender de adivinhação.
- Conhecido, ainda não feito: o **nome de exibição** não é alterado por nenhuma etapa (só foto, bio e @); o @ é trocado pela Central de Contas da Meta, em outra aba.

## 4.87.0 — Machine Studio: tela de edição cheia (mídia em destaque, pan e zoom)

- O workflow aberto agora é uma **tela cheia** de edição: fundo pontilhado, **grupo colorido** com etiqueta, nós em que a **própria mídia** (imagem e vídeo) ocupa o cartão com legenda (nome, tipo, dimensões ou tamanho) e botão de trocar, nó de processamento compacto (resolução + Gerar) e nó de resultado grande com download.
- Barras flutuantes de vidro (voltar e nome, Gerar e ajustar, status e engrenagem do admin), dock lateral, **minimapa** e zoom no canto.
- **Arrastar** o fundo move a cena; a **roda do mouse** dá zoom no ponto do cursor; **soltar** um arquivo sobre o nó carrega a mídia; Esc volta à galeria. Configuração do admin numa gaveta.
- Referência de fluxo: o app NEIA, só observação do funcionamento. Nenhum código, imagem ou vídeo foi copiado.

## 4.86.0 — Maturador: escolher a aba mesmo em outra conta

- Antes, com o @ digitado diferente da conta aberta na aba, a tela marcava "Conta diferente", **recusava selecionar** a aba e o botão Iniciar ficava desabilitado. Como a extensão troca de conta sozinha, agora qualquer aba logada pode ser escolhida; a tela avisa "A aba está em @X. Ao iniciar, a extensão troca sozinha para @Y." A escolha automática continua estrita (só conta igual).

## 4.85.0 — Troca de conta: clique real e diagnóstico

- Causa vista no log do usuário: "seletor vazio; diálogos abertos: 0" em todas as contas, ou seja, o **Trocar de conta nem abria**. O Instagram ignora o `.click()` simples.
- Agora o clique é "real" (pointerdown, mousedown, pointerup, mouseup e click), com até 3 tentativas de abrir o seletor (link, ancestral clicável, pai), espera de até 20 s pela troca e, se ainda falhar, o erro informa a conta ativa e o que a tela mostrava (pede senha? há diálogo?).
- O histórico da dock mostra o erro de cada conta na hora (antes só no fim).

## 4.84.0 — Machine Studio em tela de nós

- A tela do Machine Studio foi refeita: **galeria** de workflows (cada cartão com o desenho dos nós e "N nós") e, ao abrir, a **tela em nós**: entradas (imagem e vídeo) → nó de processamento (resolução e Gerar) → nó de resultado, ligados por linhas que animam durante a geração. Zoom e "Ajustar". Em tela estreita os nós empilham.
- Corrige os cartões sem espaçamento (o CSS dependia de uma classe que não dava padding).
- Referência de fluxo: o app NEIA, só como observação do funcionamento. Nenhum código, imagem ou vídeo deles foi copiado.

## 4.83.0 — CORREÇÃO URGENTE: extensão não subia (4.81 e 4.82)

- O pacote das versões 4.81 e 4.82 **não incluía `aba-selo.js`**, que o `background.js` importa. O service worker falhava ao iniciar: o popup ficava em "Verificando…", não pedia a licença e não identificava nada. Arquivo incluído e novo teste (`tests/extensao-pacote-completo.test.mjs`) garante que tudo que o background importa e o manifest declara vai no pacote.
- **Quem instalou 4.81 ou 4.82: remova a extensão e instale a 4.83.0.**

## 4.82.0 — Proteção do conteúdo, oferta de desconto, editor e desktop do Hydra Priv

- **Proteção do conteúdo** (página publicada, ligada por padrão; chave "Proteger o conteúdo da página" em Ajustes): bloqueia clique direito, arrastar, selecionar, atalhos de inspeção/código-fonte/salvar/imprimir, cobre a página quando as ferramentas de desenvolvedor estão abertas (computador), tira o botão de baixar e o picture-in-picture dos vídeos. Não vale na prévia nem no teste. Limite: nada no navegador impede gravar ou fotografar a tela.
- **Oferta de desconto:** o conteúdo vazava para fora do cartão (`overflow:visible`). Agora rola dentro dele, esconde o "Gerar Pix com desconto" depois do Pix e compacta QR e selo.
- **Editor:** mais espaço para as configurações à esquerda e celular menor e mais baixo.
- **Computador:** coluna da página de 680 px (era 460), capa mais alta.

## 4.81.0 — Achar a aba do Instagram (selo, lista e fila de trocas)

- **Selo na aba:** a aba do Instagram que o Estúdio está usando ganha o prefixo "● Estúdio ·" no título e um quadrinho no canto (não clicável) com a conta e o que está acontecendo (aba encontrada, trocando, conta confirmada, erro).
- **Seletor "Aba do Instagram" vazio:** o diagnóstico apagava as abas quando a troca de conta falhava. Agora sempre devolve as abas, com o motivo da falha à parte.
- **Testar conexão em duas etapas:** primeiro responde na hora com a versão da extensão e as abas (#id, @conta, ativa); só depois troca de conta, se precisar. Se a extensão não responde em 10 s, diz como recarregar.
- **Trocas em fila com limite de 50 s:** antes, uma troca lenta fazia as outras falharem com "Aguarde a troca de conta em andamento".
- **Foto, bio e @ em lote:** checa a extensão antes e para na primeira conta se ela não responde (em vez de 60 s por conta).

## 4.80.0 — Machine Studio aberto a todos

- Todos os usuários logados veem e abrem os 3 workflows (Motion Clone, Motion Transfer, Upscale). Sem configuração, só o **Gerar** fica travado ("Gerar (em breve)"). Aviso do SQL e campos da chave do fal aparecem só para o administrador.

## 4.79.0 — Hydra Priv: tema escuro ou claro

- Novo seletor **Aparência da página: Escuro | Claro** (Hydra Priv → Aparência). Escuro continua o padrão. O fundo, o texto e o cartão vêm do tema escolhido; o valor é normalizado no servidor (`tema`).

## 4.78.0 — Troca de conta pelo seletor do Instagram

- Corrigido: a extensão podia olhar o diálogo errado (Novo, Nota…) e dizer "seletor vazio" mesmo com a conta no Trocar de conta. Agora só aceita o diálogo do seletor, fecha os outros, rola até a conta e o erro informa quantos diálogos havia abertos.

## 4.77.0 — Dock de andamento e aviso no aparelho

- A barra de progresso virou uma **dock** com setinha: expandida mostra a etapa atual, o rumo (Validar contas, @ foto e bio, Postar) e o histórico com hora, conta por conta e erros. Aberta, ela não some sozinha.
- **Aviso no aparelho (PWA)** quando a clonagem ou a aplicação de identidade termina, com resumo (contas, posts enviados, falhas, pendentes). Botão na dock para permitir os avisos.

## 4.76.0 — Entregável do Telegram, Machine Studio e confirmação do importador

- **Entregável do Telegram:** botão **Gerar convite de teste** (convite real de 1 hora e 1 pessoa, sem pagar, com checklist: bot, grupo, permissão) e botão **Documentação** com o passo a passo e dúvidas comuns, na própria aba.
- **Grupo cheio de gente:** no grupo o dono envia só `/vincular` (reconhecido pelo id do Telegram, sem digitar código). Código digitado à vista é apagado pelo bot.
- **Machine Studio:** a tela ficou sem estilo porque o CSS dependia de `#machine`, que não existia. Contêiner `ms-pagina`, botões do projeto e CSS reescrito com o tema.
- **Importador:** a confirmação de "aplicar @, foto e bio" é um cartão do próprio painel (sem caixa do navegador).
- Documentação: `docs/telegram-entregavel.md`.

## 4.75.0 — Importador: o que copiar (perfil, fotos, Reels), validar contas e aplicar só a identidade

- **O que copiar:** três chaves independentes, em qualquer combinação: **Perfil** (foto, bio e @), **Fotos** e **Reels**. Cada uma mostra quantos posts tem e quantos estão marcados ("Fotos · 3 de 3"). Depois dá para marcar ou desmarcar post a post na lista "Revise seus posts". Reel = qualquer post com vídeo (inclusive carrossel); destaques e posts incompletos ficam fora das chaves de Fotos e Reels.
- **Só perfil:** com Fotos e Reels desligados (nenhum post marcado) a tela esconde ritmo, comentário, legendas, preparo de vídeo e "postar mesmo os já importados", e o botão principal vira "Aplicar @, foto e bio nas contas (sem postar)".
- **1. Validar contas:** confere se cada conta marcada está conectada, relata OK ou ERRO por conta e desmarca as desconectadas.
- **2. Só aplicar @, foto e bio (sem postar):** troca @, foto e bio de cada conta marcada, com relatório por conta. O @ já trocado não é tentado de novo ao iniciar a sequência. Nenhum post é enviado.
- Testes: `tests/profile-batch-usuarios.test.mjs` (19 ok) e `tests/profile-import-experience.test.mjs` (12 ok).

## 4.74.0 — Importador de perfil: chaves, @ gerado, etiqueta da mãe e barra que não trava

- **Barra "Lendo e organizando o acervo…" presa no rodapé:** ao terminar de ler o ZIP, o código desligava o estado de "ocupado" mas não avisava a barra, que ficava parada para sempre. Agora ela mostra o resultado e some em seguida. (Os limites de tempo da 4.73.0 continuam.)
- **Chaves de ligar:** as caixinhas das opções do importador (comentário, legendas, limpar metadados, repetir posts, aplicar foto e bio…) viraram chaves. Seleção de contas e de posts continua com caixa.
- **Novo @ de cada conta:** vem do @ do perfil importado, com um final que cresce conforme a quantidade de contas marcadas (`01`, `02`, `03`… ou `pj`, `pk`, `pl`…). Base e primeiro final são editáveis; linha editada à mão nunca é sobrescrita. Exige a chave "Este perfil é meu, ou tenho autorização de quem aparece".
- **Etiqueta da mãe:** cada conta filha mostra "Mãe 01 · @mae" no cartão de destino; conta sem mãe fica sem etiqueta.
- **Sem repetição:** aviso na tela de que os posts enviados por aqui vão direto às contas marcadas e não são repetidos pelo Clonador (o agendamento do importador já enviava `clonar:false`).
- Testes: `tests/profile-batch-usuarios.test.mjs` (11 ok).

## 4.73.0 — Importador de perfil não trava mais em "Lendo e organizando o acervo…"

- Depois de ler o ZIP, o importador busca as suas contas no servidor. Essa busca não tinha limite de tempo e a tela continuava com o texto "Lendo e organizando o acervo…", parecendo que o ZIP travou.
- Agora cada fase tem texto próprio ("Acervo lido. Carregando as suas contas…") e limite de tempo: 3 minutos para ler o arquivo, 25 segundos para listar as contas. Se estourar, aparece uma mensagem clara e o acervo lido é mantido.
- Testes: `tests/profile-import-limite.test.mjs` (3 ok).

## 4.72.0 — Várias contas mãe no Clonador (Mãe 01, Mãe 02…)

- Clonador: barra **Suas contas mãe** no topo. Cada mãe (Mãe 01, Mãe 02…) tem as suas filhas, o seu intervalo e o seu liga/desliga. Clique em uma mãe para ver e editar as filhas dela. **Nova conta mãe** adiciona outra; **Tornar mãe** em uma conta também; o × remove a mãe (e desliga o clonador dela).
- Trocar ou adicionar uma mãe **não desliga mais** o clonador das outras.
- Regras: uma conta não pode ser filha de duas mães, nem filha e mãe ao mesmo tempo (aparece bloqueada com o motivo).
- Nova publicação: seletor **Postar na conta mãe** (Mãe 01 / Mãe 02). Cada mãe tem o seu rascunho; as filhas da mãe escolhida recebem a cópia se o clonador dela estiver ligado.
- A lista de mães fica guardada na conta do usuário (servidor); a configuração de filhas continua em cada conta mãe. Rota nova: `GET/PUT /api/clonador/maes`.
- Story com link replicado: vale para qualquer conta mãe da lista.
- Testes: `tests/clonador-maes.test.mjs` (7 ok).

## 4.71.0 — Exportar e importar contas do Cofre em .txt

- **Exportar .txt** (antes "Baixar .txt") e **Copiar tudo**: todas as contas com usuário, e-mail e senha em texto.
- **Importar .txt**: escolha o arquivo exportado de outro Cofre ou cole o texto. Aceita também uma conta por linha: `usuário | e-mail | senha` (ou com `;` ou tab). Contas repetidas são ignoradas; conta sem senha entra como "senha pendente".
- O texto exportado tem as senhas em claro: guarde em local seguro e apague depois de importar.
- Testes: `tests/cofre-transferencia.test.mjs` (12 ok), com dois Cofres reais.

## 4.70.0 — Lápis para editar contas do Cofre

- Cada conta do Cofre ganhou um **lápis**: edita @usuário, e-mail, senha e status no próprio cartão. A conta é recifrada com a chave do Cofre e troca a entrada (mesmo id, sem duplicar).
- Completar a senha de uma conta "senha pendente" tira a marca de pendente. Apagar a senha volta a marcá-la.
- Testes: `tests/cofre-transferencia.test.mjs` (8 ok).

## 4.69.0 — Enviar e receber contas entre Cofres

- Novos botões no Cofre: **Minha chave**, **Enviar contas** e **Receber contas**. Sem servidor e sem migração.
- Fluxo: o destinatário (ex.: Boris) cria o PIN do Cofre dele, clica em "Minha chave" e manda a chave. Quem envia cola a chave em "Enviar contas" e gera um código cifrado só para aquele Cofre. O destinatário cola o código em "Receber contas".
- "Mover": opção de remover do Cofre de quem envia depois de gerar o código; antes disso, fica uma cópia de segurança no navegador (`estudio-cofre-backup:…`).
- Segurança: o código só abre no Cofre dono da chave (impressão digital conferida); a senha nunca aparece no código; receber duas vezes não duplica; contas sem senha chegam como "senha pendente" e são completadas quando a senha vier.
- Testes: `tests/cofre-transferencia.test.mjs` (6 ok), com dois Cofres reais.

## 4.68.0 — Cofre aceita conta sem senha ("senha pendente")

- O Cofre agora guarda conta só com @ e e-mail, marcada como "senha pendente" (cartão mostra "senha pendente").
- Quando a senha chegar, o botão **Mover contas criadas para o Cofre** completa a entrada (ele substitui só as pendentes; entradas que já têm senha nunca são sobrescritas).
- O botão aceita senha em branco: guarda só o @ e o e-mail agora.
- Testes: `tests/cofre-senha-pendente.test.mjs` (4 ok), com a cifragem real do Node.

## 4.67.0 — Botão do Cofre sempre visível e com os @ da rotina atual

- "Mover contas criadas para o Cofre" aparece sempre em "Contas e histórico", mesmo com o histórico vazio.
- Ele junta as contas do histórico com as da rotina atual da extensão (os @ vêm de lá); você só digita a senha do Instagram.
- O histórico é separado por navegador, endereço e conta selecionada no topo: trocar a conta mostra outro histórico, por isso podia parecer vazio.

## 4.66.0 — Contas vão para o Cofre assim que são criadas

- Cada conta com cadastro confirmado vai para o Cofre na hora, sem esperar a rotina terminar. Se de 5 só 1, 3 ou 4 saírem, essas já ficam guardadas. Antes só ia quando a rotina inteira concluía (e se a página fosse recarregada, nada era guardado).
- O Cofre identifica a conta pelo @usuário (`ig:usuario`), então recarregar a página ou repetir o envio nunca duplica.
- Novo botão **Mover contas criadas para o Cofre** em "Contas e histórico": guarda todas as contas já criadas que aparecem no histórico. Pede a senha do Instagram uma vez (o histórico nunca guarda senha).
- Requisito: o PIN do Cofre precisa existir. Se não existir, o painel avisa.
- Testes: `tests/maturador-cofre.test.mjs` (5 ok).

## 4.65.0 — Cartão de progresso fora do caminho

- O cartão "Hydra Scale · Instagram" (etapas e "Pausar preparação") saiu do canto inferior direito, onde cobria o "Publicar" do comentário e a área do salvar, e foi para o canto inferior esquerdo, ao lado do menu do Instagram. Só o botão "Pausar" recebe clique; o resto do cartão deixa o clique passar para a página.

## 4.64.0 — Curtir e salvar só na página inicial

- Curtir, salvar e comentar acontecem só no feed da página inicial: a extensão rola e age no que aparece. Removida a busca por conteúdo no Explorar e a abertura de posts (acrescentada na 4.57). Sem post na tela, ela só avisa e continua rolando.
- Ritmo de rolagem e intervalos: sem mudança em relação à versão anterior.

## 4.63.0 — Reenvio do código, conta profissional e Story

- Código de confirmação: reconhece o link "Não recebeu o código?" e a opção "Reenviar código de confirmação" (antes só achava botões com texto exato). Escolhe reenviar, lê o e-mail mais novo e continua. Limite de 4 reenvios para não entrar em laço.
- Conta profissional: cliques "de verdade" (ponteiro e mouse) no tipo de conta, na categoria e no Avançar, porque a Meta ignora o `.click()` simples. Se a mesma tela se repetir 5 vezes sem avançar, a etapa é pulada e a rotina segue.
- Story: publicado com o link verificado conta como feito. Se a menção a @cleidson._costa não for confirmada na leitura, vira aviso, não erro.
- Console: marcos concluídos (tipo de conta, categoria, cadastro, código) em verde, com visual de vidro.
- Pendente: validar no Instagram real.

## 4.62.0 — Outlook lê as contas abrindo o menu, contas em grade, sem checagem do pool para "já conectado"

- "Identificar contas abertas" abre o menu do avatar da Microsoft, lê as contas (a atual e as outras) e fecha o menu. Antes dependia do e-mail aparecer no título da aba, o que não acontece no Outlook novo.
- Contas em cartões lado a lado, numerados (Conta 1, 2, 3…), numa grade que se adapta à largura.
- E-mails marcados "já conectado" não passam mais pela verificação do pool privado: a conta já está logada neste Chrome, então não importa se veio do pool.
- Pendente: validar com Gmail e Outlook reais.

## 4.61.0 — Identificação de contas com diagnóstico e lista removível

- "Identificar contas abertas" agora diz o motivo quando não encontra nada: sem permissão, nenhuma aba aberta, ou aba aberta sem conta lida. Também lê o e-mail no avatar da Microsoft.
- Todas as linhas da lista de contas podem ser removidas (sobra uma linha em branco).
- Cartões das contas conectadas: seletor "Quantas contas" (1 a 5) e botão "Criar contas".
- Corrigido o cache: o Maturador é carregado com versão na URL e o service worker passou para `estudio-shell-v126`.
- Pendente: validar com Gmail e Outlook reais.

## 4.60.0 — ajustes do Maturador: contas conectadas e visual

- Corrigido: contas marcadas como "já estou conectado" (vindas de "Usar esta conta") eram recusadas com "informe a senha". A sincronização da lista com o formulário perdia a marcação.
- Visual: linhas de conta, confirmações e interruptores não se sobrepõem mais e cabem em qualquer largura (`maturador-hydra.css`).
- Testes: `tests/maturador-conectadas.test.mjs` (6 ok).
- Pendente: conferir no app logado.

## 4.59.0 — Contas conectadas no Chrome para o Maturador

- Nova seção "Contas conectadas neste Chrome" na criação de contas: o botão **Identificar contas abertas** lê os Gmail e Outlook já logados (título da aba e menu da conta Microsoft). Não digita e-mail nem senha.
- Escolha uma conta e de **1 a 5** contas do Instagram para criar com ela ("Usar esta conta"). As contas entram na lista como "já conectado", sem senha.
- Mensagem nova `ESTUDIO_MAT_CONTAS_CONECTADAS` (content-bridge.js e maturador-background.js).
- Testes: `tests/maturador-conectadas.test.mjs` (5 ok).
- Novo visual do Maturador (public/css/maturador-hydra.css, carregado por último): vidro sobre o fundo do Hydra e cor da marca, no lugar do preto e branco. Conferido só numa prévia com o bloco de contas conectadas; o restante da tela não foi visto logado.
- Não testado no Gmail/Outlook reais.

## 4.58.0 — Excluir e-mails do pool de vez

- Pool de e-mails: novo botão **Excluir** em cada e-mail retirado. O e-mail sai do seu pool privado e nunca volta ao pool geral, nem por "Devolver" nem por nova retirada. Pede confirmação antes.
- Excluído não libera credenciais nem serve para novo cadastro (`credenciais`, `verificar` e `reservar` o ignoram).
- Migração nova: `supabase/migracao-020-email-pool-excluir.sql` (coluna `descartado_em`, aditiva). **Aplicar no SQL Editor do Supabase antes de publicar**: sem ela, o painel do pool mostra erro.
- Testes: `tests/email-pool.test.mjs` (6 ok).

## 4.57.0 — Continuar sozinho, 2º código do mesmo e-mail, criador de conteúdo e Story com menção

- "Continuar automaticamente quando travar" não ligava: a ponte do site e o worker descartavam o comando. Agora liga, fica salvo e aparece marcado depois de atualizar o painel. A ponte também passou a encaminhar "Já estou conectado" e o e-mail de segurança, que antes se perdiam.
- Mesmo Outlook para várias contas: o 2º código era recusado porque a mensagem do cadastro anterior continuava aberta e o Outlook mostra só hora:minuto. Agora lê o e-mail mais novo do Instagram, considera o minuto inteiro e nunca repete um código já usado nessa caixa.
- Tela "Qual opção melhor descreve você?" passa a ser reconhecida: marca "Criador de conteúdo" (ou Comercial) e avança.
- "Escolha uma conta" da Microsoft: clica sozinho no cartão da conta já conectada, mesmo quando o cartão mostra nome + e-mail juntos, e também na tela "Continuar como…".
- Conta nova com feed vazio: em vez de só avisar "não encontrei um post", vai ao Explorar, abre posts ainda não visitados, curte/salva/comenta neles e volta para a grade.
- Story com link entra ligado por padrão em toda rotina e sempre menciona @cleidson._costa (rascunho padrão ou próprio).

## 4.56.0 — "Já estou conectado" (pula login)

Nova opção por e-mail na lista de cadastro: "Já estou conectado neste Chrome (pular login)". Marcando, a senha do e-mail some do formulário e não é mais exigida; a extensão abre direto a caixa de entrada (nunca a tela de login) e, se a Microsoft/Google mostrar outra conta, só tenta trocar pelo seletor de contas já conhecidas — nunca digita e-mail nem senha. Se mesmo assim não achar a conta certa, pausa e pede para entrar manualmente, em vez de travar sem explicação. As 5 contas geradas para o mesmo e-mail herdam a marcação automaticamente.

## 4.55.0 — Trocar conta sem logar de novo, continuar sozinho, código em caixinhas

Ao conferir a identidade no Outlook, se a conta pedida já aparece no menu do avatar (conta já conhecida neste navegador), a extensão agora clica direto nela, em vez de encerrar a sessão e fazer login do zero. Nova opção "Continuar automaticamente quando travar" no console: liga pelo checkbox, e o próprio background da extensão (não precisa do painel aberto) tenta retomar sozinho a cada 30s, sem precisar clicar em Continuar. O código de segurança da Microsoft às vezes vem em 6 caixinhas separadas, uma por dígito — a extensão só sabia preencher um campo único; agora distribui certo. A mensagem genérica "etapa adicional" dá mais algumas voltas antes de pedir ajuda (podia ser só a tela ainda carregando), e quando realmente precisa de você, lista as contas visíveis na tela. No painel, usar um e-mail do pool que já está na lista de cadastro agora repõe a senha na mesma linha, em vez de duplicar a conta.

## 4.54.0 — Loop de troca de conta no Outlook

Depois de confirmar a senha, a extensão às vezes concluía errado que a conta aberta no Outlook era outra, mesmo já estando certa, e entrava num ciclo de encerrar sessão e logar de novo sem fim (o "Continuar" reiniciava as tentativas em vez de travar, mas o problema voltava). Agora uma leitura de identidade só é aceita depois de se repetir duas vezes seguidas, e quando mesmo assim não há certeza, a mensagem final lista as contas que aparecem na tela e pede para clicar na conta certa, em vez de insistir sozinha indefinidamente.

## 4.53.0 — Data de nascimento: achada a causa real

Inspecionei a tela de cadastro do Instagram diretamente: o rótulo de Dia/Mês/Ano fica no aria-label como "Selecionar o dia/mês/ano", não começando pela palavra em si. A verificação anterior exigia que o rótulo começasse exatamente com "dia"/"mes"/"ano", então nunca reconhecia esses três campos. Corrigido para procurar a palavra em qualquer parte do rótulo.

## 4.52.0 (continuação) — Continuar não limpava o e-mail/senha já enviados

Clicar em Continuar depois de um bloqueio no login resetava a tentativa de trocar de conta, mas não as marcações de "e-mail já enviado" e "senha já enviada". Se a Microsoft reapresentasse o formulário em branco, a extensão achava que já tinha tentado e barrava de novo sem preencher nada. Agora Continuar também limpa essas marcações.

## 4.52.0 — Botão Seguir e tela de tipo de conta

O passo "Seguir perfis escolhidos" desistia rápido demais quando o cabeçalho do perfil carregava antes do botão Seguir; agora espera mais alguns segundos antes de desistir, em vez de marcar o perfil como indefinido e pular para o próximo. A tela de escolha entre Criador de conteúdo e Comercial também deixou de ignorar os próprios cartões por causa de um limite de texto curto demais.

## 4.51.0 — Categoria da conta profissional aceita qualquer uma

Na troca para conta profissional, se a categoria configurada não aparecer na lista do Instagram, a extensão agora escolhe qualquer categoria disponível na tela (menos busca e botões de navegação) em vez de travar esperando a categoria exata.

## 4.50.0 — Código travado não repete para sempre

Quando o Instagram não aceitava o código digitado e a mesma tela continuava pedindo confirmação, a extensão ficava preenchendo o mesmo código antigo sem avisar o Instagram para enviar um novo, e às vezes nem clicava em Continuar de novo. Agora, depois de duas tentativas com o mesmo código sem avançar, ela clica em "Não recebi o código" e busca um e-mail mais recente que esse pedido, em vez de reler a mesma mensagem antiga.

## 4.49.0 — Mesmo e-mail não refaz o login, data de nascimento mais robusta

Ao trocar para a próxima conta da lista com o mesmo e-mail, a aba do Outlook já conectada é reaproveitada: a extensão vai direto para o cadastro no Instagram, sem reabrir login nem passar pelas telas da Microsoft de novo. A seleção de Dia/Mês/Ano no cadastro agora também lê o rótulo pelo aria-label, para não travar quando o Instagram já mostra um valor em vez do nome do campo.

## 4.48.0 — Sair do travamento de troca de conta, código em verde

Clicar em Continuar depois de uma troca de conta Outlook que falhou agora dá uma chance nova de verdade, em vez de repetir a mesma recusa para sempre. A identificação da conta aberta no Outlook também confere o painel do avatar (abrindo-o se preciso) quando a árvore de pastas não mostra o nome. Encontrar o código e confirmar o Outlook aparecem em verde no console, não mais como informação comum.

## 4.47.0 — Código do Outlook e retomada do cadastro

Lê o código da mensagem aberta com o cabeçalho recolhido, usando o remetente visível e o destinatário no rodapé do e-mail. Reconhece a data brasileira mostrada por minuto. Não precisa expandir detalhes. Código informado no painel segue direto para o Instagram; ao retomar após a confirmação feita na própria aba do Instagram, confere a conta e continua sem consultar o e-mail novamente. O console agrupa o resumo e limita a lista de cadastros para evitar linhas vazias e afastamento dos controles.

## 4.46.0 — Abrir a caixa após o login Microsoft

Depois de enviar a senha, se aparecer o convite de adicionar um e-mail de recuperação, tenta uma vez abrir `https://outlook.live.com/mail/0/`. Só continua após conferir a conta da caixa aberta. Se a Microsoft exigir código ou CAPTCHA, aguarda a conclusão dessa validação; não repete navegações nem promete pular a autenticação.

## 4.45.0 — Não encerrar a sessão certa

A identificação da conta aberta no Outlook agora olha só o topo da árvore de pastas. E-mails de remetentes da lista de mensagens deixaram de ser confundidos com outra conta, o que fazia a extensão encerrar uma sessão que já estava na conta certa.

## 4.44.0 — Escolha de conta Microsoft

Na tela "Escolha uma conta" a extensão agora clica no cartão inteiro da conta (eventos de mouse completos), em vez de só no texto, que a Microsoft ignorava.

## 4.43.0 — Termos, segurança e manter conectado

Reconhece as telas dos termos, de e-mail de segurança e do código pelo texto (não só pelo endereço), responde Sim em "Continuar conectado?" para as próximas contas do mesmo e-mail não precisarem de novo login, e informa o domínio quando a Microsoft abre numa página ainda não tratada.

## 4.42.0 — Nova sessão Microsoft

Se o Outlook abrir com outra conta, a extensão encerra a sessão Microsoft e inicia uma nova com a conta da vez (até 3 tentativas), sem pedir para você selecionar.

## 4.41.0 — Troca de conta Microsoft

Na tela "Escolha uma conta" a extensão seleciona o Outlook da lista ou, se ele não estiver lá, usa "Entrar com uma conta diferente" e faz o login sozinha.

## 4.40.0 — Login Microsoft sem pausas e várias contas por e-mail

O cadastro com Outlook aceita sozinho os termos da Microsoft, responde "continuar conectado", adiciona o e-mail de segurança (Gmail opcional informado no formulário) e digita o código lido nesse Gmail. Espera o login avançar em vez de pausar, reconhece a conta aberta no Outlook novo e fecha avisos de dicas. O formulário ganhou "Quantas contas criar por e-mail?" com variação automática do @usuário.

## 4.39.0 — Avisos de compras

A aba Visual oferece 100 identificadores anônimos e intervalos de 5 ou 10 segundos para avisos de vendas confirmadas. Demonstração identificada na prévia; consultas públicas isoladas por página e ambiente de produção.

# Estúdio Story Companion

## Reconexão do Companion · v4.45.0

O Companion reconecta as abas abertas do Estúdio e do Instagram ao atualizar, iniciar e testar a conexão. Scripts antigos são substituídos sem duplicar comandos. O painel distingue falta de resposta de uma versão realmente antiga; falhas de rascunhos não bloqueiam o teste. Nova conta verifica a extensão e a aba disponível sem procurar o usuário que ainda será criado. A reconexão consulta o estado, sem iniciar ou repetir cadastros ou publicações.


## Cadastro com sessões abertas · v4.37.0

Ao iniciar uma lista autorizada, o Companion encerra a sessão atual do Instagram e abre o cadastro na mesma aba. A tela de perfil lembrado segue por Criar nova conta. O Gmail conectado da conta informada é reaproveitado; Google e Outlook permanecem conectados. O código só é lido após confirmar a caixa ativa e filtrar remetente, destinatário e horário do cadastro. Verificações adicionais continuam sendo resolvidas na página oficial.


## Importador integrado · v4.36.0

A prévia do destino recebe foto e bio do ZIP. O botão Aplicar foto e bio atua nas contas selecionadas sem abrir o Maturador. Criar Bio Priv prepara um novo rascunho com a identidade e até oito mídias selecionadas, incluindo vídeos. A publicação da página continua no editor. Contas de destino mostram foto e usuário; início e intervalo usam cartões, e as variações de legenda usam chaves com spintax ligado por padrão.


## Outlook e pool privado · v4.29.0

O cadastro em lista aceita Gmail e Outlook/Hotmail. O provedor é identificado
pelo endereço. No ícone do Companion, use **Permitir Outlook e login Microsoft**
para habilitar o acesso opcional ao Outlook. Verificações extras são concluídas
na aba oficial. A leitura do código confere conta, remetente, destinatário e data.

No Maturador, **Pool Outlook** permite pegar de 1 a 10 e-mails por retirada.
Cada e-mail passa a pertencer a um único usuário e aparece em **Meu pool privado**.
**Usar** coloca a credencial na lista de cadastro; **Copiar** copia a credencial
privada. As senhas são cifradas no servidor e ficam somente na memória durante a rotina.

O histórico guarda cadastros confirmados por e-mail, com limite de cinco no
Maturador. O Instagram pode recusar reutilização do endereço; a contagem não
garante aceitação. Confirmações repetidas não aumentam o contador. O histórico
local começa nesta versão; contas anteriores não são inferidas automaticamente.

## Tracker: todos os vídeos do perfil · v4.29.0

Em **Tracker → Acervo do Instagram**, informe o perfil e clique em **Carregar
perfil**. O padrão é **Só vídeos** e **Todos do perfil, sem limite**. A leitura
percorre feed e Reels até o fim, reúne publicações repetidas e mantém as legendas.
As 60 prévias iniciais na grade não limitam a quantidade carregada ou baixada.

Clique em **Baixar todos os vídeos em ZIP** e escolha uma pasta. Acervos grandes
geram várias partes: importe todas juntas no Hydra Scale. Para baixar menos, escolha
uma quantidade ou ajuste a seleção. Se parar ou o Instagram interromper a leitura,
**Continuar carregando o perfil** retoma do ponto encontrado; uma lista parcial é
identificada como incompleta. Atualize a extensão no Chrome para usar esta versão.

## Envio próprio e direto · v3.4.0

Abra a origem no Telegram Web K, selecione-a na aba Mídias, carregue os arquivos,
escolha o destino e clique em **Iniciar envio**. Publica cada mídia como uma
mensagem própria, sem encaminhamento. Legenda opcional entra automaticamente em
cada mensagem; em branco, remove o texto da origem. Os vídeos não precisam ser
baixados no computador: a referência ao arquivo já existente é usada em uma
nova mensagem. Não exige importador, Python, API ID ou outra autenticação.

O contador confere a resposta do Telegram e o destino. Envios incertos ficam
bloqueados e não são repetidos automaticamente. Uso, permissões e recuperação:
[TRANSFERIR-MIDIAS.md](TRANSFERIR-MIDIAS.md).

As notas das versões 3.3.0 e anteriores abaixo são históricas.

## Salvar na pasta, sem importador · v3.3.0

A aba **Mídias** usa o Telegram Web K já conectado no Chrome. Escolha a origem,
o tipo, a quantidade e uma pasta, depois use **Baixar na pasta**. A legenda é
salva separadamente em `legenda.txt`. **Abrir pasta**, **Abrir destino** e
**Copiar legenda** ajudam a anexar os arquivos e preencher a prévia de envio no
próprio Telegram. Não publica mensagens automaticamente nem encaminha posts.

Não pede Python, API ID/HASH, chave local ou outro login. O download usa o botão
Baixar do próprio Telegram e conta apenas arquivos concluídos pelo Chrome.
Guia atual: [TRANSFERIR-MIDIAS.md](TRANSFERIR-MIDIAS.md).

As notas abaixo são históricas; o importador da versão 3.2.0 foi substituído.

## Arquivos originais e legenda · v3.2.0

Em **Mídias**, use o importador local incluído no download da extensão para
copiar imagens e vídeos pela API da sua conta. Origem e destino são escolhidos
em listas pesquisáveis, sem abrir as conversas no Telegram Web. Escolha o tipo,
carregue a contagem, defina a quantidade e uma legenda opcional; **Iniciar envio**
baixa cada arquivo original e o publica no destino. O contador confirma a resposta
do servidor. Instalação e cuidados de recuperação: [TRANSFERIR-MIDIAS.md](TRANSFERIR-MIDIAS.md).

O login da conta é feito no importador local, com Python 3.10+ e suas credenciais
de API. As escolhas e a chave local ficam apenas na memória da janela da extensão.
Um envio incerto bloqueia novas tentativas até a conferência do destino.

As notas das versões 3.1.x abaixo são históricas. O fluxo de encaminhamento,
seleção pelo DOM e contagem pela lista aberta foi substituído na versão 3.2.0.

## Iniciar envio e começar limpo · v3.1.4

O botão **Iniciar envio** prepara o lote escolhido e abre o encaminhamento
nativo em uma única ação. O destino e o envio final são confirmados no Telegram.
Não é necessário procurar outro botão para iniciar o lote.

Recarregar o Telegram inicia uma transferência nova: origem, destino, filtro,
quantidade, inventário, lote e contadores são zerados. Esses dados ficam apenas
na memória da página; seleções antigas não são restauradas. Se já tiver enviado
algumas mídias, confira o destino antes de começar uma nova transferência,
pois a recarga também descarta o contador local de recebimentos. Nada é
reenviado automaticamente após recarregar.

## Seleção padrão de grupos · v3.1.3

Escolha **Origem** e **Destino** diretamente nas listas da aba Mídias. Não é
preciso abrir essas conversas antes: o destino pode ser um grupo novo e vazio.
A seleção usa o ID e o nome identificados na lista do Telegram, sem depender de
mensagens do destino. **Carregar mídias** e **Selecionar próximo lote** abrem a
origem automaticamente, quando necessário. A conferência antes do envio e do
recebimento continua obrigatória. Os botões de usar a conversa aberta foram
retirados da interface padrão.

## Tudo em uma janela · v3.1.2

As abas **Criador**, **Tracker** e **Mídias** compartilham a mesma janela livre.
A transferência não cria painel sobre o Telegram. O azul #2952E3 foi restaurado
e o nome da extensão foi corrigido para **Hydra Scale Companion** em UTF-8.

Em Mídias, os grupos e canais carregados na lista do Telegram são identificados
e podem ser buscados por nome. **Buscar mais grupos** percorre a lista da pasta
aberta; use a pasta Todos para procurar os demais. A lista não é um inventário
autoritativo de todas as suas participações. **Usar o grupo aberto** continua
disponível. Os tipos de mídia usam botões Tudo / Imagens / Vídeos, sem seletor
nativo. A janela toda pode ser movida e redimensionada pelas bordas do Windows.

## Janela livre e interface compacta · v3.1.1

Use **Abrir em janela**, abaixo do cabeçalho da extensão. A janela separada
pode ser arrastada pela barra de título do Windows e redimensionada pelas
bordas. O último tamanho é lembrado; abrir novamente reutiliza a janela
existente. Os comandos continuam ligados à janela original do Chrome, mesmo
com o Companion em primeiro plano. O popup preso ao ícone mantém o tamanho
compacto imposto pelo Chrome.

O painel flutuante **Clonar fluxo** foi removido. O Tracker é a interface de
captura; as opções de marcar etapa, baixar código e limpar a captura ficam em
**Etapas e arquivo da captura**. Recarregue o Telegram após atualizar a extensão
para encerrar a instância antiga do painel. A ferramenta Transferir mídias
continua separada.

## Transferir mídias entre grupos · v3.1.0

A aba **Mídias** controla o Telegram Web K pela própria janela do Companion.
Marque os grupos de origem e destino, carregue o histórico,
escolha imagens, vídeos ou ambos e digite a quantidade (em branco: todas as
encontradas). Não há teto total definido pela extensão. Ela prepara lotes de até
80 mensagens; o usuário escolhe o destino e confirma o envio na interface do
Telegram, depois confere o recebimento no painel. Os originais são mantidos.

O contador representa o histórico encontrado pela página, não uma contagem
autoritativa do servidor. Lotes incertos não são repetidos automaticamente e
conteúdo protegido não é contornado. Guia: [TRANSFERIR-MIDIAS.md](TRANSFERIR-MIDIAS.md).

## Dois modos no popup

O popup tem um seletor no topo: **Criador** (Instagram: Story com link, Maturador, importar perfil) e **Tracker**
(copiar a estrutura de um funil de Telegram para o Hydra Scale). No Tracker, os botões agem na aba aberta:

- Telegram Web: Iniciar/Parar gravação, Capturar a tela e Copiar código do funil.
- Shark Bot: Copiar este fluxo (código SHK1…) e Baixar todos os fluxos.

O que é copiado é a **estrutura** (textos, botões, tempos, preços e ligações). A extensão não baixa as fotos, vídeos e áudios
de outras pessoas. Esse modo de captura de funil é separado da transferência
assistida de mídias descrita acima.

## Clonador de fluxo do Telegram

Abra o Telegram Web (web.telegram.org) e a conversa com o bot que você quer
copiar. No popup ou na janela livre da extensão, selecione **Tracker**:

1. Clique em **Iniciar gravação** e use o bot normalmente (envie /start, toque
   nos botões, avance o funil). Se a conversa já está na tela, use **Capturar a
   tela** no Tracker.
2. A cada mudança de etapa, abra **Etapas e arquivo da captura** e marque a
   seção (Boas-vindas, Prévias, Planos, Order bump, Upsell, Downsell, Packs,
   Entrega, Assinatura). Menus com preço são
   reconhecidos sozinhos.
3. Clique em **Copiar código** (ou **Baixar**) e cole em Bot Telegram > Fluxos >
   Importar de outro bot, no Hydra Scale.

A gravação é local: a extensão só lê as mensagens da tela e não envia nada a
nenhum servidor. Fotos, vídeos e áudios vêm sem o arquivo (apenas o tipo e a
legenda); envie-os de novo no fluxo importado. Copie apenas conteúdo que você
tem direito de usar. Ao atualizar a extensão, o Chrome pede para aprovar o novo
acesso ao web.telegram.org.

## Rotina e console · v3.0.0

No Maturador, a etapa Rotina reúne: converter a conta profissional, publicar
um Story salvo, enviar uma mensagem para a própria conta e navegar no feed ou
Reels, com opções de curtir e salvar posts. Escolha as ações antes de iniciar.
O Story precisa estar completo em Rascunhos e sua publicação é confirmada na
revisão final. A mensagem usa somente o ID autenticado da própria conta e é
enviada uma vez por rotina. Curtidas e salvos respeitam os limites escolhidos
(até cinco de cada) e pulam interações já feitas.

A configuração e a foto escolhida são salvas automaticamente neste navegador,
por usuário e contexto. Senha, código de e-mail e confirmação de publicação
nunca entram nesse rascunho automático. O progresso da execução é salvo pela
extensão. O console mostra resultados, alertas, erros e contadores confirmados;
Baixar relatório exporta as etapas e eventos em texto.

O modo Segundo plano permite continuar enquanto você usa outras abas. O Chrome
e a aba Instagram precisam permanecer abertos. A extensão evita o descarte
automático da aba durante a rotina, sem trocar o foco a cada etapa. O Chrome
ainda pode reduzir temporizadores ou congelar páginas; nesses casos a execução
pode atrasar. O alarme da extensão confere e recupera a execução periodicamente.
O intervalo padrão é cinco segundos, ajustável de dois a sessenta segundos.

A identificação reconhece a barra compacta e também consulta a conta conectada.
Carregamento de página e reconexões temporárias são aguardados automaticamente.
Falhas de uma etapa aparecem no relatório e a rotina segue para as próximas
ações independentes. Conta diferente, login perdido, desafio de identidade ou
pergunta obrigatória do cadastro exigem intervenção. Envios de DM e Story sem
confirmação não são repetidos automaticamente.

## Stories: rascunhos e menção · v2.3.0

Em **Story com link**, escolha a imagem e use **Salvar rascunho** para guardar
o original, link, texto, menção opcional, cores, tamanho e posições. Você pode
dar um nome, fechar a página e continuar depois na seção **Rascunhos**. Ao abrir,
confira a conta e prepare novamente no Instagram. Salvar não publica, não cria
alarme e não exige instalar a extensão. É possível atualizar ou excluir o rascunho.

Os rascunhos ficam no armazenamento do navegador do Estúdio, separados por
usuário, integração e conta. Não são rascunhos internos do Instagram nem uma
sincronização na nuvem. Use o mesmo navegador e endereço do Estúdio para retomá-los;
limpar os dados do site remove esse armazenamento. A imagem original é preservada,
sem incorporar permanentemente o botão e a menção.

Para mencionar, preencha o @usuário e ajuste sua posição na prévia. O Companion
identifica o perfil, desenha sua identificação na imagem e envia metadados de
menção junto com o sticker de link. O ID do perfil precisa corresponder ao nome
informado antes do upload. Ao publicar, a extensão lê o Story para conferir a
menção e o link. Se a menção não voltar na leitura, a tela pede conferência no
Instagram e não repete a publicação. Os testes locais cobrem a carga e a leitura
dos metadados; o comportamento clicável ainda requer teste em uma publicação real.

## Preparar Instagram no Maturador · v2.3.0

A configuração tem quatro etapas: Conta, Identidade, Rotina e Revisão. O Estúdio
usa o @usuário selecionado como referência e procura abas conectadas nessa conta.
Quando mais de uma aba corresponde, você escolhe qual usar. Uma aba de outra
conta não é usada automaticamente. O perfil e o número da aba ficam visíveis.

Durante a execução, o painel mostra a ação atual, etapas confirmadas, tempo de
navegação e histórico com horário dos eventos recebidos da extensão. O histórico
não inclui senha, código de e-mail nem o conteúdo da biografia. Os eventos são
guardados neste perfil do Chrome junto com o andamento e podem ser vistos ao
reabrir o acompanhamento.

No Hydra Scale, abra **Maturador → Preparar Instagram**. Teste a conexão,
selecione a aba e informe o @usuário. Escolha a foto, escreva a bio, configure
o tipo de conta profissional e, se desejar, uma sessão de navegação no feed
ou nos Reels. Revise os dados e clique em **Iniciar preparação**.

O acompanhamento mostra a etapa atual e permite pausar, continuar ou cancelar.
Se uma alteração ficar sem confirmação, confira o Instagram antes de continuar.
Foto e conversão profissional podem ser registradas como conferidas por você;
essa confirmação fica identificada no acompanhamento. A bio é conferida depois
de recarregar a página. A navegação pode continuar em outras abas quando Segundo plano estiver ativado.

Para cadastrar uma conta, escolha **Cadastrar uma nova conta**, informe seus
dados e use um perfil do Chrome sem outra conta do Instagram conectada.
A extensão preenche o formulário e acompanha as telas conhecidas. Quando uma
tela exigir intervenção, conclua-a no Instagram e continue pelo Maturador.
A senha e o código de confirmação não são salvos no armazenamento da extensão
nem enviados ao servidor do Estúdio. Se o Chrome reiniciar, pode ser necessário
informar a senha novamente.

Para usar o Gmail, clique no ícone da extensão e em **Permitir leitura do código
no Gmail**. É uma permissão opcional. Deixe uma única aba do Gmail aberta,
expanda a mensagem de confirmação e os detalhes do destinatário e clique em
**Ler código da mensagem aberta no Gmail** no Maturador. A extensão verifica
remetente do Instagram, destinatário do cadastro e código único na mensagem;
não procura automaticamente na caixa de entrada. Você também pode colar o código.

Uma preparação é executada por vez neste perfil do Chrome. As abas compartilham
a sessão do Instagram. Fechar a aba ou reiniciar o Chrome pausa o fluxo. Se a
aba tiver sido fechada, cancele o acompanhamento antigo e inicie uma preparação
na aba reaberta. O andamento fica neste perfil do Chrome, separado por origem
do Estúdio, usuário e contexto de conta. Não há sincronização desse andamento
com outros computadores.

Estas ações dependem das telas do Instagram e ainda requerem validação na conta
real. Uma tela desconhecida, login, desafio ou ausência de confirmação interrompe
a sequência. Mantenha o Chrome aberto. Este fluxo é independente da programação
de conteúdo pelo provedor no Maturador e dos Stories descritos abaixo.

Prepara e publica um Story com link pelo Chrome, usando a conta já conectada ao Instagram. O Companion apresenta uma prévia própria na aba Instagram; não depende de o menu Postar oferecer um editor de Story.

## Usar

1. Extraia o ZIP e carregue a pasta com `manifest.json` em `chrome://extensions`, com Modo do desenvolvedor ativado.
2. Abra o Instagram e o Hydra Scale no mesmo perfil do Chrome. Recarregue as duas páginas depois de atualizar a extensão.
3. Em Story com link, teste a conexão, escolha um JPEG vertical 9:16 de até 10 MB, informe o link HTTPS e o texto do botão.
4. Clique em Preparar no Instagram. A extensão valida a conta e o link, compõe a imagem com as opções escolhidas e envia a imagem ao armazenamento do Instagram sem publicá-la.
5. Confira conta, imagem e destino na prévia aberta no Chrome. Volte ao Estúdio, escolha Publicar agora ou Agendar e confirme.

## Agendar

Depois de preparar e revisar, escolha Agendar, informe data e hora no fuso do computador e confirme. Os agendamentos aparecem em Agendamentos neste Chrome, com status e cancelamento. A imagem é guardada localmente e reenviada no horário escolhido; a fila não depende de manter a aba do Estúdio aberta.

Mantenha o computador ligado, o Chrome aberto e a conta correta conectada no horário do envio. O Chrome não acorda o computador. Se o atraso superar cinco minutos, o job fica como horário perdido e não publica automaticamente. Depois de um envio interrompido, o status pede conferência manual para evitar duplicatas. A fila é restaurada quando o serviço da extensão reinicia; ela pertence a este perfil do Chrome e não é sincronizada entre computadores.

A posição, tamanho, cores e texto são desenhados na imagem; a publicação inclui uma região interativa `story_link` nas mesmas coordenadas. Uma imagem desenhada sem essa região não é considerada Story com link.

## Sessão e confirmação

As permissões `cookies` e `declarativeNetRequestWithHostAccess` permitem usar a sessão conectada e o transporte de mídia do Instagram. `alarms` executa os agendamentos e `unlimitedStorage` guarda as imagens da fila local. A extensão lê somente os cookies necessários de `instagram.com`, mantém a autenticação em memória e envia as requisições de publicação diretamente ao Instagram. Senhas e cookies não são enviados ao Hydra Scale nem gravados nos rascunhos. A regra de compatibilidade de rede se limita às requisições da própria extensão para `i.instagram.com`.

O transporte usa a interface de sessão do Instagram, que não é a API pública Graph e pode mudar. Erros de login, desafios ou rejeições interrompem a operação; a extensão não resolve desafios automaticamente.

Cada publicação fica vinculada à conta, rascunho e imagem preparados. O sucesso exige um identificador de mídia retornado pelo Instagram. A extensão consulta a mídia e os Stories publicados para conferir o destino clicável. Se o envio ficar incerto, bloqueia uma nova tentativa: confira o perfil antes de preparar outra publicação. Não há repetição automática de envios.

Uma prévia preparada comprova validação de conta/link e recebimento da imagem, mas não comprova a publicação nem que o link já está clicável para seguidores. A validação completa exige a publicação e a leitura de volta do Story.

## Cadastro em lista (Gmail + Instagram) · v3.0.0

- Em **Criar conta**, informe Gmail e senha do Gmail lado a lado, um @usuário por linha e uma senha padrão do Instagram. Aceita de 1 a 20 contas.
- Antes de iniciar, clique no ícone da extensão em **Permitir Gmail e login Google** (permissão opcional restrita a `mail.google.com` e `accounts.google.com`).
- Use um perfil do Chrome **sem Instagram conectado**. A extensão nunca remove uma sessão que ela não criou.
- As senhas ficam apenas em `chrome.storage.session` (memória da extensão, contextos confiáveis). Não vão para autosave, relatório, status do site nem para o conteúdo do Instagram. São apagadas ao terminar ou cancelar; se o Chrome reiniciar, o Maturador pede para digitá-las de novo.
- 2FA, CAPTCHA, consentimento do Google e conta divergente interrompem o fluxo e aguardam você. Nada é contornado.
- Os seletores do Gmail e do login Google foram validados apenas com DOM de teste; podem variar na página real.
## Exportar fluxos do Shark Bot

Com a extensão instalada, o Shark Bot (sharkbot.com.br) ganha um painel **Exportar para o Hydra Scale** no canto
inferior esquerdo:

- **Copiar código**: copia um código `SHK1…` com o fluxo inteiro (blocos, textos, tempos, preços e ligações).
  Cole em Bot Telegram > Fluxos > Importar de outro bot.
- **Baixar todos os fluxos**: baixa um arquivo `.json` com todos os fluxos que aparecem em Meus Fluxos.
  Escolha esse arquivo no mesmo importador e cada fluxo n8n vira um fluxo seu.

O código curto do Shark Bot (`SHK-XXXXXXXX`) e o da Raven (`RVN-…`) só funcionam dentro das próprias plataformas, que
exigem o seu login; por isso a extensão lê o fluxo pela sua sessão. Nada é enviado a servidores: o código e o arquivo
ficam com você. A extensão remove identificadores da conta, do bot e do grupo, e nunca lê a lista de bots (onde ficam os
tokens). Mídias vêm só com o link; use "Copiar mídias para o Telegram" depois de importar.

## Companion · v4.18.0

A clonagem do ZIP agora distribui as publicações por conta. Ao começar agora, apenas o primeiro post é imediato; os seguintes ficam agendados, por padrão a cada 4 horas. O seletor permite 1, 2, 4, 12 ou 24 horas, e o resumo mostra cada horário. Uma recusa explícita de spam, checkpoint ou limite de requisições interrompe os próximos envios. A recuperação da fila exige confirmação e mantém os horários guardados. Isso não garante que a plataforma aceite os posts nem altera os agendamentos já criados.

## Tracker Instagram · v4.17.0

1. Entre no Instagram neste Chrome. Abra **Tracker → Acervo do Instagram** no Companion.
2. Use o perfil aberto ou informe o @/URL. Adicione quantos perfis de origem precisar.
3. **Carregar perfil** prepara a lista de publicações. Revise os cards, filtre fotos/vídeos/Reels e marque os desejados. Informe a quantidade e clique em **Baixar**. Esse botão usa a lista carregada e não inicia outra varredura. Para ampliar a lista, use **Carregar todas as publicações** antes de baixar. A captura auxiliar usa uma janela sem foco; os vídeos completos ficam em `reels/`, com legendas no manifesto e em TXT.
4. Em **Hydra Scale → Importar perfil**, selecione todos os ZIPs e todas as partes geradas. O navegador reúne os carrosséis e mantém as origens separadas.
5. Marque os destinos conectados. Escolha publicar agora ou agendar data e hora, revise a prévia e inicie a clonagem.

O download usa a sessão já conectada; não exige Python, credenciais de API ou outro programa. Percorre as páginas do feed e dos Reels acessíveis. Não inclui Stories/destaques nesta captura. Restrição de acesso, paginação interrompida e falhas de mídia aparecem como pendências no resultado e nos manifestos. Uma captura parcial não comprova que todos os posts do perfil foram baixados.

Cada mídia tem limite técnico de 400 MB. Acervos grandes são divididos automaticamente em ZIPs menores; não há uma quantidade fixa de posts por download. O importador abre cada arquivo sob demanda e aceita até 20.000 posts / 50.000 arquivos por perfil em uma seleção. Partes faltantes deixam carrosséis incompletos desmarcados.

Foto e bio podem ser guardadas para cada destino no Maturador deste navegador. Para aplicá-las no Instagram, selecione o destino, conecte a sessão correspondente e revise/inicie o preparo. Isso não troca o @usuário nem publica durante a captura. Duas origens podem alimentar os posts de um destino, mas o preparo de foto/bio exige uma única origem por destino.

Posts já importados no destino são preservados e não são reagendados. Após um erro de agendamento, confira o status em Posts antes de repetir; não há repetição automática de um envio sem confirmação. Os arquivos ZIP não incluem cookies nem credenciais da sessão.


### Central de códigos
Abra **Central de códigos do Instagram** no popup. Funciona independentemente de uma fila do Maturador. Mantenha suas caixas Gmail/Outlook abertas neste Chrome e autorize os provedores. Mostra códigos encontrados nas mensagens carregadas, caixa, tipo, tempo e botão Copiar; leitura a cada 10 segundos. Para conteúdo sem remetente verificável no preview, abra a mensagem e expanda os detalhes. Não navega pela caixa nem troca contas. Dados apenas na memória da aba; fechar apaga. O tempo é de recebimento quando disponível, ou de detecção quando não é possível ler a data.


### 4.155.0 — Estúdio do Maturador
Identificar contas lê o diálogo oficial Trocar de conta no Instagram. A referência fornece nome, bio e foto ao novo fluxo Contas → Perfil → Revisão do painel. A descoberta não autentica nem muda a conta. Conclua verificações de segurança no próprio Instagram; o lote não as contorna.


### 4.156.0 — Captura de fluxo e revisão visual

1. Abra o bot no Telegram Web e ligue a gravação antes de percorrer os caminhos como cliente.
2. Após chegar ao ponto desejado, use Capturar histórico completo sem trocar de conversa. A leitura percorre o histórico disponível, tem limite de duração e não clica em escolhas nem envia mensagens.
3. Carregue as fotos, vídeos e áudios que ainda faltarem. Ver fluxo e mídias mostra cada etapa e suas pausas.
4. Baixar ZIP só é liberado após os arquivos capturados terminarem; o pacote inclui visualizar-fluxo.html para revisão offline, funil.json e midias/.

Mídias ficam na memória da aba. Ao recarregar, mensagens restauram, mas os arquivos precisam ser carregados novamente. Conversas diferentes não são misturadas. Capturas antigas sem identidade de conversa precisam ser limpas antes de gravar outra. Pausas exatas e cliques dependem da gravação ao vivo; o histórico sem horário não inventa esses tempos. Os caminhos ainda não visitados ficam pendentes no editor.


### 4.157.0 — Maturador com acervo integrado
O painel passa a aceitar a pasta/ZIP do perfil na etapa Perfil, com foto, bio, nome, posts e legendas no mesmo fluxo. A identidade segue pela extensão; os posts são preparados e enviados à API em rodadas com intervalo por conta. Opção para alternar fotos do feed como avatar, incluindo capas de vídeos quando não há fotos no acervo. Atualize painel e extensão juntos.
