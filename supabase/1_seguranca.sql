-- =====================================================================
-- PASSO 1 DE 3: SEGURANÇA.  Supabase > SQL Editor > New query > Run.
-- Seguro rodar mais de uma vez. Não apaga dados.
-- =====================================================================

-- Visões (como a gasto_mensal) passam a respeitar as regras de acesso de quem consulta.
-- Sem isso, uma visão pode mostrar totais para qualquer pessoa que tenha a chave pública do site.
do $$
declare v record;
begin
  for v in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v'
  loop
    execute format('alter view public.%I set (security_invoker = true)', v.relname);
  end loop;
end $$;

-- RELATÓRIO: a coluna "protegido" precisa ser true em TODAS as linhas.
-- Tabela: true = regras de acesso (RLS) ligadas.  Visão: true = respeita quem consulta.
-- "politicas" = quantas regras existem na tabela (0 numa tabela com RLS ligada significa que ninguém acessa).
select c.relname as objeto,
       case c.relkind when 'r' then 'tabela' else 'visão' end as tipo,
       case when c.relkind = 'r' then c.relrowsecurity::text
            else coalesce((select option_value from pg_options_to_table(c.reloptions) where option_name = 'security_invoker'), 'false')
       end as protegido,
       (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as politicas
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'v')
order by 2, 1;
