/** Gráfico de colunas por semana. O valor fica escrito em cada coluna, então não precisa de eixo; a última é a semana atual. */
export function Colunas({ itens, escrever = String }: { itens: { inicio: string; total: number }[]; escrever?: (v: number) => string }) {
  const max = Math.max(1, ...itens.map((s) => s.total));
  const dm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
  return (
    <>
      <ol className="flex h-48 gap-2 sm:gap-2.5">
        {itens.map((s, i) => {
          const atual = i === itens.length - 1;
          return (
            <li key={s.inicio} className={`flex min-w-0 flex-1 flex-col items-center justify-end text-sm tabular-nums ${atual ? "font-semibold" : ""}`}>
              <span className="whitespace-nowrap"><span className="sr-only">Semana de {dm(s.inicio)}: </span>{escrever(s.total)}</span>
              <span className={`mt-1 w-full max-w-12 rounded-t-sm ${atual ? "bg-destaque" : "bg-trilho"}`} style={{ height: (s.total / max) * 132 }} />
              <span aria-hidden="true" className="w-full border-t border-borda pt-1.5 text-center text-[12.5px] font-normal text-suave">{dm(s.inicio)}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-sm text-suave">Últimas {itens.length} semanas; cada coluna começa na segunda-feira indicada. A semana atual está em destaque.</p>
    </>
  );
}
