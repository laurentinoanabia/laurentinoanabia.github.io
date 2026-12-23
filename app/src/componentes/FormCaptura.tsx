import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { apagar, criar } from "../lib/dados";
import { hojeISO } from "../lib/datas";
import { lerValor } from "../lib/dinheiro";
import { instante } from "../modulos/planejamento/calendario-logica";
import { recado } from "./Recado";
import { Aviso } from "./ui";

type Tipo = "tarefa" | "ideia" | "compromisso" | "gasto";
const TIPOS: [Tipo, string, string][] = [
  ["tarefa", "Tarefa", "O que precisa ser feito?"],
  ["ideia", "Ideia", "Anote uma ideia"],
  ["compromisso", "Compromisso", "Qual é o compromisso?"],
  ["gasto", "Gasto", "Com o que foi?"],
];

/** Anota uma tarefa, ideia, compromisso ou gasto num campo só. Usada na página Hoje e na captura rápida (+). */
export function FormCaptura({ focar = false, aoSalvar }: { focar?: boolean; aoSalvar?: () => void }) {
  const [tipo, setTipo] = useState<Tipo>("tarefa");
  const [texto, setTexto] = useState("");
  const [data, setData] = useState(hojeISO);
  const [hora, setHora] = useState("");
  const [valor, setValor] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t || ocupado) return;
    if (tipo === "compromisso" && !data) { setErro("Escolha a data do compromisso."); return; }
    const v = lerValor(valor);
    if (tipo === "gasto" && (!v || !data)) { setErro(v ? "Escolha a data do gasto." : "Informe o valor, como 45,90."); return; }
    setOcupado(true); setErro(null);
    try {
      const [tabela, campos, ok] = tipo === "tarefa" ? ["tasks", { title: t, due_date: data || null }, "Tarefa salva"]
        : tipo === "ideia" ? ["knowledge_notes", { title: t, kind: "nota" }, "Ideia guardada na caixa de entrada"]
        : tipo === "gasto" ? ["transactions", { description: t, kind: "despesa", amount: v, date: data }, "Gasto lançado em Finanças, sem categoria"]
        : ["events", { title: t, all_day: !hora, starts_at: instante(data, hora || "00:00") }, "Compromisso salvo"];
      const novo = await criar<{ id: string }>(tabela as string, campos as Record<string, unknown>);
      recado(ok as string, () => apagar(tabela as string, novo.id));
      setTexto(""); setHora(""); setValor("");
      aoSalvar?.();
    } catch (err) { setErro((err as Error).message); }
    setOcupado(false);
  }

  const mini = "min-h-11 min-w-0 rounded-lg bg-transparent px-2 text-[15px] text-suave";
  return (
    <form onSubmit={salvar} className="rounded-xl border border-borda bg-cartao p-2">
      <div className="flex flex-wrap items-center gap-x-2">
        <input aria-label="Captura rápida" autoFocus={focar} autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)}
               placeholder={TIPOS.find((x) => x[0] === tipo)![2]}
               className="min-h-11 min-w-0 basis-full bg-transparent px-2.5 text-base outline-none placeholder:text-suave lg:flex-1 lg:basis-56" />
        <div role="radiogroup" aria-label="Tipo" className="flex">
          {TIPOS.map(([v, nome]) => (
            <button type="button" key={v} role="radio" aria-checked={tipo === v} onClick={() => { setTipo(v); setErro(null); }}
                    className={`min-h-11 rounded-lg px-2.5 text-[15px] ${tipo === v ? "bg-rose font-semibold text-sobre-rose" : "text-suave hover:text-texto"}`}>{nome}</button>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-end max-sm:basis-full lg:flex-none">
          {tipo === "gasto" && <input aria-label="Valor em reais" inputMode="decimal" autoComplete="off" placeholder="R$ 0,00" value={valor} onChange={(e) => setValor(e.target.value)} className={`${mini} w-24 placeholder:text-suave`} />}
          {tipo !== "ideia" && <input type="date" aria-label={tipo === "tarefa" ? "Prazo" : "Data"} value={data} onChange={(e) => setData(e.target.value)} className={mini} />}
          {tipo === "compromisso" && <input type="time" aria-label="Hora (vazio: dia inteiro)" title="Vazio: dia inteiro" value={hora} onChange={(e) => setHora(e.target.value)} className={mini} />}
          <button type="submit" aria-label="Salvar" disabled={ocupado}
                  className="ml-auto grid h-11 w-13 shrink-0 place-items-center rounded-lg bg-destaque text-sobre disabled:opacity-50"><Plus size={20} /></button>
        </div>
      </div>
      {erro && <div className="px-2.5 py-1"><Aviso>{erro}</Aviso></div>}
    </form>
  );
}
