-- =====================================================================
-- PASSO 2 DE 3: LIMPAR OS TESTES (deixar o sistema zerado).
-- ATENÇÃO: APAGA PARA SEMPRE todos os funcionários, pagamentos e o histórico de alterações.
-- NÃO há como desfazer. Se houver algo real, exporte antes (Table Editor > Export to CSV).
--
-- Mantém: funções/cargos, configurações (nome da empresa, cor), usuários e logins.
-- =====================================================================

begin;
  delete from public.pagamentos;            -- primeiro os pagamentos (dependem dos funcionários)
  delete from public.funcionarios;
  delete from public.historico_alteracoes;  -- por último, pois apagar acima também gera histórico
commit;

-- CONFERÊNCIA: os 3 primeiros números devem ser 0.
select (select count(*) from public.funcionarios)         as funcionarios,
       (select count(*) from public.pagamentos)           as pagamentos,
       (select count(*) from public.historico_alteracoes) as historico,
       (select count(*) from public.funcoes)              as funcoes_mantidas,
       (select count(*) from public.usuarios)             as usuarios_mantidos;
