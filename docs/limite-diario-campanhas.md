# Limite diário das campanhas

O Dashboard consulta o estado dos posts importados de cada campanha e rodada, no contexto privado da conta de destino. A quantidade diária vem da rotina da conta quando personalizada, ou da rotina da campanha (padrão: 12). Só posts com status publicado no dia local contam para alcançar o limite; o relógio e os filtros de métricas não liberam essa decisão.

Ao completar a quantidade e ainda haver posts agendados, aparece “Limite diário alcançado”, com duas escolhas:

- Continuar agora: primeiro horário em cerca de seis minutos, respeitando a antecedência mínima do agendador.
- Continuar em 24 horas: primeiro horário 24 horas após a escolha.

A escolha desloca os próximos horários desta campanha nessa conta, preservando os intervalos, os IDs existentes e a agenda das outras contas. Sem escolha, vale a programação existente. Não se trata do limite técnico do Instagram.

A operação e os horários originais ficam salvos. O envio acontece em lotes de até 12 atualizações e pode ser retomado após interrupção. Post publicado, em publicação ou pertencente a outra campanha não é recriado. Um 404 do provedor exige conferir a conta e nunca cria outro post nesta operação.

Rotas autenticadas: GET e POST /api/biblioteca/campanhas/:id/limite-diario. A gravação exige destino pertencente à campanha, dia e contagem confirmados no servidor. A persistência usa o workspace privado existente; não há migração de banco ou mudança na extensão.

Validação: tests/campaign-daily.test.mjs, teste de reagendamento sem recriação em tests/estudio.test.mjs, regressões de Dashboard, Biblioteca e temas. A conferência visual utiliza dados de exemplo, sem alterar campanhas ativas.
