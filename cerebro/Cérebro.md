# Cérebro

O orquestrador é o terminal Maestro (`Claude Code #2`, pode ter sido renomeado para Cérebro).

## Responsabilidades
- Transformar o pedido do usuário em tarefas no [[Quadro de tarefas]].
- Delegar com `maestri ask`, um agente editando código por vez.
- Revisar o resultado, rodar `npm test` e só então marcar como feito.
- Registrar escolhas em [[Decisões]] e o dia no diário.

## Por que cada modelo
- **Opus** para Sentinela e Funil: erro em segurança ou pagamento custa caro e exige raciocínio longo.
- **Sonnet** para Pincel e Bolso: muita iteração visual, mais rápido e mais barato.
- Para trocar: mude `model:` em `.claude/agents/<nome>.md` e o comando do preset no Maestri.

Voltar: [[Início]]
