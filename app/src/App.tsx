import { Casca } from "./componentes/Casca";
import { ConfigPendente } from "./componentes/ConfigPendente";
import { Login } from "./componentes/Login";
import { useRota } from "./lib/rotas";
import { emPrevia, useSessao } from "./lib/sessao";
import { configurado } from "./lib/supabase";
import { Configuracoes } from "./modulos/Configuracoes";
import { NaoEncontrado } from "./modulos/NaoEncontrado";
import { VisaoGeral } from "./modulos/VisaoGeral";

function Pagina({ rota }: { rota: string }) {
  if (rota === "/") return <VisaoGeral />;
  if (rota === "/configuracoes") return <Configuracoes />;
  return <NaoEncontrado />;
}

export function App() {
  const { carregando, sessao } = useSessao();
  const rota = useRota();
  if (emPrevia) return <Casca rota={rota}><Pagina rota={rota} /></Casca>;
  if (!configurado) return <ConfigPendente />;
  if (carregando) return <div className="grid min-h-full place-items-center text-sm text-suave" role="status">Carregando…</div>;
  if (!sessao) return <Login />;
  return <Casca rota={rota}><Pagina rota={rota} /></Casca>;
}
