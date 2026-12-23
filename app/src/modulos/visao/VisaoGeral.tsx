import { useEffect, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, ChevronUp, Circle, ListPlus, SlidersHorizontal, Trash2 } from "lucide-react";
import { useAgendaGoogle, type EventoExibido } from "../../lib/agendaGoogle";
import { apagar, criar, useTabela } from "../../lib/dados";
import { dataCurta, hojeISO, saudacao, somarDias } from "../../lib/datas";
import { apagarComVolta } from "../../lib/lixeira";
import { href } from "../../lib/rotas";
import { useSessao } from "../../lib/sessao";
import type { Avaliacao, Disciplina, Etapa, Evento, Fase, Habito, Lancamento, Limite, Meta, Nota, NotaEtiqueta, Oportunidade, Projeto, RegistroHabito, SessaoEstudo, Subtarefa, Tarefa } from "../../lib/tipos";
import { TIPO_AVALIACAO } from "../../lib/tipos";
import { Colunas } from "../../componentes/Colunas";
import { Caixa } from "../../componentes/Comandos";
import { FormCaptura } from "../../componentes/FormCaptura";
import { Progresso } from "../../componentes/Progresso";
import { recado } from "../../componentes/Recado";
import { Aviso, Botao } from "../../componentes/ui";
import { eventosDoDia, expandir, horaLocal, segundaDaSemana } from "../planejamento/calendario-logica";
import { aberta } from "../planejamento/tarefas-logica";
import { alternarConclusao } from "../planejamento/acoes";
import { SeloPrioridade } from "../planejamento/Tarefas";
import { porHorizonte, prazoDaMeta, progressoMeta } from "../metas/metas-logica";
import { reais } from "../../lib/dinheiro";
import { comoEventos, passos } from "../carreira/carreira-logica";
import { doMes, porCategoria, totais } from "../financas/financas-logica";
import { caixaDeEntrada } from "../notas/notas-logica";
import { ORDENAR_PROJETOS, progresso } from "../projetos/projetos-logica";
import { fmtHoras, minutosPorDisciplina } from "../faculdade/faculdade-logica";
import {
  blocosDoDia, concluidasPorSemana, faixaDeHoras, habitosDeHoje, minutosDaSemana, PRIORIZAR, proximasAvaliacoes,
  proximoCompromisso, resumoDoDia, SECOES, tarefasDeHoje, type IdSecao, type Secao,
} from "./visao-logica";

const data = (iso: string) => new Date(iso + "T12:00");
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", o).format(d);
const Nada = ({ children }: { children: ReactNode }) => <p className="py-2 text-[15px] text-suave">{children}</p>;
const LINK = "inline-flex min-h-11 shrink-0 items-center text-[15px] font-semibold text-destaque hover:underline underline-offset-4";

function Cabeca({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return <div className="mb-1 flex min-h-11 items-center justify-between gap-3"><h2 className="secao">{titulo}</h2>{children}</div>;
}

/* ---------- Horários do dia ---------- */

const PX_HORA = 30;

function HorariosDoDia({ eventos, hoje, agora }: { eventos: EventoExibido[]; hoje: string; agora: Date }) {
  const inteiros = eventosDoDia(eventos, hoje).filter((e) => e.all_day) as EventoExibido[];
  const blocos = blocosDoDia(eventos, hoje);
  const { de, ate } = faixaDeHoras(blocos);
  const y = (min: number) => ((min - de * 60) / 60) * PX_HORA;
  const min = agora.getHours() * 60 + agora.getMinutes();
  const cor = (e: EventoExibido) => (e.origem === "google" ? "border border-contorno bg-cartao text-texto" : "bg-rose text-sobre-rose");
  return (
    <>
      {inteiros.length > 0 && (
        <ul className="mb-4 space-y-1.5" aria-label="Dia inteiro">
          {inteiros.map((e) => <li key={e.id} className={`truncate rounded px-3 py-1.5 text-[15px] font-medium ${cor(e)}`}>{e.title}</li>)}
        </ul>
      )}
      {blocos.length === 0 && <Nada>Nenhum compromisso com hora marcada hoje.</Nada>}
      <div className="relative mt-3" style={{ height: y(ate * 60) + 12 }}>
        {Array.from({ length: Math.floor((ate - de) / 2) + 1 }, (_, i) => de + i * 2).map((h) => (
          <div key={h} aria-hidden="true" className="absolute inset-x-0 border-t border-borda text-[13px] tabular-nums text-suave" style={{ top: y(h * 60) }}>
            <span className="relative -top-[0.8em] bg-cartao pr-2">{h}h</span>
          </div>
        ))}
        {min >= de * 60 && min <= ate * 60 && (
          <div aria-hidden="true" className="absolute left-11 right-0 border-t-2 border-destaque" style={{ top: y(min) }}>
            <span className="absolute -left-1 -top-1.5 size-2.5 rounded-full bg-destaque" />
          </div>
        )}
        {blocos.map(({ evento: e, ini, fim, col, cols }) => (
          <a key={e.id} href={href((e as EventoExibido).rota ?? `/planejamento/calendario/${hoje}`)} title={(e as EventoExibido).origem === "google" ? "Da Google Agenda" : undefined}
             className={`absolute overflow-hidden rounded px-2.5 py-1 text-[14.5px] leading-tight hover:brightness-95 ${cor(e)}`}
             style={{ top: y(ini) + 1, height: ((fim - ini) / 60) * PX_HORA - 2, left: `calc(3.4rem + (100% - 3.4rem) * ${col / cols})`, width: `calc((100% - 3.4rem) / ${cols} - 2px)` }}>
            <span className="block truncate font-semibold">{e.title}</span>
            <span className={fim - ini >= 90 ? "block truncate" : "sr-only"}>{horaLocal(e.starts_at)}{e.ends_at ? ` às ${horaLocal(e.ends_at)}` : ""}</span>
          </a>
        ))}
      </div>
    </>
  );
}

/* ---------- Semana ---------- */

function Semana({ inicio, hoje, eventos, tarefas, mover }:
  { inicio: string; hoje: string; eventos: Evento[]; tarefas: Tarefa[]; mover: (dias: number) => void }) {
  const seta = "grid size-11 place-items-center rounded-lg hover:bg-lateral";
  return (
    <section>
      <Cabeca titulo={inicio === segundaDaSemana(hoje) ? "Semana" : `Semana de ${fmt(data(inicio), { day: "numeric", month: "long" })}`}>
        <div className="-mr-3 flex">
          <button className={seta} aria-label="Semana anterior" onClick={() => mover(-7)}><ChevronLeft size={20} /></button>
          <button className={seta} aria-label="Próxima semana" onClick={() => mover(7)}><ChevronRight size={20} /></button>
        </div>
      </Cabeca>
      <ul className="grid overflow-hidden rounded-xl border border-borda bg-cartao md:grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => somarDias(inicio, i)).map((d) => {
          const evs = eventosDoDia(eventos, d), ts = tarefas.filter((t) => aberta(t) && t.due_date === d).length, h = d === hoje;
          const s = h ? "" : "text-suave";
          return (
            <li key={d} className="border-t border-borda first:border-t-0 md:border-l md:border-t-0 md:first:border-l-0">
              <a href={href(`/planejamento/calendario/${d}`)} aria-current={h ? "date" : undefined}
                 className={`grid h-full min-h-13 grid-cols-[2.6rem_2.6rem_minmax(0,1fr)] items-center px-4 py-2 md:block md:min-h-32 md:px-3 md:py-3.5 ${h ? "bg-destaque text-sobre" : "hover:bg-lateral"}`}>
                <span className={`text-sm ${s}`}>{fmt(data(d), { weekday: "short" }).replace(".", "")}</span>
                <span className="font-serif text-[1.7rem] leading-none md:my-1.5 md:block md:text-[1.9rem]">{Number(d.slice(8))}</span>
                <span className={`col-start-3 text-[13.5px] leading-snug md:block md:space-y-1 ${s}`}>
                  {evs.slice(0, 2).map((e) => <span key={e.id} className="block truncate md:line-clamp-2 md:whitespace-normal">{!e.all_day && `${horaLocal(e.starts_at)} `}{e.title}</span>)}
                  {evs.length > 2 && <span className="block">mais {evs.length - 2}</span>}
                  {ts > 0 && <span className="block">{ts} {ts === 1 ? "tarefa" : "tarefas"}</span>}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- Tarefas concluídas por semana ---------- */

function Evolucao({ tarefas, hoje }: { tarefas: Tarefa[]; hoje: string }) {
  const sem = concluidasPorSemana(tarefas, hoje);
  if (!sem.some((s) => s.total)) return <Nada>Nenhuma tarefa concluída nas últimas 8 semanas. O gráfico aparece com a primeira.</Nada>;
  return <Colunas itens={sem} />;
}

/* ---------- Ajustar página ---------- */

function Ajustar({ secoes, mudar, aoFechar }: { secoes: Secao[]; mudar: (s: Secao[]) => void; aoFechar: () => void }) {
  const subir = (i: number) => { const s = [...secoes]; [s[i - 1], s[i]] = [s[i], s[i - 1]]; mudar(s); };
  return (
    <Caixa rotulo="Ajustar página" aoFechar={aoFechar} embaixo>
      <div className="p-5 sm:p-6">
        <h2 className="secao">Ajustar página</h2>
        <p className="mt-1 text-[15px] text-suave">Prioridades, hábitos e compromissos ficam sempre no topo. O resto você escolhe e ordena; vale em todos os seus aparelhos.</p>
        <ul className="mt-4 divide-y divide-borda">
          {secoes.map((s, i) => (
            <li key={s.id} className="flex items-center">
              <label className="flex min-h-13 flex-1 items-center gap-3">
                <input type="checkbox" className="size-5 accent-[var(--color-destaque)]" checked={s.visivel}
                       onChange={() => mudar(secoes.map((x) => (x.id === s.id ? { ...x, visivel: !x.visivel } : x)))} />{SECOES[s.id]}
              </label>
              <button disabled={i === 0} onClick={() => subir(i)} aria-label={`Subir ${SECOES[s.id]}`} className="grid size-11 place-items-center rounded-lg hover:bg-lateral disabled:opacity-25"><ChevronUp size={20} /></button>
            </li>
          ))}
        </ul>
        <Botao className="mt-5" onClick={aoFechar}>Pronto</Botao>
      </div>
    </Caixa>
  );
}

/* ---------- Página ---------- */

export function VisaoGeral() {
  const { perfil, secoes, mudarSecoes } = useSessao();
  const [agora, setAgora] = useState(() => new Date());
  const [falha, setFalha] = useState<string | null>(null);
  const [ajustando, setAjustando] = useState(false);
  const hoje = hojeISO(agora);
  const [desvio, setDesvio] = useState(0); // dias entre a semana atual e a mostrada

  const tarefas = useTabela<Tarefa>("tasks");
  const subs = useTabela<Subtarefa>("subtasks", "position");
  const eventos = useTabela<Evento>("events", "starts_at");
  const habitos = useTabela<Habito>("habits");
  const regs = useTabela<RegistroHabito>("habit_logs", "date");
  const disciplinas = useTabela<Disciplina>("academic_subjects", "name");
  const avaliacoes = useTabela<Avaliacao>("academic_assessments", "date");
  const sessoes = useTabela<SessaoEstudo>("study_sessions", "started_at");
  const notas = useTabela<Nota>("knowledge_notes");
  const ligacoes = useTabela<NotaEtiqueta>("knowledge_note_tags");
  const projetos = useTabela<Projeto>("projects");
  const metas = useTabela<Meta>("goals");
  const etapas = useTabela<Etapa>("goal_milestones", "position");
  const lancamentos = useTabela<Lancamento>("transactions", "date");
  const limites = useTabela<Limite>("budgets", "month");
  const processos = useTabela<Oportunidade>("opportunities");
  const fases = useTabela<Fase>("opportunity_steps", "position");
  const fontes = [tarefas, subs, eventos, habitos, regs, disciplinas, avaliacoes, sessoes, notas, ligacoes, projetos, metas, etapas, lancamentos, limites, processos, fases];
  const erro = fontes.find((t) => t.erro)?.erro;
  const carregando = fontes.some((t) => t.carregando);

  const inicio = somarDias(segundaDaSemana(hoje), desvio), fim = somarDias(inicio, 6);
  const de = inicio < hoje ? inicio : hoje, ate = fim > hoje ? fim : hoje;
  const google = useAgendaGoogle(de, ate);

  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 60_000); return () => clearInterval(t); }, []);

  async function tentar(f: () => Promise<unknown>) {
    try { setFalha(null); await f(); } catch (e) { setFalha((e as Error).message); }
  }

  const proximos = passos(processos.itens, fases.itens);
  const todos: EventoExibido[] = [...expandir(eventos.itens, de, ate), ...google.eventos, ...comoEventos(proximos)];
  const doDia = tarefasDeHoje(tarefas.itens, hoje);
  const lista = [...doDia.lista].sort(PRIORIZAR);
  const feitasHoje = tarefas.itens.filter((t) => t.status === "concluida" && t.completed_at && hojeISO(new Date(t.completed_at)) === hoje).length;
  const hab = habitosDeHoje(habitos.itens, regs.itens, hoje);
  const provas = proximasAvaliacoes(avaliacoes.itens, hoje, 21);
  const nomeDisc = new Map(disciplinas.itens.map((d) => [d.id, d.name]));
  const minutos = minutosDaSemana(sessoes.itens, hoje);
  const porDisc = [...minutosPorDisciplina(sessoes.itens, new Date(segundaDaSemana(hoje) + "T00:00").toISOString()).entries()].sort((a, b) => b[1] - a[1]);
  const ideias = caixaDeEntrada(notas.itens, ligacoes.itens);
  const nomeProj = new Map(projetos.itens.map((p) => [p.id, p.title]));
  const andando = projetos.itens.filter((p) => p.status === "em_andamento").sort(ORDENAR_PROJETOS);
  const ativas = porHorizonte(metas.itens).flatMap((g) => g.metas);
  const mes = hoje.slice(0, 7), noMes = doMes(lancamentos.itens, mes), dinheiro = totais(noMes);
  const acima = porCategoria(lancamentos.itens, limites.itens, mes).filter((c) => c.limite !== null && c.gasto > c.limite);
  const nome = perfil?.display_name?.split(" ")[0];

  const virarTarefa = (i: Nota) => tentar(async () => {
    const t = await criar<Tarefa>("tasks", { title: i.title, description: [i.body, i.url].filter(Boolean).join("\n") || null });
    await apagar("knowledge_notes", i.id);
    recado("Ideia virou tarefa, sem prazo", async () => { await devolver(i); await apagar("tasks", t.id); });
  });
  const devolver = (i: Nota) => criar("knowledge_notes", { title: i.title, body: i.body, url: i.url, kind: i.kind, favorite: i.favorite, created_at: i.created_at });
  const apagarIdeia = (i: Nota) => tentar(() => apagarComVolta("knowledge_notes", i.id, "Ideia apagada"));

  const blocos: Record<IdSecao, () => ReactNode> = {
    semana: () => <Semana inicio={inicio} hoje={hoje} eventos={todos} tarefas={tarefas.itens} mover={(d) => setDesvio((x) => x + d)} />,
    projetos: () => (
      <>
        <Cabeca titulo={SECOES.projetos}><a className={LINK} href={href("/projetos")}>{andando.length > 4 ? `Ver os ${andando.length}` : "Abrir projetos"}</a></Cabeca>
        {andando.length === 0 ? <Nada>Nenhum projeto em andamento.</Nada> : (
          <ul className="divide-y divide-borda">
            {andando.slice(0, 4).map((p) => (
              <li key={p.id}><a href={href(`/projetos/p/${p.id}`)} className="block py-3">
                <span className="mb-1 flex items-baseline justify-between gap-3"><span className="min-w-0 truncate font-medium">{p.title}</span>
                  {p.ended_on && <span className={`shrink-0 text-sm ${p.ended_on < hoje ? "font-semibold text-erro" : "text-suave"}`}>até {dataCurta(p.ended_on, hoje).toLowerCase()}</span>}</span>
                <Progresso {...progresso(tarefas.itens, p.id)} unidade="tarefa" /></a></li>
            ))}
          </ul>
        )}
      </>
    ),
    metas: () => (
      <>
        <Cabeca titulo={SECOES.metas}><a className={LINK} href={href("/metas")}>{ativas.length > 4 ? `Ver as ${ativas.length}` : "Abrir metas"}</a></Cabeca>
        {ativas.length === 0 ? <Nada>Nenhuma meta ativa.</Nada> : (
          <ul className="divide-y divide-borda">
            {ativas.slice(0, 4).map((m) => {
              const falta = prazoDaMeta(m.period_end, hoje);
              return (
                <li key={m.id}><a href={href(`/metas/m/${m.id}`)} className="block py-3">
                  <span className="mb-1 flex items-baseline justify-between gap-3"><span className="min-w-0 truncate font-medium">{m.title}</span>
                    {falta && <span className={`shrink-0 text-sm ${falta.vencida ? "font-semibold text-erro" : "text-suave"}`}>{falta.texto}</span>}</span>
                  <Progresso {...progressoMeta(m, etapas.itens)} unidade="etapa" /></a></li>
              );
            })}
          </ul>
        )}
      </>
    ),
    financas: () => (
      <>
        <Cabeca titulo={SECOES.financas}><a className={LINK} href={href("/financas")}>Abrir finanças</a></Cabeca>
        {noMes.length === 0 ? <Nada>Nenhum lançamento neste mês.</Nada> : (
          <>
            <p><span className={`font-serif text-[2.6rem] leading-none ${dinheiro.saldo < 0 ? "text-erro" : ""}`}>{reais(dinheiro.saldo)}</span> <span className="text-sm text-suave">de saldo no mês</span></p>
            <p className="mt-2 text-[15px] text-suave">Entrou {reais(dinheiro.entrou)}, saiu {reais(dinheiro.saiu)}.</p>
            {acima.map((c) => <p key={c.categoria} className="mt-1 text-[15px] font-semibold text-erro">{c.categoria}: {reais(c.gasto - c.limite!)} acima do limite</p>)}
          </>
        )}
      </>
    ),
    carreira: () => (
      <>
        <Cabeca titulo={SECOES.carreira}><a className={LINK} href={href("/carreira")}>Abrir processos</a></Cabeca>
        {proximos.length === 0 ? <Nada>Nenhum prazo ou fase com data.</Nada> : (
          <ul className="divide-y divide-borda">
            {proximos.slice(0, 5).map((p) => (
              <li key={p.id}><a href={href(`/carreira/o/${p.oportunidade.id}`)} className="flex min-h-14 items-center gap-3 py-2">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.titulo}</span><span className="block truncate text-sm text-suave">{[p.oportunidade.title, p.oportunidade.organization].filter(Boolean).join(", ")}</span></span>
                <span className={`shrink-0 text-sm ${p.data < hoje ? "font-semibold text-erro" : "text-suave"}`}>{dataCurta(p.data, hoje)}{p.hora && `, ${p.hora}`}</span></a></li>
            ))}
          </ul>
        )}
      </>
    ),
    ideias: () => (
      <>
        <Cabeca titulo={SECOES.ideias}>{ideias.length > 0 && <a className={LINK} href={href("/conhecimento/entrada")}>{ideias.length > 5 ? `Ver as ${ideias.length}` : "Organizar"}</a>}</Cabeca>
        {ideias.length === 0 ? <Nada>Nenhuma ideia guardada. Escolha “Ideia” na captura rápida para anotar a primeira.</Nada> : (
          <ul className="divide-y divide-borda">
            {ideias.slice(0, 5).map((i) => (
              <li key={i.id} className="flex items-center py-0.5">
                <a href={href(`/conhecimento/n/${i.id}`)} className="min-w-0 flex-1 py-2.5">{i.title}{(i.body || i.url) && <span className="line-clamp-2 break-words text-sm text-suave">{i.body ?? i.url}</span>}</a>
                <button onClick={() => virarTarefa(i)} aria-label={`Transformar em tarefa: ${i.title}`} title="Transformar em tarefa" className="grid size-11 shrink-0 place-items-center rounded-lg text-destaque hover:bg-lateral"><ListPlus size={19} /></button>
                <button onClick={() => apagarIdeia(i)} aria-label={`Apagar ideia: ${i.title}`} title="Apagar" className="-mr-3 grid size-11 shrink-0 place-items-center rounded-lg text-suave hover:bg-lateral"><Trash2 size={17} /></button>
              </li>
            ))}
          </ul>
        )}
      </>
    ),
    evolucao: () => <><Cabeca titulo={SECOES.evolucao} /><Evolucao tarefas={tarefas.itens} hoje={hoje} /></>,
    estudo: () => (
      <>
        <Cabeca titulo={SECOES.estudo}><a className={LINK} href={href("/faculdade/estudo")}>Registrar</a></Cabeca>
        {minutos === 0 ? <Nada>Nenhum estudo registrado desde segunda-feira.</Nada> : (
          <>
            <p><span className="font-serif text-[2.6rem] leading-none">{fmtHoras(minutos)}</span> <span className="text-sm text-suave">desde segunda-feira</span></p>
            <ul className="mt-2 space-y-3">
              {porDisc.map(([id, m]) => (
                <li key={id ?? "sem"}>
                  <div className="flex justify-between gap-3"><span className="truncate font-medium">{id ? nomeDisc.get(id) ?? "Disciplina" : "Sem disciplina"}</span><span className="shrink-0 text-sm tabular-nums text-suave">{fmtHoras(m)}</span></div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-trilho"><div className="h-full rounded-full bg-destaque" style={{ width: `${(m / porDisc[0][1]) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </>
        )}
      </>
    ),
    avaliacoes: () => (
      <>
        <Cabeca titulo={SECOES.avaliacoes}><a className={LINK} href={href("/faculdade/avaliacoes")}>Ver todas</a></Cabeca>
        {provas.length === 0 ? <Nada>Nenhuma avaliação com data nas próximas 3 semanas.</Nada> : (
          <ul className="divide-y divide-borda">
            {provas.slice(0, 6).map((a) => (
              <li key={a.id}><a href={href(`/faculdade/d/${a.subject_id}`)} className="flex min-h-14 items-center gap-3 py-2">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{a.title}</span>
                  <span className="block truncate text-sm text-suave">{TIPO_AVALIACAO[a.kind]} de {nomeDisc.get(a.subject_id) ?? "disciplina"}</span></span>
                <span className="shrink-0 text-sm text-suave">{dataCurta(a.date!, hoje)}</span>
              </a></li>
            ))}
          </ul>
        )}
      </>
    ),
  };

  // Blocos de meia largura andam em pares; o que sobra sozinho ocupa a linha inteira.
  const visiveis = secoes.filter((s) => s.visivel);
  const sozinho = new Set<IdSecao>();
  let par: IdSecao | null = null;
  for (const s of visiveis) {
    if (s.id === "semana") { if (par) sozinho.add(par); par = null; } else par = par ? null : s.id;
  }
  if (par) sozinho.add(par);

  return (
    <div>
      <header className="mb-6 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 lg:mb-7 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-end lg:gap-x-6">
        <span aria-hidden="true" className="font-serif text-[6.2rem] leading-[0.74] tracking-[-0.04em] text-destaque lg:text-[9.2rem]">{agora.getDate()}</span>
        <div>
          <p className="text-suave">{fmt(agora, { weekday: "long" })}, {fmt(agora, { month: "long" })} de {agora.getFullYear()}</p>
          <h1 className="titulo max-lg:text-[2.05rem]">{saudacao(agora)}{nome ? `, ${nome}` : ""}</h1>
          {!carregando && !erro && <p className="mt-2 hidden max-w-[46ch] text-[17px] lg:block">{resumoDoDia(lista.length, doDia.atrasadas, proximoCompromisso(todos, agora))}</p>}
        </div>
        {!carregando && !erro && <p className="col-span-2 lg:hidden">{resumoDoDia(lista.length, doDia.atrasadas, proximoCompromisso(todos, agora))}</p>}
        <Botao variante="secundario" className="col-span-2 justify-self-start lg:col-span-1" onClick={() => setAjustando(true)}><SlidersHorizontal size={17} />Ajustar página</Botao>
      </header>

      <FormCaptura />
      {(erro || falha || google.erro) && <div className="mt-4 space-y-1">{(erro || falha) && <Aviso>{erro ?? falha}</Aviso>}{google.erro && <Aviso tipo="info">{google.erro}</Aviso>}</div>}

      {carregando ? <p className="py-10 text-suave" role="status">Carregando…</p> : (
        <>
          <div className="my-6 grid rounded-xl border border-borda bg-cartao lg:my-7 lg:grid-cols-[1.08fr_1fr]">
            <div className="min-w-0 p-5 sm:p-7">
              <section>
                <Cabeca titulo="Prioridades"><a className={LINK} href={href("/planejamento")}>{lista.length > 7 ? `Ver as ${lista.length}` : "Todas as tarefas"}</a></Cabeca>
                {lista.length === 0 ? <Nada>Nenhuma tarefa com prazo até hoje. Use o campo acima para anotar a próxima.</Nada> : (
                  <ul className="divide-y divide-borda">
                    {lista.slice(0, 7).map((t) => (
                      <li key={t.id} className="flex items-center">
                        <button onClick={() => tentar(() => alternarConclusao(t, subs.itens, tarefas.itens))} aria-label={`Concluir ${t.title}`} className="group -ml-3 grid h-13 w-11 shrink-0 place-items-center">
                          <span className="grid size-[22px] place-items-center rounded-full border-[1.6px] border-contorno text-transparent transition group-hover:bg-rose group-hover:text-sobre-rose"><Check size={13} strokeWidth={3} /></span>
                        </button>
                        <a href={href(`/planejamento/t/${t.id}`)} className="flex min-w-0 flex-1 items-center gap-3 py-2.5">
                          <span className="min-w-0 flex-1">
                            <span className="block leading-snug">{t.title}</span>
                            <span className="flex flex-wrap gap-x-3 text-sm text-suave">
                              <span className={t.due_date! < hoje ? "font-semibold text-erro" : ""}>{t.due_date! < hoje ? `atrasada, ${dataCurta(t.due_date!, hoje).toLowerCase()}` : `hoje${t.due_time ? `, ${t.due_time.slice(0, 5)}` : ""}`}</span>
                              {t.subject_id && nomeDisc.has(t.subject_id) && <span>{nomeDisc.get(t.subject_id)}</span>}
                              {t.project_id && nomeProj.has(t.project_id) && <span>{nomeProj.get(t.project_id)}</span>}
                              {t.status === "em_andamento" && <span>em andamento</span>}
                            </span>
                          </span>
                          <SeloPrioridade p={t.priority} />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                {feitasHoje > 0 && <p className="mt-2 text-sm text-ok">{feitasHoje} {feitasHoje === 1 ? "tarefa concluída" : "tarefas concluídas"} hoje.</p>}
              </section>
              <section className="mt-4 border-t border-borda pt-4">
                <Cabeca titulo="Hábitos de hoje"><a className={LINK} href={href("/planejamento/habitos")}>Abrir hábitos</a></Cabeca>
                {hab.length === 0 ? <Nada>Nenhum hábito diário ativo.</Nada> : (
                  <ul className="flex flex-wrap gap-2">
                    {hab.map(({ habito: h, registro: r }) => (
                      <li key={h.id}><button aria-pressed={!!r} onClick={() => tentar(() => (r ? apagar("habit_logs", r.id) : criar("habit_logs", { habit_id: h.id, date: hoje })))}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-left text-[15px] transition ${r ? "border-destaque bg-destaque text-sobre" : "border-borda hover:border-contorno"}`}>
                        {r ? <Check size={17} className="shrink-0" /> : <Circle size={17} className="shrink-0 text-contorno" />}{h.name}</button></li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
            <section className="min-w-0 border-t border-borda p-5 sm:p-7 lg:border-l lg:border-t-0 lg:shadow-[inset_14px_0_16px_-16px_rgb(75_15_44/0.28)]">
              <Cabeca titulo="Compromissos"><a className={LINK} href={href("/planejamento/calendario")}>Abrir calendário</a></Cabeca>
              <HorariosDoDia eventos={todos} hoje={hoje} agora={agora} />
            </section>
          </div>

          <div className="grid grid-cols-1 gap-x-12 gap-y-9 lg:grid-cols-2">
            {visiveis.map((s) => (s.id === "semana" ? <div key={s.id} className="min-w-0 lg:col-span-2">{blocos.semana()}</div>
              : <section key={s.id} className={`min-w-0 ${sozinho.has(s.id) ? "lg:col-span-2" : ""}`}>{blocos[s.id]()}</section>))}
          </div>
        </>
      )}
      {ajustando && <Ajustar secoes={secoes} mudar={mudarSecoes} aoFechar={() => setAjustando(false)} />}
    </div>
  );
}
