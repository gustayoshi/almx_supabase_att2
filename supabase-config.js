/* =========================================================
   CONFIGURAÇÃO DO SUPABASE — TG 02-076
   Cliente único, compartilhado por todas as páginas.
   Use SOMENTE a chave pública (publishable/anon).
   NUNCA coloque aqui a chave secret / service role.
   ========================================================= */
const SUPABASE_URL = "https://pajxuflfjmrjmpmikcns.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_5peWvUTdBDveNJzHuDR1Zg_v3Hmz_hO";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
