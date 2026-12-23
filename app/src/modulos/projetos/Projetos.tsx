import { useState, type FormEvent } from "react";
import { ArrowLeft, ExternalLink, FileText, Plus } from "lucide-react";
import { atualizar, criar, useTabela } from "../../lib/dados";
import { dataCurta, hojeISO } from "../../lib/datas";
import { href } from "../../lib/rotas";
import { apagarComVolta } from "../../lib/lixeira";
import { CATEGORIA_PROJETO, STATUS_PROJETO, type Disciplina, type Nota, type Projeto, type StatusProjeto, type Subtarefa, type Tarefa } from "../../lib/tipos";
import { Favorito, Progresso } from "../../componentes/Progresso";
import { Aviso, Botao } from "../../componentes/ui";
import { Escolha, Vazio } from "../../componentes/campos";
import { JanelaNota } from "../notas/Notas";
import { alternarConclusao } from "../planejamento/acoes";
import { DetalheTarefa } from "../planejamento/DetalheTarefa";
import { LinhaTarefa } from "../planejamento/Tarefas";
import { agrupar } from "../planejamento/tarefas-logica";
import { FormProjeto } from "./FormProjeto";
import { porStatus, progresso } from "./projetos-logica";

const GRUPO: Record<StatusProjeto, string> = { em_andamento: "Em andamento", ideia: "Ideias", pausado: "Pausados", concluido: "Concluídos", cancelado: "Cancelados" };

function Lista() {
  const { itens: projetos, carregando, erro } = useTabela<Projeto>("projects");
  const { itens: tarefas } = useTabela<Tarefa>("tasks");
  const [novo, setNovo] = useState(false);
  const [area, setArea] = useState("");
  const [falha, setFalha] = useState<string | null>(null);
  const hoje = hojeISO();
  const areas = [...new Set(projetos.map((p) => p.category))];
  const grupos = porStatus(projetos.filter((p) => !area || p.category === area));
  return (
    <div className="space-y-7">
      <h1 className="titulo">Projetos</h1>
      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => setNovo(true)}><Plus size={18} />Projeto</Botao>
        {(areas.length > 1 || area) && (
          <Escolha rotulo="Área" valor={area} aoMudar={setArea}>
            <option value="">Todas</option>{areas.map((a) => <option key={a} value={a}>{CATEGORIA_PROJETO[a]}</option>)}
          </Escolha>
        )}
      </div>
      {(erro || falha) && <Aviso>{erro ?? falha}</Aviso>}
      {carregando ? <p className="text-suave" role="status">Carregando…</p>
        : grupos.length === 0 && <Vazio>{projetos.length ? "Nenhum projeto nesta área." : "Nenhum projeto ainda. Crie o primeiro e ligue as tarefas a ele."}</Vazio>}
      {grupos.map(({ status, projetos: ps }) => (
        <section key={status}>
          <h2 className="secao mb-2">{GRUPO[status]}</h2>
          <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
            {ps.map((p) => {
              const vencido = !!p.ended_on && p.ended_on < hoje && status === "em_andamento";
              return (
                <li key={p.id} className="flex items-center pr-2">
                  <a href={href(`/projetos/p/${p.id}`)} className="grid min-w-0 flex-1 gap-x-8 gap-y-2 px-4 py-4 hover:bg-lateral/60 sm:px-5 md:grid-cols-[minmax(0,1fr)_7rem_13rem] md:items-center">
                    <span className="min-w-0">
                      <span className="block text-[17px] font-semibold leading-snug">{p.title}</span>
                      <span className="block truncate text-sm text-suave">{CATEGORIA_PROJETO[p.category]}{p.summary ? `. ${p.summary}` : ""}</span>
                    </span>
                    <span className={`text-sm ${vencido ? "font-semibold text-erro" : "text-suave"} ${p.ended_on ? "" : "max-md:hidden"}`}>{p.ended_on ? `até ${dataCurta(p.ended_on, hoje).toLowerCase()}` : "sem prazo"}</span>
                    <Progresso {...progresso(tarefas, p.id)} unidade="tarefa" />
                  </a>
                  <Favorito ligado={p.favorite} nome={p.title} aoMudar={() => atualizar("projects", p.id, { favorite: !p.favorite }).catch((e) => setFalha(e.message))} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {novo && <FormProjeto aoFechar={(r) => { setNovo(false); if (r?.criado) location.hash = `#/projetos/p/${r.criado}`; }} />}
    </div>
  );
}

function PaginaProjeto({ id }: { id: string }) {
  const { itens: projetos, carregando, erro } = useTabela<Projeto>("projects");
  const { itens: tarefas } = useTabela<Tarefa>("tasks");
  const { itens: subs } = useTabela<Subtarefa>("subtasks", "position");
  const { itens: disciplinas } = useTabela<Disciplina>("academic_subjects", "name");
  const { itens: notas } = useTabela<Nota>("knowledge_notes");
  const [editar, setEditar] = useState(false);
  const [nota, setNota] = useState<Nota | "nova" | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);
  const [titulo, setTitulo] = useState("");
  const [prazo, setPrazo] = useState("");
  const [falha, setFalha] = useState<string | null>(null);
  const hoje = hojeISO();
  const p = projetos.find((x) => x.id === id);
  const voltar = <a href={href("/projetos")} className="inline-flex min-h-11 items-center gap-2 text-[15px] text-suave hover:text-texto"><ArrowLeft size={17} />Projetos</a>;
  if (carregando) return <p className="text-suave" role="status">Carregando…</p>;
  if (!p) return <div>{voltar}{erro ? <Aviso>{erro}</Aviso> : <Vazio>Este projeto não existe mais.</Vazio>}</div>;

  const tentar = async (f: () => Promise<unknown>) => { try { setFalha(null); await f(); return true; } catch (e) { setFalha((e as Error).message); return false; } };
  const minhas = tarefas.filter((t) => t.project_id === id);
  const doProjeto = notas.filter((n) => n.project_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const nomeDisc = new Map(disciplinas.map((d) => [d.id, d.name]));
  const atual = tarefas.find((t) => t.id === aberta);
  async function adicionar(e: FormEvent) {
    e.preventDefault();
    if (titulo.trim() && await tentar(() => criar("tasks", { title: titulo.trim(), due_date: prazo || null, project_id: id }))) { setTitulo(""); setPrazo(""); }
  }

  return (
    <div>
      {voltar}
      <header className="mt-1 grid gap-6 border-b border-borda pb-7 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-end">
        <div>
          <p className="text-[15px] text-suave">{CATEGORIA_PROJETO[p.category]}, {STATUS_PROJETO[p.status].toLowerCase()}</p>
          <h1 className="titulo">{p.title}</h1>
          {p.summary && <p className="mt-2 max-w-[60ch] whitespace-pre-wrap text-[17px]">{p.summary}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Botao variante="secundario" onClick={() => setEditar(true)}>Editar</Botao>
            <Favorito ligado={p.favorite} nome={p.title} aoMudar={() => tentar(() => atualizar("projects", id, { favorite: !p.favorite }))} />
            {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 px-2 text-[15px] font-semibold text-destaque hover:underline">Abrir link<ExternalLink size={15} /></a>}
          </div>
        </div>
        <div className="space-y-3">
          <p className="text-sm text-suave">{[p.started_on && `Início: ${dataCurta(p.started_on, hoje)}`, p.ended_on && `Prazo: ${dataCurta(p.ended_on, hoje)}`].filter(Boolean).join(". ") || "Sem datas definidas"}</p>
          <Progresso {...progresso(tarefas, id)} unidade="tarefa" />
        </div>
      </header>
      {(erro || falha) && <div className="mt-4"><Aviso>{erro ?? falha}</Aviso></div>}

      <div className="mt-7 grid grid-cols-1 gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section>
          <h2 className="secao mb-3">Tarefas</h2>
          <form onSubmit={adicionar} className="mb-5 flex flex-wrap items-center gap-x-2 rounded-xl border border-borda bg-cartao p-2">
            <input aria-label="Nova tarefa do projeto" placeholder="Próximo passo do projeto" value={titulo} onChange={(e) => setTitulo(e.target.value)}
                   className="min-h-11 min-w-0 flex-1 basis-52 bg-transparent px-2.5 outline-none placeholder:text-suave" />
            <input type="date" aria-label="Prazo" value={prazo} onChange={(e) => setPrazo(e.target.value)} className="min-h-11 min-w-0 bg-transparent px-2 text-[15px] text-suave" />
            <Botao type="submit" aria-label="Adicionar tarefa" className="ml-auto"><Plus size={18} /></Botao>
          </form>
          {minhas.length === 0 ? <p className="text-[15px] text-suave">Nenhuma tarefa. As que você criar aqui também aparecem em Tarefas e em Hoje.</p>
            : agrupar(minhas, hoje).map((g) => (
              <div key={g.nome} className="mb-5">
                <h3 className={`mb-2 text-sm font-semibold ${g.nome === "Atrasadas" ? "text-erro" : "text-suave"}`}>{g.nome}</h3>
                <ul className="divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-cartao">
                  {g.tarefas.map((t) => <LinhaTarefa key={t.id} t={t} subs={subs} hoje={hoje} rotulos={[t.subject_id && nomeDisc.get(t.subject_id)]}
                    aoAlternar={() => tentar(() => alternarConclusao(t, subs, tarefas))} aoAbrir={() => setAberta(t.id)} />)}
                </ul>
              </div>
            ))}
        </section>
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="secao">Notas</h2>
            <button onClick={() => setNota("nova")} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-destaque hover:underline"><Plus size={17} />Nova nota</button>
          </div>
          {doProjeto.length === 0 ? <p className="text-[15px] text-suave">Nenhuma nota ligada a este projeto.</p> : (
            <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
              {doProjeto.map((n) => (
                <li key={n.id}><button onClick={() => setNota(n)} className="flex w-full text-left min-h-13 items-center gap-3 px-4 py-2.5 hover:bg-lateral/60">
                  <FileText size={18} strokeWidth={1.7} className="shrink-0 text-contorno" />
                  <span className="min-w-0"><span className="block truncate font-medium">{n.title}</span>{n.body && <span className="block truncate text-sm text-suave">{n.body}</span>}</span></button></li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {editar && <FormProjeto projeto={p} aoFechar={(r) => { setEditar(false); if (r?.apagado) location.hash = "#/projetos"; }} />}
      {nota && <JanelaNota nota={nota === "nova" ? undefined : nota} projetoInicial={id} aoFechar={() => setNota(null)} />}
      {atual && <DetalheTarefa key={atual.id} tarefa={atual} subtarefas={subs.filter((s) => s.task_id === atual.id)} todas={tarefas} disciplinas={disciplinas} projetos={projetos}
        aoFechar={() => setAberta(null)} aoApagar={() => tentar(async () => { await apagarComVolta("tasks", atual.id, "Tarefa apagada"); setAberta(null); })} />}
    </div>
  );
}

export function Projetos({ rota }: { rota: string }) {
  const p = rota.match(/^\/projetos\/p\/([\w-]+)$/);
  return p ? <PaginaProjeto key={p[1]} id={p[1]} /> : <Lista />;
}
