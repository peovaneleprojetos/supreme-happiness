# Gestão Empresarial

1. `cp .env.example .env` e preencha URL e chave **anon** do Supabase (Project Settings > API).
2. `npm install`
3. `npm run dev` e abra http://localhost:5173
4. Entre com o usuário criado em Authentication > Users.

Nunca coloque a chave `service_role` no frontend. O arquivo `.env` não deve ir para o GitHub.

## Atualização v2 (melhorias)

1. **Banco:** abra `supabase/melhorias.sql`, cole no Supabase (SQL Editor) e clique em *Run*. Seguro rodar mais de uma vez.
   Sem isso o site funciona, mas o botão "Gerar pagamentos do mês" avisa que a função ainda não foi instalada.
2. **Variáveis:** copie `.env.example` para `.env` e preencha.
3. `npm install` e `npm run dev`.

### O que mudou
- `src/lib/api.js`: todas as consultas ao Supabase em um só lugar, com erros em português, busca paginada (o Supabase corta em 1000 linhas) e aviso quando um salvar/excluir não altera nada.
- `src/lib/validators.js`: CPF/CNPJ com dígito verificador, chave PIX por tipo e valores no formato brasileiro (`1.234,56`).
- Pagamentos: botão **Pagar** em 1 clique com **Desfazer**, seleção em lote, filtros de situação com contagem (inclui *Vencidos*), alerta de pagamento repetido e **Gerar pagamentos do mês**.
- Funcionários: botão **Pagar** na linha, menu **⋯** para as demais ações, WhatsApp, copiar PIX, máscaras de CPF e telefone.
- Interface: componentes `Botao`, `MenuAcoes`, `Segmentado` e `Modal` (Esc fecha, foco volta ao botão), foco visível no teclado e alvos maiores no celular.
- Tema claro/escuro: botão de lua/sol no menu superior (e na tela de login). A escolha fica salva no aparelho.

## Publicação
Veja `COMO_PUBLICAR.md`. Scripts do banco em `supabase/` (`melhorias.sql`, `1_seguranca.sql`, `2_limpar_testes.sql`, `3_conta_do_pai.sql`).
Novidades: tela "Esqueci minha senha", aviso amigável quando falta o `.env` (em vez de tela branca) e cabeçalhos de segurança em `public/_headers`.
