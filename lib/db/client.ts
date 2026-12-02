/* eslint-disable @typescript-eslint/no-explicit-any */
import { QueryBuilder, callRpc, type Executor } from "./query";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import type { SessionUser } from "@/lib/auth/session";

/**
 * Cliente de banco com a mesma "cara" do cliente da Supabase que o app usava
 * (supabase.auth.getUser(), supabase.from(...), supabase.rpc(...)).
 */

type AuthError = { message: string };
type AppUser = SessionUser & { user_metadata: { full_name?: string } };

export type SessionStore = {
  user: SessionUser | null;
  setUser(user: SessionUser): Promise<void>;
  clear(): Promise<void>;
};

export function createDbClient(opts: {
  session: SessionStore;
  userExec: (userId: string | null) => Executor;
  ownerExec: Executor;
}) {
  const { session, userExec, ownerExec } = opts;
  const exec = () => userExec(session.user?.id ?? null);

  const auth = {
    async getUser(): Promise<{ data: { user: AppUser | null }; error: AuthError | null }> {
      const user: AppUser | null = session.user ? { ...session.user, user_metadata: {} } : null;
      return { data: { user }, error: user ? null : { message: "Auth session missing!" } };
    },

    async signUp({ email, password }: { email: string; password: string }) {
      const normalized = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return authFail("Email inválido");
      if (!password || password.length < 6) return authFail("A senha precisa ter pelo menos 6 caracteres");
      try {
        const hash = await hashPassword(password);
        const rows = await ownerExec(
          "insert into auth.users (email, password_hash) values ($1, $2) on conflict (email) do nothing returning id, email",
          [normalized, hash],
        );
        if (!rows.length) return authFail("Este email já está cadastrado");
        const user = { id: rows[0].id as string, email: rows[0].email as string };
        await session.setUser(user);
        return { data: { user }, error: null };
      } catch (e: any) {
        return authFail(e?.message ?? "Erro ao cadastrar");
      }
    },

    async signInWithPassword({ email, password }: { email: string; password: string }) {
      const normalized = email.trim().toLowerCase();
      try {
        const rows = await ownerExec("select id, email, password_hash from auth.users where email = $1", [normalized]);
        const row = rows[0];
        if (!row || !(await verifyPassword(password, row.password_hash))) {
          return authFail("Email ou senha inválidos");
        }
        const user = { id: row.id as string, email: row.email as string };
        await session.setUser(user);
        return { data: { user }, error: null };
      } catch (e: any) {
        return authFail(e?.message ?? "Erro ao entrar");
      }
    },

    async signOut() {
      await session.clear();
      return { error: null };
    },
  };

  return {
    auth,
    from: (table: string) => new QueryBuilder<any>(table, exec()),
    rpc: (fn: string, args?: Record<string, unknown>) => callRpc(exec(), fn, args),
  };
}

function authFail(message: string) {
  return { data: { user: null }, error: { message } };
}

export type DbClient = ReturnType<typeof createDbClient>;
