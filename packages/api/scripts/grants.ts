// Privileges on the test project, made equal to live's. Pure: the catalog queries are text, and the rows they return are
// turned into a comparison or into grant statements here. scripts/test-project.ts runs them (compare-grants, bootstrap,
// match-grants), reading live only inside a read-only transaction and writing only to the test project.
//
// Why: a project made since the platform changed its defaults gives tables a migration makes no select, insert, update
// or delete for the API roles. Live and the local stack were made before, and the migrations rely on those defaults.

/** The schemas whose privileges the test project must share with live. */
export const SCHEMAS = ["public", "private"] as const;

/** The roles whose privileges match-grants and bootstrap set. Other grantees are only compared. */
export const API_ROLES = ["anon", "authenticated", "service_role", "PUBLIC"] as const;

/** One privilege on one object, as the catalog lists it. */
export type GrantRow = {
  kind: "table" | "sequence" | "routine" | "column";
  schema: string;
  name: string;
  /** Identity arguments for a routine, the column for a column, otherwise "". */
  detail: string;
  grantee: string;
  privilege: string;
  grantable: boolean;
};

/** One default privilege: what objects a role makes in a schema get. */
export type DefaultRow = { role: string; schema: string; objtype: "tables" | "sequences" | "functions" | "types" | "schemas"; grantee: string; privilege: string; grantable: boolean };

const schemaList = SCHEMAS.map((s) => `'${s}'`).join(", ");
const grantee = `case when (e).grantee = 0 then 'PUBLIC' else pg_get_userbyid((e).grantee)::text end`;

/** Every privilege on every table, view, sequence, routine and column in SCHEMAS. Read-only. */
export const GRANTS_QUERY = `
select kind, schema, name, detail, ${grantee} as grantee, (e).privilege_type as privilege, (e).is_grantable as grantable
from (
  select case when c.relkind = 'S' then 'sequence' else 'table' end as kind, n.nspname::text as schema, c.relname::text as name, '' as detail,
         aclexplode(coalesce(c.relacl, acldefault((case when c.relkind = 'S' then 's' else 'r' end)::"char", c.relowner))) as e
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in (${schemaList}) and c.relkind in ('r', 'v', 'm', 'p', 'f', 'S')
  union all
  select 'column', n.nspname::text, c.relname::text, a.attname::text, aclexplode(a.attacl)
  from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in (${schemaList}) and a.attnum > 0 and not a.attisdropped and a.attacl is not null
  union all
  select 'routine', n.nspname::text, p.proname::text, pg_get_function_identity_arguments(p.oid),
         aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner)))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in (${schemaList})
) x`;

/** Every default privilege in SCHEMAS, and the global ones. Read-only. */
export const DEFAULTS_QUERY = `
select pg_get_userbyid(d.defaclrole)::text as role, coalesce(nullif(d.defaclnamespace, 0)::regnamespace::text, '') as schema,
       case d.defaclobjtype when 'r' then 'tables' when 'S' then 'sequences' when 'f' then 'functions' when 'T' then 'types' else 'schemas' end as objtype,
       ${grantee} as grantee, (e).privilege_type as privilege, (e).is_grantable as grantable
from (select d.*, aclexplode(d.defaclacl) as e from pg_default_acl d) d
where d.defaclnamespace = 0 or d.defaclnamespace::regnamespace::text in (${schemaList})`;

/**
 * A query may go to live only if it is one statement starting with select or with. The read-only transaction readOnly
 * wraps it in is what stops a write; this keeps a second statement from running after it.
 */
export function isReadOnlyQuery(query: string): boolean {
  const text = query.trim().replace(/;\s*$/, "");
  return /^(select|with)\b/i.test(text) && !text.includes(";");
}

/**
 * The text live is queried with: one read-only transaction, the query as a subquery (where a data-changing WITH is not
 * allowed at all), and the transaction's own read-only setting beside the rows, so the answer proves how it ran.
 */
export function readOnly(query: string): string {
  if (!isReadOnlyQuery(query)) throw new Error("Only a single select may be sent to live.");
  const inner = query.trim().replace(/;\s*$/, "");
  return `set transaction read only;\nselect current_setting('transaction_read_only') as read_only, coalesce(json_agg(q), '[]'::json) as rows from (\n${inner}\n) q`;
}

/** The rows of a readOnly answer, refused unless the transaction says it was read-only. */
export function readOnlyRows<T>(result: unknown): T[] {
  const first = Array.isArray(result) ? (result[0] as { read_only?: unknown; rows?: unknown } | undefined) : undefined;
  if (first?.read_only !== "on") throw new Error("Live did not confirm a read-only transaction. Refusing its answer.");
  const rows = typeof first.rows === "string" ? JSON.parse(first.rows) : first.rows;
  if (!Array.isArray(rows)) throw new Error("Live's answer had no rows.");
  return rows as T[];
}

/** The object a row is about, as a stable key. */
export function objectKey(row: Pick<GrantRow, "kind" | "schema" | "name" | "detail">): string {
  return `${row.kind} ${row.schema}.${row.name}${row.kind === "routine" ? `(${row.detail})` : row.kind === "column" ? `.${row.detail}` : ""}`;
}

export function grantKey(row: GrantRow): string {
  return `${objectKey(row)} ${row.grantee} ${row.privilege}${row.grantable ? " grantable" : ""}`;
}

export function defaultKey(row: DefaultRow): string {
  return `${row.role} ${row.schema || "(all)"} ${row.objtype} ${row.grantee} ${row.privilege}${row.grantable ? " grantable" : ""}`;
}

/** Sorted keys, their count and a hash: what the proof prints instead of the rows. */
export function fingerprint(keys: string[]): { count: number; hash: string; keys: string[] } {
  const sorted = [...new Set(keys)].sort();
  return { count: sorted.length, hash: new Bun.CryptoHasher("sha256").update(sorted.join("\n")).digest("hex"), keys: sorted };
}

/** The objects whose privileges differ between two sets of rows, by name only. */
export function differingObjects(a: GrantRow[], b: GrantRow[]): string[] {
  const byObject = (rows: GrantRow[]) => {
    const map = new Map<string, Set<string>>();
    for (const r of rows) {
      const key = objectKey(r);
      if (!map.has(key)) map.set(key, new Set());
      map.get(key)!.add(grantKey(r));
    }
    return map;
  };
  const left = byObject(a), right = byObject(b);
  const out: string[] = [];
  for (const key of new Set([...left.keys(), ...right.keys()])) {
    const l = [...(left.get(key) ?? [])].sort().join("|"), r = [...(right.get(key) ?? [])].sort().join("|");
    if (l !== r) out.push(key);
  }
  return out.sort();
}

const ident = (s: string) => `"${s.replaceAll('"', '""')}"`;
const role = (r: string) => (r === "PUBLIC" ? "public" : ident(r));
const API = API_ROLES.map(role).join(", ");

function target(r: Pick<GrantRow, "kind" | "schema" | "name" | "detail">): string {
  const name = `${ident(r.schema)}.${ident(r.name)}`;
  if (r.kind === "routine") return `routine ${name}(${r.detail})`;
  if (r.kind === "sequence") return `sequence ${name}`;
  return `table ${name}`;
}

/** Tables, sequences and routines on the test project that live does not have yet (by name only). */
export function testOnlyObjects(live: GrantRow[], test: GrantRow[]): string[] {
  const onLive = new Set(live.filter((r) => r.kind !== "column").map(objectKey));
  return [...new Set(test.filter((r) => r.kind !== "column" && !onLive.has(objectKey(r))).map(objectKey))].sort();
}

/**
 * Statements that make the API roles' privileges on the test project's objects equal to live's. Only tables, sequences
 * and routines on both are touched: one only on the test project keeps what its migration gave it. Only the API roles
 * are changed. Tables first, then columns, because revoking on a table also revokes its column privileges. The runner
 * also refuses unless both have the same migrations, so a newer migration's change to a shared object is never undone.
 */
export function matchStatements(live: GrantRow[], test: GrantRow[]): string[] {
  const apiRole = (g: string) => (API_ROLES as readonly string[]).includes(g);
  const onTest = new Set(test.filter((r) => r.kind !== "column").map(objectKey));
  const onBoth = new Set(live.filter((r) => r.kind !== "column" && onTest.has(objectKey(r))).map(objectKey));
  const out: string[] = [];
  const objects = new Map<string, GrantRow>();
  for (const r of live) if (r.kind !== "column" && onBoth.has(objectKey(r))) objects.set(objectKey(r), r);
  for (const [key, r] of [...objects].sort(([a], [b]) => a.localeCompare(b))) {
    out.push(`revoke all on ${target(r)} from ${API};`);
    for (const g of live.filter((l) => objectKey(l) === key && apiRole(l.grantee))) {
      out.push(`grant ${g.privilege.toLowerCase()} on ${target(g)} to ${role(g.grantee)}${g.grantable ? " with grant option" : ""};`);
    }
  }
  const columns = live.filter((l) => l.kind === "column" && apiRole(l.grantee) && onBoth.has(objectKey({ ...l, kind: "table", detail: "" })));
  for (const c of columns.sort((a, b) => grantKey(a).localeCompare(grantKey(b)))) {
    out.push(`grant ${c.privilege.toLowerCase()} (${ident(c.detail)}) on table ${ident(c.schema)}.${ident(c.name)} to ${role(c.grantee)}${c.grantable ? " with grant option" : ""};`);
  }
  return out;
}

/**
 * Statements that make the default privileges the postgres role gives the API roles on the test project equal to
 * live's. Safe to run again: each (schema, object type) is cleared for the API roles, then granted as live has it.
 */
export function defaultStatements(live: DefaultRow[]): string[] {
  const apiRole = (g: string) => (API_ROLES as readonly string[]).includes(g);
  const out: string[] = [];
  for (const schema of SCHEMAS) {
    for (const objtype of ["tables", "sequences", "functions"] as const) {
      const scope = `alter default privileges for role postgres in schema ${ident(schema)}`;
      out.push(`${scope} revoke all on ${objtype} from ${API};`);
      for (const d of live.filter((l) => l.role === "postgres" && l.schema === schema && l.objtype === objtype && apiRole(l.grantee))) {
        out.push(`${scope} grant ${d.privilege.toLowerCase()} on ${objtype} to ${role(d.grantee)}${d.grantable ? " with grant option" : ""};`);
      }
    }
  }
  return out;
}
