import { Casca } from "./componentes/Casca";
import { ConfigPendente } from "./componentes/ConfigPendente";
import { Login } from "./componentes/Login";
import { useRota } from "./lib/rotas";
import { useSessao } from "./lib/sessao";
import { configurado } from "./lib/supabase";
import { Configuracoes } from "./modulos/Configuracoes";
import { NaoEncontrado } from "./modulos/NaoEncontrado";
import { Carreira } from "./modulos/carreira/Carreira";
import { Cursos } from "./modulos/cursos/Cursos";
import { Financas } from "./modulos/financas/Financas";
import { Metas } from "./modulos/metas/Metas";
import { Notas } from "./modulos/notas/Notas";
import { Planejamento } from "./modulos/planejamento/Planejamento";
import { Faculdade } from "./modulos/faculdade/Faculdade";
import { Projetos } from "./modulos/projetos/Projetos";
import { Sala } from "./modulos/sala/Sala";
import { VisaoGeral } from "./modulos/visao/VisaoGeral";

function Pagina({ rota }: { rota: string }) {
  if (rota === "/") return <VisaoGeral />;
  if (rota === "/configuracoes") return <Configuracoes />;
  if (rota === "/faculdade" || rota.startsWith("/faculdade/")) return <Faculdade rota={rota} />;
  if (rota === "/sala" || rota.startsWith("/sala/")) return <Sala rota={rota} />;
  if (rota === "/planejamento" || rota.startsWith("/planejamento/")) return <Planejamento rota={rota} />;
  if (rota === "/projetos" || rota.startsWith("/projetos/")) return <Projetos rota={rota} />;
  if (rota === "/carreira" || rota.startsWith("/carreira/")) return <Carreira rota={rota} />;
  if (rota === "/leituras" || rota.startsWith("/leituras/")) return <Cursos rota={rota} />;
  if (rota === "/financas" || rota.startsWith("/financas/")) return <Financas rota={rota} />;
  if (rota === "/metas" || rota.startsWith("/metas/")) return <Metas rota={rota} />;
  if (rota === "/conhecimento" || rota.startsWith("/conhecimento/")) return <Notas rota={rota} />;
  return <NaoEncontrado />;
}

export function App() {
  const { carregando, sessao } = useSessao();
  const rota = useRota();
  if (__PREVIA__) return <Casca rota={rota}><Pagina rota={rota} /></Casca>;
  if (!configurado) return <ConfigPendente />;
  if (carregando) return <div className="grid min-h-full place-items-center text-sm text-suave" role="status">Carregando…</div>;
  if (!sessao) return <Login />;
  return <Casca rota={rota}><Pagina rota={rota} /></Casca>;
}
