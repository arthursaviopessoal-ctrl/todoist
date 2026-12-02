import { cookies } from "next/headers";
import { createDbClient, type SessionStore } from "@/lib/db/client";
import { userExecutor, ownerExecutor } from "@/lib/db/neon";
import {
  SESSION_COOKIE,
  createSessionToken,
  readSessionToken,
  sessionCookieOptions,
} from "@/lib/auth/session";

/**
 * Antes era o cliente da Supabase. Agora usa o banco Neon + login próprio,
 * mantendo a mesma interface para não precisar mudar o resto do app.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const user = await readSessionToken(cookieStore.get(SESSION_COOKIE)?.value);

  const session: SessionStore = {
    user,
    async setUser(u) {
      session.user = u;
      cookieStore.set(SESSION_COOKIE, await createSessionToken(u), sessionCookieOptions);
    },
    async clear() {
      session.user = null;
      cookieStore.delete(SESSION_COOKIE);
    },
  };

  return createDbClient({ session, userExec: userExecutor, ownerExec: ownerExecutor });
}
