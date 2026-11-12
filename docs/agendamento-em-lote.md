# Agendamento em lote

O compositor calcula uma agenda no fuso configurado da conta, sem converter o horário digitado pelo fuso do computador. Um intervalo de 1 hora corresponde a 60 minutos; a UI não aceita segundos, números fracionários, intervalos vazios ou unidades desconhecidas.

Antes do envio, a revisão mostra cada arquivo e seu horário. Alterar o modo, a conta, a ordem ou os horários invalida a revisão anterior. Publicar agora exibe explicitamente que todos os arquivos serão enviados para publicação imediata.

Cada pedido agendado leva o início do lote, a unidade, o valor, o índice original do arquivo e o fuso. O servidor recalcula o horário esperado e bloqueia divergências antes de criar o post. Horários vencidos são recusados; não existe conversão automática de agendamento vencido para publicação imediata. Os pedidos ao Zernio usam `scheduledFor` e `timezone`; `publishNow` é reservado ao modo imediato.

O upload pode terminar rapidamente para vários arquivos. Isso representa o envio dos pedidos, e os horários de publicação permanecem separados. Ao repetir arquivos que falharam, os índices originais preservam os intervalos.

Pedidos legados com ISO UTC continuam aceitos e são convertidos uma vez para o fuso da conta. O campo `agora` deve ser booleano; strings como `"false"` são rejeitadas. Mudanças de conta durante o lote interrompem o envio.

Testes: `node --test tests/publication-schedule.test.mjs`. Incluem controlador real, ambos os caminhos de upload, API HTTP e montagem do pedido Zernio, sem publicar nas redes.
