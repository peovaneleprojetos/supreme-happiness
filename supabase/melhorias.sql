-- =====================================================================
-- Melhorias do banco: rode UMA vez em  Supabase > SQL Editor > New query > Run.
-- É seguro rodar de novo (tudo usa "if not exists" / "create or replace").
-- Não apaga nem altera dados existentes.
-- =====================================================================

-- 1) Novas colunas em pagamentos
--    pago_em      : momento real em que o pagamento foi marcado como pago (preenchido automaticamente)
--    competencia  : mês de referência (1º dia do mês). Usada para gerar pagamentos mensais sem duplicar.
alter table public.pagamentos add column if not exists pago_em     timestamptz;
alter table public.pagamentos add column if not exists competencia date;

-- 2) Mantém pago_em sempre coerente com o status
create or replace function public.pagamentos_controla_pago_em()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'pago' then
    if tg_op = 'INSERT' or old.status is distinct from 'pago' then
      new.pago_em := coalesce(new.pago_em, now());
    end if;
  elsif new.status is distinct from 'pago' then
    new.pago_em := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_pagamentos_pago_em on public.pagamentos;
create trigger trg_pagamentos_pago_em
  before insert or update on public.pagamentos
  for each row execute function public.pagamentos_controla_pago_em();

-- 3) Índices (listas e relatórios ficam rápidos mesmo com muitos pagamentos)
create index if not exists idx_pagamentos_data        on public.pagamentos (data_pagamento desc);
create index if not exists idx_pagamentos_func_data   on public.pagamentos (funcionario_id, data_pagamento desc);
create index if not exists idx_pagamentos_pendentes   on public.pagamentos (data_pagamento) where status = 'pendente';
create index if not exists idx_funcionarios_nome      on public.funcionarios (nome_completo);

-- Um único pagamento gerado por funcionário em cada mês (pagamentos manuais, sem competência, não entram nessa regra)
create unique index if not exists uq_pagamento_competencia
  on public.pagamentos (funcionario_id, competencia) where competencia is not null;

-- 4) Função: gerar os pagamentos do mês
--    Cria 1 pagamento PENDENTE para cada funcionário ativo, não arquivado, com pagamento "mensal"
--    e valor > 0. Quem já tem pagamento gerado para o mês é ignorado (pode rodar quantas vezes quiser).
--    Roda com as permissões de quem chamou ("security invoker"): as regras de acesso (RLS) continuam valendo,
--    então um usuário "somente leitura" não consegue gerar pagamentos.
create or replace function public.gerar_pagamentos_mes(p_mes date, p_data date default null)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_comp date := date_trunc('month', p_mes)::date;
  v_data date := coalesce(p_data, v_comp);
  v_qtd  integer;
begin
  if p_mes is null then
    raise exception 'Informe o mês de referência.';
  end if;

  insert into public.pagamentos
         (funcionario_id, valor, data_pagamento, forma_pagamento, chave_pix_utilizada, status, descricao, competencia)
  select  f.id,
          f.valor_pagamento,
          v_data,
          case when f.chave_pix is not null and f.chave_pix <> '' then 'pix' else 'dinheiro' end,
          nullif(f.chave_pix, ''),
          'pendente',
          'Pagamento de ' || to_char(v_comp, 'MM/YYYY'),
          v_comp
    from public.funcionarios f
   where f.status = 'ativo'
     and coalesce(f.arquivado, false) = false
     and f.tipo_pagamento = 'mensal'
     and f.valor_pagamento > 0
  on conflict (funcionario_id, competencia) where competencia is not null do nothing;

  get diagnostics v_qtd = row_count;
  return v_qtd;
end;
$$;

revoke all on function public.gerar_pagamentos_mes(date, date) from public, anon;
grant execute on function public.gerar_pagamentos_mes(date, date) to authenticated;

-- (Opcional) Impedir dois funcionários com o mesmo CPF direto no banco.
-- Só rode se não houver CPFs repetidos hoje, senão dará erro:
-- create unique index if not exists uq_funcionarios_cpf on public.funcionarios (cpf) where cpf is not null;
