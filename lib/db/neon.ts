/* eslint-disable @typescript-eslint/no-explicit-any */
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type { Executor } from "./query";

let sql: NeonQueryFunction<false, false> | null = null;

function getSql() {
  if (!sql) {
    const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL não configurada");
    sql = neon(url);
  }
  return sql;
}

/**
 * Executa como o usuário logado: cada consulta roda numa transação que
 * grava o id do usuário (lido por auth.uid()) e troca para o papel
 * "authenticated", que respeita as policies de RLS.
 */
export function userExecutor(userId: string | null): Executor {
  return async (text, params) => {
    const db = getSql();
    const results = await db.transaction([
      db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]),
      db.query("set local role authenticated"),
      db.query(text, params as any[]),
    ]);
    return results[2] as any[];
  };
}

/** Executa como dono do banco (sem RLS). Usar só para cadastro/login. */
export const ownerExecutor: Executor = async (text, params) => {
  return (await getSql().query(text, params as any[])) as any[];
};
