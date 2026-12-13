-- «Η αγορά», phase 1: sales come from a shared market instead of
-- "customers × 2" every day.
--
-- * Every day the market has a limited number of buyers: 15 for every active
--   company plus 15 that also look at the town's other shops. Companies share
--   them, so when one wins buyers, the others lose them.
-- * A buyer picks by price, reputation, loyal customers and the founder's move
--   of the day (ad, offer, bundle, better product, customer care, nothing).
--   The same move again and again works less and less. Companies of the same
--   sector compete harder with each other.
-- * Each piece sold costs materials (from the founder's costing, otherwise 35%
--   of the price). A company makes only as much as its team can (20 pieces per
--   person a day, more with equipment). Every day 5% of the loyal customers leave.
-- * Weekly market events change demand or costs (gifts in December, rain,
--   dearer materials, a school fair…).
-- * Monthly profit now subtracts the materials.
-- * The decision card change (no more sales from the card) is in
--   20261213120100_market_decision_card.sql.

alter table public.startups
  add column if not exists sector text not null default 'other'
    check (sector in ('food', 'eco', 'fun', 'learn', 'style', 'tech', 'other')),
  add column if not exists price integer not null default 3 check (price between 1 and 20),
  add column if not exists last_market_date date;

alter table public.jfb_startup_books
  add column if not exists materials integer not null default 0;

create table if not exists public.jfb_market_days (
  startup_id uuid not null references public.startups(id) on delete cascade,
  day date not null,
  move text not null check (move in ('ad', 'offer', 'bundle', 'improve', 'care', 'rest')),
  move_cost integer not null default 0,
  price integer not null,          -- the list price that day
  unit_price numeric not null,     -- what one piece sold for (offer and bundle are cheaper)
  boost numeric not null,          -- how much the move raised interest
  market_buyers integer not null,  -- buyers in the whole market that day
  share numeric not null,          -- the part of them this company won
  buyers integer not null,
  units integer not null,
  lost_units integer not null,     -- wanted but the team could not make
  revenue integer not null,
  materials integer not null,
  wages integer not null,
  new_customers integer not null,
  left_customers integer not null,
  customers integer not null,      -- loyal customers after the day
  event text not null,
  primary key (startup_id, day)
);

alter table public.jfb_market_days enable row level security;
revoke all on public.jfb_market_days from anon, authenticated;
grant select on public.jfb_market_days to authenticated;
drop policy if exists "signed in read market days" on public.jfb_market_days;
create policy "signed in read market days" on public.jfb_market_days for select to authenticated using (true);

-- The market event of the week. December from the 10th is gift season.
create or replace function public.jfb_market_event(p_day date)
returns table (code text, title text, body text, demand numeric, sector text, sector_mult numeric, cost_add integer)
language sql immutable set search_path = public as $$
  with e(i, code, title, body, demand, sector, sector_mult, cost_add) as (values
    (0, 'normal', 'Μια συνηθισμένη εβδομάδα', 'Η αγορά είναι ήρεμη. Κερδίζει όποιος πείσει τους αγοραστές.', 1.0, null, 1.0, 0),
    (1, 'materials', 'Ακρίβυναν τα υλικά', 'Οι προμηθευτές ανέβασαν τις τιμές. Κάθε κομμάτι κοστίζει 1 KidsCoin παραπάνω.', 1.0, null, 1.0, 1),
    (2, 'fair', 'Σχολική γιορτή', 'Η γιορτή φέρνει κόσμο που πεινάει. Τα τρόφιμα πουλάνε περισσότερο.', 1.15, 'food', 1.5, 0),
    (3, 'rain', 'Εβδομάδα με βροχές', 'Λιγότεροι βγαίνουν για ψώνια. Η αγορά έχει λιγότερους αγοραστές.', 0.8, null, 1.0, 0),
    (4, 'green', 'Εβδομάδα για το περιβάλλον', 'Οι αγοραστές προτιμούν οικολογικά προϊόντα.', 1.0, 'eco', 1.5, 0),
    (5, 'exams', 'Εβδομάδα διαγωνισμάτων', 'Οι μαθητές ψάχνουν βοήθεια στο διάβασμα και διασκεδάζουν λιγότερο.', 0.95, 'learn', 1.5, 0),
    (6, 'trend', 'Νέα μόδα στα social media', 'Ό,τι είναι στιλάτο γίνεται viral. Τα ρούχα και τα αξεσουάρ πουλάνε περισσότερο.', 1.1, 'style', 1.4, 0),
    (7, 'tech', 'Βγήκε ένα νέο gadget', 'Όλοι μιλούν για τεχνολογία. Τα τεχνολογικά προϊόντα πουλάνε περισσότερο.', 1.05, 'tech', 1.4, 0),
    (8, 'gifts', 'Εποχή δώρων', 'Γιορτές! Περισσότεροι αγοραστές ψάχνουν δώρα, ιδίως παιχνίδια και αξεσουάρ.', 1.3, 'fun', 1.4, 0)
  )
  select code, title, body, demand, sector, sector_mult, cost_add from e
  where i = case
    when extract(month from p_day) = 12 and extract(day from p_day) >= 10 then 8
    when extract(month from p_day) = 1 and extract(day from p_day) <= 6 then 8
    else (((p_day - date '2026-01-05') / 7) % 8 + 8) % 8
  end;
$$;
grant execute on function public.jfb_market_event(date) to anon, authenticated;

-- How attractive a company is to a buyer.
drop function if exists public.jfb_market_pull(integer, numeric, integer, numeric, integer, numeric);
create or replace function public.jfb_market_pull(
  p_reputation numeric, p_unit_price numeric, p_customers numeric, p_boost numeric,
  p_same_sector numeric, p_sector_mult numeric
) returns numeric language sql immutable set search_path = public as $$
  select (0.5 + p_reputation / 100.0)
       * power(3.0 / greatest(p_unit_price, 0.5), 1.1)
       * p_boost
       * (1 + least(greatest(p_customers, 0), 100) / 80.0)
       * p_sector_mult
       / (1 + 0.35 * greatest(p_same_sector - 1, 0));
$$;

-- What a move costs and how much interest it brings before repeats.
create or replace function public.jfb_market_move_cost(p_move text)
returns integer language sql immutable set search_path = public as $$
  select case p_move when 'ad' then 6 when 'improve' then 10 when 'care' then 2 else 0 end;
$$;
grant execute on function public.jfb_market_move_cost(text) to anon, authenticated;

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

  v_capacity := s.team * 20 + s.equipment_value / 30;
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

-- Month closing: the profit now subtracts the materials.
create or replace function public.jfb_close_startup_books(p_month date)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_month date := date_trunc('month', p_month)::date;
  v_end date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  s startups%rowtype;
  b jfb_startup_books%rowtype;
  v_carried integer;
  v_fine integer;
  v_gemi integer;
  v_dep integer;
  v_loan_p integer;
  v_loan_i integer;
  v_profit integer;
  v_tax integer;
  v_bill integer;
  v_paid integer;
  v_debt integer;
  v_reputation integer;
  v_valuation integer;
  v_count integer := 0;
begin
  if v_month < date '2026-12-01' or v_end >= current_date then return 0; end if;

  for s in select * from startups where created_at::date <= v_end and bankrupt_at is null for update loop
    insert into jfb_startup_books (startup_id, month) values (s.id, v_month)
    on conflict (startup_id, month) do nothing;
    select * into b from jfb_startup_books where startup_id = s.id and month = v_month for update;
    if b.closed_at is not null then continue; end if;

    v_carried := s.debt;
    v_fine := ceil(v_carried * 0.10);
    v_gemi := case when extract(month from s.created_at) = extract(month from v_month)
                    and s.created_at < v_month then 30 else 0 end;
    v_dep := ceil(s.equipment_value * 0.05);
    v_loan_p := case when s.loan_months > 0 then ceil(s.loan_principal::numeric / s.loan_months) else 0 end;
    v_loan_i := case when s.loan_months > 0 then ceil(s.loan_interest::numeric / s.loan_months) else 0 end;

    v_profit := (b.sales - b.vat) - b.materials - b.wages - b.efka + b.other - b.setup - 40 - 15 - 15 - v_gemi - v_dep - v_loan_i;
    v_tax := jfb_startup_tax(s.legal_form, v_profit);
    v_bill := b.vat + 40 + 15 + 15 + v_gemi + v_tax + b.owed + v_carried + v_fine + v_loan_p + v_loan_i;
    v_paid := least(s.cash, v_bill);
    v_debt := v_bill - v_paid;
    v_reputation := case when v_debt > 0 then greatest(s.reputation - 5, 0) else s.reputation end;
    v_valuation := jfb_startup_valuation(s.cash - v_paid, s.customers, v_reputation, s.team);

    update jfb_startup_books set
      rent = 40, power = 15, accountant = 15, gemi = v_gemi, depreciation = v_dep, profit = v_profit, tax = v_tax,
      loan_paid = v_loan_p, interest = v_loan_i,
      carried = v_carried, fine = v_fine, paid = v_paid, unpaid = v_debt, closed_at = now()
    where startup_id = s.id and month = v_month;

    update startups set
      cash = s.cash - v_paid, reputation = v_reputation, valuation = v_valuation,
      equipment_value = s.equipment_value - v_dep,
      debt = v_debt,
      crisis_deadline = case when v_debt > 0 then current_date + 7 else null end,
      loan_principal = s.loan_principal - v_loan_p, loan_interest = s.loan_interest - v_loan_i,
      loan_months = greatest(s.loan_months - 1, 0)
    where id = s.id;

    insert into jfb_startup_history (startup_id, day, valuation, customers, cash, reputation)
    values (s.id, v_end, v_valuation, s.customers, s.cash - v_paid, v_reputation)
    on conflict (startup_id, day) do update set
      valuation = excluded.valuation, cash = excluded.cash, reputation = excluded.reputation;

    perform jfb_after_valuation_change(s.id, s.valuation);

    if s.child_id is not null then
      insert into jfb_notifications (child_id, type, message)
      values (s.child_id, 'startup_books',
        '📊 ' || s.name || ': έκλεισε ο μήνας. ' ||
        case when v_profit >= 0 then 'Κέρδος ' || v_profit else 'Ζημιά ' || abs(v_profit) end ||
        ' 🪙, πλήρωσες ' || v_paid || ' 🪙 σε φόρους και έξοδα.' ||
        case when v_debt > 0
             then ' 🚨 Χρωστάς ' || v_debt || ' 🪙. Έχεις 7 ημέρες να το πληρώσεις, αλλιώς η εταιρεία πτωχεύει.'
             else '' end);
    end if;

    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.jfb_close_startup_books(date) from public, anon, authenticated;
grant execute on function public.jfb_close_startup_books(date) to service_role;

-- Hiring and letting go, one person at a time (team 1 to 10). Hiring costs
-- 10 for finding and training the person; letting someone go costs 10 in
-- compensation (αποζημίωση). Each person makes 20 pieces a day and costs
-- 8 a day in wages and ΕΦΚΑ.
create or replace function public.jfb_change_team(p_startup_id uuid, p_delta integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s startups%rowtype;
  v_team integer;
  v_valuation integer;
begin
  if p_delta not in (-1, 1) then raise exception 'Bad change'; end if;
  select * into s from startups where id = p_startup_id for update;
  if s.id is null then raise exception 'Unknown startup'; end if;
  if s.bankrupt_at is not null then raise exception 'Bankrupt'; end if;
  v_team := s.team + p_delta;
  if v_team < 1 or v_team > 10 then raise exception 'Team limit'; end if;
  if s.cash < 10 then raise exception 'No cash'; end if;

  insert into jfb_startup_books (startup_id, month, other)
  values (p_startup_id, date_trunc('month', current_date)::date, -10)
  on conflict (startup_id, month) do update set other = jfb_startup_books.other - 10;

  v_valuation := jfb_startup_valuation(s.cash - 10, s.customers, s.reputation, v_team);
  update startups set team = v_team, cash = s.cash - 10, valuation = v_valuation where id = p_startup_id;
  perform jfb_after_valuation_change(p_startup_id, s.valuation);
  return jsonb_build_object('team', v_team, 'cash', s.cash - 10);
end;
$$;
revoke all on function public.jfb_change_team(uuid, integer) from public, anon, authenticated;
grant execute on function public.jfb_change_team(uuid, integer) to service_role;
