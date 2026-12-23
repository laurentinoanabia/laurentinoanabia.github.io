import { useState, type FormEvent } from "react";
import { Check, ChevronLeft, ChevronRight, Flame, Plus, Trash2 } from "lucide-react";
import { apagar, atualizar, criar, useTabela } from "../../lib/dados";
import { hojeISO, somarDias } from "../../lib/datas";
import { apagarComVolta } from "../../lib/lixeira";
import type { Habito, RegistroHabito } from "../../lib/tipos";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { Painel, Selecao, Vazio } from "../../componentes/campos";
import { feitosNoPeriodo, sequencia } from "./habitos-logica";

const dm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const FREQ = { diaria: "por dia", semanal: "por semana", mensal: "por mês" };

export function Habitos() {
  const { itens: habitos, erro, carregando } = useTabela<Habito>("habits");
  const { itens: regs } = useTabela<RegistroHabito>("habit_logs", "date");
  const [nome, setNome] = useState("");
  const [edit, setEdit] = useState<Habito | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [desvio, setDesvio] = useState(0); // dias para trás a partir de hoje
  const hoje = hojeISO();
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i - 6 + desvio));

  async function tentar(f: () => Promise<unknown>) { try { setFalha(null); await f(); } catch (e) { setFalha((e as Error).message); } }

  async function marcar(h: Habito, dia: string) {
    const r = regs.find((x) => x.habit_id === h.id && x.date === dia);
    await tentar(() => (r ? apagar("habit_logs", r.id) : criar("habit_logs", { habit_id: h.id, date: dia })));
  }

  async function adicionar(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    await tentar(() => criar("habits", { name: nome.trim() })); setNome("");
  }

  const ativos = habitos.filter((h) => h.active), pausados = habitos.filter((h) => !h.active);

  return (
    <div className="space-y-5">
      <form onSubmit={adicionar} className="flex gap-2 rounded-xl border border-borda bg-cartao p-3">
        <input aria-label="Novo hábito" placeholder="Novo hábito (ex.: ler 20 minutos)…" value={nome} onChange={(e) => setNome(e.target.value)}
               className="min-h-11 flex-1 bg-transparent px-2 text-[15px] outline-none placeholder:text-suave" />
        <Botao type="submit"><Plus size={18} /><span className="hidden sm:inline">Adicionar</span></Botao>
      </form>
      {(erro || falha) && <Aviso>{erro ?? falha}</Aviso>}
      {!carregando && ativos.length === 0 && <Vazio>Nenhum hábito ativo. Crie um no campo acima.</Vazio>}
      {ativos.length > 0 && (
        <section aria-label="Marcações da semana">
          <div className="mb-2 flex items-center">
            <h2 className="secao flex-1">{desvio === 0 ? "Últimos 7 dias" : `${dm(dias[0])} a ${dm(dias[6])}`}</h2>
            {desvio < 0 && <button onClick={() => setDesvio(0)} className="min-h-11 px-2 text-[15px] font-semibold text-destaque hover:underline">Hoje</button>}
            <button aria-label="7 dias anteriores" onClick={() => setDesvio(desvio - 7)} className="grid size-11 place-items-center rounded-lg hover:bg-lateral"><ChevronLeft size={20} /></button>
            <button aria-label="7 dias seguintes" disabled={desvio === 0} onClick={() => setDesvio(desvio + 7)} className="-mr-3 grid size-11 place-items-center rounded-lg hover:bg-lateral disabled:opacity-25"><ChevronRight size={20} /></button>
          </div>
          <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
            {ativos.map((h) => {
              const seq = h.frequency === "diaria" ? sequencia(h.id, regs, hoje) : 0;
              const feitos = feitosNoPeriodo(h, regs, hoje);
              return (
                <li key={h.id} className="gap-6 px-4 py-3 sm:flex sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3 sm:block">
                    <button onClick={() => setEdit(h)} className="min-h-11 min-w-0 flex-1 text-left font-medium hover:text-destaque sm:min-h-0">{h.name}</button>
                    <p className="flex shrink-0 items-center gap-3 text-sm text-suave">
                      <span className={`tabular-nums ${feitos >= h.target_per_period ? "font-semibold text-ok" : ""}`}>{feitos} de {h.target_per_period} {FREQ[h.frequency]}</span>
                      {seq > 1 && <span className="inline-flex items-center gap-1 text-vinho"><Flame size={14} />{seq} dias</span>}
                    </p>
                  </div>
                  <div className="mt-1 grid grid-cols-7 gap-1 sm:mt-0 sm:w-88">
                    {dias.map((d) => {
                      const ok = regs.some((r) => r.habit_id === h.id && r.date === d);
                      const sem = new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(new Date(d + "T12:00")).replace(".", "");
                      return (
                        <button key={d} onClick={() => marcar(h, d)} aria-pressed={ok} aria-label={`${h.name}, ${sem} ${dm(d)}`} className="group flex min-h-16 flex-col items-center gap-1 pt-1">
                          <span className={`text-center text-[13px] leading-tight ${d === hoje ? "font-semibold text-destaque" : "text-suave"}`}>{sem}{" "}<br className="sm:hidden" />{Number(d.slice(8))}</span>
                          <span className={`grid size-9 place-items-center rounded-lg border ${ok ? "border-destaque bg-destaque text-sobre" : `${d === hoje ? "border-contorno" : "border-borda"} group-hover:bg-lateral`}`}>
                            {ok && <Check size={16} strokeWidth={3} />}</span>
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {pausados.length > 0 && (
        <p className="text-sm text-suave">Pausados: {pausados.map((h, i) => (
          <span key={h.id}>{i > 0 && ", "}<button className="underline" onClick={() => setEdit(h)}>{h.name}</button></span>))}</p>
      )}
      {edit && (
        <Painel titulo="Hábito" aoFechar={() => setEdit(null)}>
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            await tentar(() => atualizar("habits", edit.id, { name: edit.name.trim(), frequency: edit.frequency,
              target_per_period: edit.target_per_period, active: edit.active }));
            setEdit(null);
          }}>
            <Campo rotulo="Nome" required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Selecao rotulo="Frequência" value={edit.frequency} onChange={(e) => setEdit({ ...edit, frequency: e.target.value as Habito["frequency"] })}>
                <option value="diaria">Diária</option><option value="semanal">Semanal</option><option value="mensal">Mensal</option>
              </Selecao>
              <Campo rotulo="Vezes no período" type="number" min={1} value={edit.target_per_period}
                     onChange={(e) => setEdit({ ...edit, target_per_period: Math.max(1, Number(e.target.value) || 1) })} />
            </div>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-[var(--color-destaque)]" checked={edit.active}
                     onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />
              <span>Ativo (desmarque para pausar sem perder o histórico)</span>
            </label>
            <div className="flex flex-wrap gap-3">
              <Botao type="submit">Salvar</Botao>
              <Botao type="button" variante="perigo" onClick={async () => { await tentar(() => apagarComVolta("habits", edit.id, "Hábito e histórico apagados")); setEdit(null); }}>
                <Trash2 size={16} />Apagar com histórico
              </Botao>
            </div>
          </form>
        </Painel>
      )}
    </div>
  );
}
