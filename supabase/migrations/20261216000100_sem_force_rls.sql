-- Corrige bancos criados com a primeira versão da fundação, que usava FORCE ROW LEVEL SECURITY.
-- Com FORCE, o gatilho que cria perfil e preferências (roda como dono das tabelas) era barrado pela RLS
-- e o Supabase recusava a criação do usuário ("Database error creating new user").
-- A RLS continua ligada em todas as tabelas; só o dono das tabelas deixa de ser barrado.
-- Pode rodar mais de uma vez sem problema.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I no force row level security', t);
  end loop;
end $$;
