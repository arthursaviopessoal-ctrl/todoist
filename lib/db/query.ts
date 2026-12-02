/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Query builder compatível com o subconjunto da API do supabase-js que o app usa
 * (from/select/insert/update/delete/upsert, filtros, order, limit, single, rpc e
 * relações embutidas como `*, project:projects(*), task_tags(tag:tags(*))`).
 *
 * Gera SQL parametrizado para Postgres. O resultado volta como JSON montado pelo
 * próprio Postgres (json_agg), no mesmo formato que a Supabase devolvia:
 * numeric como number, date como "YYYY-MM-DD", timestamptz em ISO.
 *
 * Nunca lança exceção: devolve { data, error } como o supabase-js.
 */

export type Executor = (text: string, params: unknown[]) => Promise<any[]>;

export type DbError = { message: string; code?: string; details?: string | null; hint?: string | null };
export type DbResult<T = any> = { data: T; error: DbError | null; count: null; status: number; statusText: string };

// ─── Relações (chaves estrangeiras) ─────────────────────────────────────────
// [tabela, coluna, tabela referenciada]
const FOREIGN_KEYS: [string, string, string][] = [
  ["tasks", "project_id", "projects"],
  ["task_tags", "task_id", "tasks"],
  ["task_tags", "tag_id", "tags"],
  ["goal_tasks", "goal_id", "goals"],
  ["goal_tasks", "task_id", "tasks"],
  ["habit_logs", "habit_id", "habits"],
  ["list_items", "list_id", "lists"],
  ["exercises", "workout_day_id", "workout_days"],
  ["meal_items", "diet_day_id", "diet_days"],
  ["meal_item_substitutes", "meal_item_id", "meal_items"],
  ["card_purchases", "card_id", "credit_cards"],
  ["bank_transactions", "account_id", "bank_accounts"],
  ["bank_transactions", "bill_payment_id", "bill_payments"],
  ["recurring_bank_transactions", "account_id", "bank_accounts"],
  ["bills", "card_id", "credit_cards"],
  ["bill_payments", "bill_id", "bills"],
  ["bill_payments", "account_id", "bank_accounts"],
];

const PRIMARY_KEYS: Record<string, string[]> = {
  task_tags: ["task_id", "tag_id"],
  goal_tasks: ["goal_id", "task_id"],
  google_tokens: ["user_id"],
};
const pkOf = (table: string) => PRIMARY_KEYS[table] ?? ["id"];

// ─── Helpers ────────────────────────────────────────────────────────────────

const IDENT = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
function ident(name: string): string {
  if (!IDENT.test(name)) throw new DbQueryError(`Identificador inválido: ${name}`);
  return `"${name}"`;
}

class DbQueryError extends Error {}

class Params {
  values: unknown[] = [];
  add(v: unknown): string {
    if (v instanceof Date) v = v.toISOString();
    this.values.push(v);
    return `$${this.values.length}`;
  }
}

// ─── Parser do select ───────────────────────────────────────────────────────

type SelectNode =
  | { kind: "star" }
  | { kind: "col"; name: string; alias?: string }
  | { kind: "embed"; relation: string; alias?: string; children: SelectNode[] };

function splitTopLevel(s: string): string[] {
  const parts: string[] = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { parts.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function parseSelect(src: string): SelectNode[] {
  const s = src.replace(/\s+/g, "");
  if (!s) return [{ kind: "star" }];
  return splitTopLevel(s).map((item): SelectNode => {
    if (item === "*") return { kind: "star" };
    const paren = item.indexOf("(");
    let head = paren >= 0 ? item.slice(0, paren) : item;
    let alias: string | undefined;
    const colon = head.indexOf(":");
    if (colon >= 0) { alias = head.slice(0, colon); head = head.slice(colon + 1); }
    head = head.split("!")[0]; // ignora hints tipo !inner / !fk
    if (paren >= 0) {
      if (!item.endsWith(")")) throw new DbQueryError(`Select inválido: ${item}`);
      return { kind: "embed", relation: head, alias, children: parseSelect(item.slice(paren + 1, -1)) };
    }
    return { kind: "col", name: head, alias };
  });
}

// ─── Filtros ────────────────────────────────────────────────────────────────

type Op = "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "in" | "is" | "like" | "ilike";
type Cond =
  | { type: "cmp"; path: string[]; op: Op; value: unknown; negate?: boolean }
  | { type: "or"; path: string[]; conds: Cond[] };

const SQL_OP: Record<Exclude<Op, "in" | "is">, string> = {
  eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", like: "like", ilike: "ilike",
};

function condSql(c: Cond, alias: string, p: Params): string {
  if (c.type === "or") {
    if (!c.conds.length) return "true";
    return `(${c.conds.map((x) => condSql(x, alias, p)).join(" or ")})`;
  }
  const col = `${alias}.${ident(c.path[c.path.length - 1])}`;
  let sql: string;
  if (c.op === "is") {
    const v = c.value;
    const kw = v === null || v === "null" ? "null" : v === true || v === "true" ? "true" : v === false || v === "false" ? "false" : null;
    if (!kw) throw new DbQueryError(`Valor inválido para is: ${String(v)}`);
    sql = `${col} is ${kw}`;
  } else if (c.op === "in") {
    sql = `${col} = any(${p.add(c.value as unknown[])})`;
  } else {
    sql = `${col} ${SQL_OP[c.op]} ${p.add(c.value)}`;
  }
  return c.negate ? `not (${sql})` : sql;
}

/** Parser do formato de filtro do PostgREST: "col.op.valor,col2.op.valor" */
function parseOrString(s: string, prefix: string[]): Cond[] {
  return splitTopLevel(s).map((part): Cond => {
    const segs = part.split(".");
    const col = segs.shift()!;
    let op = segs.shift()!;
    let negate = false;
    if (op === "not") { negate = true; op = segs.shift()!; }
    let raw = segs.join(".");
    let value: unknown = raw;
    if (op === "in") {
      raw = raw.replace(/^\(/, "").replace(/\)$/, "");
      value = raw ? raw.split(",").map((v) => v.replace(/^"|"$/g, "")) : [];
    } else if (raw.startsWith('"') && raw.endsWith('"')) {
      value = raw.slice(1, -1);
    }
    if (!["eq", "neq", "gt", "gte", "lt", "lte", "in", "is", "like", "ilike"].includes(op)) {
      throw new DbQueryError(`Operador não suportado: ${op}`);
    }
    return { type: "cmp", path: [...prefix, col], op: op as Op, value, negate };
  });
}

// ─── Builder ────────────────────────────────────────────────────────────────

type OrderSpec = { column: string; ascending: boolean; nullsFirst?: boolean; ref?: string };
type Action = "select" | "insert" | "update" | "delete" | "upsert";

export class QueryBuilder<T = any> implements PromiseLike<DbResult<T>> {
  private action: Action = "select";
  private selectStr: string | null = null;
  private returning = false;
  private conds: Cond[] = [];
  private orders: OrderSpec[] = [];
  private limitN: { n: number; ref?: string }[] = [];
  private payload: Record<string, unknown>[] = [];
  private onConflict?: string;
  private ignoreDuplicates = false;
  private mode: "many" | "single" | "maybeSingle" = "many";

  constructor(private table: string, private exec: Executor) {}

  // — ações —
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  select(columns = "*", _opts?: unknown): this {
    if (this.action === "select") this.selectStr = columns;
    else { this.returning = true; this.selectStr = columns; }
    return this;
  }
  insert(values: Record<string, unknown> | Record<string, unknown>[]): this {
    this.action = "insert";
    this.payload = Array.isArray(values) ? values : [values];
    return this;
  }
  upsert(values: Record<string, unknown> | Record<string, unknown>[], opts?: { onConflict?: string; ignoreDuplicates?: boolean }): this {
    this.action = "upsert";
    this.payload = Array.isArray(values) ? values : [values];
    this.onConflict = opts?.onConflict;
    this.ignoreDuplicates = !!opts?.ignoreDuplicates;
    return this;
  }
  update(values: Record<string, unknown>): this {
    this.action = "update";
    this.payload = [values];
    return this;
  }
  delete(): this {
    this.action = "delete";
    return this;
  }

  // — filtros —
  private cmp(column: string, op: Op, value: unknown, negate = false): this {
    this.conds.push({ type: "cmp", path: column.split("."), op, value, negate });
    return this;
  }
  eq(c: string, v: unknown) { return this.cmp(c, "eq", v); }
  neq(c: string, v: unknown) { return this.cmp(c, "neq", v); }
  gt(c: string, v: unknown) { return this.cmp(c, "gt", v); }
  gte(c: string, v: unknown) { return this.cmp(c, "gte", v); }
  lt(c: string, v: unknown) { return this.cmp(c, "lt", v); }
  lte(c: string, v: unknown) { return this.cmp(c, "lte", v); }
  like(c: string, v: string) { return this.cmp(c, "like", v); }
  ilike(c: string, v: string) { return this.cmp(c, "ilike", v); }
  is(c: string, v: null | boolean) { return this.cmp(c, "is", v); }
  in(c: string, v: readonly unknown[]) { return this.cmp(c, "in", [...v]); }
  not(c: string, op: Op, v: unknown) { return this.cmp(c, op, v, true); }
  match(obj: Record<string, unknown>) {
    for (const [k, v] of Object.entries(obj)) this.eq(k, v);
    return this;
  }
  filter(c: string, op: Op, v: unknown) { return this.cmp(c, op, v); }
  or(filters: string, opts?: { referencedTable?: string; foreignTable?: string }): this {
    const ref = opts?.referencedTable ?? opts?.foreignTable;
    const prefix = ref ? ref.split(".") : [];
    this.conds.push({ type: "or", path: prefix, conds: parseOrString(filters, []) });
    return this;
  }

  // — modificadores —
  order(column: string, opts?: { ascending?: boolean; nullsFirst?: boolean; referencedTable?: string; foreignTable?: string }): this {
    this.orders.push({
      column,
      ascending: opts?.ascending ?? true,
      nullsFirst: opts?.nullsFirst,
      ref: opts?.referencedTable ?? opts?.foreignTable,
    });
    return this;
  }
  limit(n: number, opts?: { referencedTable?: string; foreignTable?: string }): this {
    this.limitN.push({ n, ref: opts?.referencedTable ?? opts?.foreignTable });
    return this;
  }
  single(): this { this.mode = "single"; return this; }
  maybeSingle(): this { this.mode = "maybeSingle"; return this; }

  // — execução —
  then<R1 = DbResult<T>, R2 = never>(
    onfulfilled?: ((value: DbResult<T>) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: any) => R2 | PromiseLike<R2>) | null,
  ): Promise<R1 | R2> {
    return this.run().then(onfulfilled, onrejected);
  }

  private async run(): Promise<DbResult<T>> {
    try {
      const p = new Params();
      const text = this.build(p);
      if (text === null) return ok(null as T);
      const rows = await this.exec(text, p.values);
      const wantsRows = this.action === "select" || this.returning;
      if (!wantsRows) return ok(null as T);
      let data = rows[0]?.data ?? [];
      if (typeof data === "string") data = JSON.parse(data);
      if (this.mode === "many") return ok(data as T);
      if (data.length === 1) return ok(data[0] as T);
      if (data.length === 0 && this.mode === "maybeSingle") return ok(null as T);
      return fail({
        code: "PGRST116",
        message: "JSON object requested, multiple (or no) rows returned",
        details: `The result contains ${data.length} rows`,
      }, 406);
    } catch (e: any) {
      return fail({ message: e?.message ?? String(e), code: e?.code, details: e?.detail ?? null, hint: e?.hint ?? null }, 400);
    }
  }

  // ─── Geração de SQL ───────────────────────────────────────────────────────

  private build(p: Params): string | null {
    const table = ident(this.table);
    const topConds = this.conds.filter((c) => (c.type === "cmp" ? c.path.length === 1 : c.path.length === 0));

    if (this.action === "select") {
      const nodes = parseSelect(this.selectStr ?? "*");
      const where = topConds.map((c) => condSql(c, "t0", p));
      const order = this.orderSql([], "t0");
      const lim = this.limitN.find((l) => !l.ref);
      const inner =
        `select ${this.projection(nodes, this.table, "t0", [], p)} from ${table} t0` +
        (where.length ? ` where ${where.join(" and ")}` : "") +
        (order ? ` order by ${order}` : "") +
        (lim ? ` limit ${Math.max(0, Math.floor(lim.n))}` : "");
      return `select coalesce(json_agg(r), '[]'::json) as data from (${inner}) r`;
    }

    let mutation: string;
    if (this.action === "insert" || this.action === "upsert") {
      const cols = [...new Set(this.payload.flatMap((r) => Object.keys(r).filter((k) => r[k] !== undefined)))];
      if (!this.payload.length) return null;
      if (!cols.length) {
        mutation = `insert into ${table} default values`;
      } else {
        const values = this.payload.map((r) => `(${cols.map((c) => (r[c] === undefined ? "default" : p.add(r[c]))).join(", ")})`);
        mutation = `insert into ${table} (${cols.map(ident).join(", ")}) values ${values.join(", ")}`;
        if (this.action === "upsert") mutation += this.conflictSql(cols);
      }
    } else if (this.action === "update") {
      const entries = Object.entries(this.payload[0] ?? {}).filter(([, v]) => v !== undefined);
      if (!entries.length) return null;
      const set = entries.map(([k, v]) => `${ident(k)} = ${p.add(v)}`).join(", ");
      const where = topConds.map((c) => condSql(c, "t0", p));
      mutation = `update ${table} as t0 set ${set}` + (where.length ? ` where ${where.join(" and ")}` : "");
    } else {
      const where = topConds.map((c) => condSql(c, "t0", p));
      mutation = `delete from ${table} as t0` + (where.length ? ` where ${where.join(" and ")}` : "");
    }

    if (!this.returning) return mutation;
    const nodes = parseSelect(this.selectStr ?? "*");
    return `with m as (${mutation} returning *) ` +
      `select coalesce(json_agg(r), '[]'::json) as data from (select ${this.projection(nodes, this.table, "t0", [], p)} from m t0) r`;
  }

  private conflictSql(cols: string[]): string {
    let target: string[];
    if (this.onConflict) target = this.onConflict.split(",").map((s) => s.trim());
    else {
      const pk = pkOf(this.table);
      if (!pk.every((k) => cols.includes(k))) return " on conflict do nothing";
      target = pk;
    }
    const updatable = cols.filter((c) => !target.includes(c));
    if (this.ignoreDuplicates || !updatable.length) return ` on conflict (${target.map(ident).join(", ")}) do nothing`;
    return ` on conflict (${target.map(ident).join(", ")}) do update set ` +
      updatable.map((c) => `${ident(c)} = excluded.${ident(c)}`).join(", ");
  }

  private orderSql(path: string[], alias: string): string {
    const key = path.join(".");
    return this.orders
      .filter((o) => (o.ref ?? "") === key)
      .map((o) => {
        const dir = o.ascending ? "asc" : "desc";
        const nulls = o.nullsFirst === undefined ? "" : o.nullsFirst ? " nulls first" : " nulls last";
        return `${alias}.${ident(o.column)} ${dir}${nulls}`;
      })
      .join(", ");
  }

  /** Lista de colunas do select, com subconsultas para as relações embutidas */
  private projection(nodes: SelectNode[], table: string, alias: string, path: string[], p: Params): string {
    const out: string[] = [];
    let n = 0;
    for (const node of nodes) {
      if (node.kind === "star") out.push(`${alias}.*`);
      else if (node.kind === "col") {
        out.push(node.alias ? `${alias}.${ident(node.name)} as ${ident(node.alias)}` : `${alias}.${ident(node.name)}`);
      } else {
        const name = node.alias ?? node.relation;
        const childPath = [...path, name];
        const childAlias = `${alias}_${++n}`;
        const rel = node.relation;
        const m2o = FOREIGN_KEYS.find(([t, , ref]) => t === table && ref === rel);
        const o2m = FOREIGN_KEYS.find(([t, , ref]) => t === rel && ref === table);
        if (!m2o && !o2m) throw new DbQueryError(`Relação desconhecida entre ${table} e ${rel}`);

        const join = m2o
          ? `${childAlias}."id" = ${alias}.${ident(m2o[1])}`
          : `${childAlias}.${ident(o2m![1])} = ${alias}."id"`;
        const key = childPath.join(".");
        const childConds = this.conds
          .filter((c) => (c.type === "cmp" ? c.path.slice(0, -1).join(".") : c.path.join(".")) === key && c.path.length > 0)
          .map((c) => condSql(c, childAlias, p));
        const where = [join, ...childConds].join(" and ");
        const cols = this.projection(node.children, rel, childAlias, childPath, p);

        if (m2o) {
          out.push(`(select row_to_json(e) from (select ${cols} from ${ident(rel)} ${childAlias} where ${where}) e) as ${ident(name)}`);
        } else {
          const order = this.orderSql(childPath, childAlias);
          const lim = this.limitN.find((l) => l.ref === key);
          out.push(
            `(select coalesce(json_agg(e), '[]'::json) from (select ${cols} from ${ident(rel)} ${childAlias} where ${where}` +
            (order ? ` order by ${order}` : "") +
            (lim ? ` limit ${Math.max(0, Math.floor(lim.n))}` : "") +
            `) e) as ${ident(name)}`,
          );
        }
      }
    }
    return out.join(", ");
  }
}

function ok<T>(data: T): DbResult<T> {
  return { data, error: null, count: null, status: 200, statusText: "OK" };
}
function fail(error: DbError, status: number): DbResult<any> {
  return { data: null, error, count: null, status, statusText: "Error" };
}

/** Chamada de função (equivalente ao supabase.rpc) */
export async function callRpc(exec: Executor, fn: string, args: Record<string, unknown> = {}): Promise<DbResult> {
  try {
    const p = new Params();
    const list = Object.entries(args).map(([k, v]) => `${ident(k)} => ${p.add(v)}`).join(", ");
    const rows = await exec(`select ${ident(fn)}(${list}) as data`, p.values);
    const v = rows[0]?.data;
    return ok(v === "" || v === undefined ? null : v);
  } catch (e: any) {
    return fail({ message: e?.message ?? String(e), code: e?.code, details: e?.detail ?? null, hint: e?.hint ?? null }, 400);
  }
}
