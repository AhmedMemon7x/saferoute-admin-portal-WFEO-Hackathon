import { createClient } from '@supabase/supabase-js';

const projectUrl = typeof __SUPABASE_URL__ === 'undefined' ? '' : __SUPABASE_URL__;
const publishableKey = typeof __SUPABASE_PUBLISHABLE_KEY__ === 'undefined' ? '' : __SUPABASE_PUBLISHABLE_KEY__;

export const isSupabaseConfigured = Boolean(projectUrl && publishableKey);
export const supabase = isSupabaseConfigured
  ? createClient(projectUrl, publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })
  : null;

export async function getAdminProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
