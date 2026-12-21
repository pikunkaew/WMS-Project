const SUPABASE_URL = "https://jdaubojppyrpdspxclbp.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ZQ-zQWvZa_fuka43DJedCw_FqY6LyIA";

window.wmsSupabase = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);