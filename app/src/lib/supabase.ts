import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Só a URL do projeto e a chave publicável entram no navegador. A segurança vem das políticas RLS do banco.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const configurado = Boolean(url && chave);

export const supabase: SupabaseClient | null = configurado
  ? createClient(url!, chave!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" } })
  : null;

/* Prévia local: só existe no servidor de desenvolvimento (npm run dev com VITE_PREVIA=1).
   No build de produção esta constante é falsa e o código da prévia é descartado. */
export const previa = import.meta.env.DEV && import.meta.env.VITE_PREVIA === "1";
