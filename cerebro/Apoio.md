# Apoio

## 28/11/2026 — Contas de e-mail próprias (Companion 4.141.0)

- Pedido: escolher Gmail/Outlook conectado para receber o código de confirmação do cadastro.
- Resposta: implementado localmente; validação real pendente.
- Feito: seletor Usar minhas contas junto da compra, mensagem existente de detecção ligada ao formulário, seleção sem senha nem compra, preservação da lista e rejeição de aliases duplicados. Outlook conectado preserva sessão Microsoft durante tentativa de seleção. Versões e cache sincronizados.
- Testes: 139/139 nos dez arquivos do fluxo; após acrescentar teste de clique no controlador, 7/7 no arquivo novo (140 testes distintos aprovados no total). Nenhum teste falhou.
- Para olhar: depende de caixas abertas no mesmo perfil do Chrome e permissão opcional; Gmail identifica contas das abas abertas. Fluxo visual, caixa real e criação real no Instagram não testados. Sem commit, push ou deploy.

## 4.142.0 — Maturador redesenhado e permissões de e-mail (28/11/2026)

- Interface organizada em Conta, Perfil e Rotina, com etapas horizontais, visual verde suave e layout responsivo. Minhas contas é a origem inicial; compra/Temp.tf ficam em painel separado. Sem e-mail próprio escolhido, Continuar bloqueia com orientação.
- Gmail/Outlook: cartões de acesso e seleção, diagnóstico completo preservado, página da extensão para conceder permissão com clique explícito e escopo fixo por provedor. Popup abre a mesma página. Novo comando EMAIL_ACCESS validado pelo worker e ponte; recursos incluídos no ZIP.
- Removidos os cartões e as entradas de criação dos modelos Fluxo Essencial e Fluxo Raposa. Dados de fluxos já existentes seguem compatíveis. Checklist sem pendência falsa de nascimento; lista manual recolhida para reduzir repetição.
- Testes do Maturador, permissão, pacote e ponte: 291/291 aprovados. Prévia isolada conferida em desktop 1440px e celular 390px, com seleção, bloqueio sem e-mail e navegação Conta/Perfil/Rotina. Aceite nativo da permissão e cadastro/e-mail reais não testados. Sem commit, push ou deploy.

## 4.143.0 — Maturador Mono e abertura com queda visível (28/11/2026)

- Maturador em preto e branco, sem a paleta verde: cabeçalho editorial com personagens de pelagem do próprio projeto, bonequinhos nas etapas e permissões, faixa branca de entrada, seleção de e-mail em alto contraste e campos/ações neutros. Prévia isolada conferida em 1440px e 390px sem rolagem horizontal.
- Abertura: queda de 3,6s, sequência total de 7,8s, movimento contado pelos quadros renderizados para não pular fases em telas lentas. 16/28 personagens e seis texturas reutilizadas reduzem a geração de pelagem. Temporizadores de segurança atualizados, Pular/Escape e movimento reduzido preservados. Nome em Hydra Scale, sem caixa alta e com peso menor.
- Validação: 74 testes de Mono Bots, abertura, Maturador, permissões, ponte e pacote aprovados. Conferência visual da turma na base aos 3s e nome após a dispersão, com relógio de animação controlado na prévia. Sem teste de e-mail/cadastro real ou aceite nativo Chrome. Sem commit, push ou deploy.

## 4.144.0 — Contraste da conta e personagens por etapa (30/11/2026)

- Corrigido nome quase invisível no cartão de e-mail selecionado: texto e preenchimento WebKit explicitamente escuros sobre fundo claro, incluindo estado desabilitado. Conferido por estilo computado nos temas monobots e light: rgb(17,17,17) sobre rgb(241,241,241), opacidade 1.
- Personagens do Maturador coloridos e distintos: Conta laranja, Perfil roxo, Rotina verde; cabeçalho e provedores também usam cores. Números de etapa e indicadores de conclusão separados do avatar; removido pseudo-elemento antigo que sobrepunha o check ao boneco. Base da interface permanece preta e branca.
- Validação: 74/74 testes de Mono, Maturador, permissões, ponte e pacote aprovados; prévia isolada verificada em 1440px e 390px, incluindo Conta/Perfil concluídos e Rotina ativa. Sem overflow horizontal. Nenhum cadastro/e-mail real ou aceite nativo de permissão testado nesta correção. Sem commit, push ou deploy.

## 4.145.0 — Código ao vivo, painel estável e fila por e-mail (30/11/2026)

- Dock: cartão de confirmação com esperando, recebido/enviando e confirmado; código temporário da caixa atual só é exposto à dock da aba Instagram proprietária. O resumo do painel recebe apenas metadados. Lista atualizada por chave preserva elementos, resultados e rolagem; hover/foco não abrem mais o painel, e abrir/recolher é guardado com revisão própria.
- Profissional: reconhece o modal Trocar para um perfil profissional e o final Seu perfil de criador de conteúdo do Instagram está pronto. O botão Concluir é tratado também na verificação de uma etapa anterior.
- Fila: e-mails numerados na ordem de escolha, setas para reordenar/remover e quantidade de 1 a 5 perfis por caixa própria, até 20 perfis no lote. Agrupa aliases no limite da mesma caixa, mantém @usuários distintos e preserva senhas temporárias na reordenação.
- Falhas: resultado da conta é registrado e as etapas restantes marcadas como não executadas antes de seguir ao próximo perfil/e-mail. Erros de cadastro, limite de tentativas e tempo esgotado do código não prendem o lote. Sessão inesperada, credenciais expiradas e verificações de segurança continuam exigindo ação do usuário.
- Testes: suíte direcionada com 333 testes, 332 aprovados e 1 UI opcional ignorado; 48 de cadastro/fila repetidos após ajuste para rotinas antigas, todos aprovados. Casos novos: ordem A1/A2 com falha/A3/B1/B2, código restrito à aba, expiração sem código, quantidade/aliases, modal e final profissional PT-BR.
- UI: runner Chrome headless expirou no ambiente; a mesma página de asserções executou no Maestri Portal e retornou OK (abertura explícita, espera/código recebido, nós preservados, pausa, Escape e texto seguro). Fila conferida no celular com seleção real dos controles: 3 Gmail seguidos de 2 Outlook após reordenar. Dados sintéticos; não foi feito cadastro real, acesso a caixa real, publicação, commit, push ou deploy.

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

## 4.150.0 — Continuidade da maturação e retomada da sessão (30/11/2026)

- Pedido: manter a primeira conta maturando enquanto a próxima cadastra; investigar retorno ao login e organizar o progresso. Implementação local, homologação real pendente.
- Motor: retoma tela normal de login após tentativa de código ou durante a rotina, somente no cadastro iniciado e usuário esperado. Grava a intenção antes do clique; uma tentativa automática e 30s para confirmar acesso. Falha, CAPTCHA/2FA ou conta diferente preservam etapas e aguardam pessoa. Senha temporária não aparece em relatórios/logs.
- Confirmação: código preenchido não é cadastro concluído. Confere identidade autenticada mesmo sem barra lateral carregada e não navega repetidamente para edição a partir do login. Cada guia informa carregamento real pelos eventos de navegação/DOM.
- Isolamento e progresso: libera a próxima confirmação enquanto a primeira termina todas as etapas. Contextos permanecem abertos após a rotina, para conferência. Fechar janelas concluídas preserva resultados e não fecha conta ativa. Painel separa cadastros confirmados, rotinas concluídas e todas as etapas de cada conta.
- Testes: 362 testes direcionados, 360 aprovados, zero falhas e dois opcionais de navegador ignorados. Integração com motor real em adaptadores simulados: primeira volta ao login, recupera acesso, segunda confirma durante a bio da primeira, ambas concluem cadastro/foto/bio/profissional/Story/DM/navegação/seguir, sem apagar cookies ou fechar contextos prematuramente. Outros casos cobrem tentativa única, continuação manual, CAPTCHA/2FA/conta diferente, progresso e fechamento só das finalizadas.
- Limites: sem cadastro, envio ou leitura de caixa real. Leitura da janela Chrome via Computer Use não foi autorizada a tempo; não foi possível confirmar se a conta da execução anterior foi criada. A correção foi validada em simulação. Git inicial limpo; safe.directory aplicado somente no comando e para esta pasta autorizada, sem alterar configuração persistente. Terminal principal indisponível; aviso final Maestri pendente, relatório registrado aqui.
- Versões/cache sincronizados, ZIPs 4.150.0 regenerados e históricos preservados. Sem commit, push ou deploy executados.


## Companion 4.151.0 — central de códigos e Outlook

Pedido: reunir códigos do Instagram para copiar manualmente e corrigir a identificação de contas no Outlook com acesso permitido.

Resposta: ✅ Implementação local concluída. Nova central em `email-codes.html`, acessível pelo popup e por “Seus códigos” no Maturador. Mostra caixa, tipo, código, idade, filtro por e-mail, copiar, abrir caixa, pausar e limpar. Leitura a cada 10 segundos enquanto a central está aberta; dados só em memória nesta aba, sem servidor ou armazenamento persistente. Somente páginas autorizadas, licença ativa e remetente do domínio Instagram; remetente pelo nome não basta. Horário desconhecido é exibido como detecção. Mensagens ambíguas são ignoradas.

Outlook: ampliados os seletores do avatar, com fallback independente nos quadros autorizados e shadow DOM; lê somente identidade da conta, nunca e-mail de remetentes como conta. Teste reproduz título sem endereço e novo botão que o leitor anterior não reconhecia.

Testes: suíte selecionada com 373 verificações: 371 aprovadas, 0 falhas, 2 testes opcionais de navegador ignorados. Depois, regressão adicional da identificação e suíte específica: 25/25 aprovados. Teste adicional de código aberto no Outlook e destinatário incorreto também passou. Total distinto: 375 verificações, 373 aprovadas, 2 ignoradas (100% das executadas). Sintaxe dos três novos scripts e git diff --check aprovados.

Para olhar: não foi validado em caixa real ou Chrome interativo. Leitura acompanha mensagens carregadas; pode exigir abrir o e-mail e expandir remetente/detalhes quando o preview não oferece dados. Não percorre automaticamente todas as mensagens nem contas fechadas. Central deve permanecer aberta; códigos não sobrevivem ao fechamento.

ZIPs 4.151.0 e cache v187 sincronizados; históricos preservados. Sem commit, push ou deploy. Comunicação Maestri indisponível: list/debug informaram MAESTRI_PIPE ausente neste terminal; aviso ao Cérebro não foi enviado.


## Companion 4.152.0 — continuação após login e várias contas Outlook

Pedido: uma conta criada/logada parava antes da maturação e bloqueava as demais; identificação Outlook retornava só uma conta.

Resposta: ✅ Correções locais, sem execução em contas reais. Conferência do cadastro tolera resposta DOM nula e mantém confirmação autenticada da conta esperada; antes a leitura de username em null interrompia o cadastro. O adaptador CDP agora seleciona somente o contexto isolado do quadro principal, ignora contextos/eventos de iframes e refaz a referência após navegação/limpeza de contextos. Sem repetir submissões, remover verificações ou alterar a serialização dos códigos.

Outlook: identificação reúne caixas abertas com contas expostas pelo seletor oficial Microsoft em uma aba temporária da extensão, sem digitar credenciais, clicar para trocar login ou navegar a caixa aberta. Fecha somente sua aba de consulta. Distingue contas lembradas (podem pedir login) de caixas ativas; não garante enumerar contas que a Microsoft não expõe.

Testes: 377 verificações, 375 aprovadas, 0 falhas, 2 opcionais de navegador ignoradas (100% das executadas). Regressão com motores reais em adaptadores simulados: login após código, resposta DOM nula, primeira em bio enquanto segunda confirma e todas as etapas concluídas. Regressões CDP com iframe após login, eventos somente do quadro principal, troca/limpeza de contexto; Outlook com uma caixa ativa e mais três no seletor. Sem validar as contas reais da imagem.

Versão 4.152.0, cache v188, ZIPs da extensão e auxiliar sincronizados, históricos preservados. Instalar somente a extensão não atualiza o auxiliar nem o painel em produção. Fila em memória do auxiliar antigo não é migrada ao encerrar. Sem commit, push ou deploy.

Comunicação: maestri list/debug novamente indisponíveis por MAESTRI_PIPE ausente. Aviso ao Cérebro pendente; relatório completo nesta nota.


## Companion 4.153.0 — foto sem fetch, etapas independentes e acompanhamento da fila

Pedido: cadastro confirmado, erro “Failed to fetch” na foto, bio/profissional/DM/navegação marcadas como não executadas; outras janelas paradas/pausadas.

Resposta: ✅ Correção local. A foto JPG/PNG já validada em data URL é convertida diretamente em File por bytes, sem fetch no documento do Instagram; valida formato e até 5 MB. Erro ordinário após cadastro confirmado marca apenas a etapa e preserva as demais; a rotina termina com erros honestos em vez de cancelar tudo. Verificação de conta, CAPTCHA, 2FA e bloqueios continuam parando a conta quando necessário.

Acompanhamento do auxiliar: função compartilhada entre painel e alarme Chrome a cada 30 s, apenas para fila ativa, contexto autorizado e licença liberada. Mantém leitura de códigos/heartbeat mesmo com painel sem foco ou fechado. Não retoma pausa manual. O timeout de conexão passou para 120 s e agora informa pausa automática por ausência de conexão em vez de acusar “pausada por você”.

Testes: 379 verificações, 377 aprovadas, 0 falhas, 2 opcionais de navegador ignoradas (100% das executadas). Teste de foto real em DOM simulado com fetch lançando Failed to fetch confirma os bytes recebidos pelo campo. Motor real em adaptadores simulados: primeira confirma cadastro, foto falha, bio/profissional/Story/DM/navegação/seguir continuam; segunda confirma enquanto primeira faz bio. Alarme testado sem document/window, com licença ausente/ativa e fila inativa; não envia controle de retomada.

Para olhar: sem leitura/teste em contas reais e sem alterar janelas do usuário. Prints confirmam erro na foto e estados pausados; não comprovam por si só o motivo da pausa de cada janela. Atualize painel, extensão e auxiliar juntos. A fila em memória do auxiliar antigo não migra ao encerrá-lo; as contas já criadas permanecem contas criadas e não devem ser recadastradas para refazer a preparação.

Versão 4.153.0/cache v189 sincronizados; ZIPs regenerados e históricos preservados. Sem commit, push ou deploy.

Comunicação: aviso ao Cérebro pendente; maestri list/debug indisponíveis por MAESTRI_PIPE ausente neste terminal.


## Companion 4.154.0 — foto de avatar não pode virar publicação

Pedido: o fluxo enviou a imagem como post em vez de foto do perfil; faltava também concluir a confirmação profissional. Limpeza de histórico/configuração autorizada anteriormente concluída pelo navegador: removidos somente os bancos seu-estudio-maturador-config e seu-estudio-maturador-historico, recarregado e verificado Etapa 1 / histórico 0; Cofre, cookies e logins preservados. Aba duplicada do painel fechada para evitar regravar estado antigo.

Resposta: ✅ Correção local. Removida a busca global pelo primeiro input de imagem. Foto só roda na rota Editar perfil, com botão específico dentro do main; captura o input acionado por esse botão, impede abrir seletor nativo e rejeita input múltiplo/sem tipo de imagem/vínculo ausente. Bloqueia compositor de publicação antes de enviar e interrompe se ele surgir depois, sem clicar Compartilhar. A conclusão depende da troca do avatar da conta correta confirmada pela sessão, sem usar a imagem de um post como sucesso. Recorte/Salvar restritos ao diálogo de foto do perfil. Mantém proteção contra reenvio após resultado incerto.

Conta profissional: modal específico tem prioridade sobre a categoria; reconhece Continuar como botão, link ou texto clicável dentro do modal. Retomada verifica e percorre a etapa visível, sem parar antes dessa confirmação. Final já pronto continua reconhecido.

Testes: 383 verificações, 381 aprovadas, 0 falhas, 2 opcionais de navegador ignoradas (100% das executadas). Casos: uploader global de post antes do uploader do avatar, compositor aberto, rota errada, campo múltiplo, ausência de vínculo, retomada sem repetir envio e modal profissional com CTA em span/link. Nenhum teste publicou, apagou posts ou alterou perfis reais.

Limites: sem validar novo upload/conversão em conta real. O post indevido mostrado pelo usuário não foi excluído (não solicitado). Pacotes 4.154.0 gerados; cache v190 e versões sincronizados; históricos ZIP preservados. Sem commit, push ou deploy.

Aviso ao Cérebro pendente: maestri list/debug indisponíveis por MAESTRI_PIPE ausente.


## 30/11/2026 — Maturador unificado · Companion 4.155.0

Pedido: refazer o design e reunir seleção de contas, identidade visual e reprodução de conteúdo.

Resposta: ✅ implementação local; ⚠️ conferência visual no navegador e execução com contas reais pendentes.

Feito: nova interface Contas → Perfil → Revisão, superfícies pretas e brancas, personagens Mono coloridos, cartões selecionáveis com contraste explícito, resumo lateral e adaptação para celular. A extensão lê o seletor oficial Trocar de conta, sem trocar ou autenticar perfis durante a descoberta. Referência carrega nome, bio e foto com origem CDN validada; aplicação sequencial reutiliza o motor de identidade e gera finais de @. Conteúdo usa o parser de pastas/ZIP e o publicador do importador; conexões ativas são conferidas novamente antes do envio, com data, intervalo e revisão por destino. Identidade funciona sem API. Criação de contas e rotinas anteriores preservadas em preparação avançada. Pausa por conta, retomada dos sucessos em memória e interrupção em verificações de segurança.

Testes: suíte relacionada com 447 testes, 445 aprovados, 2 opcionais pulados e 0 falhas; após adicionar teste de navegação com DOM simulado, subconjunto de 64/64 aprovado (13 cenários novos ao todo). Nenhuma publicação real. Tentativa de prévia headless falhou porque o Chrome de teste encerrou antes de renderizar; não validado visualmente. Pacotes Companion e auxiliar 4.155.0 gerados; históricos preservados. Sem commit/push/deploy por este agente.

Para olhar: abrir o painel local com a extensão nova e conferir o seletor oficial em seu Chrome, referências, legibilidade desktop/celular e conexão de conteúdo. As seleções e o resultado deste novo estúdio ficam em memória nesta aba.

Comunicação: maestri list e maestri debug falharam: MAESTRI_PIPE não definido. Não foi possível avisar o Cérebro neste terminal.


## 30/11/2026 — Telegram Studio · Companion 4.156.0

Pedido: redesenhar bots/fluxos/grupos e captura de funil, preservar mídias, pausas e escolhas; criar variações, aplicar identidade e padronizar três planos com downsell percentual.

Resposta: ✅ código e pacotes locais; ⚠️ conferência visual e ensaio em bot real pendentes.

Feito: folha visual dedicada em preto/branco com personagens Mono, nova biblioteca com captura em destaque e modelos recolhidos; Fluxo completo é a entrada do editor, com mídia real, mensagens, pausas, botões e ligações. Mudar variações edita textos/mídias em cópia, com validação HTTPS e separação dos fileIds antigos. Base de 3 planos mantém valores/durações separados e mesmo caminho de mensagens/entrega após pagar; sem pagamento não libera a entrega; após espera configurável oferece Pix com desconto percentual. Boas-vindas, perguntas, pausas e sequência comum após pagamento são reaproveitadas quando identificáveis, e a nova cópia fica para revisão.

Extensão: gravação ao vivo + varredura limitada do histórico; trava de conversa evita misturas; metadados restaurados não fingem que os blobs continuam em memória. Faixas HTTP são verificadas para não salvar vídeo parcial. Compartilhamento de arquivo entre mensagens não deixa a segunda pendente. Revisão local e HTML offline no ZIP. Download completo bloqueado se houver mídia pendente; captura fiel não reduz tudo a 15 passos nem inventa caminhos não observados. Valores nos botões são sugeridos ao montar a base; dados continuam editáveis.

Identidade: endpoint autenticado/por dono aplica setMyName e setMyProfilePhoto com multipart JPEG (sem enviar foto para chat); retorno informa sucesso parcial. Sincronização getMe. Restrição documentada: @ principal de bot existente não é renomeável; novo @ exige novo bot no BotFather, depois conexão e aplicação do fluxo. Fontes: https://core.telegram.org/bots/api#setmyprofilephoto e https://core.telegram.org/bots/features#creating-a-new-bot.

Testes: 532 cenários relacionados, 527 aprovados, 0 falhas, 5 opcionais pulados; 100% das executadas. Cobrem pagamento dos 3 planos, espera, desconto por plano, entrega comum sem duplicar, preservação de mensagens/pausas, mídia parcial, conversa trocada, variações, sanitização e aplicação de identidade com dono/sucesso parcial. Sintaxe verificada. Tentativa de renderização com navegador isolado encerrou com Chrome fechado; HTML das três telas foi gerado em pasta temporária, sem afirmar QA visual. Nenhuma mensagem, cobrança, migração ou perfil real alterado. Sem commit/push/deploy.

Para olhar: carregar painel local + Companion 4.156.0, gravar uma conversa autorizada com todos os caminhos desejados, conferir qualidade das mídias e pausas, importar e revisar antes de vincular/ativar. Upload de mídia do produto mantém limite de 50 MB por arquivo; arquivos maiores ficam indicados para revisão, preservados no ZIP. Grupos e demais ações existentes foram mantidos.

Aviso ao Cérebro: maestri list/debug falharam por MAESTRI_PIPE ausente; comunicação indisponível neste terminal.


## 30/11/2026 — Acervo integrado e rodadas · Companion 4.157.0

Pedido: importar pasta/ZIP do perfil dentro do Maturador, visualizar foto/nome/bio e posts reais, alternar fotos do feed como avatar e publicar o mesmo post em todas as contas com intervalo configurável por conta.

Resposta: ✅ implementação local e testes automatizados; ⚠️ validação visual e execução real pendentes.

Feito: etapa Perfil tem entradas de pasta e ZIP, prévia de identidade com grade do feed, escolha de fonte em importação múltipla, edição de nome/bio/base do @. Usa o mesmo pacote para os posts sem pedir novamente os arquivos. Grade de fotos e players de vídeo com legendas editáveis, controle de seleção e paginação; prévias carregam gradualmente, duas mídias por vez, conforme entram na tela, e URLs são liberadas ao trocar acervo/conta. Rotação de avatar segue ordem dos destinos e intercala fotos JPG/PNG; se só há vídeos usa quadros locais. Prévia da revisão mostra avatar preparado por destino. Leitura da identidade reaproveita o sanitizador já testado do importador.

Publicador: preparação de todas as mídias primeiro; depois fixa o relógio das rodadas e confirma post 1 em todos, post 2 em todos e assim por diante. Intervalo em minutos com presets e exemplo visual, padrão 3 minutos. API das contas é reconferida; data que passou durante upload bloqueia início e mantém rascunhos. Consulta itens duplicados antes de confirmar envios, preserva o que já foi agendado/publicado e interrompe respostas incertas. Ajustar agenda/conteúdo não refaz identidades concluídas. Recursos anteriores do importador mantêm o comportamento padrão.

Testes: 456 cenários relacionados, 455 aprovados, 0 falhas e 1 opcional pulado; 100% dos executados. Após ajuste de preservação da identidade ao mudar intervalo, subconjunto de 24/24 aprovado. Casos novos cobrem pasta real sintética com metadados/mídias, prévia no Maturador, rotação/fallback de capa, avatares por conta, falha de conversão antes de alterações, preparação completa antes da publicação, ordem por rodada, bloqueio por arquivo com erro, retomada sem duplicar, resultado incerto e data vencida durante upload. Sem envios/publicações reais.

Revisão visual: Computer Use foi encerrado porque não conseguiu identificar a URL atual do navegador Windows com confiança suficiente para aplicar a política. Nenhum input na interface foi executado; não contornado nem tentado por outro mecanismo. Conferência visual pendente.

Pacotes 4.157.0 sincronizados, cache v193, históricos preservados. Sem commit/push/deploy por este agente. Para olhar: importar um acervo autorizado, revisar capas e avatares no Chrome e conferir os horários em Revisão antes de executar.

Aviso ao Cérebro pendente: maestri list/debug indisponíveis por MAESTRI_PIPE ausente.


## 30/11/2026 — Companion 4.158.0: carregar mídias do funil

Pedido: dar play/carregar todas as mídias pela extensão e organizar a tela de captura. Resposta: ✅ implementação local; ⚠️ homologação real pendente.

Feito: botão Carregar todas as mídias percorre o histórico e tenta controles locais de vídeo/áudio/imagem, sem respostas do bot; restaura players e rolagem. Interromper mantém o que já foi salvo. Eventos play/loadeddata/metadados/load e atributo src acionam coleta inclusive após desligar gravação. Pendências por mensagem informam bloqueio do play, erro de rede/arquivo ou indisponibilidade. Timeout de 30s por resposta; HTML/playlists/partes incompletas não entram no ZIP completo. Interface com captura e revisão/download, uma ação principal, botões compactos, lista rolável de pendências e bloqueio de ações concorrentes.

Testes: 194 relacionados, 190 aprovados, 0 falhas e 4 opcionais ignorados (100% dos executados). Após ajuste final de restauração/controles aninhados, 14/14 da captura passaram. Novos casos: mídia carregada depois da captura com gravação desligada; play automático e restauração; autoplay bloqueado; mudança de conversa; exclusão de respostas/links; interrupção; HTML inválido. Sem operação real no Telegram e sem conferência visual nesta entrega.

Pacotes extensão e auxiliar 4.158.0 gerados, três aliases do ZIP conferidos byte a byte com a origem, cache v194, históricos preservados; git diff --check OK. Sem commit/push/deploy por este agente.

Para olhar: atualizar Companion e recarregar Telegram; capturar histórico autorizado e usar Carregar todas as mídias. Validar seletores Web A/K e mídia em player externo (não se associa automaticamente a outra mensagem sem origem confirmada). Arquivos indisponíveis/players bloqueados continuam pendentes, sem fingir sucesso.

Aviso ao Cérebro pendente: maestri list/debug falharam por MAESTRI_PIPE ausente.
