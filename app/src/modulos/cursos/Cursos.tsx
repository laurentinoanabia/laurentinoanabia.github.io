import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Check, ExternalLink, Paperclip, Plus, Trash2 } from "lucide-react";
import { ACEITA, enviarArquivo, linkArquivo, removerArquivo } from "../../lib/arquivos";
import { atualizar, criar, useTabela } from "../../lib/dados";
import { dataCurta, hojeISO } from "../../lib/datas";
import { apagarComVolta } from "../../lib/lixeira";
import { STATUS_CURSO, STATUS_LEITURA, TIPO_LEITURA, type Anexo, type Certificado, type Curso, type Leitura, type StatusCurso, type StatusLeitura, type TipoLeitura } from "../../lib/tipos";
import { FaltaInstalar, MIGRACAO_CARREIRA } from "../../componentes/FaltaInstalar";
import { Progresso } from "../../componentes/Progresso";
import { recado } from "../../componentes/Recado";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { Abas, Painel, Selecao, Texto, Vazio } from "../../componentes/campos";
import { escreverHoras, horas, lerInteiro, parte, validade } from "./cursos-logica";

const n = (s: string) => s.trim() || null;
const linkRuim = (u: string) => (u.trim() && !/^https?:\/\//.test(u.trim()) ? "O link precisa começar com http:// ou https://" : null);
/** Horas com vírgula ou ponto; vazio = null; inválido = undefined. */
const lerHoras = (s: string) => { const t = s.trim().replace(",", "."); return t === "" ? null : /^\d{1,5}(\.\d{1,2})?$/.test(t) ? Number(t) : undefined; };

function Abrir({ url }: { url?: string | null }) {
  return url ? <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-destaque hover:underline">Abrir link<ExternalLink size={15} /></a> : null;
}
function Rodape({ msg, apagar }: { msg: string | null; apagar?: () => Promise<void> }) {
  return (
    <>
      {msg && <Aviso>{msg}</Aviso>}
      <div className="flex flex-wrap gap-3"><Botao type="submit">Salvar</Botao>
        {apagar && <Botao type="button" variante="perigo" onClick={apagar}><Trash2 size={16} />Apagar</Botao>}</div>
    </>
  );
}

/* ---------- Cursos ---------- */

function FormCurso({ curso: c, aoFechar }: { curso?: Curso; aoFechar: () => void }) {
  const [f, setF] = useState({ title: c?.title ?? "", provider: c?.provider ?? "", status: c?.status ?? "em_andamento" as StatusCurso, feitas: c ? String(c.units_done) : "0", total: c?.units_total ? String(c.units_total) : "",
    horas: c?.workload_hours != null ? String(c.workload_hours).replace(".", ",") : "", started_on: c?.started_on ?? "", finished_on: c?.finished_on ?? "", url: c?.url ?? "", notes: c?.notes ?? "" });
  const [msg, setMsg] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const feitas = lerInteiro(f.feitas), total = lerInteiro(f.total), h = lerHoras(f.horas);
    const erro = !f.title.trim() ? "Escreva o nome do curso." : feitas === undefined || total === undefined || total === 0 ? "Aulas são números inteiros, como 12."
      : total && (feitas ?? 0) > total ? "As aulas feitas passam do total." : h === undefined ? "Não entendi a carga horária. Use, por exemplo, 40." : linkRuim(f.url);
    if (erro) { setMsg(erro); return; }
    const campos = { title: f.title.trim(), provider: n(f.provider), status: f.status, units_done: feitas ?? 0, units_total: total, workload_hours: h, started_on: n(f.started_on), finished_on: n(f.finished_on), url: n(f.url), notes: n(f.notes) };
    try { if (c) await atualizar("courses", c.id, campos); else await criar("courses", campos); aoFechar(); } catch (er) { setMsg((er as Error).message); }
  }
  return (
    <Painel titulo={c ? "Editar curso" : "Novo curso"} aoFechar={aoFechar}>
      <form onSubmit={salvar} className="space-y-4">
        <Campo rotulo="Curso" required value={f.title} onChange={set("title")} />
        <Campo rotulo="Plataforma ou instituição" value={f.provider} onChange={set("provider")} />
        <div className="grid grid-cols-2 gap-3">
          <Selecao rotulo="Situação" value={f.status} onChange={(e) => { const status = e.target.value as StatusCurso; setF({ ...f, status, finished_on: status === "concluido" && !f.finished_on ? hojeISO() : f.finished_on }); }}>
            {Object.entries(STATUS_CURSO).map(([v, x]) => <option key={v} value={v}>{x}</option>)}</Selecao>
          <Campo rotulo="Carga horária (h)" inputMode="decimal" value={f.horas} onChange={set("horas")} />
          <Campo rotulo="Aulas feitas" inputMode="numeric" value={f.feitas} onChange={set("feitas")} />
          <Campo rotulo="Total de aulas" inputMode="numeric" value={f.total} onChange={set("total")} />
          <Campo rotulo="Início" type="date" value={f.started_on} onChange={set("started_on")} />
          <Campo rotulo="Conclusão" type="date" value={f.finished_on} onChange={set("finished_on")} />
        </div>
        <Campo rotulo="Link" placeholder="https://" inputMode="url" value={f.url} onChange={set("url")} /><Abrir url={c?.url} />
        <Texto rotulo="Anotações" value={f.notes} onChange={set("notes")} />
        <Rodape msg={msg} apagar={c && (() => apagarComVolta("courses", c.id, "Curso apagado").then(aoFechar, (er) => setMsg(er.message)))} />
      </form>
    </Painel>
  );
}

function ListaCursos({ cursos, abrir, tentar }: { cursos: Curso[]; abrir: (id: string) => void; tentar: (f: () => Promise<unknown>) => void }) {
  const concluir = (c: Curso) => tentar(async () => {
    const antes = { status: c.status, finished_on: c.finished_on };
    await atualizar("courses", c.id, { status: "concluido", finished_on: c.finished_on ?? hojeISO() });
    recado("Curso concluído", () => atualizar("courses", c.id, antes));
  });
  return (Object.keys(STATUS_CURSO) as StatusCurso[]).map((s) => {
    const l = cursos.filter((c) => c.status === s).sort((a, b) => (b.finished_on ?? "").localeCompare(a.finished_on ?? "") || a.title.localeCompare(b.title, "pt-BR"));
    return l.length > 0 && (
      <section key={s}>
        <h2 className="secao mb-2">{s === "concluido" ? "Concluídos" : s === "abandonado" ? "Abandonados" : STATUS_CURSO[s]}</h2>
        <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
          {l.map((c) => {
            const p = parte(c.units_done, c.units_total);
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 px-4 py-2 sm:px-5">
                <button onClick={() => abrir(c.id)} className="min-h-12 min-w-0 flex-1 basis-56 py-1.5 text-left hover:text-destaque"><span className="block font-semibold">{c.title}</span>
                  <span className="block text-sm text-suave">{[c.provider, c.workload_hours != null && escreverHoras(Number(c.workload_hours)), s === "concluido" && c.finished_on && c.finished_on.split("-").reverse().join("/")].filter(Boolean).join(", ")}</span></button>
                {s === "em_andamento" && <>
                  {p.pct !== null && <div className="min-w-40 flex-1 basis-40 pb-1"><Progresso {...p} unidade="aula" /></div>}
                  {p.pct === 100 || p.pct === null ? <Botao variante="secundario" onClick={() => concluir(c)} aria-label={`Concluir ${c.title}`}><Check size={17} />Concluir</Botao>
                    : <Botao variante="secundario" onClick={() => tentar(() => atualizar("courses", c.id, { units_done: c.units_done + 1 }))} aria-label={`Mais uma aula feita em ${c.title}`}>+1 aula</Botao>}
                </>}
              </li>
            );
          })}
        </ul>
      </section>
    );
  });
}

/* ---------- Certificados ---------- */

function Arquivo({ certificado: c, anexo }: { certificado: Certificado; anexo?: Anexo }) {
  const [link, setLink] = useState<string | null>(null), [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false), [confirmar, setConfirmar] = useState(false);
  useEffect(() => { setLink(null); if (anexo && !__PREVIA__) linkArquivo(anexo).then(setLink, (e) => setMsg(e.message)); }, [anexo?.id]);
  const fazer = async (f: () => Promise<void>) => { setOcupado(true); setMsg(null); try { await f(); } catch (e) { setMsg((e as Error).message); } setOcupado(false); setConfirmar(false); };
  return (
    <section className="mt-8 border-t border-borda pt-6">
      <h3 className="secao">Arquivo</h3>
      {__PREVIA__ ? <p className="mt-1 text-sm text-suave">Nesta prévia sem banco não dá para enviar arquivos.</p> : anexo ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="min-w-0 basis-full truncate">{anexo.file_name}</span>
          {link && <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borda px-4 text-[15px] font-semibold hover:bg-lateral">Abrir<ExternalLink size={15} /></a>}
          <Botao variante="perigo" disabled={ocupado} onClick={() => (confirmar ? fazer(() => removerArquivo(anexo)) : setConfirmar(true))}>{confirmar ? "Remover de vez" : "Remover arquivo"}</Botao>
          {confirmar && <p className="basis-full text-sm text-suave">O arquivo removido não pode ser recuperado.</p>}
        </div>
      ) : (
        <label className={`mt-2 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-borda px-4 text-[15px] font-semibold hover:bg-lateral ${ocupado ? "pointer-events-none opacity-50" : ""}`}>
          <Paperclip size={17} />{ocupado ? "Enviando…" : "Guardar PDF ou foto"}
          <input type="file" accept={ACEITA} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) fazer(() => enviarArquivo("certificates", c.id, f)); }} />
        </label>
      )}
      {msg && <div className="mt-2"><Aviso>{msg}</Aviso></div>}
    </section>
  );
}

function FormCertificado({ certificado: c, cursos, anexo, aoFechar }: { certificado?: Certificado; cursos: Curso[]; anexo?: Anexo; aoFechar: (criado?: string) => void }) {
  const [f, setF] = useState({ title: c?.title ?? "", issuer: c?.issuer ?? "", course_id: c?.course_id ?? "", issued_on: c?.issued_on ?? "", expires_on: c?.expires_on ?? "",
    horas: c?.workload_hours != null ? String(c.workload_hours).replace(".", ",") : "", url: c?.url ?? "", notes: c?.notes ?? "" });
  const [msg, setMsg] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  // Ao escolher o curso, completa só o que ainda está vazio.
  const escolher = (id: string) => { const x = cursos.find((y) => y.id === id); setF({ ...f, course_id: id, title: f.title || (x?.title ?? ""), issuer: f.issuer || (x?.provider ?? ""), horas: f.horas || (x?.workload_hours != null ? String(x.workload_hours).replace(".", ",") : "") }); };
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const h = lerHoras(f.horas);
    const erro = !f.title.trim() ? "Escreva o nome do certificado." : h === undefined ? "Não entendi a carga horária. Use, por exemplo, 40." : f.issued_on && f.expires_on && f.expires_on < f.issued_on ? "A validade não pode terminar antes da emissão." : linkRuim(f.url);
    if (erro) { setMsg(erro); return; }
    const campos = { title: f.title.trim(), issuer: n(f.issuer), course_id: n(f.course_id), issued_on: n(f.issued_on), expires_on: n(f.expires_on), workload_hours: h, url: n(f.url), notes: n(f.notes) };
    try { if (c) { await atualizar("certificates", c.id, campos); aoFechar(); } else aoFechar((await criar<Certificado>("certificates", campos)).id); } catch (er) { setMsg((er as Error).message); }
  }
  return (
    <Painel titulo={c ? "Certificado" : "Novo certificado"} aoFechar={() => aoFechar()}>
      <form onSubmit={salvar} className="space-y-4">
        {cursos.length > 0 && <Selecao rotulo="Curso (opcional)" value={f.course_id} onChange={(e) => escolher(e.target.value)}><option value="">Nenhum</option>{cursos.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</Selecao>}
        <Campo rotulo="Certificado" required value={f.title} onChange={set("title")} />
        <Campo rotulo="Quem emitiu" value={f.issuer} onChange={set("issuer")} />
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Emitido em" type="date" value={f.issued_on} onChange={set("issued_on")} />
          <Campo rotulo="Vale até (se vence)" type="date" value={f.expires_on} onChange={set("expires_on")} />
        </div>
        <Campo rotulo="Carga horária (h)" inputMode="decimal" value={f.horas} onChange={set("horas")} />
        <Campo rotulo="Link de validação" placeholder="https://" inputMode="url" value={f.url} onChange={set("url")} /><Abrir url={c?.url} />
        <Texto rotulo="Anotações" value={f.notes} onChange={set("notes")} />
        <Rodape msg={msg} apagar={c && (async () => {
          if (anexo) { setMsg("Remova o arquivo abaixo antes de apagar o certificado."); return; }
          await apagarComVolta("certificates", c.id, "Certificado apagado").then(() => aoFechar(), (er) => setMsg(er.message));
        })} />
      </form>
      {c ? <Arquivo certificado={c} anexo={anexo} /> : <p className="mt-4 text-sm text-suave">Depois de salvar, você guarda o PDF ou a foto.</p>}
    </Painel>
  );
}

function ListaCertificados({ certificados, anexos, abrir }: { certificados: Certificado[]; anexos: Anexo[]; abrir: (id: string) => void }) {
  const hoje = hojeISO(), h = horas(certificados);
  return (
    <section>
      {h > 0 && <p className="mb-3"><span className="font-serif text-[2.2rem] leading-none">{escreverHoras(h)}</span> <span className="text-sm text-suave">somando a carga horária registrada</span></p>}
      <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
        {[...certificados].sort((a, b) => (b.issued_on ?? "").localeCompare(a.issued_on ?? "")).map((c) => {
          const v = validade(c, hoje);
          return (
            <li key={c.id}><button onClick={() => abrir(c.id)} className="flex min-h-15 w-full items-center gap-4 px-4 py-2.5 text-left hover:bg-lateral/60 sm:px-5">
              <span className="min-w-0 flex-1"><span className="block font-semibold">{c.title}</span>
                <span className="block text-sm text-suave">{[c.issuer, c.workload_hours != null && escreverHoras(Number(c.workload_hours))].filter(Boolean).join(", ")}</span>
                {v && <span className={`block text-sm ${v.alerta ? "font-semibold text-erro" : "text-suave"}`}>{v.texto}</span>}</span>
              {anexos.some((a) => a.entity_id === c.id) && <Paperclip size={17} aria-label="Com arquivo" className="shrink-0 text-contorno" />}
              {c.issued_on && <span className="shrink-0 text-sm text-suave">{c.issued_on.split("-").reverse().join("/")}</span>}</button></li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- Leituras ---------- */

function FormLeitura({ leitura: l, aoFechar }: { leitura?: Leitura; aoFechar: () => void }) {
  const [f, setF] = useState({ title: l?.title ?? "", author: l?.author ?? "", kind: l?.kind ?? "livro" as TipoLeitura, status: l?.status ?? "quero_ler" as StatusLeitura, page: l ? String(l.page) : "0", pages: l?.pages ? String(l.pages) : "",
    finished_on: l?.finished_on ?? "", url: l?.url ?? "", notes: l?.notes ?? "" });
  const [msg, setMsg] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const page = lerInteiro(f.page), pages = lerInteiro(f.pages);
    const erro = !f.title.trim() ? "Escreva o título." : page === undefined || pages === undefined || pages === 0 ? "Páginas são números inteiros, como 120." : pages && (page ?? 0) > pages ? "A página atual passa do total." : linkRuim(f.url);
    if (erro) { setMsg(erro); return; }
    const campos = { title: f.title.trim(), author: n(f.author), kind: f.kind, status: f.status, page: page ?? 0, pages, finished_on: n(f.finished_on), url: n(f.url), notes: n(f.notes) };
    try { if (l) await atualizar("readings", l.id, campos); else await criar("readings", campos); aoFechar(); } catch (er) { setMsg((er as Error).message); }
  }
  return (
    <Painel titulo={l ? "Editar leitura" : "Nova leitura"} aoFechar={aoFechar}>
      <form onSubmit={salvar} className="space-y-4">
        <Campo rotulo="Título" required value={f.title} onChange={set("title")} />
        <Campo rotulo="Autoria" value={f.author} onChange={set("author")} />
        <div className="grid grid-cols-2 gap-3">
          <Selecao rotulo="Tipo" value={f.kind} onChange={set("kind")}>{Object.entries(TIPO_LEITURA).map(([v, x]) => <option key={v} value={v}>{x}</option>)}</Selecao>
          <Selecao rotulo="Situação" value={f.status} onChange={(e) => { const status = e.target.value as StatusLeitura; setF({ ...f, status, finished_on: status === "lido" && !f.finished_on ? hojeISO() : f.finished_on }); }}>
            {Object.entries(STATUS_LEITURA).map(([v, x]) => <option key={v} value={v}>{x}</option>)}</Selecao>
          <Campo rotulo="Página atual" inputMode="numeric" value={f.page} onChange={set("page")} />
          <Campo rotulo="Total de páginas" inputMode="numeric" value={f.pages} onChange={set("pages")} />
        </div>
        <Campo rotulo="Terminei em" type="date" value={f.finished_on} onChange={set("finished_on")} />
        <Campo rotulo="Link" placeholder="https://" inputMode="url" value={f.url} onChange={set("url")} /><Abrir url={l?.url} />
        <Texto rotulo="Anotações" value={f.notes} onChange={set("notes")} />
        <Rodape msg={msg} apagar={l && (() => apagarComVolta("readings", l.id, "Leitura apagada").then(aoFechar, (er) => setMsg(er.message)))} />
      </form>
    </Painel>
  );
}

/** Página atual direto na lista: grava ao sair do campo ou com Enter. */
function PaginaAtual({ l, tentar }: { l: Leitura; tentar: (f: () => Promise<unknown>) => void }) {
  const [v, setV] = useState(String(l.page));
  useEffect(() => setV(String(l.page)), [l.page]);
  const gravar = () => {
    const x = lerInteiro(v);
    if (x == null || (l.pages && x > l.pages)) { setV(String(l.page)); return; }
    if (x !== l.page) tentar(() => atualizar("readings", l.id, { page: x }));
  };
  return <label className="flex items-center gap-2 text-sm text-suave">Página<input inputMode="numeric" aria-label={`Página atual de ${l.title}`} value={v} onFocus={(e) => e.target.select()} onChange={(e) => setV(e.target.value)} onBlur={gravar}
    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className="min-h-11 w-18 rounded-lg border border-borda bg-fundo px-2 text-center text-[15px] text-texto outline-none focus:border-destaque" /></label>;
}

function ListaLeituras({ leituras, abrir, tentar }: { leituras: Leitura[]; abrir: (id: string) => void; tentar: (f: () => Promise<unknown>) => void }) {
  const hoje = hojeISO();
  const terminar = (l: Leitura) => tentar(async () => {
    const antes = { status: l.status, finished_on: l.finished_on, page: l.page };
    await atualizar("readings", l.id, { status: "lido", finished_on: hoje, page: l.pages ?? l.page });
    recado("Leitura terminada", () => atualizar("readings", l.id, antes));
  });
  return (Object.keys(STATUS_LEITURA) as StatusLeitura[]).map((s) => {
    const ls = leituras.filter((l) => l.status === s).sort((a, b) => (b.finished_on ?? "").localeCompare(a.finished_on ?? "") || a.title.localeCompare(b.title, "pt-BR"));
    return ls.length > 0 && (
      <section key={s}>
        <h2 className="secao mb-2">{s === "lido" ? "Lidos" : s === "abandonado" ? "Abandonados" : STATUS_LEITURA[s]}</h2>
        <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
          {ls.map((l) => {
            const p = parte(l.page, l.pages);
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:px-5">
                <button onClick={() => abrir(l.id)} className="min-h-12 min-w-0 flex-1 basis-56 py-1.5 text-left hover:text-destaque"><span className="block font-semibold">{l.title}</span>
                  <span className="block text-sm text-suave">{[l.author, l.kind !== "livro" && TIPO_LEITURA[l.kind], s === "lido" && l.finished_on && `terminado em ${dataCurta(l.finished_on, hoje).toLowerCase()}`].filter(Boolean).join(", ")}</span></button>
                {s === "lendo" && <>{p.pct !== null && <div className="min-w-40 flex-1 basis-40 pb-1"><Progresso {...p} unidade="página" /></div>}
                  <PaginaAtual l={l} tentar={tentar} /><Botao variante="secundario" aria-label={`Terminei ${l.title}`} onClick={() => terminar(l)}><Check size={17} />Terminei</Botao></>}
                {s === "quero_ler" && <Botao variante="secundario" aria-label={`Começar ${l.title}`} onClick={() => tentar(() => atualizar("readings", l.id, { status: "lendo" }))}>Começar</Botao>}
              </li>
            );
          })}
        </ul>
      </section>
    );
  });
}

/* ---------- Página ---------- */

const ABAS = [{ rota: "/leituras", nome: "Cursos" }, { rota: "/leituras/certificados", nome: "Certificados" }, { rota: "/leituras/lista", nome: "Leituras" }];

/* Rotas: as três abas; com um id no fim (/leituras/c/<id> no caso dos cursos), abre o registro. */
export function Cursos({ rota }: { rota: string }) {
  const cursos = useTabela<Curso>("courses"), certificados = useTabela<Certificado>("certificates"), leituras = useTabela<Leitura>("readings");
  const anexos = useTabela<Anexo>("attachments");
  const [, , parteRota, id] = rota.split("/");
  const aba = parteRota === "certificados" ? 1 : parteRota === "lista" ? 2 : 0;
  const [aberto, setAberto] = useState<string | null>(id ?? null);
  useEffect(() => setAberto(id ?? null), [rota]);
  const [falha, setFalha] = useState<string | null>(null);
  const tentar = async (f: () => Promise<unknown>) => { try { setFalha(null); await f(); } catch (e) { setFalha((e as Error).message); } };
  const fechar = (criado?: string) => { setAberto(criado ?? null); if (id) location.hash = `#${ABAS[aba].rota}`; };
  const fonte = [cursos, certificados, leituras][aba];
  const doCert = anexos.itens.filter((a) => a.entity === "certificates");
  const vazio = ["Nenhum curso ainda. Cadastre um e marque cada aula feita.", "Nenhum certificado ainda. Guarde aqui os dados e o PDF de cada um.", "Nenhuma leitura ainda. Comece pelo que você quer ler."][aba];
  const corpo: ReactNode[] = [
    <ListaCursos cursos={cursos.itens} abrir={setAberto} tentar={tentar} />,
    <ListaCertificados certificados={certificados.itens} anexos={doCert} abrir={setAberto} />,
    <ListaLeituras leituras={leituras.itens} abrir={setAberto} tentar={tentar} />];
  const item = fonte.itens.find((x) => x.id === aberto), mostrar = item || aberto === "novo";
  if (fonte.ausente) return <div className="space-y-7"><h1 className="titulo">Cursos e leituras</h1><FaltaInstalar arquivo={MIGRACAO_CARREIRA} /></div>;
  return (
    <div className="space-y-7">
      <h1 className="titulo">Cursos e leituras</h1>
      <Abas abas={ABAS} atual={ABAS[aba].rota} />
      <Botao onClick={() => setAberto("novo")}><Plus size={18} />{["Curso", "Certificado", "Leitura"][aba]}</Botao>
      {(fonte.erro || falha) && <Aviso>{fonte.erro ?? falha}</Aviso>}
      {fonte.carregando ? <p className="text-suave" role="status">Carregando…</p> : fonte.itens.length === 0 ? <Vazio>{vazio}</Vazio> : <div className="space-y-7">{corpo[aba]}</div>}
      {mostrar && aba === 0 && <FormCurso key={aberto} curso={item as Curso | undefined} aoFechar={() => fechar()} />}
      {mostrar && aba === 1 && !cursos.carregando && !anexos.carregando && <FormCertificado key={aberto} certificado={item as Certificado | undefined} cursos={cursos.itens} anexo={doCert.find((a) => a.entity_id === aberto)} aoFechar={fechar} />}
      {mostrar && aba === 2 && <FormLeitura key={aberto} leitura={item as Leitura | undefined} aoFechar={() => fechar()} />}
    </div>
  );
}
