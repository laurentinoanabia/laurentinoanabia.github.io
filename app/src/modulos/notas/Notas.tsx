import { useEffect, useState, type FormEvent } from "react";
import { ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import { apagarOnde, atualizar, criar, useTabela } from "../../lib/dados";
import { dataCurta, hojeISO } from "../../lib/datas";
import { apagarComVolta } from "../../lib/lixeira";
import type { Disciplina, Etiqueta, Nota, NotaEtiqueta, Projeto } from "../../lib/tipos";
import { Favorito } from "../../componentes/Progresso";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { Escolha, Painel, Selecao, Texto, Vazio } from "../../componentes/campos";
import { projetoAberto } from "../projetos/projetos-logica";
import { caixaDeEntrada, diferencaEtiquetas, filtrarNotas, lerEtiquetas, SEM_FILTRO, type FiltroNotas } from "./notas-logica";

type Base = { etiquetas: Etiqueta[]; ligacoes: NotaEtiqueta[]; projetos: Projeto[]; disciplinas: Disciplina[] };

function FormNota({ nota: n, projetoInicial = "", etiquetas, ligacoes, projetos, disciplinas, aoFechar }: Base & { nota?: Nota; projetoInicial?: string; aoFechar: () => void }) {
  const nomes = n ? ligacoes.filter((l) => l.note_id === n.id).map((l) => etiquetas.find((e) => e.id === l.tag_id)?.name).filter(Boolean).join(", ") : "";
  const [f, setF] = useState({ title: n?.title ?? "", body: n?.body ?? "", url: n?.url ?? "", project_id: n?.project_id ?? projetoInicial, subject_id: n?.subject_id ?? "", tags: nomes });
  const [criada, setCriada] = useState<string | null>(null); // se as etiquetas falharem, tentar de novo não cria outra nota
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const url = f.url.trim();
    if (!f.title.trim()) { setMsg("A nota precisa de um título."); return; }
    if (url && !/^https?:\/\//.test(url)) { setMsg("O link precisa começar com http:// ou https://"); return; }
    const campos = { title: f.title.trim(), body: f.body.trim() || null, url: url || null, project_id: f.project_id || null, subject_id: f.subject_id || null,
                     kind: n && (n.kind === "documento" || n.kind === "referencia") ? n.kind : url ? "link" : "nota" };
    setOcupado(true); setMsg(null);
    try {
      let id = n?.id ?? criada;
      if (id) await atualizar("knowledge_notes", id, campos);
      else { id = (await criar<Nota>("knowledge_notes", campos)).id; setCriada(id); }
      const d = diferencaEtiquetas(lerEtiquetas(f.tags), id, etiquetas, ligacoes);
      for (const name of d.criar) d.ligar.push((await criar<Etiqueta>("knowledge_tags", { name })).id);
      for (const tag_id of d.ligar) await criar("knowledge_note_tags", { note_id: id, tag_id });
      for (const tag_id of d.desligar) await apagarOnde("knowledge_note_tags", { note_id: id, tag_id });
      aoFechar();
    } catch (er) { setMsg((er as Error).message); }
    setOcupado(false);
  }

  return (
    <Painel titulo={n ? "Nota" : "Nova nota"} aoFechar={aoFechar}>
      <form onSubmit={salvar} className="space-y-4">
        <Campo rotulo="Título" required value={f.title} onChange={set("title")} />
        <Texto rotulo="Texto" rows={10} value={f.body} onChange={set("body")} />
        <Campo rotulo="Link (opcional)" placeholder="https://" inputMode="url" value={f.url} onChange={set("url")} />
        {n?.url && <a href={n.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-destaque hover:underline">Abrir link<ExternalLink size={15} /></a>}
        <div className="grid grid-cols-2 gap-3">
          <Selecao rotulo="Projeto" value={f.project_id} onChange={set("project_id")}><option value="">Nenhum</option>{projetos.filter((p) => projetoAberto(p) || p.id === f.project_id).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</Selecao>
          <Selecao rotulo="Disciplina" value={f.subject_id} onChange={set("subject_id")}><option value="">Nenhuma</option>{disciplinas.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Selecao>
        </div>
        <Campo rotulo="Etiquetas, separadas por vírgula" placeholder="prova, leitura" autoCapitalize="none" value={f.tags} onChange={set("tags")} />
        {msg && <Aviso>{msg}</Aviso>}
        <div className="flex flex-wrap gap-3">
          <Botao type="submit" disabled={ocupado}>Salvar</Botao>
          {n && <Botao type="button" variante="perigo" onClick={() => apagarComVolta("knowledge_notes", n.id, "Nota apagada").then(aoFechar, (er) => setMsg(er.message))}><Trash2 size={16} />Apagar</Botao>}
        </div>
      </form>
    </Painel>
  );
}

/** Janela para criar ou editar uma nota de qualquer tela; espera as etiquetas carregarem para mostrar as certas. */
export function JanelaNota(p: { nota?: Nota; projetoInicial?: string; aoFechar: () => void }) {
  const e = useTabela<Etiqueta>("knowledge_tags", "name"), l = useTabela<NotaEtiqueta>("knowledge_note_tags");
  const pr = useTabela<Projeto>("projects", "title"), d = useTabela<Disciplina>("academic_subjects", "name");
  const erro = e.erro ?? l.erro;
  if (erro) return <Painel titulo="Nota" aoFechar={p.aoFechar}><Aviso>{erro}</Aviso></Painel>;
  if (e.carregando || l.carregando) return null;
  return <FormNota {...p} etiquetas={e.itens} ligacoes={l.itens} projetos={pr.itens} disciplinas={d.itens} />;
}

const VER: [FiltroNotas["ver"], string][] = [["todas", "Todas"], ["entrada", "Caixa de entrada"], ["favoritas", "Favoritas"]];
let lembrado = SEM_FILTRO; // continua igual ao sair e voltar para a tela

/* Rotas: /conhecimento, /conhecimento/entrada, /conhecimento/n/<id> (abre a nota). */
export function Notas({ rota }: { rota: string }) {
  const { itens: notas, carregando, erro } = useTabela<Nota>("knowledge_notes");
  const { itens: etiquetas, carregando: c2 } = useTabela<Etiqueta>("knowledge_tags", "name");
  const { itens: ligacoes, carregando: c3 } = useTabela<NotaEtiqueta>("knowledge_note_tags");
  const { itens: projetos } = useTabela<Projeto>("projects", "title");
  const { itens: disciplinas } = useTabela<Disciplina>("academic_subjects", "name");
  const [f, setF] = useState(lembrado);
  const alvo = rota.match(/^\/conhecimento\/n\/([\w-]+)$/)?.[1];
  const [aberta, setAberta] = useState<string | null>(alvo ?? null); // id da nota ou "nova"
  useEffect(() => setAberta(alvo ?? null), [alvo]);
  const [falha, setFalha] = useState<string | null>(null);
  const ver = (m: Partial<FiltroNotas>) => { lembrado = { ...f, ...m }; setF(lembrado); };
  useEffect(() => { if (rota === "/conhecimento/entrada") ver({ ...SEM_FILTRO, ver: "entrada" }); }, [rota]);

  const hoje = hojeISO(), pronto = !carregando && !c2 && !c3;
  const nota = notas.find((n) => n.id === aberta);
  const fechar = () => { setAberta(null); if (alvo) location.hash = "#/conhecimento"; };
  const lista = filtrarNotas(notas, f, ligacoes);
  const usadas = etiquetas.filter((e) => ligacoes.some((l) => l.tag_id === e.id));
  const nEntrada = caixaDeEntrada(notas, ligacoes).length;
  const nomeDe = (l: { id: string; title?: string; name?: string }[], id: string | null) => { const x = l.find((y) => y.id === id); return x?.title ?? x?.name; };
  const filtrado = f.etiqueta || f.projeto || f.disciplina || f.texto;

  return (
    <div className="space-y-5">
      <h1 className="titulo">Notas</h1>
      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => setAberta("nova")}><Plus size={18} />Nota</Botao>
        <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-borda bg-cartao px-3 focus-within:border-destaque sm:max-w-sm">
          <Search size={17} className="shrink-0 text-suave" /><input type="search" aria-label="Filtrar notas por texto" placeholder="Filtrar por texto" value={f.texto} onChange={(e) => ver({ texto: e.target.value })} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-suave" />
        </label>
      </div>
      <div role="tablist" aria-label="Mostrar" className="flex gap-2 max-sm:-mx-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:py-1">
        {VER.map(([v, nome]) => (
          <button key={v} role="tab" aria-selected={f.ver === v} onClick={() => ver({ ver: v })}
                  className={`min-h-10 shrink-0 rounded-full border px-4 text-sm ${f.ver === v ? "border-destaque bg-destaque font-semibold text-sobre" : "border-borda text-suave hover:text-texto"}`}>{nome}{v === "entrada" && nEntrada > 0 && ` (${nEntrada})`}</button>
        ))}
      </div>
      {(usadas.length > 0 || projetos.length > 0 || disciplinas.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 max-sm:-mx-5 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-5 max-sm:py-1">
          {usadas.length > 0 && <Escolha rotulo="Etiqueta" valor={f.etiqueta} aoMudar={(x) => ver({ etiqueta: x })}><option value="">Todas</option>{usadas.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Escolha>}
          {projetos.length > 0 && <Escolha rotulo="Projeto" valor={f.projeto} aoMudar={(x) => ver({ projeto: x })}><option value="">Todos</option>{projetos.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</Escolha>}
          {disciplinas.length > 0 && <Escolha rotulo="Disciplina" valor={f.disciplina} aoMudar={(x) => ver({ disciplina: x })}><option value="">Todas</option>{disciplinas.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Escolha>}
          {filtrado && <button onClick={() => ver({ ...SEM_FILTRO, ver: f.ver })} className="min-h-11 shrink-0 px-2 text-sm font-semibold text-destaque hover:underline">Limpar filtros</button>}
        </div>
      )}
      {(erro || falha) && <Aviso>{erro ?? falha}</Aviso>}
      {f.ver === "entrada" && nEntrada > 0 && <p className="text-[15px] text-suave">O que ainda não tem projeto, disciplina nem etiqueta. Abra a nota e escolha um deles para tirá-la daqui.</p>}
      {!pronto ? <p className="text-suave" role="status">Carregando…</p>
        : lista.length === 0 ? <Vazio>{!notas.length ? "Nenhuma nota ainda. Crie a primeira aqui ou use “Ideia” na captura rápida." : f.ver === "entrada" && !filtrado ? "Caixa de entrada vazia: tudo organizado." : "Nenhuma nota com esses filtros."}</Vazio> : (
          <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
            {lista.map((n) => {
              const onde = [nomeDe(projetos, n.project_id), nomeDe(disciplinas, n.subject_id)].filter(Boolean);
              const tags = ligacoes.filter((l) => l.note_id === n.id).map((l) => nomeDe(etiquetas, l.tag_id)).filter(Boolean);
              return (
                <li key={n.id} className="flex items-start pr-2">
                  <button onClick={() => setAberta(n.id)} className="min-w-0 flex-1 text-left px-4 py-3.5 hover:bg-lateral/60 sm:px-5">
                    <span className="flex items-baseline justify-between gap-4"><span className="min-w-0 font-semibold">{n.title}</span><span className="shrink-0 text-sm text-suave">{dataCurta(hojeISO(new Date(n.created_at)), hoje)}</span></span>
                    {(n.body || n.url) && <span className="mt-0.5 line-clamp-2 break-words text-[15px] text-suave">{n.body ?? n.url}</span>}
                    {onde.length + tags.length > 0 && <span className="mt-1.5 flex flex-wrap gap-1.5 text-[13px]">
                      {onde.map((o) => <span key={o} className="rounded-full px-2.5 py-0.5 text-suave ring-1 ring-inset ring-borda">{o}</span>)}
                      {tags.map((t) => <span key={t} className="rounded-full bg-rose px-2.5 py-0.5 text-sobre-rose">{t}</span>)}</span>}
                  </button>
                  <span className="pt-1"><Favorito ligado={n.favorite} nome={n.title} aoMudar={() => atualizar("knowledge_notes", n.id, { favorite: !n.favorite }).catch((e) => setFalha(e.message))} /></span>
                </li>
              );
            })}
          </ul>
        )}
      {pronto && (nota || aberta === "nova") && <JanelaNota key={aberta} nota={nota} aoFechar={fechar} />}
      {pronto && alvo && !nota && <Aviso tipo="info">Esta nota não existe mais.</Aviso>}
    </div>
  );
}
