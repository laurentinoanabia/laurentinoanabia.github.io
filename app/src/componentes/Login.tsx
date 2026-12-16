import { useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { Aviso, Botao, Campo, Marca } from "./ui";

const MENSAGENS: Record<string, string> = {
  "Invalid login credentials": "E-mail ou senha incorretos.",
  "Email not confirmed": "Este e-mail ainda não foi confirmado.",
  "Failed to fetch": "Sem conexão com o servidor. Confira a internet e tente de novo.",
};

export function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true); setErro(null); setInfo(null);
    const { error } = await supabase!.auth.signInWithPassword({ email, password: senha });
    setEnviando(false);
    if (error) setErro(MENSAGENS[error.message] ?? error.message);
  }

  async function esqueci() {
    if (!email) { setErro("Digite o seu e-mail primeiro."); return; }
    setErro(null);
    const { error } = await supabase!.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/#/configuracoes",
    });
    // A resposta é a mesma exista ou não a conta, para não revelar quais e-mails estão cadastrados.
    if (error) setErro(error.message);
    else setInfo("Se o e-mail tiver conta, chega um link para entrar. Depois troque a senha em Configurações.");
  }

  return (
    <main className="grid min-h-full place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <Marca />
        <h1 className="mt-8 text-2xl font-semibold tracking-tight">Entrar</h1>
        <p className="mt-1 text-sm text-suave">Área privada. Só a conta autorizada tem acesso.</p>
        <form onSubmit={entrar} className="mt-6 space-y-4">
          <Campo rotulo="E-mail" type="email" autoComplete="email" required value={email}
                 onChange={(e) => setEmail(e.target.value)} />
          <Campo rotulo="Senha" type="password" autoComplete="current-password" required value={senha}
                 onChange={(e) => setSenha(e.target.value)} />
          {erro && <Aviso>{erro}</Aviso>}
          {info && <Aviso tipo="ok">{info}</Aviso>}
          <Botao type="submit" disabled={enviando} className="w-full">{enviando ? "Entrando…" : "Entrar"}</Botao>
          <button type="button" onClick={esqueci} className="min-h-11 w-full text-sm text-suave hover:text-texto">
            Esqueci a senha
          </button>
        </form>
        <p className="mt-10 text-center text-sm text-suave">
          Procurando o portfólio? <a className="text-azul hover:underline" href="/portfolio/">Acesse aqui</a>.
        </p>
      </div>
    </main>
  );
}
