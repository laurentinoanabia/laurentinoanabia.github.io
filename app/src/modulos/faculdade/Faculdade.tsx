import { useState, type FormEvent } from "react";
import { ArrowLeft, Download, ExternalLink, Plus, Trash2 } from "lucide-react";
import { criar, useTabela } from "../../lib/dados";
import { apagarComVolta } from "../../lib/lixeira";
import { dataCurta, hojeISO } from "../../lib/datas";
import { href } from "../../lib/rotas";
import { STATUS_DISCIPLINA, TIPO_AVALIACAO, type Avaliacao, type Disciplina, type Nota, type SessaoEstudo, type Tarefa } from "../../lib/tipos";
import { Aviso, Botao, Campo, Cartao } from "../../componentes/ui";
import { Colunas } from "../../componentes/Colunas";
import { Abas, Escolha, Selecao, Vazio } from "../../componentes/campos";
import { segundaDaSemana } from "../planejamento/calendario-logica";
import { PRIORIZAR } from "../visao/visao-logica";
import { aberta } from "../planejamento/tarefas-logica";
import { SeloPrioridade } from "../planejamento/Tarefas";
import { disciplinasDoPortfolio, estudoPorSemana, fmtHoras, fmtNota, mediaDa, minutosPorDisciplina, porSemestre } from "./faculdade-logica";
import { FormAvaliacao } from "./FormAvaliacao";
import { FormDisciplina } from "./FormDisciplina";

const ABAS = [
  { rota: "/faculdade", nome: "Disciplinas" },
  { rota: "/faculdade/avaliacoes", nome: "Avaliações" },
  { rota: "/faculdade/estudo", nome: "Horas de estudo" },
];

function useFaculdade() {
  const d = useTabela<Disciplina>("academic_subjects", "name");
  const a = useTabela<Avaliacao>("academic_assessments", "date");
  const s = useTabela<SessaoEstudo>("study_sessions", "started_at");
  return { disciplinas: d.itens, avaliacoes: a.itens, sessoes: s.itens, erro: d.erro ?? a.erro ?? s.erro, carregando: d.carregando };
}

function Importar({ jaImportadas, aoTerminar }: { jaImportadas: Set<string>; aoTerminar: (m: string) => void }) {
  const [ocupado, setOcupado] = useState(false);
  async function importar() {
    setOcupado(true);
    try {
      const r = await fetch("/portfolio/dados/hub.json", { cache: "no-store" });
      if (!r.ok) throw new Error(`portfólio respondeu ${r.status}`);
      const novas = disciplinasDoPortfolio(await r.json(), window.location.origin).filter((d) => !jaImportadas.has(d.legacy_id));
      for (const d of novas) await criar("academic_subjects", d);
      aoTerminar(novas.length ? `${novas.length} disciplina(s) importada(s) do portfólio. Professor, horário e notas ficam para você preencher.`
                              : "Todas as disciplinas do portfólio já estavam aqui.");
    } catch (e) { aoTerminar(`Falha ao importar: ${(e as Error).message}`); }
    finally { setOcupado(false); }
  }
  return <Botao variante="secundario" onClick={importar} disabled={ocupado}><Download size={17} />{ocupado ? "Importando…" : "Importar do portfólio"}</Botao>;
}

function Disciplinas() {
  const { disciplinas, avaliacoes, sessoes, erro, carregando } = useFaculdade();
  const [nova, setNova] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const min = minutosPorDisciplina(sessoes);
  const importadas = new Set(disciplinas.map((d) => d.legacy_id).filter(Boolean) as string[]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => setNova(true)}><Plus size={18} />Disciplina</Botao>
        <Importar jaImportadas={importadas} aoTerminar={setMsg} />
      </div>
      {msg && <Aviso tipo={msg.startsWith("Falha") ? "erro" : "ok"}>{msg}</Aviso>}
      {erro && <Aviso>{erro}</Aviso>}
      {!carregando && !disciplinas.length && <Vazio>Nenhuma disciplina. Importe as do portfólio ou cadastre a primeira.</Vazio>}
      {porSemestre(disciplinas).map(({ semestre, disciplinas: ds }) => (
        <section key={semestre}>
          <h3 className="mb-2 text-sm font-semibold text-suave">{semestre} · {ds.length}</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {ds.map((d) => {
              const media = mediaDa(avaliacoes.filter((a) => a.subject_id === d.id));
              return (
                <a key={d.id} href={href(`/faculdade/d/${d.id}`)}
                   className="block rounded-xl border border-borda bg-cartao p-4 transition hover:border-destaque/60">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-medium leading-snug">{d.name}</h4>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${d.status === "em_andamento" ? "bg-rose font-semibold text-sobre-rose" : "bg-lateral text-suave"}`}>
                      {STATUS_DISCIPLINA[d.status]}
                    </span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-y-1 text-sm">
                    {d.professor && <><dt className="text-suave">Professor(a)</dt><dd className="truncate">{d.professor}</dd></>}
                    {d.schedule && <><dt className="text-suave">Horário</dt><dd className="truncate">{d.schedule}</dd></>}
                    {d.final_grade != null ? <><dt className="text-suave">Nota final</dt><dd className="font-medium">{fmtNota(d.final_grade)}</dd></>
                      : media !== null && <><dt className="text-suave">Média parcial</dt><dd className="font-medium">{fmtNota(media)}</dd></>}
                    {(min.get(d.id) ?? 0) > 0 && <><dt className="text-suave">Estudo</dt><dd>{fmtHoras(min.get(d.id)!)}</dd></>}
                  </dl>
                </a>
              );
            })}
          </div>
        </section>
      ))}
      {nova && <FormDisciplina aoFechar={() => setNova(false)} />}
    </div>
  );
}

function ListaAvaliacoes({ avs, disciplinas, aoAbrir, mostrarDisciplina = true }:
  { avs: Avaliacao[]; disciplinas: Disciplina[]; aoAbrir: (a: Avaliacao) => void; mostrarDisciplina?: boolean }) {
  const hoje = hojeISO();
  const nome = (id: string) => disciplinas.find((d) => d.id === id)?.name ?? "";
  if (!avs.length) return <Vazio>Nenhuma avaliação aqui.</Vazio>;
  return (
    <ul className="divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-cartao">
      {avs.map((a) => (
        <li key={a.id}>
          <button onClick={() => aoAbrir(a)} className="flex min-h-14 w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-left hover:bg-lateral/60">
            <span className="min-w-0 flex-1 basis-48">
              <span className="block font-medium">{a.title}</span>
              {mostrarDisciplina && <span className="block truncate text-sm text-suave">{nome(a.subject_id)}</span>}
            </span>
            <span className="text-sm text-suave">{TIPO_AVALIACAO[a.kind]}{a.weight != null ? ` · peso ${fmtNota(a.weight)}` : ""}</span>
            {a.date && <span className={`text-sm ${a.grade == null && a.date < hoje ? "text-erro" : "text-suave"}`}>{dataCurta(a.date, hoje)}</span>}
            <span className="w-20 text-right font-medium tabular-nums">{a.grade != null ? `${fmtNota(a.grade)}/${fmtNota(a.max_grade ?? 10)}` : "sem nota"}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Avaliacoes() {
  const { disciplinas, avaliacoes, erro } = useFaculdade();
  const [edit, setEdit] = useState<Avaliacao | "nova" | null>(null);
  const [disc, setDisc] = useState("");
  const doFiltro = avaliacoes.filter((a) => !disc || a.subject_id === disc);
  const hoje = hojeISO();
  const ord = (a: Avaliacao, b: Avaliacao) => (a.date ?? "9999").localeCompare(b.date ?? "9999");
  const proximas = doFiltro.filter((a) => a.grade == null).sort(ord);
  const feitas = doFiltro.filter((a) => a.grade != null).sort((a, b) => ord(b, a));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => setEdit("nova")}><Plus size={18} />Avaliação</Botao>
        {disciplinas.length > 1 && (
          <Escolha rotulo="Disciplina" valor={disc} aoMudar={setDisc}>
            <option value="">Todas</option>{disciplinas.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Escolha>
        )}
      </div>
      {erro && <Aviso>{erro}</Aviso>}
      <section><h3 className="mb-2 text-sm font-semibold text-suave">Sem nota ainda · {proximas.length}</h3>
        <ListaAvaliacoes avs={proximas} disciplinas={disciplinas} aoAbrir={setEdit} /></section>
      <section><h3 className="mb-2 text-sm font-semibold text-suave">Com nota · {feitas.length}</h3>
        <ListaAvaliacoes avs={feitas} disciplinas={disciplinas} aoAbrir={setEdit} /></section>
      {proximas.some((a) => a.date && a.date < hoje) && <Aviso tipo="info">Datas em vermelho já passaram: lance a nota quando sair.</Aviso>}
      {edit && <FormAvaliacao avaliacao={edit === "nova" ? undefined : edit} disciplinas={disciplinas} disciplinaInicial={disc || undefined} aoFechar={() => setEdit(null)} />}
    </div>
  );
}

function Estudo() {
  const { disciplinas, sessoes, erro } = useFaculdade();
  const hoje = hojeISO();
  const [f, setF] = useState({ subject_id: "", date: hoje, minutes: "60", notes: "" });
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; t: string } | null>(null);
  const semana = segundaDaSemana(hoje);
  const desde = new Date(semana + "T00:00").toISOString();
  const naSemana = minutosPorDisciplina(sessoes, desde);
  const totalSemana = [...naSemana.values()].reduce((s, m) => s + m, 0);
  const nome = (id: string | null) => (id ? disciplinas.find((d) => d.id === id)?.name ?? "—" : "Sem disciplina");
  const porSemana = estudoPorSemana(sessoes, hoje);
  const recentes = [...sessoes].sort((a, b) => b.started_at.localeCompare(a.started_at)).slice(0, 15);

  async function registrar(e: FormEvent) {
    e.preventDefault();
    const m = Math.round(Number(f.minutes));
    if (!m || m <= 0 || m > 24 * 60) { setMsg({ tipo: "erro", t: "Informe os minutos (1 a 1440)." }); return; }
    try {
      await criar("study_sessions", { subject_id: f.subject_id || null, started_at: new Date(f.date + "T12:00").toISOString(),
        minutes: m, notes: f.notes.trim() || null });
      setF({ ...f, notes: "" }); setMsg({ tipo: "ok", t: `${fmtHoras(m)} registrados.` });
    } catch (er) { setMsg({ tipo: "erro", t: (er as Error).message }); }
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
      <Cartao titulo="Registrar estudo">
        <form onSubmit={registrar} className="space-y-4">
          <Selecao rotulo="Disciplina" value={f.subject_id} onChange={(e) => setF({ ...f, subject_id: e.target.value })}>
            <option value="">Sem disciplina</option>
            {disciplinas.filter((d) => d.status !== "concluida").map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Selecao>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Data" type="date" required max={hoje} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            <Campo rotulo="Minutos" inputMode="numeric" required value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} />
          </div>
          <Campo rotulo="O que estudou (opcional)" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          <div className="flex items-center gap-3"><Botao type="submit">Registrar</Botao>{msg && <Aviso tipo={msg.tipo}>{msg.t}</Aviso>}</div>
        </form>
      </Cartao>
      <div className="space-y-5">
        {erro && <Aviso>{erro}</Aviso>}
        <Cartao titulo={`Esta semana: ${fmtHoras(totalSemana)}`} descricao={`Desde segunda, ${dataCurta(semana, hoje)}.`}>
          {totalSemana === 0 ? <p className="text-sm text-suave">Nada registrado nesta semana.</p> : (
            <ul className="space-y-2">
              {[...naSemana.entries()].sort((a, b) => b[1] - a[1]).map(([id, m]) => (
                <li key={id ?? "sem"} className="text-sm">
                  <div className="flex justify-between"><span className="truncate">{nome(id)}</span><span className="tabular-nums text-suave">{fmtHoras(m)}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-trilho"><div className="h-1.5 rounded-full bg-destaque" style={{ width: `${(m / totalSemana) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        {porSemana.some((s) => s.total > 0) && (
          <Cartao titulo="Horas por semana"><Colunas itens={porSemana} escrever={(m) => (m / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} /></Cartao>
        )}
        {recentes.length > 0 && (
          <Cartao titulo="Registros recentes">
            <ul className="divide-y divide-borda text-sm">
              {recentes.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-1">
                  <span className="w-20 shrink-0 text-suave">{dataCurta(hojeISO(new Date(s.started_at)), hoje)}</span>
                  <span className="min-w-0 flex-1 truncate">{nome(s.subject_id)}{s.notes ? ` · ${s.notes}` : ""}</span>
                  <span className="tabular-nums">{fmtHoras(s.minutes)}</span>
                  <button aria-label="Apagar registro" onClick={() => apagarComVolta("study_sessions", s.id, "Registro apagado").catch((e) => setMsg({ tipo: "erro", t: e.message }))}
                          className="grid size-10 place-items-center rounded-lg text-suave hover:bg-lateral"><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
          </Cartao>
        )}
      </div>
    </div>
  );
}

function DetalheDisciplina({ id }: { id: string }) {
  const { disciplinas, avaliacoes, sessoes, carregando } = useFaculdade();
  const { itens: notas } = useTabela<Nota>("knowledge_notes");
  const { itens: tarefas } = useTabela<Tarefa>("tasks");
  const [editar, setEditar] = useState(false);
  const [aval, setAval] = useState<Avaliacao | "nova" | null>(null);
  const [mat, setMat] = useState({ title: "", url: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const d = disciplinas.find((x) => x.id === id);
  if (carregando) return <p className="text-sm text-suave">Carregando…</p>;
  if (!d) return <Vazio>Disciplina não encontrada. <a className="text-destaque" href={href("/faculdade")}>Voltar</a></Vazio>;
  const avs = avaliacoes.filter((a) => a.subject_id === id).sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  const media = mediaDa(avs);
  const estudo = sessoes.filter((s) => s.subject_id === id).reduce((t, s) => t + s.minutes, 0);
  const pendentes = tarefas.filter((t) => t.subject_id === id && aberta(t)).sort(PRIORIZAR);
  const materiais = notas.filter((n) => n.subject_id === id);

  async function addMaterial(e: FormEvent) {
    e.preventDefault();
    if (!mat.title.trim()) return;
    if (mat.url && !/^https?:\/\//.test(mat.url)) { setMsg("O link precisa começar com http:// ou https://"); return; }
    try { await criar("knowledge_notes", { title: mat.title.trim(), url: mat.url.trim() || null, kind: mat.url ? "link" : "nota", subject_id: id });
          setMat({ title: "", url: "" }); setMsg(null); } catch (er) { setMsg((er as Error).message); }
  }

  return (
    <div className="space-y-6">
      <a href={href("/faculdade")} className="inline-flex min-h-11 items-center gap-2 text-sm text-suave hover:text-texto"><ArrowLeft size={16} />Disciplinas</a>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="titulo">{d.name}</h2>
          <p className="mt-1 text-sm text-suave">{[d.semester, d.code, d.institution, d.workload_hours ? `${d.workload_hours} h` : null, STATUS_DISCIPLINA[d.status]].filter(Boolean).join(" · ")}</p>
        </div>
        <Botao variante="secundario" onClick={() => setEditar(true)}>Editar</Botao>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Cartao><p className="text-sm text-suave">{d.final_grade != null ? "Nota final" : "Média parcial"}</p>
          <p className="mt-1 font-serif text-4xl leading-none tabular-nums">{fmtNota(d.final_grade ?? media)}</p>
          {d.final_grade == null && media === null && <p className="text-xs text-suave">Calculada quando houver notas lançadas.</p>}</Cartao>
        <Cartao><p className="text-sm text-suave">Horas de estudo</p><p className="mt-1 font-serif text-4xl leading-none">{fmtHoras(estudo)}</p></Cartao>
        <Cartao><p className="text-sm text-suave">Professor(a) e horário</p><p className="mt-1 text-[15px]">{d.professor || "—"}</p><p className="text-sm text-suave">{d.schedule || ""}</p></Cartao>
      </div>
      <section>
        <div className="mb-2 flex items-center justify-between"><h3 className="secao">Avaliações</h3>
          <Botao variante="secundario" onClick={() => setAval("nova")}><Plus size={16} />Avaliação</Botao></div>
        <ListaAvaliacoes avs={avs} disciplinas={disciplinas} aoAbrir={setAval} mostrarDisciplina={false} />
      </section>
      <section>
        <h3 className="secao mb-2">Tarefas abertas</h3>
        {pendentes.length === 0 ? <p className="text-[15px] text-suave">Nenhuma tarefa aberta desta disciplina. Para ligar uma, abra a tarefa e escolha a disciplina.</p> : (
          <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
            {pendentes.map((t) => (
              <li key={t.id}><a href={href(`/planejamento/t/${t.id}`)} className="flex min-h-12 items-center gap-3 px-4 py-2 hover:bg-lateral/60">
                <span className="min-w-0 flex-1">{t.title}</span>
                {t.due_date && <span className={`shrink-0 text-sm ${t.due_date < hojeISO() ? "font-semibold text-erro" : "text-suave"}`}>{dataCurta(t.due_date)}</span>}
                <SeloPrioridade p={t.priority} /></a></li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3 className="secao mb-2">Materiais</h3>
        {materiais.length > 0 && (
          <ul className="mb-3 divide-y divide-borda rounded-xl border border-borda bg-cartao">
            {materiais.map((n) => (
              <li key={n.id} className="flex items-center gap-2 px-4">
                {n.url ? <a href={n.url} target="_blank" rel="noopener noreferrer" className="flex min-h-12 flex-1 items-center gap-2 text-destaque hover:underline">{n.title}<ExternalLink size={14} /></a>
                       : <span className="flex min-h-12 flex-1 items-center">{n.title}</span>}
                <button aria-label={`Apagar ${n.title}`} onClick={() => apagarComVolta("knowledge_notes", n.id, "Material apagado").catch((e) => setMsg(e.message))}
                        className="grid size-10 place-items-center rounded-lg text-suave hover:bg-lateral"><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addMaterial} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
          <input aria-label="Nome do material" placeholder="Nome (ex.: Lista 2)" value={mat.title} onChange={(e) => setMat({ ...mat, title: e.target.value })}
                 className="min-h-11 rounded-lg border border-borda bg-fundo px-3 text-[15px] outline-none focus:border-destaque" />
          <input aria-label="Link" placeholder="Link (Drive, SIGAA, PDF…)" value={mat.url} onChange={(e) => setMat({ ...mat, url: e.target.value })}
                 className="min-h-11 rounded-lg border border-borda bg-fundo px-3 text-[15px] outline-none focus:border-destaque" />
          <Botao type="submit" variante="secundario">Adicionar</Botao>
        </form>
        {msg && <div className="mt-2"><Aviso>{msg}</Aviso></div>}
      </section>
      {d.url && <p className="text-sm"><a className="text-destaque hover:underline" href={d.url}>Ver no portfólio público</a></p>}
      {editar && <FormDisciplina disciplina={d} aoFechar={(apagada) => { setEditar(false); if (apagada) location.hash = "#/faculdade"; }} />}
      {aval && <FormAvaliacao avaliacao={aval === "nova" ? undefined : aval} disciplinas={disciplinas} disciplinaInicial={id} aoFechar={() => setAval(null)} />}
    </div>
  );
}

export function Faculdade({ rota }: { rota: string }) {
  const det = rota.match(/^\/faculdade\/d\/([\w-]+)$/);
  return (
    <div className="space-y-6">
      <h1 className="titulo">Faculdade e estudos</h1>
      {det ? <DetalheDisciplina id={det[1]} /> : (
        <>
          <Abas abas={ABAS} atual={rota} />
          {rota === "/faculdade/avaliacoes" ? <Avaliacoes /> : rota === "/faculdade/estudo" ? <Estudo /> : <Disciplinas />}
        </>
      )}
    </div>
  );
}
