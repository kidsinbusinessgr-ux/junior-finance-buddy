-- «Η αγορά», phase 2: students are buyers too.
-- Every student has a shopping basket of 12 KidsCoins a day. It is separate
-- from their savings and does not carry over to the next day. They can buy up
-- to 3 pieces a day from each company (never their own), at today's price
-- (with the founder's offer or bundle if there is one), and rate it 👍 or 👎.
-- Each piece they buy uses the company's capacity and costs it materials.

create table if not exists public.jfb_market_purchases (
  id bigint generated always as identity primary key,
  day date not null,
  buyer_child_id uuid not null references public.jfb_children(id) on delete cascade,
  startup_id uuid not null references public.startups(id) on delete cascade,
  units integer not null check (units between 1 and 3),
  unit_price numeric not null,
  paid integer not null check (paid >= 0),
  materials integer not null default 0,
  rating smallint check (rating in (-1, 1)),
  created_at timestamptz not null default now()
);
create index if not exists jfb_market_purchases_buyer_day on public.jfb_market_purchases (buyer_child_id, day);
create index if not exists jfb_market_purchases_startup_day on public.jfb_market_purchases (startup_id, day);

alter table public.jfb_market_purchases enable row level security;
revoke all on public.jfb_market_purchases from anon, authenticated;

-- Materials for one piece at a price on a day (same rule as the market day).
create or replace function public.jfb_startup_unit_cost(p_startup_id uuid, p_price integer, p_day date)
returns integer language plpgsql stable security definer set search_path = public as $$
declare
  v_plan jsonb;
  v_ratio numeric := 0.35;
begin
  select plan into v_plan from startups where id = p_startup_id;
  if jsonb_typeof(v_plan -> 'costing') = 'object' and coalesce((v_plan -> 'costing' ->> 'price')::numeric, 0) > 0 then
    select least(greatest(coalesce(sum((x ->> 'eur')::numeric), 0) / (v_plan -> 'costing' ->> 'price')::numeric, 0.1), 0.9)
      into v_ratio
      from jsonb_array_elements(coalesce(v_plan -> 'costing' -> 'variable', '[]'::jsonb)) x;
  end if;
  return greatest(round(p_price * v_ratio), 1) + (select cost_add from jfb_market_event(p_day));
end;
$$;
revoke all on function public.jfb_startup_unit_cost(uuid, integer, date) from public, anon, authenticated;
grant execute on function public.jfb_startup_unit_cost(uuid, integer, date) to service_role;

create or replace function public.jfb_market_buy(p_child_id uuid, p_startup_id uuid, p_day date, p_units integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s startups%rowtype;
  md jfb_market_days%rowtype;
  v_unit_price numeric;
  v_paid integer;
  v_spent integer;
  v_mine integer;
  v_left integer;
  v_unit_cost integer;
  v_materials integer;
  v_first boolean;
  v_today_first boolean;
  v_customers integer;
  v_cash integer;
  v_valuation integer;
begin
  if p_units < 1 or p_units > 3 then raise exception 'Bad units'; end if;
  select * into s from startups where id = p_startup_id for update;
  if s.id is null then raise exception 'Unknown startup'; end if;
  if s.bankrupt_at is not null then raise exception 'Bankrupt'; end if;
  if s.child_id = p_child_id then raise exception 'Own company'; end if;

  select * into md from jfb_market_days where startup_id = p_startup_id and day = p_day;
  v_unit_price := coalesce(md.unit_price, s.price);
  v_paid := greatest(round(v_unit_price * p_units), 1);

  select coalesce(sum(paid), 0) into v_spent from jfb_market_purchases where buyer_child_id = p_child_id and day = p_day;
  if v_spent + v_paid > 12 then raise exception 'No basket'; end if;

  select coalesce(sum(units), 0) into v_mine from jfb_market_purchases
   where buyer_child_id = p_child_id and startup_id = p_startup_id and day = p_day;
  if v_mine + p_units > 3 then raise exception 'Limit'; end if;

  select s.team * 20 + s.equipment_value / 30 - coalesce(md.units, 0) - coalesce(sum(units), 0)
    into v_left from jfb_market_purchases where startup_id = p_startup_id and day = p_day;
  if v_left < p_units then raise exception 'Sold out'; end if;

  v_unit_cost := jfb_startup_unit_cost(p_startup_id, coalesce(md.price, s.price), p_day);
  v_materials := v_unit_cost * p_units;
  v_first := not exists (select 1 from jfb_market_purchases where buyer_child_id = p_child_id and startup_id = p_startup_id);
  v_today_first := v_mine = 0;

  insert into jfb_market_purchases (day, buyer_child_id, startup_id, units, unit_price, paid, materials)
  values (p_day, p_child_id, p_startup_id, p_units, v_unit_price, v_paid, v_materials);

  insert into jfb_startup_books (startup_id, month, sales, vat, materials)
  values (p_startup_id, date_trunc('month', p_day)::date, v_paid, round(v_paid * 24 / 124.0), v_materials)
  on conflict (startup_id, month) do update set
    sales = jfb_startup_books.sales + excluded.sales,
    vat = jfb_startup_books.vat + excluded.vat,
    materials = jfb_startup_books.materials + excluded.materials;

  v_customers := s.customers + case when v_first then 1 else 0 end;
  v_cash := greatest(s.cash + v_paid - v_materials, 0);
  v_valuation := jfb_startup_valuation(v_cash, v_customers, s.reputation, s.team);
  update startups set cash = v_cash, customers = v_customers, valuation = v_valuation where id = p_startup_id;

  insert into jfb_startup_history (startup_id, day, valuation, customers, cash, reputation)
  values (p_startup_id, p_day, v_valuation, v_customers, v_cash, s.reputation)
  on conflict (startup_id, day) do update set
    valuation = excluded.valuation, customers = excluded.customers, cash = excluded.cash;

  perform jfb_after_valuation_change(p_startup_id, s.valuation);

  if v_today_first and s.child_id is not null then
    insert into jfb_notifications (child_id, type, message)
    values (s.child_id, 'startup_sale',
      '🛒 Ένας μαθητής αγόρασε από την εταιρεία σου ' || s.name || ' και πλήρωσε ' || v_paid || ' 🪙.');
  end if;

  return jsonb_build_object('paid', v_paid, 'units', p_units, 'basketLeft', 12 - v_spent - v_paid,
                            'newCustomer', v_first, 'piecesLeft', v_left - p_units);
end;
$$;
revoke all on function public.jfb_market_buy(uuid, uuid, date, integer) from public, anon, authenticated;
grant execute on function public.jfb_market_buy(uuid, uuid, date, integer) to service_role;

-- 👍 or 👎 once a day for a company the student bought from today.
create or replace function public.jfb_market_rate(p_child_id uuid, p_startup_id uuid, p_day date, p_rating integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_rows integer;
  v_rep integer;
begin
  if p_rating not in (-1, 1) then raise exception 'Bad rating'; end if;
  if exists (select 1 from jfb_market_purchases where buyer_child_id = p_child_id and startup_id = p_startup_id
             and day = p_day and rating is not null) then
    raise exception 'Already rated';
  end if;
  update jfb_market_purchases set rating = p_rating
   where buyer_child_id = p_child_id and startup_id = p_startup_id and day = p_day;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then raise exception 'Not bought'; end if;
  update startups set reputation = least(greatest(reputation + p_rating, 0), 100)
   where id = p_startup_id and bankrupt_at is null
   returning reputation into v_rep;
  return jsonb_build_object('reputation', v_rep);
end;
$$;
revoke all on function public.jfb_market_rate(uuid, uuid, date, integer) from public, anon, authenticated;
grant execute on function public.jfb_market_rate(uuid, uuid, date, integer) to service_role;

-- The market day now leaves out the pieces students already bought today.
create or replace function public.jfb_market_day(
  p_startup_id uuid, p_day date, p_move text, p_price integer default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s startups%rowtype;
  ev record;
  v_price integer;
  v_cost integer;
  v_missed integer;
  v_customers integer;
  v_reputation integer;
  v_ratio numeric;
  v_unit_cost integer;
  v_per_buyer integer;
  v_unit_price numeric;
  v_repeats integer;
  v_boost numeric;
  v_active integer;
  v_same integer;
  v_mine numeric;
  v_others numeric;
  v_market integer;
  v_share numeric;
  v_noise numeric;
  v_buyers integer;
  v_capacity integer;
  v_units integer;
  v_lost integer;
  v_revenue integer;
  v_materials integer;
  v_wages integer;
  v_efka integer;
  v_new integer;
  v_left integer;
  v_cash integer;
  v_owed integer;
  v_valuation integer;
begin
  if p_move not in ('ad', 'offer', 'bundle', 'improve', 'care', 'rest') then raise exception 'Unknown move'; end if;
  select * into s from startups where id = p_startup_id for update;
  if s.id is null then raise exception 'Unknown startup'; end if;
  if s.bankrupt_at is not null then raise exception 'Bankrupt'; end if;
  if exists (select 1 from jfb_market_days where startup_id = p_startup_id and day = p_day) then
    raise exception 'Already played today';
  end if;

  v_price := coalesce(p_price, s.price);
  if v_price < 1 or v_price > 20 then raise exception 'Bad price'; end if;
  v_cost := jfb_market_move_cost(p_move);
  if s.cash < v_cost then raise exception 'No cash'; end if;
  select * into ev from jfb_market_event(p_day);

  -- Days away: loyal customers and reputation fade.
  v_missed := least(greatest(p_day - coalesce(s.last_market_date, p_day - 1) - 1, 0), 7);
  v_customers := floor(s.customers * power(0.95, v_missed));
  -- Reputation fades by itself (1 a day above 50); it must be kept up.
  v_reputation := greatest(s.reputation - 2 * v_missed - case when s.reputation > 50 then 1 else 0 end, 0);
  v_reputation := least(v_reputation + case p_move when 'improve' then 5 when 'care' then 2 when 'ad' then 1 else 0 end, 100);

  -- Materials per piece: from the founder's costing (euros), otherwise 35% of the price.
  v_ratio := 0.35;
  if jsonb_typeof(s.plan -> 'costing') = 'object' and coalesce((s.plan -> 'costing' ->> 'price')::numeric, 0) > 0 then
    select least(greatest(coalesce(sum((x ->> 'eur')::numeric), 0) / (s.plan -> 'costing' ->> 'price')::numeric, 0.1), 0.9)
      into v_ratio
      from jsonb_array_elements(coalesce(s.plan -> 'costing' -> 'variable', '[]'::jsonb)) x;
  end if;
  v_unit_cost := greatest(round(v_price * v_ratio), 1) + ev.cost_add;

  v_per_buyer := case when p_move = 'bundle' then 2 else 1 end;
  v_unit_price := case p_move when 'offer' then v_price * 0.8 when 'bundle' then v_price * 0.85 else v_price end;

  -- The same move in the last 3 days brings less each time.
  select count(*) into v_repeats from jfb_market_days
   where startup_id = p_startup_id and day >= p_day - 3 and move = p_move and p_move <> 'rest';
  v_boost := case p_move when 'ad' then 1.7 when 'offer' then 1.25 when 'bundle' then 1.15
                         when 'improve' then 1.0 when 'care' then 1.05 else 0.7 end;
  if v_boost > 1 then v_boost := 1 + (v_boost - 1) * power(0.6, v_repeats); end if;

  -- Active companies: not bankrupt and played in the last week (or new).
  with active as (
    select o.*, md.boost as today_boost, md.unit_price as today_unit_price
    from startups o
    left join jfb_market_days md on md.startup_id = o.id and md.day = p_day
    where o.bankrupt_at is null and o.id <> p_startup_id
      and greatest(coalesce(o.last_market_date, date '2000-01-01'), coalesce(o.last_decision_date, date '2000-01-01'),
                   o.created_at::date) >= p_day - 7
  )
  select count(*) + 1,
         count(*) filter (where a.sector = s.sector and s.sector <> 'other') + 1,
         coalesce(sum(jfb_market_pull(
           a.reputation, coalesce(a.today_unit_price, a.price), a.customers, coalesce(a.today_boost, 1.0),
           (select count(*) + 1 from active b where b.sector = a.sector and a.sector <> 'other' and b.id <> a.id)
             + case when a.sector = s.sector and s.sector <> 'other' then 1 else 0 end,
           case when a.sector = ev.sector then ev.sector_mult else 1.0 end)), 0)
    into v_active, v_same, v_others
    from active a;

  v_mine := jfb_market_pull(v_reputation, v_unit_price, v_customers, v_boost, v_same,
                            case when s.sector = ev.sector then ev.sector_mult else 1.0 end);
  v_market := round(15 * (v_active + 1) * ev.demand);
  -- The town's other shops take their part too (pull 1.2).
  v_share := v_mine / (v_mine + v_others + 1.2);
  v_noise := 0.85 + (abs(hashtext(p_startup_id::text || p_day::text)) % 31) / 100.0;
  v_buyers := round(v_market * v_share * v_noise);

  v_capacity := greatest(s.team * 20 + s.equipment_value / 30
    - (select coalesce(sum(units), 0) from jfb_market_purchases where startup_id = p_startup_id and day = p_day), 0);
  v_units := least(v_buyers * v_per_buyer, v_capacity);
  v_lost := v_buyers * v_per_buyer - v_units;
  v_buyers := ceil(v_units::numeric / v_per_buyer);

  v_revenue := round(v_units * v_unit_price);
  v_materials := v_units * v_unit_cost;
  v_wages := s.team * 6;
  v_efka := s.team * 2;

  v_new := round(v_buyers * (0.2 + v_reputation / 250.0));
  v_left := round(v_customers * case p_move when 'care' then 0.01 when 'rest' then 0.08 else case when v_price > 5 then 0.07 else 0.05 end end);
  v_customers := greatest(v_customers - v_left + v_new, 0);

  v_cash := s.cash - v_cost + v_revenue - v_materials - v_wages - v_efka;
  v_owed := greatest(-v_cash, 0);
  v_cash := greatest(v_cash, 0);

  insert into jfb_startup_books (startup_id, month, sales, vat, wages, efka, other, materials, owed)
  values (p_startup_id, date_trunc('month', p_day)::date, v_revenue, round(v_revenue * 24 / 124.0),
          v_wages, v_efka, -v_cost, v_materials, v_owed)
  on conflict (startup_id, month) do update set
    sales = jfb_startup_books.sales + excluded.sales,
    vat = jfb_startup_books.vat + excluded.vat,
    wages = jfb_startup_books.wages + excluded.wages,
    efka = jfb_startup_books.efka + excluded.efka,
    other = jfb_startup_books.other + excluded.other,
    materials = jfb_startup_books.materials + excluded.materials,
    owed = jfb_startup_books.owed + excluded.owed;

  v_valuation := jfb_startup_valuation(v_cash, v_customers, v_reputation, s.team);

  update startups set
    customers = v_customers, reputation = v_reputation, cash = v_cash, price = v_price,
    valuation = v_valuation, last_market_date = p_day
  where id = p_startup_id;

  insert into jfb_market_days (startup_id, day, move, move_cost, price, unit_price, boost, market_buyers, share,
                               buyers, units, lost_units, revenue, materials, wages, new_customers, left_customers,
                               customers, event)
  values (p_startup_id, p_day, p_move, v_cost, v_price, v_unit_price, v_boost, v_market, round(v_share, 4),
          v_buyers, v_units, v_lost, v_revenue, v_materials, v_wages + v_efka, v_new, v_left, v_customers, ev.code);

  insert into jfb_startup_history (startup_id, day, valuation, customers, cash, reputation)
  values (p_startup_id, p_day, v_valuation, v_customers, v_cash, v_reputation)
  on conflict (startup_id, day) do update set
    valuation = excluded.valuation, customers = excluded.customers,
    cash = excluded.cash, reputation = excluded.reputation;

  perform jfb_after_valuation_change(p_startup_id, s.valuation);

  return jsonb_build_object(
    'move', p_move, 'moveCost', v_cost, 'price', v_price, 'unitPrice', round(v_unit_price, 2), 'unitCost', v_unit_cost,
    'marketBuyers', v_market, 'share', round(v_share * 100, 1), 'buyers', v_buyers, 'units', v_units,
    'lostUnits', v_lost, 'capacity', v_capacity, 'revenue', v_revenue, 'materials', v_materials,
    'wages', v_wages + v_efka, 'profit', v_revenue - v_materials - v_wages - v_efka - v_cost,
    'newCustomers', v_new, 'leftCustomers', v_left, 'customers', v_customers, 'missed', v_missed,
    'repeats', v_repeats, 'competitors', v_active - 1, 'sameSector', v_same - 1, 'owed', v_owed,
    'event', ev.code, 'eventTitle', ev.title,
    'valuationBefore', s.valuation, 'valuationAfter', v_valuation
  );
end;
$$;
revoke all on function public.jfb_market_day(uuid, date, text, integer) from public, anon, authenticated;
grant execute on function public.jfb_market_day(uuid, date, text, integer) to service_role;
