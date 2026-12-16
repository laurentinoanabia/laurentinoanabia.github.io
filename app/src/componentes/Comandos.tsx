import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CalendarDays, ListTodo, Search } from "lucide-react";
import { criar, useTabela } from "../lib/dados";
import { buscar, type Resultado } from "../lib/busca";
import { href } from "../lib/rotas";
import type { Avaliacao, Disciplina, Evento, Habito, Nota, Tarefa } from "../lib/tipos";
import { diaLocal, instante } from "../modulos/planejamento/calendario-logica";
import { useSala } from "../modulos/sala/sala-logica";
import { Aviso, Botao, Campo } from "./ui";

/** Caixa central (estilo paleta de comandos), fecha com Esc ou tocando fora. */
function Caixa({ rotulo, aoFechar, children }: { rotulo: string; aoFechar: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-3 pt-[10vh]" role="dialog" aria-modal="true" aria-label={rotulo}
         onKeyDown={(e) => { if (e.key === "Escape") aoFechar(); }}>
      <button aria-label="Fechar" tabIndex={-1} className="absolute inset-0 bg-black/40" onClick={aoFechar} />
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-borda bg-cartao shadow-2xl">{children}</div>
    </div>
  );
}

/* ---------- Captura rápida: anota uma tarefa ou um evento sem sair da tela atual. ---------- */

export function Captura({ aoFechar }: { aoFechar: () => void }) {
  const [tipo, setTipo] = useState<"tarefa" | "evento">("tarefa");
  const [titulo, setTitulo] = useState("");
  const [data, setData] = useState("");
  const [hora, setHora] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const t = titulo.trim();
    if (!t) return;
    if (tipo === "evento" && !data) { setMsg({ ok: false, texto: "Evento precisa de data." }); return; }
    setOcupado(true);
    try {
      if (tipo === "tarefa") await criar("tasks", { title: t, due_date: data || null });
      else await criar("events", { title: t, all_day: !hora, starts_at: instante(data, hora || "00:00") });
      setMsg({ ok: true, texto: `${tipo === "tarefa" ? "Tarefa salva" : "Evento salvo"}: ${t}` });
      setTitulo(""); setHora("");
    } catch (err) { setMsg({ ok: false, texto: (err as Error).message }); }
    setOcupado(false);
  }

  return (
    <Caixa rotulo="Captura rápida" aoFechar={aoFechar}>
      <form onSubmit={salvar} className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Captura rápida</h2>
          <div role="radiogroup" aria-label="Tipo" className="flex rounded-lg border border-borda p-0.5 text-sm">
            {([["tarefa", "Tarefa", ListTodo], ["evento", "Evento", CalendarDays]] as const).map(([v, n, I]) => (
              <button type="button" key={v} role="radio" aria-checked={tipo === v} onClick={() => { setTipo(v); setMsg(null); }}
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 ${tipo === v ? "bg-azul/10 font-medium text-azul" : "text-suave"}`}>
                <I size={15} />{n}
              </button>
            ))}
          </div>
        </div>
        <Campo rotulo={tipo === "tarefa" ? "O que precisa ser feito?" : "Nome do evento"} autoFocus required value={titulo}
               onChange={(e) => setTitulo(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo={tipo === "tarefa" ? "Prazo (opcional)" : "Data"} type="date" value={data}
                 onChange={(e) => setData(e.target.value)} required={tipo === "evento"} />
          {tipo === "evento" && <Campo rotulo="Hora (vazio = dia todo)" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />}
        </div>
        {msg && <Aviso tipo={msg.ok ? "ok" : "erro"}>{msg.texto}</Aviso>}
        <div className="flex justify-end gap-2">
          <Botao type="button" variante="secundario" onClick={aoFechar}>Fechar</Botao>
          <Botao type="submit" disabled={ocupado}>Salvar</Botao>
        </div>
      </form>
    </Caixa>
  );
}

/* ---------- Busca global ---------- */

export function Busca({ aoFechar }: { aoFechar: () => void }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const lista = useRef<HTMLUListElement>(null);
  const tarefas = useTabela<Tarefa>("tasks");
  const eventos = useTabela<Evento>("events", "starts_at");
  const habitos = useTabela<Habito>("habits");
  const disciplinas = useTabela<Disciplina>("academic_subjects", "name");
  const avaliacoes = useTabela<Avaliacao>("academic_assessments", "date");
  const notas = useTabela<Nota>("knowledge_notes");
  const { dados: sala } = useSala();
  const erro = [tarefas, eventos, habitos, disciplinas, avaliacoes, notas].find((t) => t.erro)?.erro;

  const res: Resultado[] = useMemo(() => buscar(q, {
    tarefas: tarefas.itens, eventos: eventos.itens, habitos: habitos.itens, disciplinas: disciplinas.itens,
    avaliacoes: avaliacoes.itens, notas: notas.itens, diaDe: diaLocal, sala: sala ?? undefined,
  }), [q, tarefas.itens, eventos.itens, habitos.itens, disciplinas.itens, avaliacoes.itens, notas.itens, sala]);
  useEffect(() => setSel(0), [q]);
  useEffect(() => { lista.current?.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" }); }, [sel]);

  function ir(r: Resultado) { location.hash = href(r.rota); aoFechar(); }

  return (
    <Caixa rotulo="Buscar" aoFechar={aoFechar}>
      <label className="flex items-center gap-3 border-b border-borda px-4">
        <Search size={18} className="shrink-0 text-suave" />
        <input autoFocus aria-label="Buscar em tudo" placeholder="Buscar tarefas, eventos, disciplinas, empresas…" value={q}
               onChange={(e) => setQ(e.target.value)}
               onKeyDown={(e) => {
                 if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, res.length - 1)); }
                 if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
                 if (e.key === "Enter" && res[sel]) ir(res[sel]);
               }}
               className="min-h-14 flex-1 bg-transparent text-base outline-none placeholder:text-suave" style={{ outline: "none" }} />
      </label>
      <div className="max-h-[60vh] overflow-y-auto">
        {erro && <p className="px-4 py-3"><Aviso>{erro}</Aviso></p>}
        {!q.trim() ? <p className="px-4 py-6 text-sm text-suave">Procura no que já está salvo: tarefas, eventos, hábitos, disciplinas, avaliações, materiais e a Sala de Ações.</p>
          : res.length === 0 ? <p className="px-4 py-6 text-sm text-suave">Nada encontrado para “{q.trim()}”.</p>
          : (
            <ul ref={lista} className="p-2">
              {res.map((r, i) => (
                <li key={r.tipo + r.id}>
                  {(i === 0 || res[i - 1].tipo !== r.tipo) && <p className="px-3 pb-1 pt-3 text-xs font-semibold text-suave">{r.tipo}</p>}
                  <a data-i={i} href={href(r.rota)} onClick={(e) => { e.preventDefault(); ir(r); }} onMouseMove={() => setSel(i)}
                     className={`flex min-h-11 flex-col justify-center rounded-lg px-3 py-1.5 ${i === sel ? "bg-azul/10" : ""}`}>
                    <span className="truncate text-[15px]">{r.titulo}</span>
                    {r.detalhe && <span className="truncate text-xs text-suave">{r.detalhe}</span>}
                  </a>
                </li>
              ))}
            </ul>
          )}
      </div>
    </Caixa>
  );
}

/** Atalhos: ⌘K / Ctrl+K abre a busca. */
export function useAtalhos(abrirBusca: () => void) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); abrirBusca(); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [abrirBusca]);
}

