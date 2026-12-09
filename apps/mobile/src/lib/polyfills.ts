// Hermes has no Web Crypto. packages/api makes row ids with crypto.randomUUID (saving a plan or a
// workout), so the app supplies it from expo-crypto. Imported first, in lib/supabase.
import { getRandomValues, randomUUID } from "expo-crypto";

const g = globalThis as { crypto?: Partial<Crypto> };
g.crypto ??= {};
g.crypto.randomUUID ??= randomUUID as Crypto["randomUUID"];
g.crypto.getRandomValues ??= getRandomValues as Crypto["getRandomValues"];
