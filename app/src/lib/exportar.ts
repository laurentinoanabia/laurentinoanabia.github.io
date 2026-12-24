import type { SupabaseClient } from "@supabase/supabase-js";
import { semTabela } from "./dados";
import { TABELAS } from "./modulos";

/** Lê todas as tabelas do usuário (as políticas RLS garantem que só vêm as linhas dele). */
export async function exportarTudo(db: SupabaseClient) {
  const tabelas: Record<string, unknown[]> = {};
  for (const t of TABELAS) {
    const linhas: unknown[] = [];
    for (let de = 0; ; de += 1000) {
      const { data, error } = await db.from(t).select("*").range(de, de + 999);
      if (error && semTabela(error)) break; // migração ainda não rodada: não há o que exportar
      if (error) throw new Error(`${t}: ${error.message}`);
      linhas.push(...data);
      if (data.length < 1000) break;
    }
    tabelas[t] = linhas;
  }
  return { app: "ANA OS", versao_esquema: "20261223000000", exportado_em: new Date().toISOString(), tabelas };
}

export function baixarJson(obj: unknown, nome: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nome });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
