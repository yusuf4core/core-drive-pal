// X10 stage 1, the Diet setting. Off (FEATURES.dietSetting false), the app is as on main: no Diet row in Nutrition
// settings and no Diet screen (the route goes straight back). The preview saves nothing to any account.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { FEATURES } from "../src/lib/features";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../src", path), "utf8");

describe("Diet setting, flag off", () => {
  test("the flag is off", () => {
    expect(FEATURES.dietSetting).toBe(false);
  });

  test("Nutrition settings shows the Diet row only behind the flag, and links nowhere else to it", () => {
    const src = read("app/settings/nutrition.tsx");
    expect(src.match(/diet:/g)).toHaveLength(1);
    expect(src).toContain('{FEATURES.dietSetting ? <ListRow label={t("diet:title")} value={dietRowValue(profile?.diet)} onPress={() => router.push("/settings/diet")} /> : null}');
    expect(src.match(/\/settings\/diet/g)).toHaveLength(1);
  });

  test("the Diet route goes back to Nutrition before anything else while the flag is off", () => {
    const src = read("app/settings/diet.tsx");
    const body = src.slice(src.indexOf("export default function DietScreen"));
    expect(body.split("\n")[1]).toContain('if (!FEATURES.dietSetting) return <Redirect href="/settings/nutrition" />;');
  });

  test("no other screen opens the Diet route", () => {
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(resolve(dir, n)).isDirectory() ? walk(resolve(dir, n)) : [resolve(dir, n)]));
    const users = walk(resolve(import.meta.dir, "../src")).filter((f) => /\.tsx?$/.test(f) && readFileSync(f, "utf8").includes("/settings/diet"));
    expect(users.map((f) => f.slice(f.indexOf("/src/") + 5)).sort()).toEqual(["app/settings/nutrition.tsx"]);
  });
});

describe("Diet preview", () => {
  test("is development only and registered behind __DEV__", () => {
    expect(read("app/dev/diet.tsx")).toContain('if (!__DEV__) return <Redirect href="/" />;');
    expect(read("app/_layout.tsx")).toContain('{__DEV__ && <Stack.Screen name="dev/diet" />}');
  });

  test("saves nothing: no api, database, query or account code in the preview or the picker it shows", () => {
    for (const path of ["app/dev/diet.tsx", "components/diet/DietPicker.tsx"]) {
      const src = read(path);
      expect(src).not.toMatch(/@4core\/api|@\/lib\/supabase|@\/data\/|useQueryClient|useAuth|setPrefs|AsyncStorage|SecureStore|updateProfile|updateSettings|\.mutate\(/);
    }
  });
});
