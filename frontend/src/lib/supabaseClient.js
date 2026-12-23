import { createClient } from "@supabase/supabase-js";

// Get Supabase URL from environment variables
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

// Get Supabase Publishable Key
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Create Supabase connection
export const supabase = createClient(
    supabaseUrl,
    supabaseKey
);
