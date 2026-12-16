import {
  LayoutDashboard, CalendarCheck, ChartCandlestick, GraduationCap, FolderKanban, LineChart, BookOpen, Wallet, Compass, Target,
  Settings, type LucideIcon,
} from "lucide-react";

export type Modulo = { rota: string; nome: string; icone: LucideIcon; pronto: boolean };

/* Ordem do briefing. `pronto` só vira true quando o módulo funciona de verdade, com dados no banco:
   a barra lateral não mostra módulo que ainda não existe. */
export const MODULOS: Modulo[] = [
  { rota: "/", nome: "Visão geral", icone: LayoutDashboard, pronto: true },
  { rota: "/planejamento", nome: "Planejamento", icone: CalendarCheck, pronto: true },
  { rota: "/faculdade", nome: "Faculdade e estudos", icone: GraduationCap, pronto: true },
  { rota: "/sala", nome: "Sala de Ações", icone: ChartCandlestick, pronto: true },
  { rota: "/projetos", nome: "Projetos", icone: FolderKanban, pronto: false },
  { rota: "/investimentos", nome: "Investimentos", icone: LineChart, pronto: false },
  { rota: "/conhecimento", nome: "Central de conhecimento", icone: BookOpen, pronto: false },
  { rota: "/financas", nome: "Vida financeira", icone: Wallet, pronto: false },
  { rota: "/explorar", nome: "Explorar", icone: Compass, pronto: false },
  { rota: "/metas", nome: "Metas", icone: Target, pronto: false },
  { rota: "/configuracoes", nome: "Configurações", icone: Settings, pronto: true },
];

/** Tabelas do usuário, na ordem em que a exportação as grava. */
export const TABELAS = [
  "profiles", "user_preferences", "academic_subjects", "academic_assessments", "study_sessions", "projects",
  "project_tasks", "tasks", "subtasks", "events", "habits", "habit_logs", "companies", "financial_indicators",
  "investments", "investment_transactions", "investment_notes", "knowledge_notes", "knowledge_tags",
  "knowledge_note_tags", "transactions", "budgets", "goals", "goal_milestones", "attachments", "notifications",
] as const;
