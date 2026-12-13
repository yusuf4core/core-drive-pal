// Open-source licences in About are generated from our dependencies: none may be missing (bun run licences).
import { describe, expect, test } from "bun:test";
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
  });
});
