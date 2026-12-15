import { useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, CircleDashed } from "lucide-react";
import { dataPorExtenso, saudacao } from "../lib/datas";
import { useSessao } from "../lib/sessao";
import { supabase } from "../lib/supabase";
import { Cartao } from "../componentes/ui";

type Estado = "ok" | "erro" | "pendente";

function Linha({ estado, rotulo, detalhe }: { estado: Estado; rotulo: string; detalhe: string }) {
  const I = { ok: CheckCircle2, erro: CircleAlert, pendente: CircleDashed }[estado];
  const cor = { ok: "text-ok", erro: "text-erro", pendente: "text-suave" }[estado];
  return (
    <li className="flex items-start gap-3 py-2.5">
      <I size={18} className={`mt-0.5 shrink-0 ${cor}`} />
      <div><p className="text-[15px] font-medium">{rotulo}</p><p className="text-sm text-suave">{detalhe}</p></div>
    </li>
  );
}

export function VisaoGeral() {
  const { sessao, perfil } = useSessao();
  const [agora, setAgora] = useState(() => new Date());
  const [banco, setBanco] = useState<{ estado: Estado; detalhe: string }>({ estado: "pendente", detalhe: "Verificando…" });

  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 60_000); return () => clearInterval(t); }, []);

  // Teste real de leitura no banco com a sessão atual (passa pelas políticas RLS).
  useEffect(() => {
    if (!supabase || !sessao) { setBanco({ estado: "pendente", detalhe: "Sem banco nesta prévia local." }); return; }
    supabase.from("profiles").select("user_id", { head: true, count: "exact" }).then(({ error, count }) =>
      setBanco(error ? { estado: "erro", detalhe: error.message }
                     : { estado: count === 1 ? "ok" : "erro",
                         detalhe: count === 1 ? "Leitura protegida funcionando: você vê só o seu perfil."
                                               : `Esperava 1 perfil visível e recebi ${count}.` }));
  }, [sessao]);

  const instalado = matchMedia("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const nome = perfil?.display_name?.split(" ")[0];
  const ultimo = sessao?.user.last_sign_in_at
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(sessao.user.last_sign_in_at))
    : null;

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm text-suave">{dataPorExtenso(agora)}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">{saudacao(agora)}{nome ? `, ${nome}` : ""}.</h1>
      </header>
      <div className="grid gap-5 md:grid-cols-2">
        <Cartao titulo="Estado do app" descricao="Conferido agora, neste aparelho.">
          <ul className="divide-y divide-borda">
            <Linha estado={banco.estado} rotulo="Banco de dados" detalhe={banco.detalhe} />
            <Linha estado={sessao ? "ok" : "pendente"} rotulo="Sessão"
                   detalhe={sessao ? `${sessao.user.email}${ultimo ? `, último login em ${ultimo}` : ""}` : "Sem login nesta prévia local."} />
            <Linha estado={instalado ? "ok" : "pendente"} rotulo="Instalado como app"
                   detalhe={instalado ? "Aberto pela Tela de Início." : "No iPad: Safari › Compartilhar › Adicionar à Tela de Início."} />
          </ul>
        </Cartao>
      </div>
    </div>
  );
}
