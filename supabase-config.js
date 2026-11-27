/* =========================================================
   CONFIGURAÇÃO DO SUPABASE — TG 02-076
   Cliente único, compartilhado por todas as páginas.
   Use SOMENTE a chave pública (publishable/anon).
   NUNCA coloque aqui a chave secret / service role.
   ========================================================= */
const SUPABASE_URL = "https://ezfmltobcqujeyuoxcgo.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_GwlxiTf2laAl_V48LpxINQ_GHG33SG5";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
