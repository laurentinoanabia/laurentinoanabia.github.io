import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { atualizar, criar } from "../../lib/dados";
import { apagarComVolta } from "../../lib/lixeira";
import { TIPO_AVALIACAO, type Avaliacao, type Disciplina, type TipoAvaliacao } from "../../lib/tipos";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { Painel, Selecao, Texto } from "../../componentes/campos";

const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
const txt = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

export function FormAvaliacao({ avaliacao, disciplinas, disciplinaInicial, aoFechar }:
  { avaliacao?: Avaliacao; disciplinas: Disciplina[]; disciplinaInicial?: string; aoFechar: () => void }) {
  const a = avaliacao;
  const [f, setF] = useState({ subject_id: a?.subject_id ?? disciplinaInicial ?? disciplinas[0]?.id ?? "", title: a?.title ?? "",
    kind: (a?.kind ?? "prova") as TipoAvaliacao, date: a?.date ?? "", weight: txt(a?.weight), grade: txt(a?.grade),
    max_grade: txt(a?.max_grade ?? 10), notes: a?.notes ?? "" });
  const [msg, setMsg] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const [peso, nota, max] = [num(f.weight), num(f.grade), num(f.max_grade)];
    if ([peso, nota, max].some((x) => x !== null && (isNaN(x) || x < 0))) { setMsg("Use números positivos (vírgula ou ponto)."); return; }
    if (nota !== null && max !== null && nota > max) { setMsg("A nota não pode passar da nota máxima."); return; }
    const campos = { subject_id: f.subject_id, title: f.title.trim(), kind: f.kind, date: f.date || null, weight: peso,
      grade: nota, max_grade: max, notes: f.notes.trim() || null };
    try { if (a) await atualizar("academic_assessments", a.id, campos); else await criar("academic_assessments", campos); aoFechar(); }
    catch (er) { setMsg((er as Error).message); }
  }

  if (!disciplinas.length) return <Painel titulo="Avaliação" aoFechar={aoFechar}><p>Cadastre uma disciplina primeiro.</p></Painel>;
  return (
    <Painel titulo={a ? "Editar avaliação" : "Nova avaliação"} aoFechar={aoFechar}>
      <form onSubmit={salvar} className="space-y-4">
        <Selecao rotulo="Disciplina" value={f.subject_id} onChange={set("subject_id")}>
          {disciplinas.map((d) => <option key={d.id} value={d.id}>{d.name}{d.semester ? ` (${d.semester})` : ""}</option>)}
        </Selecao>
        <Campo rotulo="Título" required placeholder="1ª prova" value={f.title} onChange={set("title")} />
        <div className="grid grid-cols-2 gap-3">
          <Selecao rotulo="Tipo" value={f.kind} onChange={set("kind")}>
            {Object.entries(TIPO_AVALIACAO).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </Selecao>
          <Campo rotulo="Data" type="date" value={f.date} onChange={set("date")} />
          <Campo rotulo="Peso" inputMode="decimal" placeholder="opcional" value={f.weight} onChange={set("weight")} />
          <Campo rotulo="Nota máxima" inputMode="decimal" value={f.max_grade} onChange={set("max_grade")} />
          <Campo rotulo="Nota" inputMode="decimal" placeholder="quando sair" value={f.grade} onChange={set("grade")} />
        </div>
        <Texto rotulo="Observações" value={f.notes} onChange={set("notes")} />
        {msg && <Aviso>{msg}</Aviso>}
        <div className="flex flex-wrap gap-3">
          <Botao type="submit">Salvar</Botao>
          {a && <Botao type="button" variante="perigo" onClick={async () => {
            try { await apagarComVolta("academic_assessments", a.id, "Avaliação apagada"); aoFechar(); } catch (er) { setMsg((er as Error).message); }
          }}><Trash2 size={16} />Apagar</Botao>}
        </div>
      </form>
    </Painel>
  );
}
