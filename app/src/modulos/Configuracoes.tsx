import { useEffect, useState, type FormEvent } from "react";
import { Download, Monitor, Moon, Sun } from "lucide-react";
import { baixarJson, exportarTudo } from "../lib/exportar";
import { useSessao } from "../lib/sessao";
import { supabase } from "../lib/supabase";
import type { Tema } from "../lib/tema";
import { Aviso, Botao, Campo, Cartao } from "../componentes/ui";
import { EstadoApp } from "./EstadoApp";
import { ImportarMeuAno } from "./ImportarMeuAno";

const TEMAS: { valor: Tema; nome: string; icone: typeof Sun }[] = [
  { valor: "claro", nome: "Claro", icone: Sun },
  { valor: "escuro", nome: "Escuro", icone: Moon },
  { valor: "sistema", nome: "Sistema", icone: Monitor },
];

type Msg = { tipo: "ok" | "erro"; texto: string } | null;
const SEM_BANCO = "Precisa do banco: indisponível nesta prévia local.";

function Perfil() {
  const { sessao, perfil, salvarPerfil } = useSessao();
  const [f, setF] = useState({ display_name: "", course: "", institution: "" });
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => {
    if (perfil) setF({ display_name: perfil.display_name ?? "", course: perfil.course ?? "", institution: perfil.institution ?? "" });
  }, [perfil]);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const vazio = (s: string) => s.trim() || null;
    const erro = await salvarPerfil({ display_name: vazio(f.display_name), course: vazio(f.course), institution: vazio(f.institution) });
    setMsg(erro ? { tipo: "erro", texto: erro } : { tipo: "ok", texto: "Perfil salvo." });
  }
  return (
    <Cartao titulo="Perfil" descricao="Usado na saudação da visão geral. Fica só no seu banco.">
      <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Campo rotulo="Nome" value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} /></div>
        <Campo rotulo="Curso" value={f.course} onChange={(e) => setF({ ...f, course: e.target.value })} />
        <Campo rotulo="Instituição" value={f.institution} onChange={(e) => setF({ ...f, institution: e.target.value })} />
        <div className="flex items-center gap-4 sm:col-span-2">
          <Botao type="submit" disabled={!sessao}>Salvar perfil</Botao>
          {!sessao && <Aviso tipo="info">{SEM_BANCO}</Aviso>}
          {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
        </div>
      </form>
    </Cartao>
  );
}

function Aparencia() {
  const { tema, mudarTema } = useSessao();
  return (
    <Cartao titulo="Aparência" descricao="Salvo neste aparelho e no banco, para valer também no iPad e no computador.">
      <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-3">
        {TEMAS.map((t) => (
          <button key={t.valor} role="radio" aria-checked={tema === t.valor} onClick={() => mudarTema(t.valor)}
                  className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-lg border text-sm transition ${
                    tema === t.valor ? "border-destaque bg-rose font-semibold text-sobre-rose" : "border-borda hover:bg-lateral"}`}>
            <t.icone size={20} />{t.nome}
          </button>
        ))}
      </div>
    </Cartao>
  );
}

function Seguranca() {
  const { sessao, sair } = useSessao();
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  async function trocar(e: FormEvent) {
    e.preventDefault();
    if (senha.length < 12) { setMsg({ tipo: "erro", texto: "Use pelo menos 12 caracteres." }); return; }
    const { error } = await supabase!.auth.updateUser({ password: senha });
    setSenha("");
    setMsg(error ? { tipo: "erro", texto: error.message } : { tipo: "ok", texto: "Senha trocada." });
  }
  return (
    <Cartao titulo="Segurança" descricao="O acesso é protegido no banco: cada registro só pode ser lido pela sua conta.">
      <form onSubmit={trocar} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1"><Campo rotulo="Nova senha" type="password" autoComplete="new-password" value={senha}
                                       onChange={(e) => setSenha(e.target.value)} disabled={!sessao} /></div>
        <Botao type="submit" variante="secundario" disabled={!sessao}>Trocar senha</Botao>
      </form>
      {msg && <div className="mt-2"><Aviso tipo={msg.tipo}>{msg.texto}</Aviso></div>}
      <div className="mt-5 flex flex-wrap gap-3 border-t border-borda pt-5">
        <Botao variante="secundario" onClick={() => sair()} disabled={!sessao}>Sair deste aparelho</Botao>
        <Botao variante="perigo" onClick={() => sair(true)} disabled={!sessao}>Sair de todos os aparelhos</Botao>
      </div>
      {!sessao && <div className="mt-3"><Aviso tipo="info">{SEM_BANCO}</Aviso></div>}
    </Cartao>
  );
}

function Exportar() {
  const { sessao } = useSessao();
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  async function exportar() {
    setOcupado(true); setMsg(null);
    try {
      const dados = await exportarTudo(supabase!);
      const n = Object.values(dados.tabelas).reduce((s, l) => s + l.length, 0);
      baixarJson(dados, `ana-os-${new Date().toISOString().slice(0, 10)}.json`);
      setMsg({ tipo: "ok", texto: `Arquivo gerado com ${n} registros.` });
    } catch (e) {
      setMsg({ tipo: "erro", texto: (e as Error).message });
    } finally { setOcupado(false); }
  }
  return (
    <Cartao titulo="Exportar dados" descricao="O plano gratuito do Supabase não faz backup automático. Baixe uma cópia completa toda semana.">
      <div className="flex flex-wrap items-center gap-4">
        <Botao variante="secundario" onClick={exportar} disabled={!sessao || ocupado}>
          <Download size={17} />{ocupado ? "Exportando…" : "Baixar tudo (JSON)"}
        </Botao>
        {!sessao && <Aviso tipo="info">{SEM_BANCO}</Aviso>}
        {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
      </div>
    </Cartao>
  );
}

function Sobre() {
  return (
    <Cartao titulo="Sobre">
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
        <dt className="text-suave">Versão</dt><dd>{__VERSAO__}</dd>
        <dt className="text-suave">Portfólio público</dt><dd><a className="text-destaque hover:underline" href="/portfolio/">/portfolio/</a></dd>
        <dt className="text-suave">Sala de Ações</dt><dd><a className="text-destaque hover:underline" href="/Sala_de_acoes/">/Sala_de_acoes/</a></dd>
      </dl>
    </Cartao>
  );
}

export function Configuracoes() {
  return (
    <div className="space-y-6">
      <h1 className="titulo">Configurações</h1>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5"><Perfil /><Seguranca /></div>
        <div className="space-y-5"><Aparencia /><Exportar /><EstadoApp /><Sobre /></div>
      </div>
      <ImportarMeuAno />
    </div>
  );
}
