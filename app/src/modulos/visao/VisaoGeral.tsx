import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, CalendarDays, Check, CheckCircle2, CircleAlert, CircleDashed, Clock, GraduationCap, ListTodo } from "lucide-react";
import { apagar, criar, useTabela } from "../../lib/dados";
import { dataCurta, dataPorExtenso, hojeISO, saudacao } from "../../lib/datas";
import { href } from "../../lib/rotas";
import { useSessao } from "../../lib/sessao";
import { supabase } from "../../lib/supabase";
import type { Avaliacao, Disciplina, Evento, Habito, RegistroHabito, SessaoEstudo, Subtarefa, Tarefa } from "../../lib/tipos";
import { TIPO_AVALIACAO } from "../../lib/tipos";
import { Aviso, Cartao } from "../../componentes/ui";
import { horaLocal } from "../planejamento/calendario-logica";
import { alternarConclusao } from "../planejamento/Tarefas";
import { fmtHoras } from "../faculdade/faculdade-logica";
import { agenda, habitosDeHoje, minutosDaSemana, proximasAvaliacoes, tarefasDeHoje } from "./visao-logica";

type Estado = "ok" | "erro" | "pendente";

function Linha({ estado, rotulo, detalhe }: { estado: Estado; rotulo: string; detalhe: string }) {
  const I = { ok: CheckCircle2, erro: CircleAlert, pendente: CircleDashed }[estado];
  const cor = { ok: "text-ok", erro: "text-erro", pendente: "text-suave" }[estado];
  return (
    <li className="flex items-start gap-3 py-2.5">
      <I size={18} className={`mt-0.5 shrink-0 ${cor}`} />
      <div><p className="text-[15px] font-medium">{rotulo}</p><p className="text-sm text-suave">{detalhe}</p></div>
    </li>
  );
}

function Indicador({ rota, icone: I, rotulo, valor, nota, alerta }:
  { rota: string; icone: typeof Clock; rotulo: string; valor: string; nota: string; alerta?: boolean }) {
  return (
    <a href={href(rota)} className="group rounded-xl border border-borda bg-cartao p-4 transition hover:border-azul/50">
      <span className="flex items-center gap-2 text-sm text-suave"><I size={16} className="text-azul" />{rotulo}</span>
      <span className="mt-2 block text-2xl font-semibold tabular-nums tracking-tight">{valor}</span>
      <span className={`mt-0.5 block text-xs ${alerta ? "font-medium text-erro" : "text-suave"}`}>{nota}</span>
    </a>
  );
}

function VerTudo({ rota, children }: { rota: string; children: ReactNode }) {
  return <a href={href(rota)} className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm text-azul hover:underline">{children}<ArrowRight size={14} /></a>;
}

const Nada = ({ children }: { children: ReactNode }) => <p className="py-2 text-sm text-suave">{children}</p>;

export function VisaoGeral() {
  const { sessao, perfil } = useSessao();
  const [agora, setAgora] = useState(() => new Date());
  const [banco, setBanco] = useState<{ estado: Estado; detalhe: string }>({ estado: "pendente", detalhe: "Verificando…" });
  const [falha, setFalha] = useState<string | null>(null);

  const tarefas = useTabela<Tarefa>("tasks");
  const subs = useTabela<Subtarefa>("subtasks", "position");
  const eventos = useTabela<Evento>("events", "starts_at");
  const habitos = useTabela<Habito>("habits");
  const regs = useTabela<RegistroHabito>("habit_logs", "date");
  const disciplinas = useTabela<Disciplina>("academic_subjects", "name");
  const avaliacoes = useTabela<Avaliacao>("academic_assessments", "date");
  const sessoes = useTabela<SessaoEstudo>("study_sessions", "started_at");
  const erro = [tarefas, eventos, habitos, regs, disciplinas, avaliacoes, sessoes].find((t) => t.erro)?.erro;
  const carregando = [tarefas, eventos, habitos, disciplinas, avaliacoes, sessoes].some((t) => t.carregando);

  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 60_000); return () => clearInterval(t); }, []);

  // Teste real de leitura no banco com a sessão atual (passa pelas políticas RLS).
  useEffect(() => {
    if (!supabase || !sessao) { setBanco({ estado: "pendente", detalhe: "Sem banco nesta prévia local." }); return; }
    supabase.from("profiles").select("user_id", { head: true, count: "exact" }).then(({ error, count }) =>
      setBanco(error ? { estado: "erro", detalhe: error.message }
                     : { estado: count === 1 ? "ok" : "erro",
                         detalhe: count === 1 ? "Leitura protegida funcionando: você vê só o seu perfil."
                                               : `Esperava 1 perfil visível e recebi ${count}.` }));
  }, [sessao]);

  async function tentar(f: () => Promise<unknown>) {
    try { setFalha(null); await f(); } catch (e) { setFalha((e as Error).message); }
  }

  const hoje = hojeISO(agora);
  const doDia = tarefasDeHoje(tarefas.itens, hoje);
  const proximos = agenda(eventos.itens, hoje, 7);
  const deHoje = proximos.filter((p) => p.dia === hoje).length;
  const provas = proximasAvaliacoes(avaliacoes.itens, hoje, 21);
  const hab = habitosDeHoje(habitos.itens, regs.itens, hoje);
  const minutos = minutosDaSemana(sessoes.itens, hoje);
  const cursando = disciplinas.itens.filter((d) => d.status === "em_andamento").length;
  const nomeDisc = new Map(disciplinas.itens.map((d) => [d.id, d.name]));

  const instalado = matchMedia("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const nome = perfil?.display_name?.split(" ")[0];
  const ultimo = sessao?.user.last_sign_in_at
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(sessao.user.last_sign_in_at))
    : null;
  const n = (x: number, um: string, varios: string) => `${x} ${x === 1 ? um : varios}`;

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm text-suave">{dataPorExtenso(agora)}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">{saudacao(agora)}{nome ? `, ${nome}` : ""}.</h1>
      </header>

      {(erro || falha) && <Aviso>{erro ?? falha}</Aviso>}

      {!carregando && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Indicador rota="/planejamento" icone={ListTodo} rotulo="Para hoje" valor={String(doDia.lista.length)}
                     nota={doDia.atrasadas ? n(doDia.atrasadas, "atrasada", "atrasadas") : "nada atrasado"} alerta={doDia.atrasadas > 0} />
          <Indicador rota={`/planejamento/calendario/${hoje}`} icone={CalendarDays} rotulo="Agenda de hoje" valor={String(deHoje)}
                     nota={n(proximos.length, "evento em 7 dias", "eventos em 7 dias")} />
          <Indicador rota="/faculdade/estudo" icone={Clock} rotulo="Estudo na semana" valor={fmtHoras(minutos)} nota="desde segunda-feira" />
          <Indicador rota="/faculdade" icone={GraduationCap} rotulo="Cursando" valor={String(cursando)}
                     nota={provas.length ? n(provas.length, "avaliação em 3 semanas", "avaliações em 3 semanas") : "sem avaliação marcada"} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Cartao titulo="Tarefas de hoje" descricao="Atrasadas e com prazo para hoje.">
          {doDia.lista.length === 0 ? <Nada>Nenhuma tarefa com prazo até hoje.</Nada> : (
            <ul className="-mx-2 divide-y divide-borda">
              {doDia.lista.slice(0, 6).map((t) => (
                <li key={t.id} className="flex items-center gap-1">
                  <button onClick={() => tentar(() => alternarConclusao(t, subs.itens))} aria-label={`Concluir ${t.title}`}
                          className="grid size-11 shrink-0 place-items-center">
                    <span className="size-5 rounded-full border-2 border-suave/60" />
                  </button>
                  <a href={href(`/planejamento/t/${t.id}`)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 pr-2">
                    <span className="min-w-0 flex-1 truncate text-[15px]">{t.title}</span>
                    <span className={`shrink-0 text-xs ${t.due_date! < hoje ? "font-medium text-erro" : "text-suave"}`}>{dataCurta(t.due_date!, hoje)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          <VerTudo rota="/planejamento">{doDia.lista.length > 6 ? `Ver as ${doDia.lista.length}` : "Abrir tarefas"}</VerTudo>
        </Cartao>

        <Cartao titulo="Próximos 7 dias" descricao="Eventos do calendário.">
          {proximos.length === 0 ? <Nada>Nenhum evento marcado nos próximos 7 dias.</Nada> : (
            <ul className="divide-y divide-borda">
              {proximos.slice(0, 6).map(({ dia, evento: e }) => (
                <li key={e.id}>
                  <a href={href(`/planejamento/calendario/${dia}`)} className="flex min-h-11 items-center gap-3 py-1.5">
                    <span className="w-28 shrink-0 whitespace-nowrap text-xs text-suave">{dataCurta(dia, hoje)}{!e.all_day && `, ${horaLocal(e.starts_at)}`}</span>
                    <span className="min-w-0 flex-1 truncate text-[15px]">{e.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          <VerTudo rota="/planejamento/calendario">Abrir calendário</VerTudo>
        </Cartao>

        <Cartao titulo="Hábitos de hoje" descricao="Hábitos diários ativos. Toque para marcar.">
          {hab.length === 0 ? <Nada>Nenhum hábito diário ativo.</Nada> : (
            <ul className="flex flex-wrap gap-2">
              {hab.map(({ habito: h, registro: r }) => (
                <li key={h.id}>
                  <button aria-pressed={!!r}
                          onClick={() => tentar(() => (r ? apagar("habit_logs", r.id) : criar("habit_logs", { habit_id: h.id, date: hoje })))}
                          className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm transition ${r
                            ? "border-ok/40 bg-ok/10 font-medium text-ok" : "border-borda text-texto hover:border-azul/50"}`}>
                    {r ? <Check size={15} strokeWidth={3} /> : <span className="size-3.5 rounded-full border-2 border-suave/60" />}{h.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <VerTudo rota="/planejamento/habitos">Abrir hábitos</VerTudo>
        </Cartao>

        <Cartao titulo="Próximas avaliações" descricao="Nas próximas 3 semanas, ainda sem nota.">
          {provas.length === 0 ? <Nada>Nenhuma avaliação com data nas próximas 3 semanas.</Nada> : (
            <ul className="divide-y divide-borda">
              {provas.slice(0, 6).map((a) => (
                <li key={a.id}>
                  <a href={href(`/faculdade/d/${a.subject_id}`)} className="flex min-h-11 items-center gap-3 py-1.5">
                    <span className="w-28 shrink-0 whitespace-nowrap text-xs text-suave">{dataCurta(a.date!, hoje)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px]">{a.title}</span>
                      <span className="block truncate text-xs text-suave">{TIPO_AVALIACAO[a.kind]} · {nomeDisc.get(a.subject_id) ?? "Disciplina"}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          <VerTudo rota="/faculdade/avaliacoes">Abrir avaliações</VerTudo>
        </Cartao>

        <Cartao titulo="Estado do app" descricao="Conferido agora, neste aparelho.">
          <ul className="divide-y divide-borda">
            <Linha estado={banco.estado} rotulo="Banco de dados" detalhe={banco.detalhe} />
            <Linha estado={sessao ? "ok" : "pendente"} rotulo="Sessão"
                   detalhe={sessao ? `${sessao.user.email}${ultimo ? `, último login em ${ultimo}` : ""}` : "Sem login nesta prévia local."} />
            <Linha estado={instalado ? "ok" : "pendente"} rotulo="Instalado como app"
                   detalhe={instalado ? "Aberto pela Tela de Início." : "No iPad: Safari › Compartilhar › Adicionar à Tela de Início."} />
          </ul>
        </Cartao>
      </div>
    </div>
  );
}
