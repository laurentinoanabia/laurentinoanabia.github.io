import { useEffect, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Plus, Repeat, Square, Trash2 } from "lucide-react";
import { useAgendaGoogle, type EventoExibido } from "../../lib/agendaGoogle";
import { atualizar, criar, useTabela } from "../../lib/dados";
import { hojeISO } from "../../lib/datas";
import { apagarComVolta } from "../../lib/lixeira";
import type { Evento, Fase, Oportunidade, Tarefa } from "../../lib/tipos";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { CampoRepeticao, Painel, Texto } from "../../componentes/campos";
import { comoEventos, passos } from "../carreira/carreira-logica";
import { diaLocal, diasDaVisao, eventosDoDia, expandir, horaLocal, instante, mover, tituloDaVisao, type Visao } from "./calendario-logica";
import { aberta } from "./tarefas-logica";

const SEMANA = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
type Rascunho = { id?: string; title: string; data: string; dataFim: string; recurrence: string | null; inicio: string; fim: string; all_day: boolean; location: string; notes: string };

function rascunhoDe(e: Evento): Rascunho {
  return { id: e.id, title: e.title, data: diaLocal(e.starts_at), dataFim: diaLocal(e.ends_at ?? e.starts_at), recurrence: e.recurrence, inicio: e.all_day ? "" : horaLocal(e.starts_at),
           fim: e.ends_at && !e.all_day ? horaLocal(e.ends_at) : "", all_day: e.all_day, location: e.location ?? "", notes: e.notes ?? "" };
}

function quando(e: Evento): string {
  const dia = (iso: string) => new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }).format(new Date(iso));
  if (e.all_day) return e.ends_at ? `${dia(e.starts_at)} a ${dia(e.ends_at)}` : `${dia(e.starts_at)}, dia inteiro`;
  const fim = e.ends_at ? (diaLocal(e.ends_at) === diaLocal(e.starts_at) ? horaLocal(e.ends_at) : `${dia(e.ends_at)} ${horaLocal(e.ends_at)}`) : "";
  return `${dia(e.starts_at)}, ${horaLocal(e.starts_at)}${fim ? ` às ${fim}` : ""}`;
}

export function Calendario({ dia }: { dia?: string }) {
  const { itens: eventos, erro } = useTabela<Evento>("events", "starts_at");
  const { itens: tarefas } = useTabela<Tarefa>("tasks");
  const { itens: processos } = useTabela<Oportunidade>("opportunities"), { itens: fases } = useTabela<Fase>("opportunity_steps", "position");
  const hoje = hojeISO();
  const [visao, setVisao] = useState<Visao>(() => (dia || matchMedia("(max-width: 640px)").matches ? "dia" : "mes"));
  const [ref, setRef] = useState(dia ?? hoje);
  // Link para um dia (busca, Visão geral): abre a visão do dia.
  useEffect(() => { if (dia) { setRef(dia); setVisao("dia"); } }, [dia]);
  const [edit, setEdit] = useState<Rascunho | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [google, setGoogle] = useState<EventoExibido | null>(null);

  const dias = diasDaVisao(visao, ref);
  const g = useAgendaGoogle(dias[0], dias[dias.length - 1]);
  const todos: EventoExibido[] = [...expandir<EventoExibido>(eventos, dias[0], dias[dias.length - 1]), ...g.eventos, ...comoEventos(passos(processos, fases))];
  const doDia = (d: string) => ({
    evs: eventosDoDia(todos, d),
    ts: tarefas.filter((t) => aberta(t) && t.due_date === d),
  });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!edit) return;
    const dataFim = edit.dataFim || edit.data;
    if (dataFim > edit.data && !edit.all_day && !edit.fim) { setMsg("Informe a hora em que termina."); return; }
    if (dataFim < edit.data || (!edit.all_day && edit.fim && `${dataFim}T${edit.fim}` < `${edit.data}T${edit.inicio}`)) { setMsg("O fim não pode ser antes do início."); return; }
    const campos = {
      title: edit.title.trim(), all_day: edit.all_day, location: edit.location.trim() || null, notes: edit.notes.trim() || null,
      starts_at: instante(edit.data, edit.all_day ? "00:00" : edit.inicio),
      ends_at: edit.all_day ? (dataFim > edit.data ? instante(dataFim, "00:00") : null) : edit.fim ? instante(dataFim, edit.fim) : null,
      recurrence: edit.recurrence,
    };
    try {
      if (edit.id) await atualizar("events", edit.id, campos); else await criar("events", campos);
      setEdit(null); setMsg(null);
    } catch (er) { setMsg((er as Error).message); }
  }

  // Uma ocorrência de evento que repete abre o evento original (a edição vale para a série toda).
  const abrir = (e: Evento) => setEdit(rascunhoDe(eventos.find((x) => x.id === e.id) ?? e));

  const Item = ({ e }: { e: EventoExibido }) => (
    <button onClick={() => (e.origem === "google" ? setGoogle(e) : e.rota ? (location.hash = `#${e.rota}`) : abrir(e))}
            title={e.origem === "google" ? "Da Google Agenda" : e.origem === "carreira" ? "De Processos seletivos" : undefined}
            className={`block w-full truncate rounded-md px-2 text-left font-medium ${visao === "dia" ? "min-h-11 px-3 text-[15px]" : "py-1 text-xs max-sm:min-h-11 max-sm:text-[15px]"} ${e.origem === "google"
              ? "border border-contorno text-texto hover:bg-lateral" : "bg-rose text-sobre-rose hover:brightness-95"}`}>
      {!e.all_day && <span className="mr-1 opacity-80">{horaLocal(e.starts_at)}</span>}{e.recurrence && <Repeat size={12} aria-label="Repete" className="mr-1 inline" />}{e.title}
    </button>
  );
  const ItemTarefa = ({ t }: { t: Tarefa }) => (
    <a href={`#/planejamento/t/${t.id}`} title={`Prazo da tarefa: ${t.title}`}
       className={`flex items-center gap-1 truncate rounded-md border border-dashed border-suave/50 px-1.5 py-1 text-suave ${visao === "dia" ? "min-h-11 px-3 text-[15px]" : "text-xs max-sm:min-h-11 max-sm:text-[15px]"}`}>
      <Square size={11} className="shrink-0" /><span className="truncate">{t.title}</span>
    </a>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="-ml-3 flex items-center">
          <button aria-label="Anterior" onClick={() => setRef(mover(visao, ref, -1))} className="grid size-11 place-items-center rounded-lg hover:bg-lateral"><ChevronLeft size={20} /></button>
          <button aria-label="Próximo" onClick={() => setRef(mover(visao, ref, 1))} className="grid size-11 place-items-center rounded-lg hover:bg-lateral"><ChevronRight size={20} /></button>
        </div>
        <h2 className="secao mr-auto max-sm:min-w-0 max-sm:flex-1 max-sm:truncate">{tituloDaVisao(visao, ref)}</h2>
        <span className="basis-full sm:hidden" />
        <Botao variante="secundario" onClick={() => setRef(hoje)}>Hoje</Botao>
        <div role="tablist" aria-label="Visão" className="flex rounded-lg border border-borda p-0.5">
          {(["dia", "semana", "mes"] as Visao[]).map((v) => (
            <button key={v} role="tab" aria-selected={visao === v} onClick={() => setVisao(v)}
                    className={`min-h-10 rounded-md px-3 text-sm ${visao === v ? "bg-rose font-semibold text-sobre-rose" : "text-suave"}`}>
              {{ dia: "Dia", semana: "Semana", mes: "Mês" }[v]}
            </button>
          ))}
        </div>
        <Botao className="max-sm:ml-auto" aria-label="Novo evento" onClick={() => setEdit({ title: "", data: ref, dataFim: ref, recurrence: null, inicio: "09:00", fim: "10:00", all_day: false, location: "", notes: "" })}>
          <Plus size={18} /><span className="max-sm:hidden">Evento</span>
        </Botao>
      </div>
      {erro && <Aviso>{erro}</Aviso>}
      {g.erro && <Aviso>{g.erro}</Aviso>}

      {visao === "mes" ? (
        <div className="overflow-hidden rounded-xl border border-borda bg-cartao">
          <div className="grid grid-cols-7 border-b border-borda text-center text-xs text-suave">
            {SEMANA.map((s) => <div key={s} className="py-2">{s}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {dias.map((d) => {
              const { evs, ts } = doDia(d);
              const fora = d.slice(0, 7) !== ref.slice(0, 7);
              return (
                <div key={d} className={`relative min-h-14 min-w-0 border-b border-r max-sm:text-center sm:min-h-24 border-borda p-1.5 ${fora ? "bg-lateral/50" : ""}`}>
                  <button onClick={() => { setRef(d); setVisao("dia"); }} aria-label={`Abrir ${tituloDaVisao("dia", d)}${evs.length ? `, ${evs.length} ${evs.length === 1 ? "evento" : "eventos"}` : ""}${ts.length ? `, ${ts.length} ${ts.length === 1 ? "prazo" : "prazos"}` : ""}`}
                          className={`mb-1 grid size-7 max-sm:mx-auto max-sm:after:absolute max-sm:after:inset-0 place-items-center rounded-full text-xs ${d === hoje ? "bg-destaque font-semibold text-sobre" : fora ? "text-suave/60" : "text-suave"}`}>
                    {Number(d.slice(8))}
                  </button>
                  {/* No celular não cabe texto: um ponto por item, e tocar abre o dia. */}
                  <div aria-hidden="true" className="flex justify-center gap-1 sm:hidden">
                    {evs.slice(0, 3).map((e) => <span key={e.id + e.starts_at} className={`size-1.5 rounded-full ${e.origem === "google" ? "ring-1 ring-contorno" : "bg-destaque"}`} />)}
                    {evs.length < 3 && ts.length > 0 && <span className="size-1.5 rounded-full bg-suave/50" />}
                  </div>
                  <div className="hidden space-y-1 sm:block">
                    {evs.slice(0, 3).map((e) => <Item key={e.id + e.starts_at} e={e} />)}
                    {ts.slice(0, Math.max(0, 3 - evs.length)).map((t) => <ItemTarefa key={t.id} t={t} />)}
                    {evs.length + ts.length > 3 && <p className="px-1 text-xs text-suave">+{evs.length + ts.length - 3}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className={`grid gap-3 ${visao === "semana" ? "md:grid-cols-7" : ""}`}>
          {dias.map((d) => {
            const { evs, ts } = doDia(d);
            const [a, m, dd] = d.split("-").map(Number);
            return (
              <section key={d} className="min-w-0 rounded-xl border border-borda bg-cartao p-3">
                <h4 className={`mb-2 text-sm font-semibold ${d === hoje ? "text-destaque" : ""}`}>
                  {new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "numeric" }).format(new Date(a, m - 1, dd))}
                </h4>
                <div className="space-y-1.5">
                  {evs.map((e) => <Item key={e.id + e.starts_at} e={e} />)}
                  {ts.map((t) => <ItemTarefa key={t.id} t={t} />)}
                  {evs.length + ts.length === 0 && <p className="text-xs text-suave">Livre</p>}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {google && (
        <Painel titulo={google.title} aoFechar={() => setGoogle(null)}>
          <dl className="space-y-3 text-sm">
            <div><dt className="text-suave">Quando</dt><dd>{quando(google)}</dd></div>
            {google.location && <div><dt className="text-suave">Local</dt><dd>{google.location}</dd></div>}
            {google.notes && <div><dt className="text-suave">Notas</dt><dd className="whitespace-pre-wrap break-words">{google.notes}</dd></div>}
          </dl>
          <p className="mt-4 text-xs text-suave">Vem da Google Agenda. Para mudar ou apagar, edite lá: aqui atualiza sozinho.</p>
        </Painel>
      )}

      {edit && (
        <Painel titulo={edit.id ? "Evento" : "Novo evento"} aoFechar={() => { setEdit(null); setMsg(null); }}>
          <form onSubmit={salvar} className="space-y-4">
            <Campo rotulo="Título" required value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="Começa em" type="date" required value={edit.data}
                     onChange={(e) => setEdit({ ...edit, data: e.target.value, dataFim: edit.dataFim === edit.data || edit.dataFim < e.target.value ? e.target.value : edit.dataFim })} />
              <Campo rotulo="Termina em" type="date" required min={edit.data} value={edit.dataFim} onChange={(e) => setEdit({ ...edit, dataFim: e.target.value })} />
            </div>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-[var(--color-destaque)]" checked={edit.all_day}
                     onChange={(e) => setEdit({ ...edit, all_day: e.target.checked })} />
              <span>Dia inteiro</span>
            </label>
            {!edit.all_day && (
              <div className="grid grid-cols-2 gap-3">
                <Campo rotulo="Início" type="time" required value={edit.inicio} onChange={(e) => setEdit({ ...edit, inicio: e.target.value })} />
                <Campo rotulo="Fim" type="time" value={edit.fim} onChange={(e) => setEdit({ ...edit, fim: e.target.value })} />
              </div>
            )}
            <CampoRepeticao comFim regra={edit.recurrence} data={edit.data} aoMudar={(recurrence) => setEdit({ ...edit, recurrence })} />
            {edit.id && edit.recurrence && <Aviso tipo="info">Mudar ou apagar vale para todas as datas. Para encerrar, preencha “Repete até”.</Aviso>}
            <Campo rotulo="Local" value={edit.location} onChange={(e) => setEdit({ ...edit, location: e.target.value })} />
            <Texto rotulo="Notas" value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} />
            {msg && <Aviso>{msg}</Aviso>}
            <div className="flex flex-wrap gap-3">
              <Botao type="submit">Salvar</Botao>
              {edit.id && (
                <Botao type="button" variante="perigo" onClick={async () => {
                  try { await apagarComVolta("events", edit.id!, "Evento apagado"); setEdit(null); } catch (er) { setMsg((er as Error).message); }
                }}><Trash2 size={16} />Apagar</Botao>
              )}
            </div>
          </form>
        </Painel>
      )}
    </div>
  );
}
