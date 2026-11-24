-- Conta restrita: só Hydra Priv e integrações de pagamento.
-- Rode no SQL Editor do Supabase do Foxpriv (o mesmo projeto do login). Depois a pessoa precisa sair e entrar de novo.
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"modo":"hot","acesso":"restrito"}'::jsonb
where lower(email) = 'yurigoncalvesmedeiros@gmail.com';

-- Conferir:
select email, raw_app_meta_data->>'modo' as modo, raw_app_meta_data->>'acesso' as acesso
from auth.users where lower(email) = 'yurigoncalvesmedeiros@gmail.com';
