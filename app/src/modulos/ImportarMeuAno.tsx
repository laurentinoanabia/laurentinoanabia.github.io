import { useState } from "react";
import { Archive, CheckCircle2, FileUp } from "lucide-react";
import { atualizar, criar, listar, TabelaAusente } from "../lib/dados";
import { lerBackup, planejar, resumo, executar, type BackupMeuAno, type Existentes, type Plano } from "../lib/meuano";
import { useSessao } from "../lib/sessao";
import { supabase } from "../lib/supabase";
import { Aviso, Botao, Cartao } from "../componentes/ui";
import { Texto } from "../componentes/campos";

type Analise =
  | { tipo: "meuano"; texto: string; dados: BackupMeuAno; plano: Plano }
  | { tipo: "treino"; texto: string };

async function lerExistentes(): Promise<Existentes> {
  const [disciplinas, avaliacoes, eventos, habitos, registros, notas, empresas, notasEmpresa, metas, lancamentos, limites, leituras] = await Promise.all([
    listar<Existentes["disciplinas"][number]>("academic_subjects"), listar<Existentes["avaliacoes"][number]>("academic_assessments"),
    listar<Existentes["eventos"][number]>("events"), listar<Existentes["habitos"][number]>("habits"),
    listar<Existentes["registros"][number]>("habit_logs"), listar<Existentes["notas"][number]>("knowledge_notes"),
    listar<Existentes["empresas"][number]>("companies"), listar<Existentes["notasEmpresa"][number]>("investment_notes"),
    listar<Existentes["metas"][number]>("goals"),
    listar<Existentes["lancamentos"][number]>("transactions"), listar<Existentes["limites"][number]>("budgets"),
    listar<{ title: string }>("readings").catch((e) => { if (e instanceof TabelaAusente) return null; throw e; }),
  ]);
  return { disciplinas, avaliacoes, eventos, habitos, registros, notas, empresas, notasEmpresa, metas, lancamentos, limites, leituras };
}

/** Guarda o backup inteiro, como veio, no arquivo privado (bucket "anexos", pasta da dona). */
async function arquivar(texto: string, userId: string, nome: string): Promise<string> {
  const caminho = `${userId}/importacoes/${nome}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  const blob = new Blob([texto], { type: "application/json" });
  const { error } = await supabase!.storage.from("anexos").upload(caminho, blob, { contentType: "application/json", upsert: false });
  if (error) throw new Error(`Não consegui guardar o backup no arquivo privado: ${error.message}`);
  await criar("attachments", { entity: "importacao", entity_id: crypto.randomUUID(), storage_path: caminho,
                               file_name: caminho.split("/").pop(), mime_type: "application/json", size_bytes: blob.size });
  return caminho;
}

export function ImportarMeuAno() {
  const { sessao } = useSessao();
  const [texto, setTexto] = useState("");
  const [analise, setAnalise] = useState<Analise | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [andamento, setAndamento] = useState<string | null>(null);
  const [feito, setFeito] = useState<string[] | null>(null);
  const podeGravar = !!sessao || __PREVIA__;

  async function analisar(t: string) {
    setErro(null); setFeito(null); setAnalise(null);
    try {
      const b = lerBackup(t);
      if (b.tipo === "treino") { setAnalise({ tipo: "treino", texto: t }); return; }
      setAnalise({ tipo: "meuano", texto: t, dados: b.dados, plano: planejar(b.dados, await lerExistentes()) });
    } catch (e) { setErro((e as Error).message); }
  }

  async function importar() {
    if (!analise) return;
    setErro(null); setAndamento("Guardando o backup no arquivo privado…");
    const log: string[] = [];
    try {
      if (supabase && sessao) log.push(`Backup guardado no arquivo privado: ${await arquivar(analise.texto, sessao.user.id, analise.tipo === "treino" ? "meutreino" : "meuano")}`);
      else if (__PREVIA__) log.push("Nesta prévia sem banco o backup não é guardado.");
      else throw new Error("Sem conexão com o banco.");
      if (analise.tipo === "meuano") {
        await executar(analise.plano, { criar, atualizar }, setAndamento);
        const r = resumo(analise.plano);
        log.push(`${r.disciplinas} disciplinas novas e ${r.disciplinasCompletadas} completadas, ${r.avaliacoes} avaliações, ${r.materiais} materiais e anotações.`,
                 `${r.eventos} compromissos na agenda.`, `${r.habitos} hábitos novos e ${r.registrosHabito} dias marcados.`,
                 `${r.notasSala} notícias da Sala de Ações como anotações.`, `${r.metas} metas e objetivos.`, `${r.lancamentos} lançamentos e ${r.limites} limites de gasto.`, `${r.leituras} livros.`);
        // Atualiza o plano: rodar de novo agora não deve criar nada.
        setAnalise({ ...analise, plano: planejar(analise.dados, await lerExistentes()) });
      }
      setFeito(log);
    } catch (e) {
      setErro(`${(e as Error).message} O que já foi gravado fica; pode importar de novo que nada se repete.`);
    } finally { setAndamento(null); }
  }

  const r = analise?.tipo === "meuano" ? resumo(analise.plano) : null;
  const nada = r && Object.values(r).every((v) => v === 0);

  return (
    <Cartao titulo="Importar do Meu Ano 2027" descricao="Traz seus dados do app antigo direto deste aparelho para o seu banco. Nada passa pelo site nem pelo GitHub.">
      <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-suave">
        <li>No Meu Ano: Configurações › <b>Exportar backup</b> (se não baixar, ele mostra o texto para copiar).</li>
        <li>Aqui: escolha o arquivo ou cole o texto, e toque em <b>Conferir</b>.</li>
        <li>Veja o que vai entrar e toque em <b>Importar</b>. Pode repetir depois: nada se duplica.</li>
      </ol>
      <div className="space-y-3">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-borda bg-cartao px-4 text-sm font-medium hover:bg-lateral">
          <FileUp size={17} />Escolher arquivo
          <input type="file" accept="application/json,.json,.txt" className="sr-only"
                 onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const t = await f.text(); setTexto(t); await analisar(t); } e.target.value = ""; }} />
        </label>
        <Texto rotulo="Ou cole o texto do backup" value={texto} onChange={(e) => { setTexto(e.target.value); setAnalise(null); setFeito(null); }}
               placeholder='{"versao":1, …}' spellCheck={false} />
        <Botao variante="secundario" disabled={!texto.trim() || !!andamento} onClick={() => analisar(texto)}>Conferir</Botao>
      </div>

      {erro && <div className="mt-4"><Aviso>{erro}</Aviso></div>}

      {analise?.tipo === "treino" && (
        <div className="mt-5 rounded-lg border border-borda p-4 text-sm">
          <p>Este é um backup do <b>Meu Treino</b>. O módulo de treino ainda não existe aqui, então ele será só <b>guardado no arquivo privado</b>, inteiro, para entrar quando o módulo ficar pronto.</p>
          <Botao className="mt-3" onClick={importar} disabled={!podeGravar || !!andamento}><Archive size={17} />Guardar no arquivo</Botao>
        </div>
      )}

      {r && analise?.tipo === "meuano" && (
        <div className="mt-5 space-y-4 rounded-lg border border-borda p-4">
          <div>
            <h3 className="text-sm font-semibold">Vai entrar agora</h3>
            {nada ? <p className="mt-1 text-sm text-suave">Nada novo: tudo deste backup já está aqui.</p> : (
              <ul className="mt-1 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                <li>Disciplinas novas: <b>{r.disciplinas}</b>{r.disciplinasCompletadas > 0 && <> (e {r.disciplinasCompletadas} já existentes completadas)</>}</li>
                <li>Avaliações: <b>{r.avaliacoes}</b></li>
                <li>Materiais e anotações de disciplina: <b>{r.materiais}</b></li>
                <li>Compromissos da agenda: <b>{r.eventos}</b></li>
                <li>Hábitos novos: <b>{r.habitos}</b>, dias marcados: <b>{r.registrosHabito}</b></li>
                <li>Metas e objetivos do trimestre: <b>{r.metas}</b></li>
                <li>Lançamentos: <b>{r.lancamentos}</b>, limites por categoria: <b>{r.limites}</b></li>
                <li>Livros: <b>{r.leituras}</b></li>
                <li>Notícias da Sala de Ações: <b>{r.notasSala}</b></li>
              </ul>
            )}
            {analise.plano.jaExistiam > 0 && <p className="mt-1 text-xs text-suave">{analise.plano.jaExistiam} itens já estavam aqui e não serão repetidos.</p>}
          </div>
          {analise.plano.soArquivo.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">Fica guardado no arquivo privado, até o módulo existir</h3>
              <p className="mt-1 text-sm text-suave">{analise.plano.soArquivo.map((s) => `${s.secao} (${s.itens})`).join(" · ")}</p>
            </div>
          )}
          {!nada && <Botao onClick={importar} disabled={!podeGravar || !!andamento}>{andamento ?? "Importar"}</Botao>}
        </div>
      )}

      {feito && (
        <div className="mt-4 rounded-lg bg-ok/10 p-4 text-sm text-ok" role="status">
          <p className="flex items-center gap-2 font-medium"><CheckCircle2 size={17} />Importação concluída.</p>
          <ul className="mt-1 list-disc pl-5">{feito.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      )}
    </Cartao>
  );
}
