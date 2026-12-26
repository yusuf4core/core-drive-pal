// Writes a PNG from raw pixels. Pure bytes out, the same on every engine: for small pictures drawn in code, such as the
// streak flame the home-screen widgets show (drawn by a script and in tests, never on the phone).

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]!) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];

/**
 * A zlib stream in one deflate block with the fixed Huffman codes (RFC 1951, 3.2.6). Matches are looked for only at
 * the distances given (for a picture: the pixel before and the row above), which is enough for flat shapes and keeps
 * it simple and the same on every engine.
 */
function zlibFixed(data: Uint8Array, distances: readonly number[]): Uint8Array {
  const out: number[] = [0x78, 0x01];
  let acc = 0;
  let bits = 0;
  const put = (value: number, n: number) => {
    acc |= value << bits;
    bits += n;
    while (bits >= 8) {
      out.push(acc & 0xff);
      acc >>>= 8;
      bits -= 8;
    }
  };
  // Huffman codes go most significant bit first.
  const code = (c: number, n: number) => {
    let r = 0;
    for (let i = 0; i < n; i++) r |= ((c >>> i) & 1) << (n - 1 - i);
    put(r, n);
  };
  const symbol = (v: number) => {
    if (v < 144) code(0x30 + v, 8);
    else if (v < 256) code(0x190 + v - 144, 9);
    else if (v < 280) code(v - 256, 7);
    else code(0xc0 + v - 280, 8);
  };
  put(1, 1); // last block
  put(1, 2); // fixed codes
  let i = 0;
  while (i < data.length) {
    let best = 0;
    let bestDist = 0;
    for (const d of distances) {
      if (d > i) continue;
      let n = 0;
      while (n < 258 && i + n < data.length && data[i + n] === data[i + n - d]) n++;
      if (n > best) {
        best = n;
        bestDist = d;
      }
    }
    if (best < 3) {
      symbol(data[i]!);
      i++;
      continue;
    }
    let li = LEN_BASE.length - 1;
    while (LEN_BASE[li]! > best) li--;
    symbol(257 + li);
    put(best - LEN_BASE[li]!, LEN_EXTRA[li]!);
    let di = DIST_BASE.length - 1;
    while (DIST_BASE[di]! > bestDist) di--;
    code(di, 5);
    put(bestDist - DIST_BASE[di]!, DIST_EXTRA[di]!);
    i += best;
  }
  symbol(256);
  if (bits > 0) put(0, 8 - bits);
  const s = adler32(data);
  out.push(s >>> 24, (s >>> 16) & 0xff, (s >>> 8) & 0xff, s & 0xff);
  return Uint8Array.from(out);
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}

/** A PNG of `width` x `height` pixels from RGBA bytes, row by row (8 bits a channel, straight alpha). */
export function encodePng(width: number, height: number, rgba: Uint8Array): Uint8Array {
  if (!(width > 0 && height > 0) || rgba.length !== width * height * 4) throw new Error("encodePng: wrong size");
  const raw = new Uint8Array(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0; // no filter
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (1 + width * 4) + 1);
  }
  const header = new Uint8Array(13);
  const hv = new DataView(header.buffer);
  hv.setUint32(0, width);
  hv.setUint32(4, height);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", zlibFixed(raw, [4, 1 + width * 4])), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
