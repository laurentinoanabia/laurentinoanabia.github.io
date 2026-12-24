/** Aparece enquanto a migração da etapa ainda não foi rodada no Supabase. */
export function FaltaInstalar({ arquivo }: { arquivo: string }) {
  return (
    <div role="status" className="rounded-xl border border-borda bg-cartao p-5 sm:p-6">
      <h2 className="secao">Falta um passo no Supabase</h2>
      <p className="mt-2 max-w-[60ch] text-[15px]">As tabelas desta página ainda não existem no seu banco. Copie o arquivo <b className="break-all">{arquivo}</b>, cole no SQL Editor do Supabase e toque em Run. Depois recarregue esta página. O resto do app continua funcionando.</p>
      <p className="mt-3 flex flex-wrap gap-x-6">
        <a className="inline-flex min-h-11 items-center font-semibold text-destaque hover:underline" target="_blank" rel="noopener noreferrer" href={`https://github.com/laurentinoanabia/laurentinoanabia.github.io/blob/main/supabase/migrations/${arquivo}`}>Abrir o arquivo</a>
        <a className="inline-flex min-h-11 items-center font-semibold text-destaque hover:underline" target="_blank" rel="noopener noreferrer" href="https://supabase.com/dashboard/project/_/sql/new">Abrir o SQL Editor</a></p>
    </div>
  );
}
export const MIGRACAO_CARREIRA = "20261223000000_carreira.sql";
