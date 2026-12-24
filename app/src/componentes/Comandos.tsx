import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { useTabela } from "../lib/dados";
import { buscar, type Resultado } from "../lib/busca";
import { href } from "../lib/rotas";
import type { Avaliacao, Disciplina, Evento, Habito, Certificado, Curso, Lancamento, Leitura, Meta, Oportunidade, Nota, Projeto, Tarefa } from "../lib/tipos";
import { diaLocal } from "../modulos/planejamento/calendario-logica";
import { useSala } from "../modulos/sala/sala-logica";
import { useCamada } from "../lib/foco";
import { FormCaptura } from "./FormCaptura";
import { Aviso, Botao } from "./ui";

/** Caixa central (no celular, folha que sobe do rodapé ou fica no topo na busca). Fecha com Esc ou tocando fora. */
export function Caixa({ rotulo, aoFechar, embaixo = false, children }:
  { rotulo: string; aoFechar: () => void; embaixo?: boolean; children: ReactNode }) {
  const ref = useCamada<HTMLDivElement>(aoFechar);
  return (
    <div className={`fixed inset-0 z-50 flex justify-center ${embaixo ? "items-end sm:items-start sm:p-3 sm:pt-[10vh]" : "items-start p-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-[10vh]"}`}
         role="dialog" aria-modal="true" aria-label={rotulo}>
      <button aria-label="Fechar" tabIndex={-1} className="absolute inset-0 bg-[rgb(40_20_30/0.45)]" onClick={aoFechar} />
      <div ref={ref} className={`surgir relative max-h-[88dvh] w-full max-w-xl overflow-y-auto border border-borda bg-cartao ${embaixo ? "rounded-t-2xl pb-[env(safe-area-inset-bottom)] sm:rounded-xl" : "rounded-xl"}`}>{children}</div>
    </div>
  );
}

/** Captura rápida: anota sem sair da tela atual. */
export function Captura({ aoFechar }: { aoFechar: () => void }) {
  return (
    <Caixa rotulo="Captura rápida" aoFechar={aoFechar}>
      <div className="space-y-4 p-5">
        <h2 className="secao">Captura rápida</h2>
        <FormCaptura focar aoSalvar={aoFechar} />
        <Botao type="button" variante="secundario" onClick={aoFechar}>Fechar</Botao>
      </div>
    </Caixa>
  );
}

/* ---------- Busca global ---------- */

export function Busca({ aoFechar }: { aoFechar: () => void }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const lista = useRef<HTMLUListElement>(null);
  const tarefas = useTabela<Tarefa>("tasks");
  const eventos = useTabela<Evento>("events", "starts_at");
  const habitos = useTabela<Habito>("habits");
  const disciplinas = useTabela<Disciplina>("academic_subjects", "name");
  const avaliacoes = useTabela<Avaliacao>("academic_assessments", "date");
  const notas = useTabela<Nota>("knowledge_notes");
  const projetos = useTabela<Projeto>("projects");
  const metas = useTabela<Meta>("goals");
  const lancamentos = useTabela<Lancamento>("transactions", "date");
  const oportunidades = useTabela<Oportunidade>("opportunities"), cursos = useTabela<Curso>("courses");
  const certificados = useTabela<Certificado>("certificates"), leituras = useTabela<Leitura>("readings");
  const { dados: sala } = useSala();
  const erro = [tarefas, eventos, habitos, disciplinas, avaliacoes, notas, projetos, metas, lancamentos, oportunidades, cursos, certificados, leituras].find((t) => t.erro)?.erro;

  const res: Resultado[] = useMemo(() => buscar(q, {
    tarefas: tarefas.itens, eventos: eventos.itens, habitos: habitos.itens, disciplinas: disciplinas.itens,
    avaliacoes: avaliacoes.itens, notas: notas.itens, projetos: projetos.itens, metas: metas.itens, lancamentos: lancamentos.itens, oportunidades: oportunidades.itens,
    cursos: cursos.itens, certificados: certificados.itens, leituras: leituras.itens, diaDe: diaLocal, sala: sala ?? undefined,
  }), [q, tarefas.itens, eventos.itens, habitos.itens, disciplinas.itens, avaliacoes.itens, notas.itens, projetos.itens, metas.itens, lancamentos.itens, oportunidades.itens, cursos.itens, certificados.itens, leituras.itens, sala]);
  useEffect(() => setSel(0), [q]);
  useEffect(() => { lista.current?.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" }); }, [sel]);

  function ir(r: Resultado) { location.hash = href(r.rota); aoFechar(); }

  return (
    <Caixa rotulo="Buscar" aoFechar={aoFechar}>
      <label className="flex items-center gap-3 border-b border-borda px-4">
        <Search size={18} className="shrink-0 text-suave" />
        <input autoFocus aria-label="Buscar em tudo" placeholder="Buscar tarefas, projetos, notas, disciplinas…" value={q}
               onChange={(e) => setQ(e.target.value)}
               onKeyDown={(e) => {
                 if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, res.length - 1)); }
                 if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
                 if (e.key === "Enter" && res[sel]) ir(res[sel]);
               }}
               className="min-h-14 flex-1 bg-transparent text-base outline-none placeholder:text-suave" style={{ outline: "none" }} />
      </label>
      <div className="max-h-[60vh] overflow-y-auto">
        {erro && <p className="px-4 py-3"><Aviso>{erro}</Aviso></p>}
        {!q.trim() ? <p className="px-4 py-6 text-sm text-suave">Procura no que já está salvo: tarefas, projetos, metas, notas, lançamentos, processos seletivos, cursos, leituras, eventos, hábitos, disciplinas, avaliações, materiais e a Sala de Ações.</p>
          : res.length === 0 ? <p className="px-4 py-6 text-sm text-suave">Nada encontrado para “{q.trim()}”.</p>
          : (
            <ul ref={lista} className="p-2">
              {res.map((r, i) => (
                <li key={r.tipo + r.id}>
                  {(i === 0 || res[i - 1].tipo !== r.tipo) && <p className="px-3 pb-1 pt-3 text-xs font-semibold text-suave">{r.tipo}</p>}
                  <a data-i={i} href={href(r.rota)} onClick={(e) => { e.preventDefault(); ir(r); }} onMouseMove={() => setSel(i)}
                     className={`flex min-h-11 flex-col justify-center rounded-lg px-3 py-1.5 ${i === sel ? "bg-destaque/10" : ""}`}>
                    <span className="truncate text-[15px]">{r.titulo}</span>
                    {r.detalhe && <span className="truncate text-xs text-suave">{r.detalhe}</span>}
                  </a>
                </li>
              ))}
            </ul>
          )}
      </div>
    </Caixa>
  );
}

/** Atalhos: ⌘K / Ctrl+K abre a busca. */
export function useAtalhos(abrirBusca: () => void) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); abrirBusca(); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [abrirBusca]);
}

