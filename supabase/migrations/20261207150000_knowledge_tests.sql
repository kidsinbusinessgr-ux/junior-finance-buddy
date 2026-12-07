-- Knowledge test before and after the lessons (src/lib/knowledge-test.ts).
-- One row per child and kind. Rows are written only by the server, which
-- scores the answers; the child, the parent and the teacher can read them.
create table if not exists public.jfb_knowledge_tests (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.jfb_children(id) on delete cascade,
  kind text not null check (kind in ('pre', 'post')),
  version text not null,
  answers jsonb not null,
  score smallint not null check (score >= 0),
  total smallint not null check (total > 0),
  confidence smallint not null check (confidence between 1 and 5),
  lessons_done smallint not null default 0,
  class_id uuid references public.jfb_classes(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (child_id, kind)
);

create index if not exists jfb_knowledge_tests_class_idx on public.jfb_knowledge_tests (class_id);

alter table public.jfb_knowledge_tests enable row level security;

create policy "child reads own tests" on public.jfb_knowledge_tests
  for select using (child_id in (select id from public.jfb_children where user_id = auth.uid()));

create policy "parent or teacher reads tests" on public.jfb_knowledge_tests
  for select using (public.jfb_is_parent_of(child_id));

-- The teacher opens the final test for the whole class.
alter table public.jfb_classes add column if not exists post_test_open boolean not null default false;
