-- =====================================================================
-- PASSO 3 DE 3: LIBERAR A CONTA DO PAI COMO ADMINISTRADOR.
-- ANTES de rodar: crie o usuário em Supabase > Authentication > Users > Add user > Create new user,
-- com o e-mail e a senha, e marque "Auto Confirm User".
-- =====================================================================

-- Garante que o e-mail está confirmado
update auth.users
set email_confirmed_at = coalesce(email_confirmed_at, now())
where lower(email) = 'steixeiradasilva33@gmail.com';

-- Define o papel "admin" (pode cadastrar/editar tudo, mas não vê o Painel supremo)
insert into public.usuarios (id, nome, papel)
select id, 'Teixeira da Silva', 'admin'
from auth.users
where lower(email) = 'steixeiradasilva33@gmail.com'
on conflict (id) do update set papel = 'admin';

-- CONFERÊNCIA: lista todos os usuários. O do pai deve aparecer como admin e confirmado = true.
-- Usuários de teste que sobrarem aqui podem ser apagados em Authentication > Users.
select u.email, p.nome, p.papel, (u.email_confirmed_at is not null) as confirmado
from auth.users u
left join public.usuarios p on p.id = u.id
order by u.created_at;
