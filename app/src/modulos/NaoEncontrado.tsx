import { href } from "../lib/rotas";

export function NaoEncontrado() {
  return (
    <div className="py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Página não encontrada</h1>
      <p className="mt-2 text-suave">Este endereço não corresponde a nenhum módulo. <a className="text-azul hover:underline" href={href("/")}>Voltar à visão geral</a>.</p>
    </div>
  );
}
