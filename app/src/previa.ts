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
  const ev = (d: string, hi: string, hf: string, title: string) =>
    ({ id: id(), title, starts_at: new Date(`${d}T${hi}`).toISOString(), ends_at: new Date(`${d}T${hf}`).toISOString(),
       all_day: false, location: null, notes: null, recurrence: null, subject_id: null, project_id: null, created_at: c });
  semearPrevia("events", [ev(h, "10:00", "12:00", "Exemplo: aula"), ev(somarDias(h, 2), "14:00", "15:00", "Exemplo: reunião"),
                          ev(somarDias(h, 6), "09:00", "10:00", "Exemplo: monitoria")]);
  const hab = [{ id: id(), name: "Exemplo: ler 20 minutos", frequency: "diaria", target_per_period: 1, active: true, created_at: c },
               { id: id(), name: "Exemplo: academia", frequency: "semanal", target_per_period: 3, active: true, created_at: c }];
  semearPrevia("habits", hab);
  semearPrevia("habit_logs", [0, 1, 2, 4].map((n) => ({ id: id(), habit_id: hab[0].id, date: somarDias(h, -n), count: 1 }))
    .concat([1, 3].map((n) => ({ id: id(), habit_id: hab[1].id, date: somarDias(h, -n), count: 1 }))));
}
