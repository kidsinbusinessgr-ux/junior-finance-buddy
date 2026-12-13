-- «Η αγορά», phase 3: every day Buddy offers each company an order.
-- The founder decides whether it is worth it. Four kinds:
--   bulk   many pieces at a discount; uses most of today's capacity
--   rush   few pieces at a high price, plus an extra cost for the hurry
--   custom pieces made to order: a better price, extra materials, reputation +2
--   trap   many pieces at a price that does not cover the cost (a loss)
-- Accepted orders are delivered at once and use the team's capacity, so the
-- pieces are no longer free for the market or the students.

alter table public.jfb_market_purchases alter column buyer_child_id drop not null;
alter table public.jfb_market_purchases drop constraint if exists jfb_market_purchases_units_check;
alter table public.jfb_market_purchases add constraint jfb_market_purchases_units_check
  check (units >= 1 and (buyer_child_id is null or units <= 3));

create table if not exists public.jfb_buddy_orders (
  startup_id uuid not null references public.startups(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('bulk', 'rush', 'custom', 'trap')),
  units integer not null check (units > 0),
  unit_price integer not null,
  unit_cost integer not null,
  extra_cost integer not null default 0,
  reputation integer not null default 0,
  status text not null default 'open' check (status in ('open', 'accepted', 'declined')),
  profit integer,
  answered_at timestamptz,
  primary key (startup_id, day)
);
alter table public.jfb_buddy_orders enable row level security;
revoke all on public.jfb_buddy_orders from anon, authenticated;

-- Today's order for a company (made the first time it is asked for).
create or replace function public.jfb_buddy_order(p_startup_id uuid, p_day date)
returns jfb_buddy_orders language plpgsql security definer set search_path = public as $$
declare
  s startups%rowtype;
  o jfb_buddy_orders%rowtype;
  v_h integer;
  v_kind text;
  v_cap integer;
  v_cost integer;
  v_units integer;
  v_price integer;
  v_extra integer := 0;
  v_rep integer := 1;
begin
  select * into o from jfb_buddy_orders where startup_id = p_startup_id and day = p_day;
  if o.startup_id is not null then return o; end if;
  select * into s from startups where id = p_startup_id;
  if s.id is null or s.bankrupt_at is not null then return null; end if;

  v_h := abs(hashtext(p_startup_id::text || p_day::text || 'buddy')) % 10;
  v_kind := case when v_h <= 3 then 'bulk' when v_h <= 5 then 'rush' when v_h <= 7 then 'custom' else 'trap' end;
  v_cap := s.team * 20 + s.equipment_value / 30;
  v_cost := jfb_startup_unit_cost(p_startup_id, s.price, p_day);

  if v_kind = 'bulk' then
    v_units := greatest(round(v_cap * 0.6), 4);
    v_price := greatest(round(s.price * 0.75), v_cost + 1);
  elsif v_kind = 'rush' then
    v_units := greatest(round(v_cap * 0.25), 4);
    v_price := greatest(round(s.price * 1.5), v_cost + 2);
    v_extra := 6;
  elsif v_kind = 'custom' then
    v_units := greatest(round(v_cap * 0.3), 4);
    v_price := greatest(round(s.price * 1.4), v_cost + 2);
    v_cost := v_cost + 1;
    v_rep := 2;
  else
    v_units := greatest(round(v_cap * 0.5), 4);
    v_price := greatest(v_cost - 1, 1);
    v_extra := 4;
    v_rep := 0;
  end if;

  insert into jfb_buddy_orders (startup_id, day, kind, units, unit_price, unit_cost, extra_cost, reputation)
  values (p_startup_id, p_day, v_kind, v_units, v_price, v_cost, v_extra, v_rep)
  on conflict (startup_id, day) do nothing;
  select * into o from jfb_buddy_orders where startup_id = p_startup_id and day = p_day;
  return o;
end;
$$;
revoke all on function public.jfb_buddy_order(uuid, date) from public, anon, authenticated;
grant execute on function public.jfb_buddy_order(uuid, date) to service_role;

create or replace function public.jfb_buddy_answer(p_startup_id uuid, p_day date, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s startups%rowtype;
  o jfb_buddy_orders%rowtype;
  v_left integer;
  v_revenue integer;
  v_materials integer;
  v_profit integer;
  v_cash integer;
  v_rep integer;
  v_valuation integer;
begin
  select * into s from startups where id = p_startup_id for update;
  if s.id is null then raise exception 'Unknown startup'; end if;
  if s.bankrupt_at is not null then raise exception 'Bankrupt'; end if;
  select * into o from jfb_buddy_orders where startup_id = p_startup_id and day = p_day for update;
  if o.startup_id is null then raise exception 'No order'; end if;
  if o.status <> 'open' then raise exception 'Already answered'; end if;

  v_revenue := o.units * o.unit_price;
  v_materials := o.units * o.unit_cost;
  v_profit := v_revenue - v_materials - o.extra_cost;

  if not p_accept then
    update jfb_buddy_orders set status = 'declined', profit = v_profit, answered_at = now()
     where startup_id = p_startup_id and day = p_day;
    return jsonb_build_object('accepted', false, 'profit', v_profit);
  end if;

  select s.team * 20 + s.equipment_value / 30
         - coalesce((select units from jfb_market_days where startup_id = p_startup_id and day = p_day), 0)
         - coalesce(sum(units), 0)
    into v_left from jfb_market_purchases where startup_id = p_startup_id and day = p_day;
  if v_left < o.units then raise exception 'No capacity'; end if;
  if s.cash + v_revenue - v_materials - o.extra_cost < 0 then raise exception 'No cash'; end if;

  insert into jfb_market_purchases (day, buyer_child_id, startup_id, units, unit_price, paid, materials)
  values (p_day, null, p_startup_id, o.units, o.unit_price, v_revenue, v_materials);

  insert into jfb_startup_books (startup_id, month, sales, vat, materials, other)
  values (p_startup_id, date_trunc('month', p_day)::date, v_revenue, round(v_revenue * 24 / 124.0), v_materials, -o.extra_cost)
  on conflict (startup_id, month) do update set
    sales = jfb_startup_books.sales + excluded.sales,
    vat = jfb_startup_books.vat + excluded.vat,
    materials = jfb_startup_books.materials + excluded.materials,
    other = jfb_startup_books.other + excluded.other;

  v_cash := s.cash + v_revenue - v_materials - o.extra_cost;
  v_rep := least(s.reputation + o.reputation, 100);
  v_valuation := jfb_startup_valuation(v_cash, s.customers, v_rep, s.team);
  update startups set cash = v_cash, reputation = v_rep, valuation = v_valuation where id = p_startup_id;

  insert into jfb_startup_history (startup_id, day, valuation, customers, cash, reputation)
  values (p_startup_id, p_day, v_valuation, s.customers, v_cash, v_rep)
  on conflict (startup_id, day) do update set
    valuation = excluded.valuation, cash = excluded.cash, reputation = excluded.reputation;

  update jfb_buddy_orders set status = 'accepted', profit = v_profit, answered_at = now()
   where startup_id = p_startup_id and day = p_day;

  perform jfb_after_valuation_change(p_startup_id, s.valuation);
  return jsonb_build_object('accepted', true, 'profit', v_profit, 'cash', v_cash, 'reputation', v_rep);
end;
$$;
revoke all on function public.jfb_buddy_answer(uuid, date, boolean) from public, anon, authenticated;
grant execute on function public.jfb_buddy_answer(uuid, date, boolean) to service_role;
