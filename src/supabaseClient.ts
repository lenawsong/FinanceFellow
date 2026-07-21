import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** True once real Supabase credentials are present. When false, the app
 * shows a setup screen instead of attempting (and failing) auth calls. */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!isSupabaseConfigured) {
  console.error(
    "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env and fill in your Supabase project's values."
  );
}

// createClient() throws synchronously on an invalid/empty URL, which would
// crash the whole app at module-load time before we get a chance to show a
// friendly setup message. Fall back to a syntactically valid placeholder so
// the module loads; isSupabaseConfigured is what actually gates real usage.
export const supabase = createClient(
  supabaseUrl || "https://placeholder.supabase.co",
  supabaseAnonKey || "placeholder-anon-key"
);

