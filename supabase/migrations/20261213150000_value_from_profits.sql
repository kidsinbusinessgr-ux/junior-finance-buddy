-- The company's value now comes from its profits, as in the real world.
--
--   value = what it owns − what it owes      (cash + equipment − debt − loan)
--         + 6 × the profit of the last 30 days
--         + 10 per loyal customer + 4 per reputation point
--
-- Before, value was cash + customers × 15 + reputation × 10 + team × 40, so a
-- company grew just by existing or hiring. Now a company that stops selling,
-- or sells at a loss, loses value.
--
-- Instead of changing the 14 functions that set startups.valuation, a trigger
-- recomputes it on every insert or update, and history rows take the same
-- value.

-- Profit of the last 30 days, before income tax: sales without VAT, minus
-- materials, wages and ΕΦΚΑ, the founder's moves, extra costs of Buddy's
-- orders, and the fixed costs (rent, power, accountant: 70 a month). Days
-- before the market opened (13 December 2026) are not counted.
create or replace function public.jfb_profit_30(p_startup_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  with since as (select current_date - 29 as d),
  market as (
    select coalesce(sum(revenue - round(revenue * 24 / 124.0) - materials - wages - move_cost), 0) as v
    from jfb_market_days, since where startup_id = p_startup_id and day >= since.d
  ),
  buys as (
    select coalesce(sum(paid - round(paid * 24 / 124.0) - materials), 0) as v
    from jfb_market_purchases, since where startup_id = p_startup_id and day >= since.d
  ),
  extra as (
    select coalesce(sum(extra_cost), 0) as v
    from jfb_buddy_orders, since where startup_id = p_startup_id and day >= since.d and status = 'accepted'
  ),
  fixed as (
    select round(70 * least(greatest(current_date - greatest(created_at::date, date '2026-12-13') + 1, 1), 30) / 30.0) as v
    from startups where id = p_startup_id
  )
  select (market.v + buys.v - extra.v - coalesce(fixed.v, 0))::integer
  from market, buys, extra left join fixed on true;
$$;
revoke all on function public.jfb_profit_30(uuid) from public, anon, authenticated;
grant execute on function public.jfb_profit_30(uuid) to service_role;

create or replace function public.jfb_company_value(
  p_startup_id uuid, p_cash integer, p_equipment integer, p_debt integer, p_loan integer,
  p_customers integer, p_reputation integer
) returns integer language sql stable security definer set search_path = public as $$
  select greatest(
    p_cash + coalesce(p_equipment, 0) - coalesce(p_debt, 0) - coalesce(p_loan, 0)
    + 6 * jfb_profit_30(p_startup_id)
    + 10 * coalesce(p_customers, 0) + 4 * coalesce(p_reputation, 0),
    0);
$$;
revoke all on function public.jfb_company_value(uuid, integer, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.jfb_company_value(uuid, integer, integer, integer, integer, integer, integer) to service_role;

-- The parts of the value, for the company page.
create or replace function public.jfb_company_value_parts(p_startup_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'owns', s.cash + s.equipment_value,
    'owes', s.debt + s.loan_principal,
    'profit30', jfb_profit_30(s.id),
    'customers', s.customers,
    'reputation', s.reputation,
    'value', s.valuation)
  from startups s where s.id = p_startup_id;
$$;
revoke all on function public.jfb_company_value_parts(uuid) from public, anon;
grant execute on function public.jfb_company_value_parts(uuid) to authenticated, service_role;

create or replace function public.jfb_startups_value_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.bankrupt_at is not null then return new; end if;
  new.valuation := jfb_company_value(new.id, new.cash, new.equipment_value, new.debt, new.loan_principal,
                                     new.customers, new.reputation);
  if tg_op = 'INSERT' then new.start_valuation := new.valuation; end if;
  return new;
end;
$$;
drop trigger if exists jfb_startups_value on public.startups;
create trigger jfb_startups_value before insert or update on public.startups
  for each row execute function public.jfb_startups_value_trigger();

create or replace function public.jfb_history_value_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.valuation := coalesce((select valuation from startups where id = new.startup_id), new.valuation);
  return new;
end;
$$;
drop trigger if exists jfb_history_value on public.jfb_startup_history;
create trigger jfb_history_value before insert or update on public.jfb_startup_history
  for each row execute function public.jfb_history_value_trigger();

-- The market day updates the company before it writes the day's row, so the
-- value is recomputed once more when the row is written.
create or replace function public.jfb_market_day_value_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update startups set valuation = valuation where id = new.startup_id;
  return null;
end;
$$;
drop trigger if exists jfb_market_day_value on public.jfb_market_days;
create trigger jfb_market_day_value after insert on public.jfb_market_days
  for each row execute function public.jfb_market_day_value_trigger();

-- Switch over: recompute every company. So that this month's race stays fair,
-- each company starts December from its new value (an added history row on
-- 30 November; companies founded in December get it as their start value).
update public.startups set valuation = valuation where bankrupt_at is null;

insert into public.jfb_startup_history (startup_id, day, valuation, customers, cash, reputation)
select id, date '2026-11-30', valuation, customers, cash, reputation
from public.startups where bankrupt_at is null and created_at < '2026-12-01'
on conflict (startup_id, day) do nothing;

update public.startups set start_valuation = valuation
where bankrupt_at is null and created_at >= '2026-12-01';

update public.jfb_startup_history h set valuation = s.valuation
from public.startups s where s.id = h.startup_id and h.day = current_date;
