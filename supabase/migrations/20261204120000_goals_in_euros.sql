-- Savings goals count real euros, not KidsCoins: the child writes down what
-- they put aside (piggy bank, account), and nothing is taken from the game's
-- coins. The old *_coins columns stay for now (1 🪙 was €0,10).
alter table public.jfb_savings_goals
  add column if not exists target_cents integer,
  add column if not exists saved_cents integer not null default 0,
  add column if not exists weekly_cents integer;

update public.jfb_savings_goals
set target_cents = coalesce(target_cents, target_coins * 10),
    saved_cents = greatest(saved_cents, saved_coins * 10),
    weekly_cents = coalesce(weekly_cents, weekly_coins * 10);

alter table public.jfb_savings_goals
  alter column target_coins set default 0,
  alter column target_cents set not null;

alter table public.jfb_savings_goals
  add constraint jfb_savings_goals_cents_check
  check (target_cents > 0 and saved_cents >= 0 and (weekly_cents is null or weekly_cents > 0));

-- The child puts euros aside for a goal (or takes some back, with a negative amount).
create or replace function public.jfb_goal_put_aside(p_goal_id uuid, p_cents integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_child uuid; v_saved integer; v_target integer; v_new integer;
begin
  select child_id, saved_cents, target_cents into v_child, v_saved, v_target
  from jfb_savings_goals where id = p_goal_id for update;
  if v_child is null or not jfb_is_child(v_child) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_cents is null or p_cents = 0 or abs(p_cents) > 10000000 then raise exception 'Invalid amount'; end if;
  v_new := greatest(v_saved + p_cents, 0);
  update jfb_savings_goals
  set saved_cents = v_new, completed = v_new >= v_target
  where id = p_goal_id;
end;
$$;

revoke all on function public.jfb_goal_put_aside(uuid, integer) from public, anon;
grant execute on function public.jfb_goal_put_aside(uuid, integer) to authenticated;

-- A parent sees only the month's totals of the child's money book, never the
-- entries themselves. Teachers get nothing: a student's money is private.
create or replace function public.jfb_parent_ledger_summary(p_child_id uuid, p_month date)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare v_ok boolean;
begin
  select exists (
    select 1 from jfb_children c join jfb_parents p on p.id = c.parent_id
    where c.id = p_child_id and p.user_id = auth.uid() and p.role <> 'teacher'
  ) into v_ok;
  if not v_ok then raise exception 'Not allowed' using errcode = '42501'; end if;

  return (
    with m as (
      select * from jfb_ledger
      where child_id = p_child_id
        and occurred_on >= date_trunc('month', p_month)::date
        and occurred_on < (date_trunc('month', p_month) + interval '1 month')::date
    )
    select json_build_object(
      'income', coalesce((select sum(amount_cents) from m where kind = 'income'), 0),
      'spent', coalesce((select sum(amount_cents) from m where kind = 'expense'), 0),
      'needs', coalesce((select sum(amount_cents) from m where kind = 'expense' and is_need), 0),
      'wants', coalesce((select sum(amount_cents) from m where kind = 'expense' and is_need = false), 0),
      'entries', (select count(*) from m),
      'topCategory', (select category from m where kind = 'expense'
                      group by category order by sum(amount_cents) desc limit 1)
    )
  );
end;
$$;

revoke all on function public.jfb_parent_ledger_summary(uuid, date) from public, anon;
grant execute on function public.jfb_parent_ledger_summary(uuid, date) to authenticated;
