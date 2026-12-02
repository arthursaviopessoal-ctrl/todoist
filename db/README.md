# Banco de dados (Neon)

O app usa Postgres na Neon e login próprio (não usa mais Supabase).

## Primeira vez / recriar o banco

1. Abra o projeto na Neon → **SQL Editor**.
2. Cole e rode todo o conteúdo de `db/schema.sql` (com o banco vazio).
3. Pronto: tabelas, usuários e regras de segurança (RLS) criados.

Sempre que mudar a estrutura do banco, atualize `db/schema.sql` (ou adicione
um arquivo novo nesta pasta) para que o banco possa ser recriado do zero.

## Variáveis de ambiente (Vercel → Settings → Environment Variables)

| Variável | O que é |
|---|---|
| `DATABASE_URL` | Connection string da Neon (a integração da Vercel já cria) |
| `AUTH_SECRET` | Texto aleatório com 32+ caracteres, usado para assinar o login |
| `ANTHROPIC_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_APP_URL` | Iguais a antes |

`NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` não são mais usadas.

## Como funciona

- `lib/db/query.ts` — query builder com a mesma API do supabase-js
  (`from().select().eq()...`, relações embutidas, `rpc`). O resto do app não mudou.
- `lib/db/neon.ts` — executa cada consulta como o usuário logado
  (`auth.uid()` + papel `authenticated`), então as policies de RLS valem.
- `lib/auth/*` — senha com scrypt e sessão em cookie (JWT).
- `lib/supabase/server.ts` — mantém o nome antigo, mas agora monta o cliente acima.

## Backup

```bash
pg_dump "$DATABASE_URL" > backup.sql
```
A Neon também guarda histórico para restaurar o banco a um momento anterior
(Branches → Restore), dentro do período de retenção do plano.
