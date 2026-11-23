-- Pedido de testador da API oficial do Instagram: o @ de cada pessoa e o estado da liberação.
alter table public.estudio_admin_controle add column if not exists instagram text not null default '';
alter table public.estudio_admin_controle add column if not exists tester text not null default 'nenhum' check (tester in ('nenhum','pedido','liberado'));
alter table public.estudio_admin_controle add column if not exists tester_em timestamptz;
notify pgrst, 'reload schema';
