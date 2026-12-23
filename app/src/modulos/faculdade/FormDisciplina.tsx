import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { atualizar, criar } from "../../lib/dados";
import { apagarComVolta } from "../../lib/lixeira";
import { STATUS_DISCIPLINA, type Disciplina, type StatusDisciplina } from "../../lib/tipos";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { Painel, Selecao } from "../../componentes/campos";

type R = { name: string; code: string; semester: string; institution: string; professor: string; schedule: string;
  workload_hours: string; status: StatusDisciplina; final_grade: string; kind: "disciplina" | "curso" };

const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));

export function FormDisciplina({ disciplina, aoFechar }: { disciplina?: Disciplina; aoFechar: (apagada?: boolean) => void }) {
  const d = disciplina;
  const [f, setF] = useState<R>({ name: d?.name ?? "", code: d?.code ?? "", semester: d?.semester ?? "", institution: d?.institution ?? "UFPB",
    professor: d?.professor ?? "", schedule: d?.schedule ?? "", workload_hours: d?.workload_hours?.toString() ?? "",
    status: d?.status ?? "em_andamento", final_grade: d?.final_grade?.toString().replace(".", ",") ?? "", kind: d?.kind ?? "disciplina" });
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const set = (k: keyof R) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const nota = num(f.final_grade), carga = num(f.workload_hours);
    if (nota !== null && (isNaN(nota) || nota < 0)) { setMsg("Nota final inválida."); return; }
    if (carga !== null && (isNaN(carga) || carga < 0)) { setMsg("Carga horária inválida."); return; }
    const campos = { name: f.name.trim(), code: f.code.trim() || null, semester: f.semester.trim() || null, institution: f.institution.trim() || null,
      professor: f.professor.trim() || null, schedule: f.schedule.trim() || null, workload_hours: carga === null ? null : Math.round(carga),
      status: f.status, final_grade: nota, kind: f.kind };
    try { if (d) await atualizar("academic_subjects", d.id, campos); else await criar("academic_subjects", campos); aoFechar(); }
    catch (er) { setMsg((er as Error).message); }
  }

  return (
    <Painel titulo={d ? "Editar disciplina" : "Nova disciplina"} aoFechar={() => aoFechar()}>
      <form onSubmit={salvar} className="space-y-4">
        <Campo rotulo="Nome" required value={f.name} onChange={set("name")} />
        <div className="grid grid-cols-2 gap-3">
          <Selecao rotulo="Tipo" value={f.kind} onChange={set("kind")}><option value="disciplina">Disciplina</option><option value="curso">Curso</option></Selecao>
          <Selecao rotulo="Situação" value={f.status} onChange={set("status")}>
            {Object.entries(STATUS_DISCIPLINA).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </Selecao>
          <Campo rotulo="Semestre" placeholder="2026.2" value={f.semester} onChange={set("semester")} />
          <Campo rotulo="Código" value={f.code} onChange={set("code")} />
          <Campo rotulo="Professor(a)" value={f.professor} onChange={set("professor")} />
          <Campo rotulo="Instituição" value={f.institution} onChange={set("institution")} />
          <Campo rotulo="Horário" placeholder="seg e qua, 10h–12h" value={f.schedule} onChange={set("schedule")} />
          <Campo rotulo="Carga horária (h)" inputMode="numeric" value={f.workload_hours} onChange={set("workload_hours")} />
          <Campo rotulo="Nota final" inputMode="decimal" placeholder="só quando sair" value={f.final_grade} onChange={set("final_grade")} />
        </div>
        {msg && <Aviso>{msg}</Aviso>}
        <div className="flex flex-wrap gap-3">
          <Botao type="submit">Salvar</Botao>
          {d && (confirmar
            ? <><span className="self-center text-sm">Apagar com avaliações?</span>
                <Botao type="button" variante="perigo" onClick={async () => {
                  try { await apagarComVolta("academic_subjects", d.id, "Disciplina e avaliações apagadas"); aoFechar(true); } catch (er) { setMsg((er as Error).message); }
                }}>Apagar</Botao></>
            : <Botao type="button" variante="perigo" onClick={() => setConfirmar(true)}><Trash2 size={16} />Apagar</Botao>)}
        </div>
      </form>
    </Painel>
  );
}
