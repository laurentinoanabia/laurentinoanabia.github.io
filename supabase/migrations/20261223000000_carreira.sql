-- ANA OS, etapa 5: processos seletivos, cursos, certificados e leituras.
-- Só cria tabelas novas: não altera nem apaga nada do que já existe. Mesmas regras da fundação: cada linha é da dona
-- (user_id), RLS ligada sem FORCE, `anon` sem acesso, relações por chave composta (id, user_id).
-- Rodar uma vez, inteiro, no SQL Editor. Se rodar de novo, dá "already exists" e nada muda.

begin;

create table public.opportunities (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title        text not null,
  organization text,
  kind         text not null default 'estagio' check (kind in ('estagio', 'trainee', 'emprego', 'bolsa', 'pesquisa', 'evento', 'outro')),
  status       text not null default 'interesse' check (status in ('interesse', 'inscrita', 'em_processo', 'aprovada', 'recusada', 'desistencia')),
  deadline     date,                 -- último dia para se inscrever
  applied_on   date,
  location     text,
  url          text,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, user_id)
);

create table public.opportunity_steps (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  opportunity_id uuid not null,
  title          text not null,
  date           date,
  time           time,
  done           boolean not null default false,
  position       integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  foreign key (opportunity_id, user_id) references public.opportunities(id, user_id) on delete cascade
);

create table public.courses (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title          text not null,
  provider       text,
  status         text not null default 'planejado' check (status in ('planejado', 'em_andamento', 'concluido', 'abandonado')),
  units_done     integer not null default 0 check (units_done >= 0),   -- aulas feitas
  units_total    integer check (units_total > 0),
  workload_hours numeric check (workload_hours >= 0),
  started_on     date,
  finished_on    date,
  url            text,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (units_total is null or units_done <= units_total),
  unique (id, user_id)
);

create table public.certificates (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id      uuid,
  title          text not null,
  issuer         text,
  issued_on      date,
  expires_on     date,
  workload_hours numeric check (workload_hours >= 0),
  url            text,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (expires_on is null or issued_on is null or expires_on >= issued_on),
  foreign key (course_id, user_id) references public.courses(id, user_id) on delete set null (course_id)
);

create table public.readings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title       text not null,
  author      text,
  kind        text not null default 'livro' check (kind in ('livro', 'artigo', 'relatorio', 'outro')),
  status      text not null default 'quero_ler' check (status in ('quero_ler', 'lendo', 'lido', 'abandonado')),
  page        integer not null default 0 check (page >= 0),
  pages       integer check (pages > 0),
  finished_on date,
  url         text,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (pages is null or page <= pages)
);

create index on public.opportunity_steps (user_id, date);

do $$
declare
  t text;
  tabelas text[] := array['opportunities', 'opportunity_steps', 'courses', 'certificates', 'readings'];
begin
  foreach t in array tabelas loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, public', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy dono_le on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy dono_cria on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy dono_altera on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy dono_apaga on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create trigger tocar_updated_at before update on public.%I for each row execute function public.tocar_updated_at()', t);
  end loop;
end $$;

commit;

-- Avisa a API do Supabase que há tabelas novas.
notify pgrst, 'reload schema';
