# Como colocar o sistema no ar (passo a passo)

Faça na ordem. Leva cerca de 30 minutos.

## PARTE 1 — Banco de dados (Supabase)

Painel: https://supabase.com/dashboard → escolha o seu projeto → **SQL Editor** → **New query**.
Para cada arquivo: abra, copie TUDO, cole no editor e clique em **Run**.

| Ordem | Arquivo | O que faz |
|---|---|---|
| 1 | `melhorias.sql` | Cria a função "Gerar pagamentos do mês", índices e a data real de pagamento |
| 2 | `1_seguranca.sql` | Protege as visões e mostra um relatório de segurança (veja abaixo) |
| 3 | `2_limpar_testes.sql` | **APAGA** funcionários, pagamentos e histórico de teste. Sem volta |

**Leia o relatório do `1_seguranca.sql`:** a coluna `protegido` precisa ser `true` em todas as linhas.
Se alguma for `false`, não publique ainda — me mande o resultado.

### Criar a conta do seu pai
1. **Authentication → Users → Add user → Create new user**.
2. Preencha o e-mail e a senha e **marque "Auto Confirm User"**. Clique em **Create user**.
3. Volte ao SQL Editor e rode o `3_conta_do_pai.sql`. A última tabela deve mostrar o e-mail dele como `admin` e `confirmado = true`.
4. No primeiro acesso, peça para ele trocar a senha em **Configurações**.

### Desligar o cadastro aberto
**Authentication** → configurações de login por e-mail (**Sign In / Providers → Email**): desative a opção que permite
**novos usuários se cadastrarem** ("Allow new users to sign up"). Os nomes podem variar um pouco no painel.

### Apagar usuários de teste
Em **Authentication → Users**, apague os usuários de teste que sobraram (mantenha o seu e o do seu pai).

## PARTE 2 — Publicar o site (Cloudflare Pages, grátis)

Por que não a Vercel? O plano gratuito dela é só para uso pessoal, sem fins comerciais.

1. Crie uma conta grátis em https://dash.cloudflare.com/sign-up
2. No menu: **Workers & Pages → Create → Pages → Upload assets** (os nomes dos botões podem variar um pouco).
3. Dê um nome ao projeto (ex.: `gestao-empresa`). Esse nome vira o endereço `https://gestao-empresa.pages.dev`.
4. Arraste o arquivo **`site-pronto.zip`** (ou a pasta `dist`) e clique em **Deploy**.
5. Abra o endereço que aparecer. Deve aparecer a tela de login.

### Avisar o Supabase do endereço novo (necessário para o "Esqueci minha senha")
**Authentication → URL Configuration**:
- **Site URL**: `https://gestao-empresa.pages.dev` (o seu endereço)
- **Redirect URLs**: adicione o mesmo endereço.

## PARTE 3 — Teste antes de entregar
- Entre com a conta do seu pai (no celular dele, se possível).
- Cadastre um funcionário de teste, gere os pagamentos do mês, pague, desfaça, exporte PDF e Excel.
- Teste "Esqueci minha senha" com um e-mail real.
- Depois apague o teste: rode de novo só o `2_limpar_testes.sql`.

## PARTE 4 — Atualizar o site no futuro
Na pasta do projeto (com o `.env` preenchido): `npm install` (1ª vez) e `npm run build`.
No Cloudflare: abra o projeto → **Create new deployment** → envie de novo a pasta `dist`.

## Cuidados
- **Pausa por inatividade:** no plano gratuito do Supabase, o projeto pausa se ficar cerca de 7 dias com pouco uso.
  Dá para reativar pelo painel (**Resume project**). Para nunca pausar, use um plano pago.
- **Backup:** peça para exportar o Relatório em Excel uma vez por mês e guardar.
- **Senhas:** nunca envie senhas por mensagem. Troque a senha do seu pai no primeiro acesso.
- **Arquivo `.env`:** contém a chave do Supabase. Não envie para o GitHub nem para outras pessoas.
