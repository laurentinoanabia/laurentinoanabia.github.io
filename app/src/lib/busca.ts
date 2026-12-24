import { reais } from "./dinheiro";
import { STATUS_CURSO, STATUS_LEITURA, STATUS_OPORTUNIDADE, HORIZONTE, STATUS_META, STATUS_PROJETO } from "./tipos";
import type { Avaliacao, Certificado, Curso, Leitura, Oportunidade, Disciplina, Evento, Habito, Lancamento, Meta, Nota, Projeto, Tarefa } from "./tipos";

/* Busca global: procura em tudo o que já está no banco, sem acento e sem diferenciar maiúsculas.
   Cada palavra digitada precisa aparecer em algum campo do registro. */

export const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function combina(consulta: string, ...campos: (string | null | undefined)[]): boolean {
  const termos = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (!termos.length) return false;
  const texto = normalizar(campos.filter(Boolean).join(" "));
  return termos.every((t) => texto.includes(t));
}

export type Tipo = "Tarefa" | "Evento" | "Hábito" | "Disciplina" | "Avaliação" | "Material" | "Projeto" | "Meta" | "Nota" | "Lançamento" | "Processo seletivo" | "Curso" | "Certificado" | "Leitura" | "Sala de Ações";
export type Resultado = { tipo: Tipo; id: string; titulo: string; detalhe: string; rota: string };

export type Base = {
  tarefas: Tarefa[]; eventos: Evento[]; habitos: Habito[]; disciplinas: Disciplina[]; avaliacoes: Avaliacao[]; notas: Nota[];
  projetos?: Projeto[]; metas?: Meta[]; lancamentos?: Lancamento[];
  oportunidades?: Oportunidade[]; cursos?: Curso[]; certificados?: Certificado[]; leituras?: Leitura[];
  diaDe: (instante: string) => string;
  /** Empresas e atividades públicas da Sala de Ações (opcional: só quando o arquivo já carregou). */
  sala?: { empresas: { ticker: string; empresa: string; subsetor: string }[]; atividades: { id: string; titulo: string; resumo: string; url: string; area: string }[] };
};

export function buscar(q: string, b: Base, limitePorTipo = 6): Resultado[] {
  if (!q.trim()) return [];
  const nomeDisc = new Map(b.disciplinas.map((d) => [d.id, d.name]));
  const fmt = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  const grupos: Resultado[][] = [
    b.tarefas.filter((t) => combina(q, t.title, t.description)).map((t) => ({
      tipo: "Tarefa" as const, id: t.id, titulo: t.title, rota: `/planejamento/t/${t.id}`,
      detalhe: [t.status === "concluida" ? "Concluída" : t.status === "cancelada" ? "Cancelada" : "Aberta",
                t.due_date ? `prazo ${fmt(t.due_date)}` : ""].filter(Boolean).join(", "),
    })),
    (b.projetos ?? []).filter((p) => combina(q, p.title, p.summary)).map((p) => ({
      tipo: "Projeto" as const, id: p.id, titulo: p.title, rota: `/projetos/p/${p.id}`, detalhe: STATUS_PROJETO[p.status],
    })),
    (b.metas ?? []).filter((m) => combina(q, m.title, m.description)).map((m) => ({
      tipo: "Meta" as const, id: m.id, titulo: m.title, rota: `/metas/m/${m.id}`, detalhe: `${HORIZONTE[m.horizon]}, ${STATUS_META[m.status].toLowerCase()}`,
    })),
    b.notas.filter((n) => !n.subject_id && combina(q, n.title, n.body, n.url)).map((n) => ({
      tipo: "Nota" as const, id: n.id, titulo: n.title, rota: `/conhecimento/n/${n.id}`, detalhe: n.body?.slice(0, 90) ?? n.url ?? "",
    })),
    (b.lancamentos ?? []).filter((l) => combina(q, l.description, l.category, l.notes)).sort((x, y) => y.date.localeCompare(x.date)).map((l) => ({
      tipo: "Lançamento" as const, id: l.id, titulo: l.description, rota: `/financas/l/${l.id}`,
      detalhe: `${l.kind === "receita" ? "Receita" : "Despesa"} de ${reais(l.amount)}, ${fmt(l.date)}`,
    })),
    (b.oportunidades ?? []).filter((o) => combina(q, o.title, o.organization, o.notes)).map((o) => ({
      tipo: "Processo seletivo" as const, id: o.id, titulo: o.title, rota: `/carreira/o/${o.id}`, detalhe: [o.organization, STATUS_OPORTUNIDADE[o.status]].filter(Boolean).join(", "),
    })),
    (b.cursos ?? []).filter((c) => combina(q, c.title, c.provider, c.notes)).map((c) => ({
      tipo: "Curso" as const, id: c.id, titulo: c.title, rota: `/leituras/c/${c.id}`, detalhe: [c.provider, STATUS_CURSO[c.status]].filter(Boolean).join(", "),
    })),
    (b.certificados ?? []).filter((c) => combina(q, c.title, c.issuer, c.notes)).map((c) => ({
      tipo: "Certificado" as const, id: c.id, titulo: c.title, rota: `/leituras/certificados/${c.id}`, detalhe: c.issuer ?? "",
    })),
    (b.leituras ?? []).filter((l) => combina(q, l.title, l.author, l.notes)).map((l) => ({
      tipo: "Leitura" as const, id: l.id, titulo: l.title, rota: `/leituras/lista/${l.id}`, detalhe: [l.author, STATUS_LEITURA[l.status]].filter(Boolean).join(", "),
    })),
    b.eventos.filter((e) => combina(q, e.title, e.location, e.notes)).map((e) => {
      const dia = b.diaDe(e.starts_at);
      return { tipo: "Evento" as const, id: e.id, titulo: e.title, rota: `/planejamento/calendario/${dia}`,
               detalhe: [fmt(dia), e.location].filter(Boolean).join(", ") };
    }),
    b.habitos.filter((h) => combina(q, h.name)).map((h) => ({
      tipo: "Hábito" as const, id: h.id, titulo: h.name, rota: "/planejamento/habitos", detalhe: h.active ? "Ativo" : "Pausado",
    })),
    b.disciplinas.filter((d) => combina(q, d.name, d.code, d.professor, d.semester)).map((d) => ({
      tipo: "Disciplina" as const, id: d.id, titulo: d.name, rota: `/faculdade/d/${d.id}`,
      detalhe: [d.code, d.semester].filter(Boolean).join(", "),
    })),
    b.avaliacoes.filter((a) => combina(q, a.title, a.notes, nomeDisc.get(a.subject_id))).map((a) => ({
      tipo: "Avaliação" as const, id: a.id, titulo: a.title, rota: `/faculdade/d/${a.subject_id}`,
      detalhe: [nomeDisc.get(a.subject_id), a.date ? fmt(a.date) : ""].filter(Boolean).join(", "),
    })),
    b.notas.filter((n) => n.subject_id && combina(q, n.title, n.body, n.url)).map((n) => ({
      tipo: "Material" as const, id: n.id, titulo: n.title, rota: `/faculdade/d/${n.subject_id}`,
      detalhe: nomeDisc.get(n.subject_id!) ?? "",
    })),
    (b.sala?.empresas ?? []).filter((e) => combina(q, e.ticker, e.empresa, e.subsetor)).map((e) => ({
      tipo: "Sala de Ações" as const, id: e.ticker, titulo: `${e.ticker} · ${e.empresa}`, rota: `/sala/e/${e.ticker}`, detalhe: e.subsetor,
    })),
    (b.sala?.atividades ?? []).filter((a) => combina(q, a.titulo, a.resumo)).map((a) => ({
      tipo: "Sala de Ações" as const, id: a.id, titulo: a.titulo, rota: "/sala/atividades", detalhe: a.area,
    })),
  ];
  return grupos.flatMap((g) => g.slice(0, limitePorTipo));
}
