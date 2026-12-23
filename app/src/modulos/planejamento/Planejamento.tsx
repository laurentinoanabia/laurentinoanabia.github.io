import { Calendario } from "./Calendario";
import { Habitos } from "./Habitos";
import { Tarefas } from "./Tarefas";

/* Rotas: /planejamento, /planejamento/t/<id> (abre a tarefa), /planejamento/calendario[/<AAAA-MM-DD>], /planejamento/habitos.
   Cada parte é um item próprio da navegação. */
export function Planejamento({ rota }: { rota: string }) {
  const tarefa = rota.match(/^\/planejamento\/t\/([\w-]+)$/)?.[1];
  const cal = rota.match(/^\/planejamento\/calendario(?:\/(\d{4}-\d{2}-\d{2}))?$/);
  const habitos = rota === "/planejamento/habitos";
  return (
    <div className="space-y-6">
      <h1 className="titulo">{cal ? "Calendário" : habitos ? "Hábitos" : "Tarefas"}</h1>
      {cal ? <Calendario dia={cal[1]} /> : habitos ? <Habitos /> : <Tarefas abrir={tarefa} />}
    </div>
  );
}
