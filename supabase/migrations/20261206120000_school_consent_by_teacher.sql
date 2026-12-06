-- Student accounts made by the teacher, with the school's written consent.
--
-- Besides the parent's email (parent_consent 'pending' → 'given'), a teacher
-- can now create the accounts of a class themselves. Before that, they declare
-- that the school holds the written consent of a parent or guardian for each
-- student, and keeps it. Such students get parent_consent = 'school', with the
-- date, the privacy policy version and the teacher who declared it.

alter table public.jfb_children
  drop constraint if exists jfb_children_parent_consent_check,
  add constraint jfb_children_parent_consent_check
    check (parent_consent in ('not_needed', 'pending', 'given', 'school'));

alter table public.jfb_children
  add column if not exists parent_consent_by uuid references public.jfb_parents(id) on delete set null;

comment on column public.jfb_children.parent_consent_by is
  'For parent_consent = school: the teacher (jfb_parents.id) who declared that the school holds written parental consent.';

-- The admin's school numbers count the school's consents as given.
do $$
declare
  v_def text := pg_get_functiondef('public.jfb_admin_school_stats()'::regprocedure);
begin
  if position('parent_consent = ''given''' in v_def) = 0 then
    raise exception 'jfb_admin_school_stats: consent filter not found';
  end if;
  execute replace(v_def, 'parent_consent = ''given''', 'parent_consent in (''given'', ''school'')');
end $$;

notify pgrst, 'reload schema';
