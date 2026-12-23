import { useState, type FormEvent } from "react";
import { Check, Flame, Plus, Trash2 } from "lucide-react";
import { apagar, atualizar, criar, useTabela } from "../../lib/dados";
import { hojeISO, somarDias } from "../../lib/datas";
import type { Habito, RegistroHabito } from "../../lib/tipos";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { Painel, Selecao, Vazio } from "../../componentes/campos";
import { feitosNoPeriodo, sequencia } from "./habitos-logica";

const FREQ = { diaria: "por dia", semanal: "por semana", mensal: "por mês" };

export function Habitos() {
  const { itens: habitos, erro, carregando } = useTabela<Habito>("habits");
  const { itens: regs } = useTabela<RegistroHabito>("habit_logs", "date");
  const [nome, setNome] = useState("");
  const [edit, setEdit] = useState<Habito | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const hoje = hojeISO();
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i - 6));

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
        <div className="overflow-x-auto rounded-xl border border-borda bg-cartao">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="border-b border-borda text-xs text-suave">
                <th className="px-4 py-2 text-left font-medium">Hábito</th>
                {dias.map((d) => (
                  <th key={d} className={`w-12 py-2 font-medium ${d === hoje ? "text-destaque" : ""}`}>
                    {new Intl.DateTimeFormat("pt-BR", { weekday: "narrow" }).format(new Date(d + "T12:00"))}<br />{Number(d.slice(8))}
                  </th>
                ))}
                <th className="px-3 py-2 text-right font-medium">Meta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borda">
              {ativos.map((h) => {
                const seq = h.frequency === "diaria" ? sequencia(h.id, regs, hoje) : 0;
                const feitos = feitosNoPeriodo(h, regs, hoje);
                return (
                  <tr key={h.id}>
                    <td className="px-4 py-1">
                      <button onClick={() => setEdit(h)} className="min-h-11 text-left font-medium hover:text-destaque">{h.name}</button>
                      {seq > 1 && <span className="ml-2 inline-flex items-center gap-0.5 text-xs text-vinho"><Flame size={13} />{seq} dias</span>}
                    </td>
                    {dias.map((d) => {
                      const ok = regs.some((r) => r.habit_id === h.id && r.date === d);
                      return (
                        <td key={d} className="text-center">
                          <button onClick={() => marcar(h, d)} aria-pressed={ok} aria-label={`${h.name} em ${d}`}
                                  className={`mx-auto grid size-9 place-items-center rounded-lg border ${ok ? "border-destaque bg-destaque text-sobre" : "border-borda hover:bg-lateral"}`}>
                            {ok && <Check size={16} strokeWidth={3} />}
                          </button>
                        </td>
                      );
                    })}
                    <td className={`px-3 text-right tabular-nums ${feitos >= h.target_per_period ? "text-ok" : "text-suave"}`}>
                      {feitos}/{h.target_per_period} {FREQ[h.frequency]}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
              <Botao type="button" variante="perigo" onClick={async () => { await tentar(() => apagar("habits", edit.id)); setEdit(null); }}>
                <Trash2 size={16} />Apagar com histórico
              </Botao>
            </div>
          </form>
        </Painel>
      )}
    </div>
  );
}
