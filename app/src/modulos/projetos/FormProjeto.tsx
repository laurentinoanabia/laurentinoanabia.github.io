import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { atualizar, criar } from "../../lib/dados";
import { hojeISO } from "../../lib/datas";
import { apagarComVolta } from "../../lib/lixeira";
import { CATEGORIA_PROJETO, STATUS_PROJETO, type CategoriaProjeto, type Projeto, type StatusProjeto } from "../../lib/tipos";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { Painel, Selecao, Texto } from "../../componentes/campos";

export function FormProjeto({ projeto: p, aoFechar }: { projeto?: Projeto; aoFechar: (r?: { criado?: string; apagado?: boolean }) => void }) {
  const [f, setF] = useState({ title: p?.title ?? "", summary: p?.summary ?? "", category: p?.category ?? "academicos" as CategoriaProjeto,
    status: p?.status ?? "em_andamento" as StatusProjeto, started_on: p ? p.started_on ?? "" : hojeISO(), ended_on: p?.ended_on ?? "", url: p?.url ?? "" });
  const [msg, setMsg] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const url = f.url.trim();
    if (!f.title.trim()) { setMsg("O projeto precisa de um nome."); return; }
    if (url && !/^https?:\/\//.test(url)) { setMsg("O link precisa começar com http:// ou https://"); return; }
    if (f.started_on && f.ended_on && f.ended_on < f.started_on) { setMsg("O fim não pode ser antes do início."); return; }
    const campos = { ...f, title: f.title.trim(), summary: f.summary.trim() || null, started_on: f.started_on || null, ended_on: f.ended_on || null, url: url || null };
    try {
      if (p) { await atualizar("projects", p.id, campos); aoFechar(); }
      else aoFechar({ criado: (await criar<Projeto>("projects", campos)).id });
    } catch (er) { setMsg((er as Error).message); }
  }

  return (
    <Painel titulo={p ? "Editar projeto" : "Novo projeto"} aoFechar={() => aoFechar()}>
      <form onSubmit={salvar} className="space-y-4">
        <Campo rotulo="Nome" required value={f.title} onChange={set("title")} />
        <Texto rotulo="Objetivo" placeholder="O que precisa estar pronto no fim?" value={f.summary} onChange={set("summary")} />
        <div className="grid grid-cols-2 gap-3">
          <Selecao rotulo="Área" value={f.category} onChange={set("category")}>{Object.entries(CATEGORIA_PROJETO).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Selecao>
          <Selecao rotulo="Situação" value={f.status} onChange={set("status")}>{Object.entries(STATUS_PROJETO).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Selecao>
          <Campo rotulo="Início" type="date" value={f.started_on} onChange={set("started_on")} />
          <Campo rotulo="Prazo ou fim" type="date" value={f.ended_on} onChange={set("ended_on")} />
        </div>
        <Campo rotulo="Link (opcional)" placeholder="https://" inputMode="url" value={f.url} onChange={set("url")} />
        {msg && <Aviso>{msg}</Aviso>}
        <div className="flex flex-wrap gap-3">
          <Botao type="submit">Salvar</Botao>
          {p && <Botao type="button" variante="perigo" onClick={() => apagarComVolta("projects", p.id, "Projeto apagado").then(() => aoFechar({ apagado: true }), (er) => setMsg(er.message))}>
            <Trash2 size={16} />Apagar</Botao>}
        </div>
        {p && <Aviso tipo="info">Apagar o projeto não apaga as tarefas nem as notas dele: elas só ficam sem projeto.</Aviso>}
      </form>
    </Painel>
  );
}
