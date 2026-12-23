import { href } from "../lib/rotas";

export function NaoEncontrado() {
  return (
    <div className="py-16">
      <h1 className="titulo">Página não encontrada</h1>
      <p className="mt-2 text-suave">Este endereço não corresponde a nenhum módulo. <a className="text-destaque hover:underline" href={href("/")}>Voltar à visão geral</a>.</p>
    </div>
  );
}
