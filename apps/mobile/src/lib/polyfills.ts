// Hermes has no Web Crypto. packages/api makes row ids with crypto.randomUUID (saving a plan or a
// workout), and supabase-js hashes its PKCE code challenge with crypto.subtle.digest (SHA-256).
// The app supplies both from expo-crypto. Imported first, in lib/supabase.
import { CryptoDigestAlgorithm, digest, getRandomValues, randomUUID } from "expo-crypto";

const algorithms: Record<string, CryptoDigestAlgorithm> = {
  "SHA-1": CryptoDigestAlgorithm.SHA1,
  "SHA-256": CryptoDigestAlgorithm.SHA256,
  "SHA-384": CryptoDigestAlgorithm.SHA384,
  "SHA-512": CryptoDigestAlgorithm.SHA512,
};

const g = globalThis as { crypto?: { -readonly [K in keyof Crypto]?: Crypto[K] } };
g.crypto ??= {};
g.crypto.randomUUID ??= randomUUID as Crypto["randomUUID"];
g.crypto.getRandomValues ??= getRandomValues as Crypto["getRandomValues"];
g.crypto.subtle ??= {
  digest: (algorithm: AlgorithmIdentifier, data: BufferSource) => {
    const name = typeof algorithm === "string" ? algorithm : algorithm.name;
    const mapped = algorithms[name.toUpperCase()];
    if (!mapped) return Promise.reject(new Error(`Unsupported digest: ${name}`));
    return digest(mapped, data);
  },
} as SubtleCrypto;
