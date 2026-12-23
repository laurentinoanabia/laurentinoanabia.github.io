import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { apagar, atualizar, criar, criarVarias } from "../../lib/dados";
import { lerValor, paraCampo, reais, somar } from "../../lib/dinheiro";
import { apagarComVolta } from "../../lib/lixeira";
import type { Lancamento, Limite, TipoLancamento } from "../../lib/tipos";
import { recado } from "../../componentes/Recado";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { Painel, Selecao, Texto } from "../../componentes/campos";
import { categoriaIgual, categorias, diferencaLimites, limitesAnteriores, parcelar, SEM_CATEGORIA, somarMesData, TODO_MES } from "./financas-logica";

const NOVA = "\u0000nova";

export function FormLancamento({ lancamento: l, dataInicial, todos, limites, aoFechar }:
  { lancamento?: Lancamento; dataInicial: string; todos: Lancamento[]; limites: Limite[]; aoFechar: (mes?: string) => void }) {
  const [f, setF] = useState({ kind: l?.kind ?? "despesa" as TipoLancamento, valor: l ? paraCampo(l.amount) : "", description: l?.description ?? "", date: l?.date ?? dataInicial,
    category: l?.category ?? "", nova: "", fixo: !!l?.recurrence, vezes: "1", notes: l?.notes ?? "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const lista = categorias(todos, f.kind, limites), vezes = l || f.fixo || f.kind === "receita" ? 1 : Number(f.vezes), valor = lerValor(f.valor);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!valor) { setMsg("Informe um valor maior que zero, como 45,90."); return; }
    if (!f.description.trim()) { setMsg("Escreva uma descrição."); return; }
    if (!f.date) { setMsg("Escolha a data."); return; }
    if (!Number.isInteger(vezes) || vezes < 1 || vezes > 60) { setMsg("O número de parcelas vai de 1 a 60."); return; }
    const category = f.category === NOVA ? categoriaIgual(f.nova, lista) || null : f.category || null;
    if (category === SEM_CATEGORIA) { setMsg("Escolha outro nome para a categoria."); return; }
    const campos = { kind: f.kind, amount: valor, description: f.description.trim(), date: f.date, category, recurrence: f.fixo ? l?.recurrence ?? TODO_MES : null, notes: f.notes.trim() || null };
    setOcupado(true); setMsg(null);
    try {
      if (l) await atualizar("transactions", l.id, campos);
      else {
        const linhas = parcelar(campos, vezes).map((x) => ({ id: crypto.randomUUID() as string, ...x }));
        await criarVarias("transactions", linhas);
        recado(vezes > 1 ? `${vezes} parcelas lançadas` : "Lançamento salvo", async () => { for (const x of linhas) await apagar("transactions", x.id); });
      }
      aoFechar(f.date.slice(0, 7));
    } catch (er) { setMsg((er as Error).message); setOcupado(false); }
  }

  return (
    <Painel titulo={l ? "Editar lançamento" : "Novo lançamento"} aoFechar={() => aoFechar()}>
      <form onSubmit={salvar} className="space-y-4">
        <div role="radiogroup" aria-label="Tipo" className="grid grid-cols-2 gap-2">
          {(["despesa", "receita"] as const).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={f.kind === k} onClick={() => setF({ ...f, kind: k, category: k === f.kind ? f.category : "" })}
                    className={`min-h-11 rounded-lg border ${f.kind === k ? "border-destaque bg-destaque font-semibold text-sobre" : "border-borda text-suave"}`}>{k === "despesa" ? "Despesa" : "Receita"}</button>
          ))}
        </div>
        <Campo rotulo={vezes > 1 ? "Valor de cada parcela (R$)" : "Valor (R$)"} required inputMode="decimal" autoComplete="off" placeholder="0,00" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} />
        <Campo rotulo="Descrição" required value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Data" type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          <Selecao rotulo="Categoria" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            <option value="">{SEM_CATEGORIA}</option>{lista.map((c) => <option key={c} value={c}>{c}</option>)}<option value={NOVA}>Nova categoria…</option>
          </Selecao>
        </div>
        {f.category === NOVA && <Campo rotulo="Nome da categoria" autoFocus value={f.nova} onChange={(e) => setF({ ...f, nova: e.target.value })} />}
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5 accent-[var(--color-destaque)]" checked={f.fixo} onChange={(e) => setF({ ...f, fixo: e.target.checked })} />Repete todo mês</label>
        {f.fixo && <p className="text-sm text-suave">Nos próximos meses ele aparece como sugestão, e só é lançado quando você confirmar. Para parar, desmarque no último.</p>}
        {!l && !f.fixo && f.kind === "despesa" && <Campo rotulo="Parcelas" type="number" inputMode="numeric" min={1} max={60} value={f.vezes} onChange={(e) => setF({ ...f, vezes: e.target.value })} />}
        {vezes > 1 && vezes <= 60 && valor && f.date && <p className="text-sm text-suave">Total de {reais(somar([valor * vezes]))}, com a última em {somarMesData(f.date, vezes - 1).split("-").reverse().join("/")}.</p>}
        <Texto rotulo="Observação (opcional)" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        {msg && <Aviso>{msg}</Aviso>}
        <div className="flex flex-wrap gap-3">
          <Botao type="submit" disabled={ocupado}>Salvar</Botao>
          {l && <Botao type="button" variante="perigo" onClick={() => apagarComVolta("transactions", l.id, "Lançamento apagado").then(() => aoFechar(), (er) => setMsg(er.message))}><Trash2 size={16} />Apagar</Botao>}
        </div>
      </form>
    </Painel>
  );
}

export function FormLimites({ mes, nomeMes, todos, limites, aoFechar }: { mes: string; nomeMes: (m: string) => string; todos: Lancamento[]; limites: Limite[]; aoFechar: () => void }) {
  const lista = categorias(todos, "despesa", limites), anterior = limitesAnteriores(limites, mes);
  const campos = (ls: Limite[]) => Object.fromEntries(ls.map((l) => [l.category, paraCampo(l.amount)]));
  const [f, setF] = useState<Record<string, string>>(() => campos(limites.filter((l) => l.month.startsWith(mes))));
  const [msg, setMsg] = useState<string | null>(null);
  const total = somar(Object.values(f).map((v) => lerValor(v) ?? 0));

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const novos: Record<string, number | null> = {};
    for (const c of lista) {
      const s = (f[c] ?? "").trim(), v = s ? lerValor(s) : null;
      if (s && v === null) { setMsg(`Não entendi o valor de ${c}. Use, por exemplo, 400,00.`); return; }
      novos[c] = v;
    }
    const d = diferencaLimites(novos, limites, mes);
    try {
      for (const x of d.criar) await criar("budgets", x);
      for (const x of d.mudar) await atualizar("budgets", x.id, { amount: x.amount });
      for (const id of d.apagar) await apagar("budgets", id);
      aoFechar();
    } catch (er) { setMsg((er as Error).message); }
  }

  return (
    <Painel titulo={`Limites de ${nomeMes(mes)}`} aoFechar={aoFechar}>
      <form onSubmit={salvar} className="space-y-4">
        <p className="text-[15px] text-suave">Quanto você quer gastar, no máximo, em cada categoria neste mês. Em branco: sem limite.</p>
        {anterior && <Botao type="button" variante="secundario" onClick={() => setF({ ...f, ...campos(anterior.limites) })}>Usar os de {nomeMes(anterior.mes)}</Botao>}
        <ul className="divide-y divide-borda">
          {lista.map((c) => (
            <li key={c}><label className="flex min-h-14 items-center justify-between gap-4"><span className="min-w-0 truncate">{c}</span>
              <input inputMode="decimal" autoComplete="off" placeholder="sem limite" value={f[c] ?? ""} onChange={(e) => setF({ ...f, [c]: e.target.value })}
                     className="min-h-11 w-36 shrink-0 rounded-lg border border-borda bg-fundo px-3 text-right tabular-nums outline-none focus:border-destaque" /></label></li>
          ))}
        </ul>
        <p className="flex justify-between font-semibold tabular-nums"><span>Total</span><span>{reais(total)}</span></p>
        {msg && <Aviso>{msg}</Aviso>}
        <Botao type="submit">Salvar</Botao>
      </form>
    </Painel>
  );
}
