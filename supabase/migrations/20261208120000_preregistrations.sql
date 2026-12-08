-- Pre-registrations for the 2027–28 school year (no card, no payment).
-- Families keep the founding-member price; schools ask for the founding-school
-- offer. Registrations open on 1/7/2027; the July email with the payment link
-- goes to the addresses collected here.

create table public.jfb_preregistrations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('family', 'school')),
  -- family: 'one' (one child) or 'family'; school: 'primary' (book) or 'secondary' (Buddy)
  plan text not null,
  email text not null check (char_length(email) between 5 and 200 and email like '%_@_%.__%'),
  name text check (name is null or char_length(name) <= 100),
  school_name text check (school_name is null or char_length(school_name) between 2 and 150),
  students integer check (students is null or students between 1 and 5000),
  note text check (note is null or char_length(note) <= 500),
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  source text check (source is null or source ~ '^[a-z0-9_-]{1,20}$'),
  consent_contact boolean not null check (consent_contact),
  -- set by the founder: new → contacted → signed / declined
  status text not null default 'new' check (status in ('new', 'contacted', 'signed', 'declined')),
  created_at timestamptz not null default now(),
  check (
    (kind = 'family' and plan in ('one', 'family') and school_name is null and students is null)
    or (kind = 'school' and plan in ('primary', 'secondary') and school_name is not null and students is not null)
  )
);

create unique index jfb_preregistrations_once on public.jfb_preregistrations (kind, lower(email), coalesce(lower(school_name), ''));
create index jfb_preregistrations_user on public.jfb_preregistrations (user_id);

alter table public.jfb_preregistrations enable row level security;

-- Anyone may pre-register; a signed-in user can only attach their own id.
create policy prereg_insert on public.jfb_preregistrations
  for insert to anon, authenticated
  with check (status = 'new' and (user_id is null or user_id = auth.uid()));

-- A signed-in parent sees their own pre-registrations (to show "done").
create policy prereg_select_own on public.jfb_preregistrations
  for select to authenticated
  using (user_id = auth.uid());

-- Founding-school spots left (5 minus schools marked as signed). Public,
-- returns only a number.
create or replace function public.jfb_founding_school_spots_left()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select greatest(0, 5 - (select count(*)::int from public.jfb_preregistrations where kind = 'school' and status = 'signed'));
$$;

revoke all on function public.jfb_founding_school_spots_left() from public;
grant execute on function public.jfb_founding_school_spots_left() to anon, authenticated;

-- A parent who deletes the account takes the pre-registration with it.
alter table public.jfb_preregistrations drop constraint jfb_preregistrations_user_id_fkey;
alter table public.jfb_preregistrations add constraint jfb_preregistrations_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;
