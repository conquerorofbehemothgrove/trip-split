import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Ensures the browser has a persistent Supabase Anonymous Auth session
 * without requiring email/password signup.
 */
export async function ensureAnonymousAuth(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session?.user?.id) {
    return session.user.id;
  }
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) {
    throw new Error(error?.message || "Failed to initialize anonymous session");
  }
  return data.user.id;
}

/**
 * Generates a Kahoot/Skribbl-style 6-character join code (e.g. RAJ-42X).
 */
export function generateJoinCode(prefixHint?: string): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const cleanPrefix = (prefixHint || "")
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase()
    .slice(0, 3);
  const part1 =
    cleanPrefix.length === 3
      ? cleanPrefix
      : Array.from(
          { length: 3 },
          () => chars[Math.floor(Math.random() * chars.length)],
        ).join("");
  const part2 = Array.from(
    { length: 3 },
    () => chars[Math.floor(Math.random() * chars.length)],
  ).join("");
  return `${part1}-${part2}`;
}
