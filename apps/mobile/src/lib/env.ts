// Expo inlines EXPO_PUBLIC_ variables at build time, so they must be read with a literal process.env.NAME.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !publishableKey) {
  throw new Error("Missing Supabase settings. Copy apps/mobile/.env.example to apps/mobile/.env.");
}
if (publishableKey.startsWith("sb_secret_")) {
  throw new Error("apps/mobile/.env has the secret key. Use the publishable key.");
}

export const env = { supabaseUrl: url, supabasePublishableKey: publishableKey };
