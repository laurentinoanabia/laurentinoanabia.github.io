import { Component, type ReactNode } from "react";

/** Se uma tela quebrar, mostra o erro no lugar dela em vez de deixar o app em branco. */
export class Falha extends Component<{ children: ReactNode; chave: string }, { erro: Error | null; chave: string }> {
  state = { erro: null as Error | null, chave: this.props.chave };
  static getDerivedStateFromError(erro: Error) { return { erro }; }
  static getDerivedStateFromProps(p: { chave: string }, s: { chave: string }) { return p.chave !== s.chave ? { erro: null, chave: p.chave } : null; }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div role="alert" className="rounded-xl border border-erro/40 bg-erro/5 p-5">
        <p className="font-medium text-erro">Esta tela encontrou um erro e não pôde ser exibida.</p>
        <p className="mt-1 text-sm text-suave">{this.state.erro.message}</p>
        <button onClick={() => location.reload()} className="mt-3 min-h-11 rounded-lg border border-borda px-4 text-sm">Recarregar</button>
      </div>
    );
  }
}
