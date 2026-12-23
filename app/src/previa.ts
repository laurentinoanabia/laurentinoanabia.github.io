// Dados de exemplo SÓ para a prévia local sem banco (npm run dev com VITE_PREVIA=1). Não entram no build.
import { semearPrevia } from "./lib/dados";
import { hojeISO, somarDias } from "./lib/datas";

export function semear() {
  const h = hojeISO(), id = () => crypto.randomUUID(), c = new Date().toISOString();
  const tarefas = [
    { title: "Exemplo: revisar lista de exercícios", due_date: somarDias(h, -1), priority: "alta" },
    { title: "Exemplo: ler capítulo 3", due_date: h, priority: "media", recurrence: "FREQ=WEEKLY" },
    { title: "Exemplo: enviar relatório", due_date: h, priority: "urgente", status: "em_andamento" },
    { title: "Exemplo: organizar arquivos", due_date: somarDias(h, 3), priority: "baixa" },
    { title: "Exemplo: pensar no tema do projeto", priority: "media" },
  ].map((t) => ({ id: id(), description: null, status: "nao_iniciada", due_date: null, due_time: null, recurrence: null,
                  project_id: null, subject_id: null, completed_at: null, created_at: c, updated_at: c, ...t }));
  semearPrevia("tasks", tarefas);
  semearPrevia("subtasks", [0, 1, 2].map((i) => ({ id: id(), task_id: tarefas[2].id, title: `Exemplo: parte ${i + 1}`, done: i === 0, position: i, created_at: c })));
  // Concluídas nas últimas semanas, para o gráfico da página Hoje ter o que mostrar na prévia.
  [3, 5, 2, 6, 4, 7, 5].forEach((q, s) => { for (let i = 0; i < q; i++) tarefas.push({ ...tarefas[4], id: id(), title: `Exemplo: concluída ${s}.${i}`,
    status: "concluida", completed_at: new Date(somarDias(h, -7 * (s + 1)) + "T12:00").toISOString() as never }); });
  semearPrevia("knowledge_notes", ["Exemplo: tema para o seminário", "Exemplo: curso de SQL para olhar"].map((title) => ({ id: id(), title, body: null, url: null,
    kind: "nota", favorite: false, project_id: null, subject_id: null, legacy_id: null, created_at: c })));
  const ev = (d: string, hi: string, hf: string, title: string) =>
    ({ id: id(), title, starts_at: new Date(`${d}T${hi}`).toISOString(), ends_at: new Date(`${d}T${hf}`).toISOString(),
       all_day: false, location: null, notes: null, recurrence: null, subject_id: null, project_id: null, created_at: c });
  semearPrevia("events", [{ ...ev(somarDias(h, -14), "16:00", "17:30", "Exemplo: inglês"), recurrence: "FREQ=WEEKLY;BYDAY=TU,TH" },
                          ev(h, "10:00", "12:00", "Exemplo: aula"), ev(somarDias(h, 2), "14:00", "15:00", "Exemplo: reunião"),
                          ev(somarDias(h, 6), "09:00", "10:00", "Exemplo: monitoria")]);
  const hab = [{ id: id(), name: "Exemplo: ler 20 minutos", frequency: "diaria", target_per_period: 1, active: true, created_at: c },
               { id: id(), name: "Exemplo: academia", frequency: "semanal", target_per_period: 3, active: true, created_at: c }];
  semearPrevia("habits", hab);
  semearPrevia("habit_logs", [0, 1, 2, 4].map((n) => ({ id: id(), habit_id: hab[0].id, date: somarDias(h, -n), count: 1 }))
    .concat([1, 3].map((n) => ({ id: id(), habit_id: hab[1].id, date: somarDias(h, -n), count: 1 }))));

  const disc = [
    { name: "Exemplo: Macroeconomia I", semester: "2026.2", status: "em_andamento", professor: "Exemplo", schedule: "ter e qui, 8h–10h" },
    { name: "Exemplo: Estatística II", semester: "2026.2", status: "em_andamento", professor: null, schedule: null },
  ].map((d) => ({ id: id(), kind: "disciplina", code: null, institution: "UFPB", workload_hours: 60, final_grade: null, url: null,
                  legacy_id: null, created_at: c, ...d }));
  semearPrevia("academic_subjects", disc);
  Object.assign(tarefas[0], { subject_id: disc[1].id }); Object.assign(tarefas[1], { subject_id: disc[0].id });
  semearPrevia("academic_assessments", [
    { title: "1ª prova", grade: 7.5, weight: 1, date: somarDias(h, -20) }, { title: "Trabalho", grade: 9, weight: 1, date: somarDias(h, -6) },
    { title: "2ª prova", grade: null, weight: 2, date: somarDias(h, 5) },
  ].map((a) => ({ id: id(), subject_id: disc[0].id, kind: "prova", max_grade: 10, notes: null, created_at: c, ...a })));
  semearPrevia("study_sessions", [[0, 90], [1, 45], [0, 60], [1, 120], [0, 75], [0, 90], [1, 60], [0, 150], [0, 45], [1, 180], [0, 90], [0, 60]].map(([i, m], k) => [i, m, k < 3 ? k : k * 4]).map(([i, m, n]) => ({ id: id(), subject_id: disc[i].id, project_id: null,
    started_at: new Date(somarDias(h, -n) + "T12:00").toISOString(), minutes: m, notes: null, created_at: c })));
}
