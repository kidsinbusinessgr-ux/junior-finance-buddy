-- Lesson 14 «Επενδύσεις: ρίσκο, απόδοση και υπομονή»: 250 XP (and KidsCoins = XP / 2).
create or replace function public.jfb_lesson_max_xp(p_lesson_id text)
returns integer language sql immutable set search_path = public as $$
  select case p_lesson_id
    when '1' then 100 when '2' then 150 when '3' then 150 when '4' then 200
    when '5' then 200 when '6' then 250 when '7' then 200 when '8' then 250
    when '9' then 250 when '10' then 300 when '11' then 300 when '12' then 250
    when '13' then 250 when '14' then 250
    else null end;
$$;
