import { Abas } from "../../componentes/campos";
import { Calendario } from "./Calendario";
import { Habitos } from "./Habitos";
import { Tarefas } from "./Tarefas";

const ABAS = [
  { rota: "/planejamento", nome: "Tarefas" },
  { rota: "/planejamento/calendario", nome: "Calendário" },
  { rota: "/planejamento/habitos", nome: "Hábitos" },
];

export function Planejamento({ rota }: { rota: string }) {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Planejamento</h1>
      <Abas abas={ABAS} atual={rota} />
      {rota === "/planejamento/calendario" ? <Calendario /> : rota === "/planejamento/habitos" ? <Habitos /> : <Tarefas />}
    </div>
  );
}
