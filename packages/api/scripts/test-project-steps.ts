// The test project's privilege steps (bootstrap, match-grants, compare-grants), with the Management API passed in, so
// their wiring is tested without a network (packages/api/tests/test-project-steps.test.ts). scripts/test-project.ts
// gives them the real API.
import {
  DEFAULTS_QUERY,
  GRANTS_QUERY,
  defaultKey,
  defaultStatements,
  differingObjects,
  fingerprint,
  grantKey,
  matchStatements,
  readOnly,
  readOnlyRows,
  testOnlyObjects,
  type DefaultRow,
  type GrantRow,
} from "./grants";
import { guardedWrite } from "./test-project-guard";

/** The two Management API calls the steps make. */
export type Api = {
  query<T>(ref: string, text: string): Promise<T[]>;
  projectName(ref: string): Promise<string | undefined>;
};

/** Which project is which: the test project's ref, and the live .env (whose ref is only ever read from). */
export type Projects = { testRef: string; live: Record<string, string> };

const VERSIONS = "select version from supabase_migrations.schema_migrations";

/** Reads catalog metadata from live in a read-only transaction, and refuses the answer unless it proves it was. */
export async function readLive<T>(api: Api, p: Projects, text: string): Promise<T[]> {
  const ref = p.live["SUPABASE_PROJECT_REF"];
  if (!ref) throw new Error("The live .env has no SUPABASE_PROJECT_REF, so there is nothing to compare with.");
  return readOnlyRows<T>(await api.query(ref, readOnly(text)));
}

/** Runs statements on the test project in one transaction, after checking its name again just before. */
export async function writeTest(api: Api, p: Projects, statements: string[]): Promise<void> {
  await guardedWrite(p.testRef, p.live, (ref) => api.projectName(ref), async () => {
    await api.query(p.testRef, `begin;\n${statements.join("\n")}\ncommit;`);
  });
}

/** The migrations applied on live and on the test project, as fingerprints. */
export async function migrations(api: Api, p: Projects) {
  const live = fingerprint((await readLive<{ version: string }>(api, p, VERSIONS)).map((r) => r.version));
  const test = fingerprint((await api.query<{ version: string }>(p.testRef, VERSIONS)).map((r) => r.version));
  return { live, test, same: live.hash === test.hash };
}

/** Sets live's default privileges on the test project. Returns how many statements ran. */
export async function bootstrap(api: Api, p: Projects): Promise<number> {
  const statements = defaultStatements(await readLive<DefaultRow>(api, p, DEFAULTS_QUERY));
  await writeTest(api, p, statements);
  return statements.length;
}

/**
 * Sets live's privileges on the objects both projects have. Only when both have the same migrations: otherwise a newer
 * migration's grants on a shared object would be undone. Objects only on the test project are left as they are.
 */
export async function matchGrants(api: Api, p: Projects, log: (line: string) => void): Promise<number> {
  const m = await migrations(api, p);
  if (!m.same) throw new Error(`match-grants needs the same migrations on both (live ${m.live.count}, test ${m.test.count}). Refusing.`);
  const liveGrants = await readLive<GrantRow>(api, p, GRANTS_QUERY);
  const testGrants = await api.query<GrantRow>(p.testRef, GRANTS_QUERY);
  for (const name of testOnlyObjects(liveGrants, testGrants)) log(`  left as it is (not on live yet): ${name}`);
  const statements = matchStatements(liveGrants, testGrants);
  await writeTest(api, p, statements);
  return statements.length;
}

/** Compares migrations, privileges and default privileges. Prints counts, same or different, and names only. */
export async function compareGrants(api: Api, p: Projects, log: (line: string) => void): Promise<boolean> {
  const [liveGrants, testGrants, liveDefaults, testDefaults] = await Promise.all([
    readLive<GrantRow>(api, p, GRANTS_QUERY),
    api.query<GrantRow>(p.testRef, GRANTS_QUERY),
    readLive<DefaultRow>(api, p, DEFAULTS_QUERY),
    api.query<DefaultRow>(p.testRef, DEFAULTS_QUERY),
  ]);
  // Privileges only compare fairly when both have the same migrations applied.
  const m = await migrations(api, p);
  log(`Migrations applied: live ${m.live.count}, test ${m.test.count}: ${m.same ? "same" : "different"}`);
  const a = fingerprint(liveGrants.map(grantKey)), b = fingerprint(testGrants.map(grantKey));
  const da = fingerprint(liveDefaults.map(defaultKey)), db = fingerprint(testDefaults.map(defaultKey));
  log(`Privileges: live ${a.count}, test ${b.count}: ${a.hash === b.hash ? "same" : "different"}`);
  const differ = differingObjects(liveGrants, testGrants);
  for (const name of differ.slice(0, 60)) log(`  differs: ${name}`);
  if (differ.length > 60) log(`  and ${differ.length - 60} more`);
  log(`Default privileges: live ${da.count}, test ${db.count}: ${da.hash === db.hash ? "same" : "different"}`);
  for (const key of da.keys.filter((k) => !db.keys.includes(k))) log(`  only on live: ${key}`);
  for (const key of db.keys.filter((k) => !da.keys.includes(k))) log(`  only on test: ${key}`);
  return a.hash === b.hash && da.hash === db.hash;
}
