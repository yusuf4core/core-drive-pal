// Open-source licences in About are generated from our dependencies: none may be missing (bun run licences).
import { describe, expect, test } from "bun:test";
import { bodyFemaleBack } from "react-native-body-highlighter/dist/assets/bodyFemaleBack";
import type { BodyPart } from "react-native-body-highlighter";
import pkg from "../package.json";
import licences from "../src/data/licences.json";

describe("open-source licences", () => {
  const names = new Set(licences.map((l) => l.name));
  test.each(Object.entries(pkg.dependencies).filter(([, v]) => !String(v).startsWith("workspace:")).map(([n]) => n))("%s is listed", (name) => {
    expect(names.has(name)).toBe(true);
  });
  test("MIT code we ship is credited with its notice", () => {
    const body = licences.find((l) => l.name === "react-native-body-highlighter");
    expect(body?.licence).toBe("MIT");
    expect(body?.text).toContain("Copyright (c) 2022 ELABBASSI Hicham");
    // MIT asks for the notice, not for a list of changes: we say it so nobody takes our shapes for the author's.
    expect(body?.note).toContain("Changed by 4Core");
  });
  test("the woman's lats lie down the sides of her back, as the man's do, not in to the spine", () => {
    const middle = { male: 1085, female: 1142.6 };
    const gap = (parts: BodyPart[], mid: number) => {
      const lat = parts.find((p) => p.slug === "upper-back")!.path!.right![1]!;
      const xs = [...lat.matchAll(/[ML](-?[\d.]+),/g)].map((m) => Number(m[1]));
      return Math.min(...xs) - mid;
    };
    expect(gap(bodyFemaleBack, middle.female)).toBeGreaterThan(15);
  });
});
