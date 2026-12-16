import { Abas } from "../../componentes/campos";
import { Calendario } from "./Calendario";
import { Habitos } from "./Habitos";
import { Tarefas } from "./Tarefas";

const ABAS = [
  { rota: "/planejamento", nome: "Tarefas" },
  { rota: "/planejamento/calendario", nome: "Calendário" },
  { rota: "/planejamento/habitos", nome: "Hábitos" },
];

/* Rotas: /planejamento, /planejamento/t/<id> (abre a tarefa), /planejamento/calendario[/<AAAA-MM-DD>], /planejamento/habitos. */
export function Planejamento({ rota }: { rota: string }) {
  const tarefa = rota.match(/^\/planejamento\/t\/([\w-]+)$/)?.[1];
  const cal = rota.match(/^\/planejamento\/calendario(?:\/(\d{4}-\d{2}-\d{2}))?$/);
  const aba = cal ? "/planejamento/calendario" : rota === "/planejamento/habitos" ? rota : "/planejamento";
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Planejamento</h1>
      <Abas abas={ABAS} atual={aba} />
      {cal ? <Calendario dia={cal[1]} /> : aba === "/planejamento/habitos" ? <Habitos /> : <Tarefas abrir={tarefa} />}
    </div>
  );
}
