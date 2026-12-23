import { useEffect, useState, type FormEvent } from "react";
import { Trash2, X } from "lucide-react";
import { atualizar, criar } from "../../lib/dados";
import { apagarComVolta } from "../../lib/lixeira";
import { soltarDia } from "../../lib/recorrencia";
import { PRIORIDADE, STATUS, type Disciplina, type Prioridade, type Projeto, type Status, type Subtarefa, type Tarefa } from "../../lib/tipos";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { CampoRepeticao, Painel, Selecao, Texto } from "../../componentes/campos";
import { concluir } from "./acoes";
import { projetoAberto } from "../projetos/projetos-logica";
import { aberta } from "./tarefas-logica";

export function DetalheTarefa({ tarefa, subtarefas, todas, disciplinas, projetos, aoFechar, aoApagar }:
  { tarefa: Tarefa; subtarefas: Subtarefa[]; todas: Tarefa[]; disciplinas: Disciplina[]; projetos: Projeto[]; aoFechar: () => void; aoApagar: () => void }) {
  const [f, setF] = useState(tarefa);
  const [nova, setNova] = useState("");
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  useEffect(() => setF(tarefa), [tarefa]);

  async function tentar(fn: () => Promise<unknown>, ok?: string) {
    try { await fn(); setMsg(ok ? { tipo: "ok", texto: ok } : null); } catch (e) { setMsg({ tipo: "erro", texto: (e as Error).message }); }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!f.title.trim()) { setMsg({ tipo: "erro", texto: "A tarefa precisa de um título." }); return; }
    const prazo = f.due_date || null;
    const campos = {
      title: f.title.trim(), description: f.description?.trim() || null, status: f.status, priority: f.priority, subject_id: f.subject_id || null, project_id: f.project_id || null,
      due_date: prazo, due_time: f.due_time || null, recurrence: (prazo === tarefa.due_date ? f.recurrence : soltarDia(f.recurrence)) || null,
    };
    await tentar(() => (f.status === "concluida" && aberta(tarefa)
      ? concluir(tarefa, subtarefas, todas, campos)
      : atualizar("tasks", tarefa.id, { ...campos, completed_at: f.status === "concluida" ? tarefa.completed_at ?? new Date().toISOString() : null })), "Tarefa salva.");
  }

  async function adicionarSub(e: FormEvent) {
    e.preventDefault();
    if (!nova.trim()) return;
    await tentar(() => criar("subtasks", { task_id: tarefa.id, title: nova.trim(), position: subtarefas.length }));
    setNova("");
  }

  return (
    <Painel titulo="Tarefa" aoFechar={aoFechar}>
      <form onSubmit={salvar} className="space-y-4">
        <Campo rotulo="Título" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required />
        <div className="grid grid-cols-2 gap-3">
          <Selecao rotulo="Status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Status })}>
            {Object.entries(STATUS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </Selecao>
          <Selecao rotulo="Prioridade" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Prioridade })}>
            {Object.entries(PRIORIDADE).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </Selecao>
          <Campo rotulo="Prazo" type="date" value={f.due_date ?? ""} onChange={(e) => setF({ ...f, due_date: e.target.value || null })} />
          <Campo rotulo="Horário" type="time" value={f.due_time?.slice(0, 5) ?? ""} onChange={(e) => setF({ ...f, due_time: e.target.value || null })} />
        </div>
        {disciplinas.length > 0 && (
          <Selecao rotulo="Disciplina" value={f.subject_id ?? ""} onChange={(e) => setF({ ...f, subject_id: e.target.value || null })}>
            <option value="">Sem disciplina</option>
            {disciplinas.filter((d) => d.status !== "concluida" || d.id === f.subject_id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Selecao>
        )}
        {projetos.length > 0 && (
          <Selecao rotulo="Projeto" value={f.project_id ?? ""} onChange={(e) => setF({ ...f, project_id: e.target.value || null })}>
            <option value="">Sem projeto</option>
            {projetos.filter((p) => projetoAberto(p) || p.id === f.project_id).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </Selecao>
        )}
        <CampoRepeticao regra={f.recurrence} data={f.due_date} aoMudar={(recurrence) => setF({ ...f, recurrence })} />
        {f.recurrence && !f.due_date && <Aviso tipo="info">Para repetir, a tarefa precisa de um prazo.</Aviso>}
        <Texto rotulo="Descrição" value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div className="flex items-center gap-3">
          <Botao type="submit">Salvar</Botao>
          {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
        </div>
      </form>

      <section className="mt-8 border-t border-borda pt-6">
        <h3 className="mb-3 text-sm font-semibold">Subtarefas</h3>
        <ul className="space-y-1">
          {subtarefas.map((s) => (
            <li key={s.id} className="flex items-center gap-2">
              <label className="flex min-h-11 flex-1 items-center gap-3">
                <input type="checkbox" checked={s.done} className="size-5 accent-[var(--color-destaque)]"
                       onChange={() => tentar(() => atualizar("subtasks", s.id, { done: !s.done }))} />
                <span className={s.done ? "text-suave line-through" : ""}>{s.title}</span>
              </label>
              <button aria-label={`Apagar subtarefa ${s.title}`} onClick={() => tentar(() => apagarComVolta("subtasks", s.id, "Subtarefa apagada"))}
                      className="grid size-11 place-items-center rounded-lg text-suave hover:bg-lateral"><X size={16} /></button>
            </li>
          ))}
        </ul>
        <form onSubmit={adicionarSub} className="mt-2 flex gap-2">
          <input aria-label="Nova subtarefa" placeholder="Nova subtarefa…" value={nova} onChange={(e) => setNova(e.target.value)}
                 className="min-h-11 flex-1 rounded-lg border border-borda bg-fundo px-3 text-[15px] outline-none focus:border-destaque" />
          <Botao type="submit" variante="secundario">Adicionar</Botao>
        </form>
      </section>

      <section className="mt-8 border-t border-borda pt-6">
        <Botao variante="perigo" onClick={aoApagar}><Trash2 size={16} />Apagar tarefa</Botao>
      </section>
    </Painel>
  );
}
