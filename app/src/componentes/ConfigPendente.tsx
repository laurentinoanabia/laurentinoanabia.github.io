import { Marca } from "./ui";

/** Mostrada quando o build não recebeu a URL e a chave do Supabase. Não há login falso: sem banco, não há app. */
export function ConfigPendente() {
  return (
    <main className="grid min-h-full place-items-center px-5 py-10">
      <div className="w-full max-w-md">
        <Marca />
        <h1 className="mt-8 text-2xl font-semibold tracking-tight">Ainda não conectado ao banco</h1>
        <p className="mt-2 text-[15px] text-suave">
          Este app só funciona ligado ao Supabase, onde ficam os dados e o login. Falta configurar
          VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY nas variáveis do repositório.
        </p>
        <p className="mt-10 text-sm text-suave">
          O portfólio público continua em <a className="text-azul hover:underline" href="/portfolio/">/portfolio/</a>.
        </p>
      </div>
    </main>
  );
}
