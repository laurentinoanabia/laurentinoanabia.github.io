-- ANA OS: fundação do banco (Fase 2).
--
-- Regras de segurança, valem para TODAS as tabelas deste arquivo:
--   * cada linha pertence a um usuário (coluna user_id, preenchida com auth.uid());
--   * Row Level Security ligada e forçada; políticas só para o papel `authenticated`
--     e só quando user_id = auth.uid();
--   * o papel `anon` não tem permissão nenhuma (nem de ler);
--   * relações entre tabelas usam chave composta (id, user_id): não dá para pendurar
--     um registro seu num registro de outra pessoa, mesmo sabendo o id.
-- Os testes em supabase/testes/ conferem essas regras num Postgres de verdade.

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- utilidades

create or replace function public.tocar_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------- perfil e preferências

create table public.profiles (
  user_id      uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text,
  course       text,
  institution  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.user_preferences (
  user_id            uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  theme              text not null default 'sistema' check (theme in ('claro', 'escuro', 'sistema')),
  sidebar_collapsed  boolean not null default false,
  dashboard_sections jsonb not null default '[]'::jsonb,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- Perfil e preferências nascem junto com o usuário (criado à mão no painel do Supabase).
create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- ---------------------------------------------------------------- faculdade

create table public.academic_subjects (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind           text not null default 'disciplina' check (kind in ('disciplina', 'curso')),
  name           text not null,
  code           text,
  semester       text,                 -- ex.: 2026.1
  institution    text,
  professor      text,
  schedule       text,
  workload_hours integer check (workload_hours >= 0),
  status         text not null default 'em_andamento'
                   check (status in ('planejada', 'em_andamento', 'concluida', 'trancada')),
  final_grade    numeric(5, 2),
  url            text,
  legacy_id      text,                 -- id do registro no portfólio (ex.: disciplinas/microeconomia)
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, legacy_id)
);

create table public.academic_assessments (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid not null,
  title      text not null,
  kind       text not null default 'prova' check (kind in ('prova', 'trabalho', 'seminario', 'lista', 'outro')),
  date       date,
  weight     numeric(6, 2),
  grade      numeric(6, 2),
  max_grade  numeric(6, 2),
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (subject_id, user_id) references public.academic_subjects(id, user_id) on delete cascade
);

-- ---------------------------------------------------------------- projetos

create table public.projects (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title      text not null,
  summary    text,
  category   text not null default 'outros'
               check (category in ('academicos', 'profissionais', 'programacao', 'pesquisa', 'pessoais', 'outros')),
  status     text not null default 'em_andamento'
               check (status in ('ideia', 'em_andamento', 'pausado', 'concluido', 'cancelado')),
  started_on date,
  ended_on   date,
  url        text,
  favorite   boolean not null default false,
  legacy_id  text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, legacy_id)
);

create table public.project_tasks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null,
  title      text not null,
  status     text not null default 'a_fazer' check (status in ('a_fazer', 'fazendo', 'feito')),
  position   integer not null default 0,
  due_date   date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_id, user_id) references public.projects(id, user_id) on delete cascade
);

-- ---------------------------------------------------------------- planejamento

create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title        text not null,
  description  text,
  status       text not null default 'nao_iniciada'
                 check (status in ('nao_iniciada', 'em_andamento', 'concluida', 'adiada', 'cancelada')),
  priority     text not null default 'media' check (priority in ('baixa', 'media', 'alta', 'urgente')),
  due_date     date,
  due_time     time,
  recurrence   text,                  -- regra no formato RRULE (RFC 5545), ex.: FREQ=WEEKLY;BYDAY=MO
  project_id   uuid,
  subject_id   uuid,
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, user_id),
  foreign key (project_id, user_id) references public.projects(id, user_id) on delete set null (project_id),
  foreign key (subject_id, user_id) references public.academic_subjects(id, user_id) on delete set null (subject_id)
);

create table public.subtasks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  task_id    uuid not null,
  title      text not null,
  done       boolean not null default false,
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (task_id, user_id) references public.tasks(id, user_id) on delete cascade
);

create table public.events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title      text not null,
  starts_at  timestamptz not null,
  ends_at    timestamptz,
  all_day    boolean not null default false,
  location   text,
  notes      text,
  recurrence text,
  project_id uuid,
  subject_id uuid,
  legacy_id  text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at),
  unique (user_id, legacy_id),
  foreign key (project_id, user_id) references public.projects(id, user_id) on delete set null (project_id),
  foreign key (subject_id, user_id) references public.academic_subjects(id, user_id) on delete set null (subject_id)
);

create table public.habits (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name              text not null,
  frequency         text not null default 'diaria' check (frequency in ('diaria', 'semanal', 'mensal')),
  target_per_period integer not null default 1 check (target_per_period > 0),
  active            boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (id, user_id)
);

create table public.habit_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habit_id   uuid not null,
  date       date not null,
  count      integer not null default 1 check (count > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, date),
  foreign key (habit_id, user_id) references public.habits(id, user_id) on delete cascade
);

create table public.study_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid,
  project_id uuid,
  started_at timestamptz not null,
  minutes    integer not null check (minutes > 0),
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (subject_id, user_id) references public.academic_subjects(id, user_id) on delete set null (subject_id),
  foreign key (project_id, user_id) references public.projects(id, user_id) on delete set null (project_id)
);

-- ---------------------------------------------------------------- investimentos (só registros; o app não executa operações)

create table public.companies (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ticker     text not null,
  name       text not null,
  sector     text,
  subsector  text,
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, ticker)
);

-- Indicador sempre com fonte e data de referência: nunca um "valor atual" sem origem.
create table public.financial_indicators (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id     uuid not null,
  indicator      text not null check (indicator in ('pl', 'pvpa', 'roe', 'roic', 'lpa', 'vpa', 'margem_liquida',
                                                    'divida_liquida_ebitda', 'dy')),
  value          numeric not null,
  reference_date date not null,
  source         text not null check (length(trim(source)) > 0),
  source_url     text,
  is_estimate    boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  foreign key (company_id, user_id) references public.companies(id, user_id) on delete cascade
);

create table public.investments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  ticker      text,
  kind        text not null check (kind in ('acao', 'fii', 'etf', 'tesouro', 'renda_fixa', 'fundo', 'cripto', 'outro')),
  institution text,
  company_id  uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id),
  foreign key (company_id, user_id) references public.companies(id, user_id) on delete set null (company_id)
);

create table public.investment_transactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  investment_id uuid not null,
  kind          text not null check (kind in ('compra', 'venda', 'provento', 'aporte', 'resgate')),
  date          date not null,
  quantity      numeric,
  unit_price    numeric,
  amount        numeric not null,
  fees          numeric not null default 0,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (investment_id, user_id) references public.investments(id, user_id) on delete cascade
);

create table public.investment_notes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id    uuid,
  investment_id uuid,
  date          date not null default current_date,
  title         text not null,
  body          text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (company_id, user_id) references public.companies(id, user_id) on delete cascade,
  foreign key (investment_id, user_id) references public.investments(id, user_id) on delete cascade
);

-- ---------------------------------------------------------------- central de conhecimento

create table public.knowledge_notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title      text not null,
  body       text,
  url        text,
  kind       text not null default 'nota' check (kind in ('nota', 'documento', 'referencia', 'link')),
  favorite   boolean not null default false,
  project_id uuid,
  subject_id uuid,
  legacy_id  text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, legacy_id),
  foreign key (project_id, user_id) references public.projects(id, user_id) on delete set null (project_id),
  foreign key (subject_id, user_id) references public.academic_subjects(id, user_id) on delete set null (subject_id)
);

create table public.knowledge_tags (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, name)
);

create table public.knowledge_note_tags (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  note_id    uuid not null,
  tag_id     uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (note_id, tag_id),
  foreign key (note_id, user_id) references public.knowledge_notes(id, user_id) on delete cascade,
  foreign key (tag_id, user_id) references public.knowledge_tags(id, user_id) on delete cascade
);

-- ---------------------------------------------------------------- vida financeira (separada dos investimentos)

create table public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date        date not null,
  description text not null,
  kind        text not null check (kind in ('receita', 'despesa')),
  amount      numeric(12, 2) not null check (amount > 0),
  category    text,
  recurrence  text,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.budgets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month      date not null check (extract(day from month) = 1),
  category   text not null,
  amount     numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month, category)
);

-- ---------------------------------------------------------------- metas

create table public.goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title        text not null,
  description  text,
  horizon      text not null check (horizon in ('diaria', 'semanal', 'mensal', 'trimestral', 'semestral', 'anual')),
  period_start date,
  period_end   date,
  status       text not null default 'ativa' check (status in ('ativa', 'concluida', 'pausada', 'abandonada')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (period_end is null or period_start is null or period_end >= period_start),
  unique (id, user_id)
);

create table public.goal_milestones (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id    uuid not null,
  title      text not null,
  due_date   date,
  done       boolean not null default false,
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.goals(id, user_id) on delete cascade
);

-- ---------------------------------------------------------------- arquivos e notificações

create table public.attachments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entity       text not null,          -- nome da tabela dona do anexo
  entity_id    uuid not null,
  storage_path text not null,          -- <user_id>/<...> no bucket privado "anexos"
  file_name    text not null,
  mime_type    text,
  size_bytes   bigint,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (split_part(storage_path, '/', 1) = user_id::text)
);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title      text not null,
  body       text,
  kind       text not null default 'lembrete' check (kind in ('lembrete', 'prazo', 'sistema')),
  due_at     timestamptz,
  read_at    timestamptz,
  entity     text,
  entity_id  uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- índices de uso comum

create index on public.tasks (user_id, status, due_date);
create index on public.events (user_id, starts_at);
create index on public.habit_logs (user_id, date);
create index on public.transactions (user_id, date);
create index on public.financial_indicators (company_id, indicator, reference_date desc);
create index on public.notifications (user_id, read_at, due_at);

-- ---------------------------------------------------------------- segurança: RLS, permissões e updated_at

do $$
declare
  t text;
  tabelas text[] := array[
    'profiles', 'user_preferences', 'academic_subjects', 'academic_assessments', 'projects', 'project_tasks',
    'tasks', 'subtasks', 'events', 'habits', 'habit_logs', 'study_sessions', 'companies',
    'financial_indicators', 'investments', 'investment_transactions', 'investment_notes', 'knowledge_notes',
    'knowledge_tags', 'knowledge_note_tags', 'transactions', 'budgets', 'goals', 'goal_milestones',
    'attachments', 'notifications'];
begin
  foreach t in array tabelas loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, public', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy dono_le on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy dono_cria on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy dono_altera on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy dono_apaga on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create trigger tocar_updated_at before update on public.%I for each row execute function public.tocar_updated_at()', t);
  end loop;
end $$;

-- Tabelas criadas no futuro também não ficam abertas para anon por engano.
alter default privileges in schema public revoke all on tables from anon;

-- ---------------------------------------------------------------- Storage: bucket privado, uma pasta por usuário

insert into storage.buckets (id, name, public) values ('anexos', 'anexos', false)
  on conflict (id) do update set public = false;

create policy anexos_dono_le on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy anexos_dono_cria on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy anexos_dono_altera on storage.objects for update to authenticated
  using (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy anexos_dono_apaga on storage.objects for delete to authenticated
  using (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
