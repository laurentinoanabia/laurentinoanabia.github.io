-- Imita o Supabase, onde o dono das tabelas (postgres) não é superusuário: o gatilho que cria o perfil
-- tem de funcionar mesmo assim (com FORCE ROW LEVEL SECURITY, a criação do usuário falhava).
\set ON_ERROR_STOP 1
\o /dev/null
create role dono_sb nologin nobypassrls;
grant usage on schema public to dono_sb;
do $$ declare t text; begin
 for t in select tablename from pg_tables where schemaname='public' loop execute format('alter table public.%I owner to dono_sb', t); end loop; end $$;
alter function public.criar_perfil() owner to dono_sb;
grant references on auth.users to dono_sb;
insert into auth.users (id) values ('33333333-3333-3333-3333-333333333333');
do $$ begin
  if (select count(*) from public.profiles where user_id = '33333333-3333-3333-3333-333333333333') <> 1 then
    raise exception 'FALHA: perfil não criado quando o dono das tabelas não é superusuário';
  end if;
end $$;
\o
\echo 'Criação de usuário com dono sem superusuário: ok.'
