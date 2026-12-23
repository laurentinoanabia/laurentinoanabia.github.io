import { useEffect, useState } from "react";

/* Retorno visual de uma ação ("Tarefa concluída"), com "Desfazer" quando a ação tem volta. */
type Dados = { texto: string; desfazer?: () => Promise<unknown>; n: number };
let mostrar: ((d: Dados) => void) | null = null;
let n = 0;

export function recado(texto: string, desfazer?: () => Promise<unknown>) { mostrar?.({ texto, desfazer, n: ++n }); }

export function Recados() {
  const [d, setD] = useState<Dados | null>(null);
  useEffect(() => { mostrar = setD; return () => { mostrar = null; }; }, []);
  useEffect(() => {
    if (!d) return;
    const t = setTimeout(() => setD(null), d.desfazer ? 10000 : 4000);
    return () => clearTimeout(t);
  }, [d]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 lg:bottom-8">
      {d && (
        <div key={d.n} className="surgir pointer-events-auto flex min-h-12 max-w-full items-center gap-4 rounded-lg bg-texto px-4 text-[15px] text-fundo">
          <span className="min-w-0 truncate py-2">{d.texto}</span>
          {d.desfazer && (
            <button className="min-h-11 shrink-0 font-semibold underline underline-offset-4" onClick={async () => {
              const f = d.desfazer!;
              setD(null);
              try { await f(); } catch (e) { recado(`Não deu para desfazer: ${(e as Error).message}`); }
            }}>Desfazer</button>
          )}
        </div>
      )}
    </div>
  );
}
