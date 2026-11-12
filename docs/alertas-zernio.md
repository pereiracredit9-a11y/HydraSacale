# Alertas do Seu Estúdio

Em **Ajustes → Alertas desta conta**, salve os tipos desejados. Em **Aplicativo e notificações**, ative o dispositivo e use **Testar notificação**. O histórico registra eventos também sem push. Configurações, bases e histórico são separados por usuário, integração e conta.

## Recursos

- Conta desconectada ou sem permissão de publicação, com recuperação.
- Lotes enviados pela tela: só concluem quando os itens saem ou terminam com falhas/cancelamentos. Uma publicação agendada para o futuro mantém o lote aberto. Transições de posts avulsos também geram aviso.
- Vídeos: 10 mil, 50 mil, 100 mil, 500 mil e 1 milhão. A primeira coleta registra a base sem notificar conquistas antigas. Saltos agrupam os marcos em um aviso.
- Fila: publicações vencidas observadas há pelo menos 30 minutos, sem nova saída nesse período. Fila vazia ou publicações futuras não disparam.
- Views registradas no dia: 100 mil, 500 mil, 1 milhão, depois intervalos de 500 mil; recorde sobre dias completos acompanhados; comparativo de ±40% com pelo menos mil views na base de ontem.
- Parciais às 10h, 14h, 18h e 22h; projeção às 15h após sete dias completos com pontos comparáveis. Usa o fuso configurado na conta. Há tolerância de 30 minutos para a execução, sem despejar resumos antigos após uma interrupção.
- Novo lead (desligado inicialmente): primeira conversa no direct ou lead que o Zernio efetivamente entregar para a conta conectada. O recurso não substitui a captura de leads do Sharkbot. Formulários vinculados a uma conta Facebook diferente não são atribuídos ao Instagram.
- Conversas não lidas: agrupa a partir de cinco, com intervalo mínimo de 30 minutos.

**Sharkbot fica para a próxima etapa.** Venda aprovada aparece desabilitada. Parciais, recordes e projeções de faturamento não são calculados sem checkout conectado.

## O que significam as views diárias

O acompanhamento guarda incrementos das métricas de posts consultados no Zernio. Não soma o total vitalício apenas dos posts publicados hoje. Inclui posts antigos retornados pela consulta, com janela de publicação de até 365 dias e até mil registros por coleta. Paginação incompleta, métricas indisponíveis e respostas pendentes não são tratadas como zero. Nesse caso, os alertas diários aguardam uma coleta completa; marcos de vídeos com métrica disponível continuam funcionando.

Esses são **incrementos registrados no acompanhamento**, sujeitos ao atraso da plataforma; não equivalem necessariamente a visualizações ocorridas naquele instante. A API de insights do Instagram pode atrasar até 48 horas, por isso uma projeção é explicitamente estimativa. Não há garantia de detecção em tempo real. Stories sem métricas de post disponíveis não entram no total.

A primeira coleta fixa uma base e torna o dia parcial. Uma lacuna superior a 20 minutos também torna o dia parcial. O dia seguinte pode ser completo se a coleta continuar pela virada da meia-noite. Comparações e projeções só usam dias completos com pontos registrados até aproximadamente o mesmo horário; trocar o fuso reinicia a base diária. O histórico guarda os últimos cem eventos e noventa dias de pontos.

## Ativar na nuvem

1. Aplicar `supabase/migracao-005-alertas.sql` no mesmo Supabase das integrações (migração 004 já instalada). A nova tabela guarda entregas cifradas e reserva cada envio atomicamente. Acesso somente do servidor.
2. Publicar o código e preservar `ZERNIO_TOKEN_ENCRYPTION_KEY`. Conferir `SITE_URL`, `CRON_SECRET` e `VAPID_SUBJECT` conforme `.env.example`.
3. Executar `/api/cron` com `Authorization: Bearer <CRON_SECRET>` a cada cinco minutos. Para não bloquear deploys no plano Hobby, `vercel.json` mantém somente a execução diária. O workflow `.github/workflows/alertas.yml` faz o acompanhamento frequente: em GitHub → Settings → Secrets and variables → Actions, criar o secret `ESTUDIO_CRON_SECRET` com o mesmo valor do `CRON_SECRET` da Vercel. Se o domínio for diferente de `https://seuestudio.vercel.app`, definir também a variável `ESTUDIO_URL`. Sem o secret o workflow não faz chamadas. O GitHub pode atrasar execuções agendadas; uma única execução diária não atende parciais nem monitoramento de fila.
4. Em Ajustes, clicar **Conectar eventos Zernio** em cada conta. O servidor cria/reconcilia um endpoint pela URL, com HMAC e filtro da conta. A chave de API precisa permitir os grupos dos eventos assinados. Não colar segredos no chat.
5. Ativar push no dispositivo e testar. No iPhone, instalar o aplicativo pelo Safari primeiro.

No modo local, manter o servidor do Estúdio aberto: ele verifica a cada dois minutos. O webhook exige um endereço HTTPS público; sem ele, o polling continua acompanhando contas, posts e métricas, mas novo lead aguarda os eventos.

Eventos recebidos são verificados sobre o corpo original, deduplicados e persistidos antes do `2xx`. O push ocorre no próximo ciclo do servidor/agendador. O envio possui fila persistente, até sete tentativas e remoção de assinaturas expiradas. Uma falha transitória de um dispositivo não bloqueia os demais. Na nuvem, reservas no banco impedem duas instâncias de enviarem simultaneamente a mesma entrega. Uma queda depois da aceitação pelo serviço de push e antes da confirmação local ainda pode causar reenvio; a tag estável permite ao navegador substituir o aviso.

## Referências usadas

- [Contrato e assinatura dos eventos Zernio](https://docs.zernio.com/webhooks)
- [Criar e atualizar endpoints](https://docs.zernio.com/webhooks/update-webhook-settings)
- [Métricas de posts](https://docs.zernio.com/core/analytics)
- [Atraso e diferenças dos insights da conta Instagram](https://docs.zernio.com/analytics/get-instagram-account-insights)

As alterações nesta pasta não publicam o site nem aplicam a migração automaticamente.
