-- School licence per class: while it is valid, every student of the class has
-- every lesson open, at school and at home. Only the founder sets it (/admin,
-- service role); there are no write policies, so teachers cannot set it.

create table public.jfb_class_licences (
  class_id uuid primary key references public.jfb_classes(id) on delete cascade,
  valid_until date not null,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.jfb_class_licences enable row level security;

-- The teacher sees the licence of their own classes.
create policy class_licence_teacher_select on public.jfb_class_licences
  for select to authenticated
  using (exists (
    select 1 from public.jfb_classes c
    join public.jfb_parents p on p.id = c.teacher_id
    where c.id = class_id and p.user_id = auth.uid()
  ));

-- Does the signed-in student belong to a class with a valid licence today?
create or replace function public.jfb_has_class_licence()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.jfb_children ch
    join public.jfb_class_licences l on l.class_id = ch.class_id
    where ch.user_id = auth.uid()
      and l.valid_until >= (now() at time zone 'Europe/Athens')::date
  );
$$;

revoke all on function public.jfb_has_class_licence() from public;
grant execute on function public.jfb_has_class_licence() to authenticated;

-- Teachers see every lesson too, so they can prepare and show them in class.
create or replace function public.jfb_has_class_licence()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.jfb_children ch
    join public.jfb_class_licences l on l.class_id = ch.class_id
    where ch.user_id = auth.uid()
      and l.valid_until >= (now() at time zone 'Europe/Athens')::date
  ) or exists (
    select 1 from public.jfb_parents p where p.user_id = auth.uid() and p.role = 'teacher'
  );
$$;

-- Signed-in users only (Supabase grants new functions to anon by default).
revoke execute on function public.jfb_has_class_licence() from anon;
