# ANA OS: como configurar e manter

O ANA OS é o app privado publicado na raiz de https://laurentinoanabia.github.io/. O portfólio público
foi para `/portfolio/` (os endereços antigos redirecionam). O código é público; os dados ficam só no
Supabase, protegidos por Row Level Security (RLS). O plano completo está no documento da Fase 1.

## Estrutura

```
app/                    React + TypeScript + Vite + Tailwind (o app)
  src/lib/              sessão, tema, rotas (#/...), cliente Supabase, exportação
  src/componentes/      casca (barra lateral), login, tela de "não conectado"
  src/modulos/          um arquivo por módulo; MODULOS em lib/modulos.ts liga cada um quando fica pronto
supabase/migrations/    SQL do banco (tabelas, RLS, Storage), na ordem em que é aplicado
supabase/testes/        testes de segurança: sobem um Postgres temporário e tentam invadir os dados
```

## Ligar o Supabase (uma vez)

1. Crie o projeto em https://supabase.com/dashboard (região São Paulo).
2. SQL Editor: cole e rode `supabase/migrations/20261216000000_fundacao.sql`.
3. Authentication › Sign In / Providers: desligue "Allow new users to sign up".
4. Authentication › Users › Add user: crie a sua conta (e-mail e senha forte, "Auto confirm").
5. Authentication › URL Configuration: Site URL `https://laurentinoanabia.github.io` e, em Redirect URLs,
   `https://laurentinoanabia.github.io/**`.
6. No GitHub: Settings › Secrets and variables › Actions › Variables, crie `SUPABASE_URL` (Project URL) e
   `SUPABASE_PUBLISHABLE_KEY` (chave publicável). Nunca a service_role/secret key nem a senha do banco.
7. Rode o workflow "Site (ANA OS + portfólio)". Sem essas variáveis, a raiz só redireciona para o portfólio.

## Desenvolver

```
cd app && npm ci
cp .env.example .env.local      # preencha; .env.local nunca é versionado
npm run dev                     # app ligado ao Supabase de verdade
VITE_PREVIA=1 npm run dev       # só visual, sem banco (não existe no build publicado)
npm test                        # testes do app
bash ../supabase/testes/rodar.sh  # testes de segurança do banco (precisa do PostgreSQL 15+)
```

Mudança no banco = nova migração em `supabase/migrations/` (nunca editar uma já aplicada), incluída também
no teste de segurança, e aplicada no SQL Editor depois do merge.

## Backup

O plano gratuito não faz backup. Use Configurações › Exportar dados toda semana e guarde o JSON fora do
repositório público. O projeto pausa após 7 dias sem uso; reative no painel.
