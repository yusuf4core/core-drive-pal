// Our native modules' Gradle dependencies on Expo packages. A package whose expo-module.config.json has an
// android.publication is not a Gradle project in the app: autolinking adds its prebuilt artifact to :expo and links
// its local Maven repository instead, unless it is built from source. So project(':name') alone fails at Gradle
// configuration (the first Android build of the second native batch did). It needs a findProject fallback to the
// published coordinates.
import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const root = join(import.meta.dir, "..");
const requireFromApp = createRequire(join(root, "package.json"));

type Publication = { groupId: string; artifactId: string };

/** The android.publication of a package (or one of our modules), as autolinking reads it, or null. */
function publication(name: string): Publication | null {
  const own = join(root, "modules", name, "expo-module.config.json");
  let file = existsSync(own) ? own : null;
  if (!file) {
    try {
      file = join(dirname(requireFromApp.resolve(`${name}/package.json`)), "expo-module.config.json");
    } catch {
      return null;
    }
  }
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, "utf8")).android?.publication ?? null;
}

const buildFiles = readdirSync(join(root, "modules")).flatMap((name) =>
  ["build.gradle", "build.gradle.kts"]
    .map((file) => join("modules", name, "android", file))
    .filter((path) => existsSync(join(root, path))),
);

const projectRefs = (text: string) => [...text.matchAll(/\bproject\(\s*['"]:([^'"]+)['"]\s*\)/g)].map((m) => m[1]);

describe("native module build files", () => {
  it("finds our modules' build files", () => {
    expect(buildFiles).toContain("modules/session-notification/android/build.gradle");
  });

  it("knows expo-notifications is published, so the check below is live", () => {
    expect(publication("expo-notifications")).toMatchObject({ groupId: "host.exp.exponent", artifactId: "expo.modules.notifications" });
  });

  for (const path of buildFiles) {
    it(`${path} uses project(':…') for a published package only with a findProject fallback`, () => {
      const text = readFileSync(join(root, path), "utf8");
      for (const name of projectRefs(text)) {
        if (!publication(name)) continue;
        expect(text).toMatch(new RegExp(`findProject\\(\\s*['"]:${name}['"]\\s*\\)`));
      }
    });
  }

  it("session-notification compiles against the published expo-notifications at the installed version", () => {
    const text = readFileSync(join(root, "modules/session-notification/android/build.gradle"), "utf8");
    const pub = publication("expo-notifications") as Publication;
    expect(text).toContain(`compileOnly "${pub.groupId}:${pub.artifactId}:\${version}"`);
    expect(text).toContain(`require('expo-notifications/package.json').version`);
    // Never a version typed in by hand: it must match the artifact autolinking links, exactly.
    expect(text).not.toMatch(new RegExp(`${pub.artifactId}:\\d`));
  });
});
