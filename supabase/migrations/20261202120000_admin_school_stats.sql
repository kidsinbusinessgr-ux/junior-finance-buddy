-- Founder dashboard: school numbers kept apart from families.
-- A student is a child with a class (class_id); a teacher is a jfb_parents row
-- with role 'teacher'. Only the server (service role) may call this.

create or replace function public.jfb_admin_school_stats()
returns json
language sql
security definer
set search_path = public
as $$
  with students as (
    select id, parent_consent, last_login_date from jfb_children where class_id is not null
  )
  select json_build_object(
    'teachers', (select count(*) from jfb_parents where role = 'teacher'),
    'classes', (select count(*) from jfb_classes),
    'students', (select count(*) from students),
    'consentGiven', (select count(*) from students where parent_consent = 'given'),
    'consentPending', (select count(*) from students where parent_consent = 'pending'),
    'active7d', (select count(*) from students where last_login_date >= current_date - 7),
    'active30d', (select count(*) from students where last_login_date >= current_date - 30),
    'newThisMonth', (select count(*) from jfb_children
                     where class_id is not null and created_at >= date_trunc('month', now())),
    'lessonsDone', (select count(*) from jfb_lesson_progress lp join students s on s.id = lp.child_id),
    'startups', (select count(*) from startups st join students s on s.id = st.child_id),
    'decisions', (select count(*) from jfb_startup_decisions d
                  join startups st on st.id = d.startup_id
                  join students s on s.id = st.child_id),
    'stockHolders', (select count(distinct h.child_id) from jfb_market_holdings h
                     join students s on s.id = h.child_id where h.shares > 0),
    'familyParents', (select count(*) from jfb_parents where role <> 'teacher'),
    'familyChildren', (select count(*) from jfb_children where class_id is null),
    'perClass', coalesce((
      select json_agg(row_to_json(c) order by c.created_at desc) from (
        select cl.name, cl.created_at, t.name as teacher, t.school,
               count(ch.id) as students,
               count(ch.id) filter (where ch.parent_consent = 'given') as consent_given,
               count(ch.id) filter (where ch.parent_consent = 'pending') as consent_pending,
               count(ch.id) filter (where ch.last_login_date >= current_date - 7) as active7d,
               (select count(*) from jfb_lesson_progress lp
                join jfb_children k on k.id = lp.child_id where k.class_id = cl.id) as lessons
        from jfb_classes cl
        join jfb_parents t on t.id = cl.teacher_id
        left join jfb_children ch on ch.class_id = cl.id
        group by cl.id, t.name, t.school
      ) c
    ), '[]'::json)
  );
$$;

revoke all on function public.jfb_admin_school_stats() from public, anon, authenticated;
grant execute on function public.jfb_admin_school_stats() to service_role;
