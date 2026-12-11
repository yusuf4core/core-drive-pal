// Strips a JPEG of everything but the picture: EXIF (with the place and the phone), XMP, IPTC, comments and any
// thumbnail. Pure bytes in and out. The squad edge function runs it on every photo before a friend can see it.

export type JpegResult = { ok: true; bytes: Uint8Array; width: number; height: number } | { ok: false };

/** SOF markers, where the size is. C4, C8 and CC are something else. */
const isFrame = (m: number) => m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc;

export function stripJpeg(input: Uint8Array): JpegResult {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) return { ok: false };
  const keep: Array<[number, number]> = [[0, 2]];
  let width = 0;
  let height = 0;
  let at = 2;
  while (at + 4 <= input.length) {
    if (input[at] !== 0xff) return { ok: false };
    const marker = input[at + 1]!;
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === 0xd9) return { ok: false };
    const length = (input[at + 2]! << 8) | input[at + 3]!;
    const end = at + 2 + length;
    if (length < 2 || end > input.length) return { ok: false };
    if (isFrame(marker) && length >= 7) {
      height = (input[at + 5]! << 8) | input[at + 6]!;
      width = (input[at + 7]! << 8) | input[at + 8]!;
    }
    if (marker === 0xda) {
      // The picture itself, up to the end marker. Anything after that is dropped.
      const stop = endOfImage(input, end);
      if (!width || !height || stop === null) return { ok: false };
      keep.push([at, stop]);
      const bytes = new Uint8Array(keep.reduce((n, [a, b]) => n + b - a, 0));
      let to = 0;
      for (const [a, b] of keep) {
        bytes.set(input.subarray(a, b), to);
        to += b - a;
      }
      return { ok: true, bytes, width, height };
    }
    // E0 (JFIF) and EE (Adobe) say how to read the colours. Every other application block, and comments, go.
    const dropped = (marker >= 0xe1 && marker <= 0xed) || marker === 0xef || marker === 0xfe;
    if (!dropped) keep.push([at, end]);
    at = end;
  }
  return { ok: false };
}

/** Just past the end marker. In picture data FF is always followed by 00, a restart or, between scans, a block. */
function endOfImage(b: Uint8Array, from: number): number | null {
  for (let i = from; i + 1 < b.length; i += 1) {
    if (b[i] !== 0xff) continue;
    const m = b[i + 1]!;
    if (m === 0xd9) return i + 2;
    // Between the scans of a progressive picture: only tables and scans belong here.
    if (m === 0xc4 || m === 0xdb || m === 0xda || m === 0xdd) {
      if (i + 3 >= b.length) return null;
      i += 1 + ((b[i + 2]! << 8) | b[i + 3]!);
    } else if (m !== 0x00 && m !== 0xff && !(m >= 0xd0 && m <= 0xd7)) return null;
  }
  return null;
}
