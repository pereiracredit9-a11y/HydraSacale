-- PAUSA as duas tarefas que chamam o site a cada minuto. Não apaga nada.
-- Efeito enquanto pausadas: posts agendados do Instagram oficial NÃO saem sozinhos
-- e o aviso de venda no celular NÃO é enviado.

select cron.alter_job(jobid, active := false)
from cron.job
where jobname in ('estudio-instagram-official-minute', 'estudio-vendas-push');

-- Conferir (as duas devem aparecer com active = false):
select jobname, schedule, active from cron.job order by jobname;

-- PARA RELIGAR depois, selecione e rode só o bloco abaixo, sem os traços:
-- select cron.alter_job(jobid, active := true)
-- from cron.job
-- where jobname in ('estudio-instagram-official-minute', 'estudio-vendas-push');
