-- Testes de segurança do banco do ANA OS. Qualquer falha interrompe com erro (ON_ERROR_STOP).
\set ON_ERROR_STOP 1
\o /dev/null
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'dona@teste.invalid'),
  ('22222222-2222-2222-2222-222222222222', 'outra@teste.invalid');

create function pg_temp.como(usuario text) returns void language plpgsql as $$
begin
  if usuario is null then
    perform set_config('role', 'anon', false);
    perform set_config('request.jwt.claims', '', false);
  else
    perform set_config('role', 'authenticated', false);
    perform set_config('request.jwt.claims', json_build_object('sub', usuario, 'role', 'authenticated')::text, false);
  end if;
end $$;

-- 1. O gatilho cria perfil e preferências para cada usuário.
do $$ begin
  if (select count(*) from public.profiles) <> 2 or (select count(*) from public.user_preferences) <> 2 then
    raise exception 'FALHA: perfil/preferências não foram criados para os usuários';
  end if;
end $$;

-- 2. A dona cria dados; user_id vem sozinho de auth.uid().
select pg_temp.como('11111111-1111-1111-1111-111111111111');
insert into public.projects (title, category) values ('Projeto da dona', 'pesquisa');
insert into public.tasks (title, priority, project_id) select 'Tarefa da dona', 'alta', id from public.projects;
insert into public.subtasks (task_id, title) select id, 'Subtarefa' from public.tasks;
insert into public.companies (ticker, name) values ('SBSP3', 'Sabesp');
insert into public.financial_indicators (company_id, indicator, value, reference_date, source)
  select id, 'roe', 0.18, '2026-09-30', 'ITR 3T26' from public.companies;
insert into storage.objects (bucket_id, name) values ('anexos', '11111111-1111-1111-1111-111111111111/nota.pdf');
do $$ begin
  if (select count(*) from public.tasks where user_id = '11111111-1111-1111-1111-111111111111') <> 1 then
    raise exception 'FALHA: a dona não vê a própria tarefa';
  end if;
end $$;

-- 2b. "Desfazer" do app: a dona apaga e devolve a tarefa com o mesmo id, e as subtarefas voltam ligadas a ela.
do $$
declare t public.tasks; s public.subtasks;
begin
  select * into t from public.tasks; select * into s from public.subtasks;
  delete from public.tasks where id = t.id;
  if (select count(*) from public.subtasks) <> 0 then raise exception 'FALHA: a subtarefa ficou órfã'; end if;
  insert into public.tasks select t.*;
  insert into public.subtasks select s.*;
  if (select count(*) from public.subtasks x join public.tasks y on y.id = x.task_id where y.id = t.id) <> 1 then
    raise exception 'FALHA: desfazer não devolveu a tarefa com a subtarefa';
  end if;
end $$;

-- 3. Indicador sem fonte é recusado.
do $$ begin
  begin
    insert into public.financial_indicators (company_id, indicator, value, reference_date, source)
      select id, 'pl', 8, '2026-09-30', '  ' from public.companies;
    raise exception 'FALHA: indicador sem fonte foi aceito';
  exception when check_violation then null;
  end;
end $$;

-- 4. Outra conta autenticada não vê, não altera e não apaga nada da dona.
select pg_temp.como('22222222-2222-2222-2222-222222222222');
do $$
declare t text; n int;
begin
  foreach t in array array['profiles','user_preferences','projects','tasks','subtasks','companies','financial_indicators'] loop
    execute format('select count(*) from public.%I where user_id = %L', t, '11111111-1111-1111-1111-111111111111') into n;
    if n <> 0 then raise exception 'FALHA: outra conta vê % linha(s) de %', n, t; end if;
  end loop;
  update public.tasks set title = 'invadido';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: outra conta alterou tarefa da dona'; end if;
  delete from public.projects;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: outra conta apagou projeto da dona'; end if;
  if (select count(*) from storage.objects) <> 0 then raise exception 'FALHA: outra conta vê arquivo da dona'; end if;
end $$;

-- 5. Outra conta não consegue gravar com o user_id da dona...
do $$ begin
  begin
    insert into public.tasks (user_id, title) values ('11111111-1111-1111-1111-111111111111', 'plantada');
    raise exception 'FALHA: outra conta gravou linha em nome da dona';
  exception when insufficient_privilege then null;
  end;
end $$;
-- ...nem pendurar uma subtarefa na tarefa da dona, mesmo sabendo o id.
do $$
declare alvo uuid;
begin
  reset role;
  select id into alvo from public.tasks limit 1;
  perform pg_temp.como('22222222-2222-2222-2222-222222222222');
  begin
    insert into public.subtasks (task_id, title) values (alvo, 'pendurada');
    raise exception 'FALHA: subtarefa ligada a tarefa de outra conta';
  exception when foreign_key_violation then null;
  end;
end $$;
-- ...nem enviar arquivo para a pasta da dona.
do $$ begin
  begin
    insert into storage.objects (bucket_id, name) values ('anexos', '11111111-1111-1111-1111-111111111111/x.pdf');
    raise exception 'FALHA: outra conta gravou na pasta da dona';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 6. Sem login (anon) não há acesso nenhum, nem leitura.
select pg_temp.como(null);
do $$
declare t text;
begin
  foreach t in array array['profiles','tasks','projects','transactions','notifications'] loop
    begin
      execute format('select count(*) from public.%I', t);
      raise exception 'FALHA: anon conseguiu ler %', t;
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;

-- 7. Toda tabela do schema public tem RLS ligada.
-- (Sem FORCE: o dono das tabelas, usado só pelo gatilho que cria o perfil, fica de fora, como no padrão do Supabase.)
reset role;
do $$
declare faltando text;
begin
  select string_agg(relname, ', ') into faltando from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
  if faltando is not null then raise exception 'FALHA: tabelas sem RLS: %', faltando; end if;
end $$;

\o
\echo 'Todos os testes de segurança passaram.'
