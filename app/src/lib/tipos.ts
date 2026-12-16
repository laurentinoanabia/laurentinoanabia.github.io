export type Status = "nao_iniciada" | "em_andamento" | "concluida" | "adiada" | "cancelada";
export type Prioridade = "baixa" | "media" | "alta" | "urgente";

export type Tarefa = {
  id: string; title: string; description: string | null; status: Status; priority: Prioridade;
  due_date: string | null; due_time: string | null; recurrence: string | null;
  project_id: string | null; subject_id: string | null; completed_at: string | null;
  created_at: string; updated_at: string;
};
export type Subtarefa = { id: string; task_id: string; title: string; done: boolean; position: number; created_at: string };

export const STATUS: Record<Status, string> = {
  nao_iniciada: "Não iniciada", em_andamento: "Em andamento", concluida: "Concluída", adiada: "Adiada", cancelada: "Cancelada",
};
export const PRIORIDADE: Record<Prioridade, string> = { baixa: "Baixa", media: "Média", alta: "Alta", urgente: "Urgente" };
export const ORDEM_PRIORIDADE: Record<Prioridade, number> = { urgente: 0, alta: 1, media: 2, baixa: 3 };

export type Evento = {
  id: string; title: string; starts_at: string; ends_at: string | null; all_day: boolean; location: string | null;
  notes: string | null; recurrence: string | null; subject_id: string | null; project_id: string | null; created_at: string;
};
export type Habito = { id: string; name: string; frequency: "diaria" | "semanal" | "mensal"; target_per_period: number; active: boolean; created_at: string };
export type RegistroHabito = { id: string; habit_id: string; date: string; count: number };
