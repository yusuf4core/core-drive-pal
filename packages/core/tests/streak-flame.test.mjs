import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { crc32, encodePng } from "../src/png.ts";
import {
  STREAK_FLAME_LOOKS,
  STREAK_FLAME_PATH,
  STREAK_FLAME_PX,
  afterWidgetUpdate,
  fnv1a,
  saveStreakFlame,
  staleStreakFlameFiles,
  streakFlameFile,
  streakFlameFileName,
  streakFlameFileOk,
  streakFlameLook,
} from "../src/streak-flame.ts";
import { flattenSvgPath, streakFlameMask, streakFlamePng, streakFlamePngSource, toBase64 } from "../src/streak-flame-draw.ts";

const near = (a, b, d = 1e-6) => Math.abs(a - b) <= d;

describe("streak flame look", () => {
  it("is filled with a streak and an outline with none, as the app's badge", () => {
    expect(streakFlameLook(1)).toBe("filled");
    expect(streakFlameLook(12)).toBe("filled");
    expect(streakFlameLook(0)).toBe("outline");
    expect(streakFlameLook(-3)).toBe("outline");
    expect(streakFlameLook(Number.NaN)).toBe("outline");
  });
});

describe("flattenSvgPath", () => {
  it("draws lucide's flame as one shape that ends where it starts, inside the 24 x 24 box", () => {
    const sp = flattenSvgPath(STREAK_FLAME_PATH);
    expect(sp.length).toBe(1);
    const p = sp[0].points;
    expect(p[0]).toEqual([12, 3]);
    expect(near(p.at(-1)[0], 12) && near(p.at(-1)[1], 3)).toBe(true);
    const xs = p.map((q) => q[0]);
    const ys = p.map((q) => q[1]);
    expect(near(Math.min(...xs), 5, 0.01)).toBe(true);
    expect(near(Math.max(...xs), 19, 0.01)).toBe(true);
    expect(near(Math.min(...ys), 3, 0.01)).toBe(true);
    // The bottom is the arc scaled up to a radius of 7 round (12, 15).
    expect(near(Math.max(...ys), 22, 0.01)).toBe(true);
  });

  it("scales up an arc whose radius cannot reach, and takes the sweep it is given", () => {
    const down = flattenSvgPath("M0 0A1 1 0 0 0 4 0")[0].points;
    const up = flattenSvgPath("M0 0a1 1 0 0 1 4 0")[0].points;
    expect(Math.max(...down.map((q) => q[1]))).toBeCloseTo(2, 5);
    expect(Math.min(...up.map((q) => q[1]))).toBeCloseTo(-2, 5);
  });

  it("reads flags written together, lines, curves and closes", () => {
    const sp = flattenSvgPath("M0 0h4v4H0zm10 0l1 1L12 0C13 1 14 1 15 0s2-1 3 0Q19 1 20 0t2 0a1 1 0 014 0", 4);
    expect(sp.length).toBe(2);
    expect(sp[0].closed).toBe(true);
    expect(sp[0].points.slice(0, 4)).toEqual([[0, 0], [4, 0], [4, 4], [0, 4]]);
    expect(sp[1].points[0]).toEqual([10, 0]);
    const end = sp[1].points.at(-1);
    expect(near(end[0], 26) && near(end[1], 0)).toBe(true);
  });

  it("refuses what it cannot draw", () => {
    expect(() => flattenSvgPath("M0 0 X 1 1")).toThrow();
    expect(() => flattenSvgPath("0 0")).toThrow();
  });
});

describe("streak flame mask", () => {
  const px = 48;
  const at = (m, x, y) => m[Math.floor((y / 24) * px) * px + Math.floor((x / 24) * px)];
  const filled = streakFlameMask("filled", px);
  const outline = streakFlameMask("outline", px);

  it("fills the inside only when filled", () => {
    expect(at(filled, 12, 16)).toBe(255);
    expect(at(outline, 12, 16)).toBe(0);
  });

  it("draws the 2-wide stroke in both", () => {
    // The bottom of the flame, on the path at (12, 22).
    expect(at(filled, 12, 21.9)).toBe(255);
    expect(at(outline, 12, 21.9)).toBe(255);
  });

  it("leaves the corners clear, and the outline never covers more than the filled flame", () => {
    for (const m of [filled, outline]) {
      expect(m[0]).toBe(0);
      expect(m[px * px - 1]).toBe(0);
    }
    for (let k = 0; k < px * px; k++) if (outline[k] > filled[k] + 13) throw new Error(`pixel ${k}`);
  });

  it("softens the edges", () => {
    expect([...outline].some((v) => v > 0 && v < 255)).toBe(true);
  });
});

describe("encodePng", () => {
  it("writes a PNG whose pixels read back as given", () => {
    const rgba = new Uint8Array(3 * 2 * 4).map((_, i) => (i * 37) & 0xff);
    const png = encodePng(3, 2, rgba);
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const view = new DataView(png.buffer, png.byteOffset);
    expect(view.getUint32(16)).toBe(3);
    expect(view.getUint32(20)).toBe(2);
    expect(png[24]).toBe(8);
    expect(png[25]).toBe(6);
    // Every chunk's CRC is right.
    let at = 8;
    const types = [];
    while (at < png.length) {
      const len = view.getUint32(at);
      types.push(String.fromCharCode(...png.subarray(at + 4, at + 8)));
      expect(view.getUint32(at + 8 + len)).toBe(crc32(png, at + 4, at + 8 + len));
      if (types.at(-1) === "IDAT") {
        const raw = inflateSync(png.subarray(at + 8, at + 8 + len));
        expect(raw.length).toBe(2 * (1 + 3 * 4));
        expect([...raw.subarray(1, 13)]).toEqual([...rgba.subarray(0, 12)]);
        expect([...raw.subarray(14, 26)]).toEqual([...rgba.subarray(12, 24)]);
      }
      at += 12 + len;
    }
    expect(types).toEqual(["IHDR", "IDAT", "IEND"]);
  });

  it("matches the CRC-32 everyone uses", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("compresses a flat picture and reads it back exactly", () => {
    const w = 200;
    const rgba = new Uint8Array(w * w * 4);
    for (let k = 0; k < rgba.length; k += 4) rgba[k + 3] = (k >> 6) % 3 === 0 ? 255 : 0;
    const png = encodePng(w, w, rgba);
    expect(png.length).toBeLessThan(rgba.length / 20);
    const len = new DataView(png.buffer).getUint32(33);
    const raw = inflateSync(png.subarray(41, 41 + len));
    expect(raw.length).toBe(w * (1 + w * 4));
    for (let y = 0; y < w; y++) {
      const row = raw.subarray(y * (1 + w * 4) + 1, (y + 1) * (1 + w * 4));
      expect(Buffer.compare(row, Buffer.from(rgba.subarray(y * w * 4, (y + 1) * w * 4)))).toBe(0);
    }
  });

  it("refuses the wrong number of bytes", () => {
    expect(() => encodePng(2, 2, new Uint8Array(3))).toThrow();
  });
});

describe("streak flame PNG", () => {
  it("is black, its alpha the mask, at the widget size", () => {
    const png = streakFlamePng("filled");
    const view = new DataView(png.buffer, png.byteOffset);
    expect(view.getUint32(16)).toBe(STREAK_FLAME_PX);
    const len = view.getUint32(33);
    const raw = inflateSync(png.subarray(41, 41 + len));
    const mask = streakFlameMask("filled");
    const row = 1 + STREAK_FLAME_PX * 4;
    for (let y = 0; y < STREAK_FLAME_PX; y += 7) {
      for (let x = 0; x < STREAK_FLAME_PX; x += 5) {
        expect(raw[y * row + 1 + x * 4]).toBe(0);
        expect(raw[y * row + 1 + x * 4 + 3]).toBe(mask[y * STREAK_FLAME_PX + x]);
      }
    }
  });

  it("names a file by a hash of its bytes", () => {
    const bytes = streakFlamePng("filled");
    expect(streakFlameFileName("filled", bytes)).toBe(`streak-flame-filled-${fnv1a(bytes)}.png`);
    expect(streakFlameFileName("filled", bytes.subarray(1))).not.toBe(streakFlameFileName("filled", bytes));
    expect(fnv1a(new TextEncoder().encode("a"))).toBe("e40c292c");
  });
});

describe("the committed flame PNGs", () => {
  const generated = readFileSync(join(import.meta.dir, "../src/streak-flame-png.generated.ts"), "utf8");

  it("are exactly what STREAK_FLAME_PATH draws now (run bun run flame:png after changing it)", () => {
    expect(generated).toBe(streakFlamePngSource());
  });

  it("have the right name, size and bytes for each look, and decode to the drawn mask", () => {
    for (const look of STREAK_FLAME_LOOKS) {
      const f = streakFlameFile(look);
      const bytes = streakFlamePng(look);
      expect(f.base64).toBe(toBase64(bytes));
      expect(Buffer.from(f.base64, "base64").equals(Buffer.from(bytes))).toBe(true);
      expect(f.size).toBe(bytes.length);
      expect(f.name).toBe(streakFlameFileName(look, bytes));
      const len = new DataView(bytes.buffer, bytes.byteOffset).getUint32(33);
      const raw = inflateSync(bytes.subarray(41, 41 + len));
      const mask = streakFlameMask(look);
      const row = 1 + STREAK_FLAME_PX * 4;
      for (let k = 0; k < mask.length; k++) {
        const at = Math.floor(k / STREAK_FLAME_PX) * row + 1 + (k % STREAK_FLAME_PX) * 4;
        if (raw[at + 3] !== mask[k] || raw[at] !== 0) throw new Error(`${look} pixel ${k}`);
      }
      // Small enough to carry in the app's JavaScript.
      expect(f.size).toBeLessThan(4000);
    }
    expect(streakFlameFile("filled").name).not.toBe(streakFlameFile("outline").name);
  });

  it("base64 matches the platform's encoder at every length", () => {
    for (let n = 0; n < 7; n++) {
      const b = Uint8Array.from({ length: n }, (_, i) => (i * 97 + 13) & 0xff);
      expect(toBase64(b)).toBe(Buffer.from(b).toString("base64"));
    }
  });
});

describe("saved flame files", () => {
  const f = streakFlameFile("filled");

  it("count only at exactly the right size: a cut-short or empty file is missing", () => {
    expect(streakFlameFileOk(f, f.size)).toBe(true);
    expect(streakFlameFileOk(f, f.size - 1)).toBe(false);
    expect(streakFlameFileOk(f, 0)).toBe(false);
    expect(streakFlameFileOk(f, null)).toBe(false);
    expect(streakFlameFileOk(f, undefined)).toBe(false);
  });

  it("from earlier drawings, and half-written ones, are cleared; nothing else in the folder is", () => {
    const keep = [streakFlameFile("filled").name, streakFlameFile("outline").name];
    const names = [
      ...keep,
      "streak-flame-filled-00000000.png",
      "streak-flame-outline-12345678.png.tmp",
      `${keep[0]}.tmp`,
      "streak-flame-filled-72-2ff805a8.png",
      "photo.png",
      "streak-flame-notes.txt",
    ];
    expect(staleStreakFlameFiles(names, keep)).toEqual([
      "streak-flame-filled-00000000.png",
      "streak-flame-outline-12345678.png.tmp",
      `${keep[0]}.tmp`,
      "streak-flame-filled-72-2ff805a8.png",
    ]);
  });
});

describe("saveStreakFlame", () => {
  /** An in-memory folder. `cut` makes writes keep only some bytes, as a full disk or a killed app would. */
  const folder = (files = {}, o = {}) => {
    const f = { ...files };
    const log = [];
    return {
      files: f,
      log,
      size: (n) => (n in f ? f[n] : null),
      writeBase64: (n, b64) => {
        log.push(`write ${n}`);
        if (o.throwOnWrite) throw new Error("disk full");
        const bytes = Buffer.from(b64, "base64").length;
        f[n] = o.cut ? Math.floor(bytes / 2) : bytes;
      },
      move: (a, b) => {
        log.push(`move ${a} ${b}`);
        f[b] = f[a];
        delete f[a];
      },
      remove: (n) => {
        log.push(`remove ${n}`);
        delete f[n];
      },
      list: () => Object.keys(f),
      uri: (n) => `file:///widgets/${n}`,
    };
  };
  const filled = streakFlameFile("filled");
  const outline = streakFlameFile("outline");

  it("writes to a temporary name, then moves it into place", () => {
    const d = folder();
    expect(saveStreakFlame("filled", d)).toBe(`file:///widgets/${filled.name}`);
    expect(d.log).toEqual([`write ${filled.name}.tmp`, `move ${filled.name}.tmp ${filled.name}`]);
    expect(d.files).toEqual({ [filled.name]: filled.size });
  });

  it("uses a file already saved at the right size, without writing", () => {
    const d = folder({ [filled.name]: filled.size });
    expect(saveStreakFlame("filled", d)).toBe(`file:///widgets/${filled.name}`);
    expect(d.log).toEqual([]);
  });

  it("treats a file of the wrong size as missing, and writes it again", () => {
    for (const bad of [0, filled.size - 1, filled.size + 1]) {
      const d = folder({ [filled.name]: bad });
      expect(saveStreakFlame("filled", d)).toBe(`file:///widgets/${filled.name}`);
      expect(d.log[0]).toBe(`remove ${filled.name}`);
      expect(d.files[filled.name]).toBe(filled.size);
    }
  });

  it("gives no flame, and leaves no file, when a write is cut short", () => {
    const d = folder({ [filled.name]: 3 }, { cut: true });
    expect(saveStreakFlame("filled", d)).toBeNull();
    expect(d.files).toEqual({});
  });

  it("gives no flame, and leaves no file, when a write fails", () => {
    const d = folder({}, { throwOnWrite: true });
    expect(saveStreakFlame("outline", d)).toBeNull();
    expect(d.files).toEqual({});
  });

  it("clears a half-written file from before", () => {
    const d = folder({ [`${outline.name}.tmp`]: 12 });
    expect(saveStreakFlame("outline", d)).toBe(`file:///widgets/${outline.name}`);
    expect(d.files).toEqual({ [outline.name]: outline.size });
  });

  it("deletes nothing but its own temporary file: old drawings wait for the widget update", () => {
    const d = folder({ "streak-flame-filled-72-2ff805a8.png": 20000, "photo.png": 10 });
    expect(saveStreakFlame("filled", d)).toBe(`file:///widgets/${filled.name}`);
    expect(Object.keys(d.files).sort()).toEqual([filled.name, "photo.png", "streak-flame-filled-72-2ff805a8.png"].sort());
  });
});

describe("afterWidgetUpdate", () => {
  const filled = streakFlameFile("filled");
  const outline = streakFlameFile("outline");
  const old = "streak-flame-filled-72-2ff805a8.png";
  const start = () => {
    const files = { [old]: 20000, [`${outline.name}.tmp`]: 5, "streak-flame-outline-00000000.png": 900, "today-cores.json": 10, "photo.png": 10 };
    const removed = [];
    const d = {
      size: (n) => (n in files ? files[n] : null),
      writeBase64: () => {},
      move: () => {},
      remove: (n) => {
        removed.push(n);
        delete files[n];
      },
      list: () => Object.keys(files),
      uri: (n) => `file:///widgets/${n}`,
    };
    return { files, removed, d };
  };

  it("leaves the previous file in place when the widget update fails", () => {
    const { files, removed, d } = start();
    files[filled.name] = filled.size;
    expect(() =>
      afterWidgetUpdate(d, [`file:///widgets/${filled.name}`], () => {
        throw new Error("widget update refused");
      }),
    ).toThrow("widget update refused");
    expect(removed).toEqual([]);
    expect(files[old]).toBe(20000);
  });

  it("clears old drawings and half-written files once the update has gone through, and nothing else", () => {
    const { files, d } = start();
    files[filled.name] = filled.size;
    files[outline.name] = outline.size;
    let updated = false;
    afterWidgetUpdate(d, [`file:///widgets/${filled.name}`], () => {
      updated = true;
    });
    expect(updated).toBe(true);
    expect(Object.keys(files).sort()).toEqual([filled.name, outline.name, "photo.png", "today-cores.json"].sort());
  });

  it("never deletes the file the widget was just given, even from an earlier drawing", () => {
    const { files, d } = start();
    afterWidgetUpdate(d, [`file:///widgets/${old}`, null, undefined], () => {});
    expect(files[old]).toBe(20000);
    expect(files["streak-flame-outline-00000000.png"]).toBeUndefined();
  });

  it("still updates with no folder, and an error while clearing is not the update's", () => {
    let n = 0;
    afterWidgetUpdate(null, [], () => n++);
    const { d } = start();
    d.list = () => {
      throw new Error("no folder");
    };
    afterWidgetUpdate(d, [], () => n++);
    expect(n).toBe(2);
  });
});
