import {
  BookOpen, CalendarDays, ChartCandlestick, Compass, FolderKanban, GraduationCap, LineChart, ListTodo, NotebookPen, Settings,
  Sprout, Sun, Target, Wallet, type LucideIcon,
} from "lucide-react";

export type Area = "" | "Organização" | "Estudos" | "Carreira" | "Finanças" | "Vida pessoal" | "Sistema";
export type Modulo = { rota: string; nome: string; area: Area; icone: LucideIcon; pronto: boolean };

/* Navegação por área da vida (redesign de 23/12/2026). `pronto` só vira true quando a tela funciona de verdade,
   com dados no banco: a barra lateral não mostra módulo que ainda não existe. As rotas antigas foram mantidas. */
export const MODULOS: Modulo[] = [
  { rota: "/", nome: "Hoje", area: "", icone: Sun, pronto: true },
  { rota: "/planejamento", nome: "Tarefas", area: "Organização", icone: ListTodo, pronto: true },
  { rota: "/planejamento/calendario", nome: "Calendário", area: "Organização", icone: CalendarDays, pronto: true },
  { rota: "/projetos", nome: "Projetos", area: "Organização", icone: FolderKanban, pronto: true },
  { rota: "/conhecimento", nome: "Notas", area: "Organização", icone: NotebookPen, pronto: true },
  { rota: "/faculdade", nome: "Faculdade", area: "Estudos", icone: GraduationCap, pronto: true },
  { rota: "/leituras", nome: "Cursos e leituras", area: "Estudos", icone: BookOpen, pronto: true },
  { rota: "/sala", nome: "Sala de Ações", area: "Carreira", icone: ChartCandlestick, pronto: true },
  { rota: "/carreira", nome: "Processos seletivos", area: "Carreira", icone: Compass, pronto: true },
  { rota: "/financas", nome: "Finanças", area: "Finanças", icone: Wallet, pronto: true },
  { rota: "/investimentos", nome: "Investimentos", area: "Finanças", icone: LineChart, pronto: false },
  { rota: "/planejamento/habitos", nome: "Hábitos", area: "Vida pessoal", icone: Sprout, pronto: true },
  { rota: "/metas", nome: "Metas", area: "Vida pessoal", icone: Target, pronto: true },
  { rota: "/configuracoes", nome: "Configurações", area: "Sistema", icone: Settings, pronto: true },
];

const PRONTOS = MODULOS.filter((m) => m.pronto);

/** Áreas com ao menos um módulo pronto, na ordem da navegação ("Sistema" fica no rodapé). */
export function areasProntas(): { area: Area; modulos: Modulo[] }[] {
  const areas = [...new Set(PRONTOS.map((m) => m.area))].filter((a) => a !== "Sistema");
  return areas.map((area) => ({ area, modulos: PRONTOS.filter((m) => m.area === area) }));
}

/** Rota do módulo ativo: a mais específica que contém o endereço atual (só um item fica aceso). */
export function moduloAtivo(atual: string): string | null {
  const c = PRONTOS.filter((m) => atual === m.rota || (m.rota !== "/" && atual.startsWith(m.rota + "/")));
  return c.sort((a, b) => b.rota.length - a.rota.length)[0]?.rota ?? null;
}

/** Tabelas do usuário, na ordem em que a exportação as grava. */
export const TABELAS = [
  "profiles", "user_preferences", "academic_subjects", "academic_assessments", "study_sessions", "projects",
  "project_tasks", "tasks", "subtasks", "events", "habits", "habit_logs", "companies", "financial_indicators",
  "investments", "investment_transactions", "investment_notes", "knowledge_notes", "knowledge_tags",
  "knowledge_note_tags", "transactions", "budgets", "goals", "goal_milestones", "attachments", "notifications",
  "opportunities", "opportunity_steps", "courses", "certificates", "readings",
] as const;
