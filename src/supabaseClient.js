import { createClient } from '@supabase/supabase-js';

const rawSupabaseUrl =
    import.meta.env.VITE_SUPABASE_URL || 'https://aqlpnbnivpbnwbgxhpyl.supabase.co';
const supabaseUrl = rawSupabaseUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const supabaseAnonKey =
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    'sb_publishable_MmHrQd5mAPP1nagXfptkdQ_AnGcSoCu';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
    },
});