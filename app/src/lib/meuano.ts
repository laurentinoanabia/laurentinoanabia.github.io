/* Importação do backup do "Meu Ano 2027" (app antigo, dados no localStorage do navegador).
   O arquivo é lido no aparelho e gravado direto no Supabase da dona: nada passa pelo repositório.
   Regras: não inventar nada (campo ausente fica vazio), não duplicar (rodar de novo não repete nada) e
   não perder nada (o backup inteiro também vai para o arquivo privado, inclusive as partes que ainda
   não têm módulo no ANA OS). */

import { normalizar } from "./busca";
import { instante } from "../modulos/planejamento/calendario-logica";

/* ---------- Formato do backup (só o que é lido aqui; o resto é guardado como está) ---------- */
type Agenda = { id?: string; titulo?: string; tipo?: string; data?: string; hora?: string; local?: string; notas?: string; feito?: boolean };
type AvaliacaoMA = { id?: string; nome?: string; tipo?: string; data?: string; hora?: string; peso?: number | string; nota?: number | string | null };
type Horario = { dia?: number; ini?: string; fim?: string };
type DisciplinaMA = {
  id?: string; periodoId?: string; codigo?: string; nome?: string; professor?: string; sala?: string; cargaHoraria?: number | string;
  horarios?: Horario[]; faltas?: number; notas?: string; materiais?: string; trancada?: boolean; notaManual?: number | string | null; avaliacoes?: AvaliacaoMA[];
};
type Periodo = { id?: string; nome?: string };
type HabitoMA = { id?: string; nome?: string; icone?: string; metaSemanal?: number; registros?: Record<string, unknown> };
type EmpresaMA = { ticker?: string; empresa?: string; subsetor?: string; obs?: string; status?: string; proximoResultado?: string };
type MetaMA = { id?: string; titulo?: string; descricao?: string; tipo?: string; prazo?: string; unidade?: string; atual?: number | string; alvo?: number | string;
  etapas?: { texto?: string; feito?: boolean }[]; concluida?: boolean };
type ObjetivoMA = { id?: string; trimestre?: number; titulo?: string; metaId?: string; feito?: boolean };
type LancamentoMA = { id?: string; tipo?: string; valor?: number | string; descricao?: string; categoria?: string; mes?: string };
type NoticiaMA = { id?: string; ticker?: string; data?: string; texto?: string; link?: string };

export type BackupMeuAno = {
  versao?: number; config?: { nome?: string };
  agenda?: Agenda[]; habitos?: HabitoMA[];
  faculdade?: { periodoAtual?: string; instituicao?: string; periodos?: Periodo[]; disciplinas?: DisciplinaMA[] };
  acoes?: { empresas?: EmpresaMA[]; noticias?: NoticiaMA[] };
  financas?: { lancamentos?: LancamentoMA[]; limites?: Record<string, number | string>; caixinhas?: unknown };
  listas?: { livros?: { titulo?: string; sub?: string; status?: string; data?: string; comentario?: string }[]; filmes?: unknown[]; viagens?: unknown[] };
  metas?: MetaMA[]; objetivos?: ObjetivoMA[];
  [secao: string]: unknown;
};

/** Lê o texto do backup e diz se é mesmo do Meu Ano (ou do Meu Treino, que só é guardado). */
export function lerBackup(texto: string): { tipo: "meuano"; dados: BackupMeuAno } | { tipo: "treino"; dados: Record<string, unknown> } {
  let d: unknown;
  try { d = JSON.parse(texto); } catch { throw new Error("Esse texto não é um backup válido (não é JSON). Copie o backup inteiro, do { ao }."); }
  if (!d || typeof d !== "object" || Array.isArray(d)) throw new Error("Esse arquivo não parece um backup do Meu Ano.");
  const o = d as Record<string, unknown>;
  if ("agenda" in o || "faculdade" in o || "habitos" in o || "metas" in o) return { tipo: "meuano", dados: o as BackupMeuAno };
  if ("sessoes" in o || "ficha" in o || "sono" in o) return { tipo: "treino", dados: o };
  throw new Error("Esse arquivo não parece um backup do Meu Ano nem do Meu Treino.");
}

/* ---------- O que já existe no banco (para não duplicar) ---------- */
export type Existentes = {
  disciplinas: { id: string; name: string; code: string | null; semester: string | null; legacy_id: string | null; professor: string | null; schedule: string | null; workload_hours: number | null }[];
  avaliacoes: { subject_id: string; title: string; date: string | null }[];
  eventos: { legacy_id?: string | null }[];
  habitos: { id: string; name: string }[];
  registros: { habit_id: string; date: string }[];
  notas: { subject_id: string | null; title: string }[];
  empresas: { id: string; ticker: string }[];
  notasEmpresa: { company_id: string | null; date: string; title: string }[];
  metas: { title: string; horizon: string; period_start: string | null }[];
  lancamentos: { notes: string | null }[];
  limites: { month: string; category: string }[];
  /** null = a tabela de leituras ainda não foi criada no banco: os livros continuam só no arquivo. */
  leituras: { title: string }[] | null;
};

type Campos = Record<string, unknown>;
export type Plano = {
  disciplinas: { chave: string; existenteId: string | null; criar: Campos | null; completar: Campos }[];
  avaliacoes: { disciplina: string; campos: Campos }[];
  materiais: { disciplina: string; campos: Campos }[];
  eventos: Campos[];
  habitos: { chave: string; existenteId: string | null; criar: Campos | null; datas: string[] }[];
  empresas: { ticker: string; existenteId: string | null; criar: Campos | null }[];
  notasEmpresa: { ticker: string | null; campos: Campos }[];
  metas: { campos: Campos; etapas: Campos[] }[];
  lancamentos: Campos[];
  limites: Campos[];
  leituras: Campos[];
  /** Seções do backup que ficam só no arquivo privado por enquanto (sem módulo no ANA OS). */
  soArquivo: { secao: string; itens: number }[];
  jaExistiam: number;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^\d{2}:\d{2}$/;
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const TIPOS_AV = new Set(["prova", "trabalho", "seminario", "lista", "outro"]);
const NOME_TIPO_AGENDA: Record<string, string> = {
  prova: "Prova", reposicao: "Reposição", apresentacao: "Apresentação", trabalho: "Trabalho", evento: "Evento",
  compromisso: "Compromisso", acoes: "Sala de Ações",
};
const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const numero = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(typeof v === "string" ? v.replace(",", ".") : v);
  return Number.isFinite(n) ? n : null;
};
const ehUrl = (s: string) => /^https?:\/\/\S+$/i.test(s);

/** Seções que o Meu Ano tem e que ainda não têm módulo aqui: contadas para o resumo, guardadas no arquivo. */
function contarSoArquivo(b: BackupMeuAno, livros: boolean): { secao: string; itens: number }[] {
  const n = (v: unknown) => (Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : 0);
  const fin = (b.financas ?? {}) as Record<string, unknown>;
  const listas = (b.listas ?? {}) as Record<string, unknown>;
  const rev = (b.revisoes ?? {}) as Record<string, unknown>;
  const secoes: [string, number][] = [
    // As 8 áreas sempre existem no Meu Ano; só contam as que têm visão ou nota preenchida.
    ["Áreas da vida (notas e visão)", (Array.isArray(b.areas) ? b.areas : []).filter((a: { visao?: string; notas?: object }) =>
      (a?.visao ?? "").trim() || n(a?.notas)).length],
    ["Mural de feitos", n(b.feitos)], ["Foco", n(b.foco)],
    ["Revisões", n(rev.semanal) + n(rev.mensal) + n(rev.trimestral)],
    ["Finanças (caixinhas)", n(fin.caixinhas)],
    [livros ? "Livros, filmes e viagens" : "Filmes e viagens", (livros ? n(listas.livros) : 0) + n(listas.filmes) + n(listas.viagens)],
    ["Lista da vida", n(b.desejos)], ["Diário", n(b.diario)],
  ];
  return secoes.filter(([, i]) => i > 0).map(([secao, itens]) => ({ secao, itens }));
}

export function planejar(b: BackupMeuAno, ex: Existentes): Plano {
  const p: Plano = { disciplinas: [], avaliacoes: [], materiais: [], eventos: [], habitos: [], empresas: [], notasEmpresa: [], metas: [], lancamentos: [], limites: [], leituras: [], soArquivo: contarSoArquivo(b, !ex.leituras), jaExistiam: 0 };

  /* Faculdade */
  const fac = b.faculdade ?? {};
  const periodos = new Map((fac.periodos ?? []).map((x) => [x.id, texto(x.nome)]));
  const atual = periodos.get(fac.periodoAtual) ?? null;
  for (const d of fac.disciplinas ?? []) {
    const nome = texto(d.nome);
    if (!nome || !d.id) continue;
    const semestre = periodos.get(d.periodoId) ?? null;
    const codigo = texto(d.codigo);
    const legado = `meuano:disciplina:${d.id}`;
    const igual = ex.disciplinas.find((x) => x.legacy_id === legado)
      ?? ex.disciplinas.find((x) => (x.semester ?? null) === semestre
        && ((codigo && x.code === codigo) || normalizar(x.name) === normalizar(nome)));
    const horario = (d.horarios ?? []).filter((h) => h.dia != null && h.ini && h.fim).map((h) => `${DIAS[h.dia!] ?? "?"} ${h.ini}–${h.fim}`).join("; ") || null;
    const carga = numero(d.cargaHoraria);
    const manual = numero(d.notaManual);
    const status = d.trancada ? "trancada" : manual !== null ? "concluida"
      : semestre && atual ? (semestre < atual ? "concluida" : semestre > atual ? "planejada" : "em_andamento") : "em_andamento";
    const campos: Campos = {
      name: nome, code: codigo, semester: semestre, institution: texto(fac.instituicao), professor: texto(d.professor),
      schedule: horario, workload_hours: carga !== null && carga >= 0 ? Math.round(carga) : null, status,
      final_grade: manual, legacy_id: legado,
    };
    // Disciplina que já existe (por exemplo, importada do portfólio): só completa campos vazios.
    const completar: Campos = {};
    if (igual) {
      p.jaExistiam++;
      if (!igual.professor && campos.professor) completar.professor = campos.professor;
      if (!igual.schedule && campos.schedule) completar.schedule = campos.schedule;
      if (igual.workload_hours == null && campos.workload_hours != null) completar.workload_hours = campos.workload_hours;
      if (!igual.code && codigo) completar.code = codigo;
    }
    p.disciplinas.push({ chave: d.id, existenteId: igual?.id ?? null, criar: igual ? null : campos, completar });

    for (const a of d.avaliacoes ?? []) {
      const titulo = texto(a.nome);
      if (!titulo) continue;
      const data = a.data && ISO.test(a.data) ? a.data : null;
      if (igual && ex.avaliacoes.some((x) => x.subject_id === igual.id && x.title === titulo && (x.date ?? null) === data)) { p.jaExistiam++; continue; }
      const nota = numero(a.nota);
      p.avaliacoes.push({ disciplina: d.id, campos: {
        title: titulo, kind: TIPOS_AV.has(a.tipo ?? "") ? a.tipo : "outro", date: data, weight: numero(a.peso),
        grade: nota, max_grade: nota !== null ? 10 : null,
      } });
    }
    const jaTem = (t: string) => igual && ex.notas.some((x) => x.subject_id === igual.id && x.title === t);
    const mat = texto(d.materiais);
    if (mat) {
      const t = "Materiais (do Meu Ano)";
      if (jaTem(t)) p.jaExistiam++;
      else p.materiais.push({ disciplina: d.id, campos: ehUrl(mat) ? { title: t, url: mat, kind: "link" } : { title: t, body: mat, kind: "nota" } });
    }
    const obs = texto(d.notas);
    const extras = [obs, d.sala ? `Sala: ${d.sala}` : null, numero(d.faltas) ? `Faltas registradas: ${numero(d.faltas)} h` : null].filter(Boolean).join("\n");
    if (extras) {
      const t = "Anotações (do Meu Ano)";
      if (jaTem(t)) p.jaExistiam++;
      else p.materiais.push({ disciplina: d.id, campos: { title: t, body: extras, kind: "nota" } });
    }
  }

  /* Agenda */
  const legados = new Set(ex.eventos.map((e) => e.legacy_id).filter(Boolean));
  for (const e of b.agenda ?? []) {
    const titulo = texto(e.titulo);
    if (!titulo || !e.data || !ISO.test(e.data) || !e.id) continue;
    const legado = `meuano:agenda:${e.id}`;
    if (legados.has(legado)) { p.jaExistiam++; continue; }
    const hora = e.hora && HORA.test(e.hora) ? e.hora : null;
    const notas = [texto(e.notas), e.tipo && NOME_TIPO_AGENDA[e.tipo] ? `Tipo no Meu Ano: ${NOME_TIPO_AGENDA[e.tipo]}` : null,
                   e.feito ? "Marcado como feito no Meu Ano." : null].filter(Boolean).join("\n") || null;
    p.eventos.push({ title: titulo, starts_at: instante(e.data, hora ?? "00:00"), all_day: !hora, location: texto(e.local), notes: notas, legacy_id: legado });
  }

  /* Hábitos */
  for (const h of b.habitos ?? []) {
    const nome = texto(h.nome);
    if (!nome || !h.id) continue;
    const igual = ex.habitos.find((x) => normalizar(x.name) === normalizar(nome));
    const meta = Math.round(numero(h.metaSemanal) ?? 7);
    const datas = Object.entries(h.registros ?? {}).filter(([d, v]) => v && ISO.test(d)).map(([d]) => d)
      .filter((d) => !(igual && ex.registros.some((r) => r.habit_id === igual.id && r.date === d))).sort();
    if (igual) p.jaExistiam++;
    p.habitos.push({ chave: h.id, existenteId: igual?.id ?? null, datas,
      criar: igual ? null : { name: nome, frequency: meta >= 7 ? "diaria" : "semanal", target_per_period: meta >= 7 ? 1 : Math.max(1, meta) } });
  }

  /* Sala de Ações: notícias viram anotações datadas da empresa (ou do setor, sem empresa). */
  const tickers = new Map(ex.empresas.map((e) => [e.ticker, e.id]));
  const nomes = new Map((b.acoes?.empresas ?? []).map((e) => [e.ticker, e]));
  const precisa = new Set<string>();
  for (const n of b.acoes?.noticias ?? []) {
    const t = texto(n.texto);
    if (!t || !n.data || !ISO.test(n.data)) continue;
    const ticker = texto(n.ticker);
    const titulo = t.length > 80 ? t.slice(0, 77).trimEnd() + "…" : t;
    const cid = ticker ? tickers.get(ticker) ?? null : null;
    if (ex.notasEmpresa.some((x) => x.date === n.data && x.title === titulo && (x.company_id ?? null) === cid && (cid || !ticker))) { p.jaExistiam++; continue; }
    if (ticker && !tickers.has(ticker)) precisa.add(ticker);
    const link = texto(n.link);
    p.notasEmpresa.push({ ticker, campos: { date: n.data, title: titulo, body: [t, link ? `Fonte: ${link}` : null].filter(Boolean).join("\n\n") } });
  }
  for (const t of precisa) {
    const e = nomes.get(t);
    p.empresas.push({ ticker: t, existenteId: null, criar: { ticker: t, name: texto(e?.empresa) ?? t, sector: "Setor Básico", subsector: texto(e?.subsetor) } });
  }
  for (const [t, id] of tickers) p.empresas.push({ ticker: t, existenteId: id, criar: null });

  /* Metas do ano e objetivos do trimestre. O app antigo é só de 2027; repetida = mesmo nome no mesmo horizonte e período. */
  const nomeMeta = new Map((b.metas ?? []).map((m) => [m.id, texto(m.titulo)]));
  const porMeta = (titulo: string, horizon: string, inicio: string | null, campos: Campos, etapas: Campos[]) => {
    if (ex.metas.some((x) => normalizar(x.title) === normalizar(titulo) && x.horizon === horizon && (horizon === "anual" || x.period_start === inicio))) { p.jaExistiam++; return; }
    p.metas.push({ campos: { title: titulo, horizon, period_start: inicio, ...campos }, etapas });
  };
  for (const m of b.metas ?? []) {
    const titulo = texto(m.titulo);
    if (!titulo) continue;
    const alvo = numero(m.alvo), atual = numero(m.atual) ?? 0, numerica = m.tipo === "numerica" && alvo !== null && alvo > 0;
    const etapas = (m.tipo === "etapas" ? m.etapas ?? [] : []).filter((e) => texto(e.texto)).map((e, position) => ({ title: texto(e.texto), done: !!e.feito, position }));
    const pronta = numerica ? atual >= alvo : etapas.length ? etapas.every((e) => e.done) : !!m.concluida;
    porMeta(titulo, "anual", null, {
      description: [texto(m.descricao), numerica ? `No Meu Ano: ${atual} de ${alvo}${texto(m.unidade) ? ` ${texto(m.unidade)}` : ""}`.replace(/\./g, ",") : null].filter(Boolean).join("\n") || null,
      period_end: m.prazo && ISO.test(m.prazo) ? m.prazo : null, status: pronta ? "concluida" : "ativa",
    }, etapas);
  }
  const TRIMESTRES: Record<number, [string, string]> = { 1: ["2027-01-01", "2027-03-31"], 2: ["2027-04-01", "2027-06-30"], 3: ["2027-07-01", "2027-09-30"], 4: ["2027-10-01", "2027-12-31"] };
  for (const o of b.objetivos ?? []) {
    const titulo = texto(o.titulo), t = TRIMESTRES[Number(o.trimestre)];
    if (!titulo || !t) continue;
    const mae = o.metaId ? nomeMeta.get(o.metaId) : null;
    porMeta(titulo, "trimestral", t[0], { description: mae ? `Parte da meta: ${mae}` : null, period_end: t[1], status: o.feito ? "concluida" : "ativa" }, []);
  }

  /* Finanças: lá só havia o mês, então o lançamento entra no dia 1º e a observação diz isso. A referência na
     observação evita repetir. Os limites valiam para todo mês: entram em janeiro de 2027 e ela copia para os outros. */
  for (const l of b.financas?.lancamentos ?? []) {
    const valor = numero(l.valor);
    if (!l.id || !valor || valor <= 0 || !/^\d{4}-(0[1-9]|1[0-2])$/.test(l.mes ?? "") || (l.tipo !== "despesa" && l.tipo !== "receita")) continue;
    const ref = `(ref. ${l.id})`;
    if (ex.lancamentos.some((x) => x.notes?.includes(ref))) { p.jaExistiam++; continue; }
    p.lancamentos.push({ kind: l.tipo, amount: Math.round(valor * 100) / 100, description: texto(l.descricao) ?? texto(l.categoria) ?? "Sem descrição", category: texto(l.categoria),
      date: `${l.mes}-01`, notes: `Do Meu Ano, que só guardava o mês ${ref}` });
  }
  for (const [category, v] of Object.entries(b.financas?.limites ?? {})) {
    const amount = numero(v);
    if (!amount || amount <= 0) continue;
    if (ex.limites.some((x) => x.month === "2027-01-01" && x.category === category)) { p.jaExistiam++; continue; }
    p.limites.push({ month: "2027-01-01", category, amount: Math.round(amount * 100) / 100 });
  }

  /* Livros */
  for (const l of ex.leituras ? b.listas?.livros ?? [] : []) {
    const titulo = texto(l.titulo);
    if (!titulo) continue;
    if (ex.leituras!.some((x) => normalizar(x.title) === normalizar(titulo))) { p.jaExistiam++; continue; }
    const lido = l.status === "concluido";
    p.leituras.push({ title: titulo, author: texto(l.sub), kind: "livro", status: lido ? "lido" : l.status === "andamento" ? "lendo" : "quero_ler",
      finished_on: lido && l.data && ISO.test(l.data) ? l.data : null, notes: texto(l.comentario) });
  }
  return p;
}

/** Quantos registros novos o plano cria, por tipo (para mostrar antes de importar). */
export function resumo(p: Plano) {
  return {
    disciplinas: p.disciplinas.filter((d) => d.criar).length,
    disciplinasCompletadas: p.disciplinas.filter((d) => !d.criar && Object.keys(d.completar).length).length,
    avaliacoes: p.avaliacoes.length,
    materiais: p.materiais.length,
    eventos: p.eventos.length,
    habitos: p.habitos.filter((h) => h.criar).length,
    registrosHabito: p.habitos.reduce((s, h) => s + h.datas.length, 0),
    notasSala: p.notasEmpresa.length,
    metas: p.metas.length,
    lancamentos: p.lancamentos.length,
    limites: p.limites.length,
    leituras: p.leituras.length,
  };
}

/* ---------- Execução (grava no banco na ordem certa, ligando os registros) ---------- */
type Gravar = {
  criar: <T extends { id: string }>(tabela: string, campos: Campos) => Promise<T>;
  atualizar: (tabela: string, id: string, campos: Campos) => Promise<void>;
};

export async function executar(p: Plano, g: Gravar, progresso: (texto: string) => void = () => {}) {
  const disc = new Map<string, string>();
  let i = 0;
  for (const d of p.disciplinas) {
    progresso(`Disciplinas ${++i}/${p.disciplinas.length}`);
    if (d.existenteId) {
      disc.set(d.chave, d.existenteId);
      if (Object.keys(d.completar).length) await g.atualizar("academic_subjects", d.existenteId, d.completar);
    } else disc.set(d.chave, (await g.criar<{ id: string }>("academic_subjects", d.criar!)).id);
  }
  i = 0;
  for (const a of p.avaliacoes) { progresso(`Avaliações ${++i}/${p.avaliacoes.length}`); await g.criar("academic_assessments", { ...a.campos, subject_id: disc.get(a.disciplina) }); }
  for (const m of p.materiais) await g.criar("knowledge_notes", { ...m.campos, subject_id: disc.get(m.disciplina) });
  i = 0;
  for (const e of p.eventos) { progresso(`Agenda ${++i}/${p.eventos.length}`); await g.criar("events", e); }
  i = 0;
  for (const h of p.habitos) {
    progresso(`Hábitos ${++i}/${p.habitos.length}`);
    const id = h.existenteId ?? (await g.criar<{ id: string }>("habits", h.criar!)).id;
    for (const date of h.datas) await g.criar("habit_logs", { habit_id: id, date });
  }
  const emp = new Map<string, string>();
  for (const e of p.empresas) emp.set(e.ticker, e.existenteId ?? (await g.criar<{ id: string }>("companies", e.criar!)).id);
  for (const n of p.notasEmpresa) await g.criar("investment_notes", { ...n.campos, company_id: n.ticker ? emp.get(n.ticker) ?? null : null });
  i = 0;
  for (const m of p.metas) {
    progresso(`Metas ${++i}/${p.metas.length}`);
    const goal_id = (await g.criar<{ id: string }>("goals", m.campos)).id;
    for (const e of m.etapas) await g.criar("goal_milestones", { ...e, goal_id });
  }
  i = 0;
  for (const l of p.lancamentos) { progresso(`Lançamentos ${++i}/${p.lancamentos.length}`); await g.criar("transactions", l); }
  for (const l of p.limites) await g.criar("budgets", l);
  for (const l of p.leituras) await g.criar("readings", l);
  progresso("Pronto.");
}
