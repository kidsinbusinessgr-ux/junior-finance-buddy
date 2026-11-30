-- Parental consent for students who join with a class code (GDPR art. 8,
-- law 4624/2019 art. 21: under 15, a parent consents, and we make reasonable
-- efforts to check it is the parent).
--
-- The student gives a parent's email when joining. The parent gets a link
-- (token) and agrees or refuses. Until then the student's account is
-- «pending» and the app shows only a waiting page. On agreement we keep the
-- date and the policy version, and drop the parent's email. On refusal, or
-- after 14 days without an answer, the student's account is deleted.
--
-- Home accounts are created by the parent, who consents at sign-up, so they
-- are «not_needed» here.

alter table public.jfb_children
  add column if not exists parent_consent text not null default 'not_needed',
  add column if not exists parent_consent_at timestamptz,
  add column if not exists parent_consent_version text;

alter table public.jfb_children
  drop constraint if exists jfb_children_parent_consent_check,
  add constraint jfb_children_parent_consent_check check (parent_consent in ('not_needed', 'pending', 'given'));

-- Only the server (service role) reads and writes this table.
create table if not exists public.jfb_parent_consents (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null unique references public.jfb_children(id) on delete cascade,
  token_hash text not null unique,
  parent_email text,
  status text not null default 'pending' check (status in ('pending', 'given')),
  sent_count integer not null default 0,
  last_sent_at timestamptz,
  decided_at timestamptz,
  policy_version text,
  created_at timestamptz not null default now()
);

alter table public.jfb_parent_consents enable row level security;
revoke all on public.jfb_parent_consents from public, anon, authenticated;

notify pgrst, 'reload schema';
