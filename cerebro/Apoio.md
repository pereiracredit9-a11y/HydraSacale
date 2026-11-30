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
