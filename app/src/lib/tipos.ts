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

export type StatusDisciplina = "planejada" | "em_andamento" | "concluida" | "trancada";
export type Disciplina = {
  id: string; kind: "disciplina" | "curso"; name: string; code: string | null; semester: string | null; institution: string | null;
  professor: string | null; schedule: string | null; workload_hours: number | null; status: StatusDisciplina;
  final_grade: number | null; url: string | null; legacy_id: string | null; created_at: string;
};
export type TipoAvaliacao = "prova" | "trabalho" | "seminario" | "lista" | "outro";
export type Avaliacao = {
  id: string; subject_id: string; title: string; kind: TipoAvaliacao; date: string | null; weight: number | null;
  grade: number | null; max_grade: number | null; notes: string | null; created_at: string;
};
export type SessaoEstudo = { id: string; subject_id: string | null; project_id: string | null; started_at: string; minutes: number; notes: string | null; created_at: string };
export type Nota = { id: string; title: string; body: string | null; url: string | null; kind: "nota" | "documento" | "referencia" | "link";
  favorite: boolean; project_id: string | null; subject_id: string | null; legacy_id: string | null; created_at: string };

export const STATUS_DISCIPLINA: Record<StatusDisciplina, string> = {
  planejada: "Planejada", em_andamento: "Cursando", concluida: "Concluída", trancada: "Trancada",
};
export const TIPO_AVALIACAO: Record<TipoAvaliacao, string> = {
  prova: "Prova", trabalho: "Trabalho", seminario: "Seminário", lista: "Lista", outro: "Outro",
};

export type Companhia = { id: string; ticker: string; name: string; sector: string | null; subsector: string | null; notes: string | null; created_at: string };
export type AnotacaoEmpresa = { id: string; company_id: string | null; investment_id: string | null; date: string; title: string; body: string | null; created_at: string };

export type StatusProjeto = "ideia" | "em_andamento" | "pausado" | "concluido" | "cancelado";
export type CategoriaProjeto = "academicos" | "profissionais" | "programacao" | "pesquisa" | "pessoais" | "outros";
export type Projeto = { id: string; title: string; summary: string | null; category: CategoriaProjeto; status: StatusProjeto; started_on: string | null;
  ended_on: string | null; url: string | null; favorite: boolean; legacy_id: string | null; created_at: string };
export const STATUS_PROJETO: Record<StatusProjeto, string> = {
  em_andamento: "Em andamento", ideia: "Ideia", pausado: "Pausado", concluido: "Concluído", cancelado: "Cancelado",
};
export const CATEGORIA_PROJETO: Record<CategoriaProjeto, string> = {
  academicos: "Acadêmico", profissionais: "Profissional", programacao: "Programação", pesquisa: "Pesquisa", pessoais: "Pessoal", outros: "Outro",
};

export type Horizonte = "diaria" | "semanal" | "mensal" | "trimestral" | "semestral" | "anual";
export type StatusMeta = "ativa" | "concluida" | "pausada" | "abandonada";
export type Meta = { id: string; title: string; description: string | null; horizon: Horizonte; period_start: string | null; period_end: string | null;
  status: StatusMeta; created_at: string };
export type Etapa = { id: string; goal_id: string; title: string; due_date: string | null; done: boolean; position: number; created_at: string };
export const HORIZONTE: Record<Horizonte, string> = {
  diaria: "Do dia", semanal: "Da semana", mensal: "Do mês", trimestral: "Do trimestre", semestral: "Do semestre", anual: "Do ano",
};
export const STATUS_META: Record<StatusMeta, string> = { ativa: "Ativa", concluida: "Concluída", pausada: "Pausada", abandonada: "Abandonada" };

export type Etiqueta = { id: string; name: string; created_at: string };
export type NotaEtiqueta = { note_id: string; tag_id: string; created_at: string };

export type TipoLancamento = "receita" | "despesa";
/** `date` é o dia do lançamento; `recurrence` preenchida marca o que se repete todo mês. */
export type Lancamento = { id: string; date: string; description: string; kind: TipoLancamento; amount: number; category: string | null;
  recurrence: string | null; notes: string | null; created_at: string };
export type Limite = { id: string; month: string; category: string; amount: number; created_at: string };

export type TipoOportunidade = "estagio" | "trainee" | "emprego" | "bolsa" | "pesquisa" | "evento" | "outro";
export type StatusOportunidade = "interesse" | "inscrita" | "em_processo" | "aprovada" | "recusada" | "desistencia";
export type Oportunidade = { id: string; title: string; organization: string | null; kind: TipoOportunidade; status: StatusOportunidade; deadline: string | null;
  applied_on: string | null; location: string | null; url: string | null; notes: string | null; created_at: string };
export type Fase = { id: string; opportunity_id: string; title: string; date: string | null; time: string | null; done: boolean; position: number; created_at: string };
export const TIPO_OPORTUNIDADE: Record<TipoOportunidade, string> = {
  estagio: "Estágio", trainee: "Trainee", emprego: "Emprego", bolsa: "Bolsa", pesquisa: "Pesquisa", evento: "Evento ou competição", outro: "Outro",
};
export const STATUS_OPORTUNIDADE: Record<StatusOportunidade, string> = {
  interesse: "Quero me inscrever", inscrita: "Inscrição feita", em_processo: "Em seleção", aprovada: "Aprovação", recusada: "Não avançou", desistencia: "Desistência",
};

export type StatusCurso = "planejado" | "em_andamento" | "concluido" | "abandonado";
export type Curso = { id: string; title: string; provider: string | null; status: StatusCurso; units_done: number; units_total: number | null; workload_hours: number | null;
  started_on: string | null; finished_on: string | null; url: string | null; notes: string | null; created_at: string };
export const STATUS_CURSO: Record<StatusCurso, string> = { em_andamento: "Em andamento", planejado: "Quero fazer", concluido: "Concluído", abandonado: "Abandonado" };

export type Certificado = { id: string; course_id: string | null; title: string; issuer: string | null; issued_on: string | null; expires_on: string | null;
  workload_hours: number | null; url: string | null; notes: string | null; created_at: string };
export type Anexo = { id: string; entity: string; entity_id: string; storage_path: string; file_name: string; mime_type: string | null; size_bytes: number | null; created_at: string };

export type TipoLeitura = "livro" | "artigo" | "relatorio" | "outro";
export type StatusLeitura = "quero_ler" | "lendo" | "lido" | "abandonado";
export type Leitura = { id: string; title: string; author: string | null; kind: TipoLeitura; status: StatusLeitura; page: number; pages: number | null; finished_on: string | null;
  url: string | null; notes: string | null; created_at: string };
export const TIPO_LEITURA: Record<TipoLeitura, string> = { livro: "Livro", artigo: "Artigo", relatorio: "Relatório", outro: "Outro" };
export const STATUS_LEITURA: Record<StatusLeitura, string> = { lendo: "Lendo", quero_ler: "Quero ler", lido: "Lido", abandonado: "Abandonado" };
