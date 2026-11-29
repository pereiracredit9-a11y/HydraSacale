# Apoio

## 28/11/2026 — Contas de e-mail próprias (Companion 4.141.0)

- Pedido: escolher Gmail/Outlook conectado para receber o código de confirmação do cadastro.
- Resposta: implementado localmente; validação real pendente.
- Feito: seletor Usar minhas contas junto da compra, mensagem existente de detecção ligada ao formulário, seleção sem senha nem compra, preservação da lista e rejeição de aliases duplicados. Outlook conectado preserva sessão Microsoft durante tentativa de seleção. Versões e cache sincronizados.
- Testes: 139/139 nos dez arquivos do fluxo; após acrescentar teste de clique no controlador, 7/7 no arquivo novo (140 testes distintos aprovados no total). Nenhum teste falhou.
- Para olhar: depende de caixas abertas no mesmo perfil do Chrome e permissão opcional; Gmail identifica contas das abas abertas. Fluxo visual, caixa real e criação real no Instagram não testados. Sem commit, push ou deploy.
