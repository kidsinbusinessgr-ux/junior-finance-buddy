-- "Γίνε CEO", phase 3: crisis, bank loan, founder's capital and bankruptcy.
--
-- * Debt: what the cash couldn't pay at the month's closing is the company's
--   debt (startups.debt). It starts a liquidity crisis: 7 days to pay it.
-- * During the crisis (or any time) the founder can: pay the debt from the
--   cash, take a bank loan (50-300, 10% interest, 3 monthly instalments,
--   only with reputation 20+), put in their own KidsCoins as new capital
--   (new founder shares at today's price), or open a funding round (exists).
-- * If the debt is still there when the 7 days end, the company goes
--   bankrupt: it closes, its value is 0, investors' shares are worth nothing,
--   pending round pledges are given back. The founder's own KidsCoins are
--   safe (limited liability, ΙΚΕ). The founder gets the "learned from
--   failure" badge and can found a new company with new capital.

alter table public.startups
  add column if not exists debt integer not null default 0 check (debt >= 0),
  add column if not exists crisis_deadline date,
  add column if not exists bankrupt_at timestamptz,
  add column if not exists founder_shares numeric not null default 1000,
  add column if not exists loan_principal integer not null default 0,
  add column if not exists loan_interest integer not null default 0,
  add column if not exists loan_months integer not null default 0;

alter table public.jfb_startup_books
  add column if not exists loan_in integer not null default 0,      -- loan received
  add column if not exists loan_paid integer not null default 0,    -- loan capital repaid at closing
  add column if not exists interest integer not null default 0,     -- loan interest at closing (a cost)
  add column if not exists capital_in integer not null default 0,   -- founder's new capital
  add column if not exists debt_paid integer not null default 0;    -- old debt paid during the month

insert into jfb_achievements (key, name_gr, description_gr, icon, sort_order) values
  ('crisis_survivor', 'Βγήκα από την κρίση!', 'Η εταιρία σου πλήρωσε το χρέος της και σώθηκε', '💪', 30),
  ('learned_from_failure', 'Έμαθα από την αποτυχία', 'Η εταιρία σου πτώχευσε, αλλά έμαθες τι να κάνεις καλύτερα', '🌱', 31)
on conflict (key) do nothing;

-- A bankrupt company is closed: its money and shares don't move any more.
create or replace function public.jfb_block_bankrupt_changes()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.bankrupt_at is not null and (new.cash <> old.cash or new.total_shares <> old.total_shares
                                      or new.customers <> old.customers) then
    raise exception 'Company is bankrupt';
  end if;
  return new;
end;
$$;

drop trigger if exists jfb_startups_bankrupt on public.startups;
create trigger jfb_startups_bankrupt before update on public.startups
  for each row execute function public.jfb_block_bankrupt_changes();

-- The founder's own company, locked, or an error.
create or replace function public.jfb_my_open_startup(p_startup_id uuid)
returns startups language plpgsql security definer set search_path = public as $$
declare s startups%rowtype;
begin
  select * into s from startups where id = p_startup_id for update;
  if s.id is null or s.child_id is distinct from jfb_current_child() then
    raise exception 'Not your company' using errcode = '42501';
  end if;
  if s.bankrupt_at is not null then raise exception 'Company is bankrupt'; end if;
  return s;
end;
$$;

-- Pay the company's debt from its cash (as much as it has). Returns the debt left.
create or replace function public.jfb_pay_company_debt(p_startup_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare s startups%rowtype; v_pay integer;
begin
  s := jfb_my_open_startup(p_startup_id);
  v_pay := least(s.cash, s.debt);
  if v_pay <= 0 then return s.debt; end if;

  update startups set
    cash = cash - v_pay, debt = debt - v_pay,
    crisis_deadline = case when debt - v_pay = 0 then null else crisis_deadline end,
    valuation = jfb_startup_valuation(cash - v_pay, customers, reputation, team)
  where id = s.id;

  insert into jfb_startup_books (startup_id, month, debt_paid)
  values (s.id, date_trunc('month', current_date)::date, v_pay)
  on conflict (startup_id, month) do update set debt_paid = jfb_startup_books.debt_paid + excluded.debt_paid;

  if s.debt - v_pay = 0 and s.crisis_deadline is not null then
    perform jfb_give_badge(s.child_id, 'crisis_survivor');
  end if;
  perform jfb_after_valuation_change(s.id, s.valuation);
  return s.debt - v_pay;
end;
$$;

-- A bank loan: 50-300, 10% interest, paid back in 3 monthly instalments with
-- the month's bills. One loan at a time; the bank wants reputation 20+.
create or replace function public.jfb_take_loan(p_startup_id uuid, p_amount integer)
returns integer language plpgsql security definer set search_path = public as $$
declare s startups%rowtype;
begin
  s := jfb_my_open_startup(p_startup_id);
  if p_amount is null or p_amount < 50 or p_amount > 300 then raise exception 'Invalid amount'; end if;
  if s.loan_months > 0 then raise exception 'Loan already open'; end if;
  if s.reputation < 20 then raise exception 'Bank says no'; end if;

  update startups set
    cash = cash + p_amount,
    loan_principal = p_amount, loan_interest = round(p_amount * 0.10), loan_months = 3,
    valuation = jfb_startup_valuation(cash + p_amount, customers, reputation, team)
  where id = s.id;

  insert into jfb_startup_books (startup_id, month, loan_in)
  values (s.id, date_trunc('month', current_date)::date, p_amount)
  on conflict (startup_id, month) do update set loan_in = jfb_startup_books.loan_in + excluded.loan_in;

  perform jfb_after_valuation_change(s.id, s.valuation);
  return s.cash + p_amount;
end;
$$;

-- The founder puts their own KidsCoins into the company as new capital and
-- gets new shares at today's price. Returns the child's coins left.
create or replace function public.jfb_add_founder_capital(p_startup_id uuid, p_coins integer)
returns integer language plpgsql security definer set search_path = public as $$
declare s startups%rowtype; v_balance integer; v_shares numeric;
begin
  s := jfb_my_open_startup(p_startup_id);
  if p_coins is null or p_coins < 10 or p_coins > 1000 then raise exception 'Invalid amount'; end if;

  v_balance := jfb_apply_coins(s.child_id, -p_coins, 'investment',
    'Αύξηση κεφαλαίου στην εταιρία «' || left(s.name, 40) || '»', '🏢');
  v_shares := round(p_coins / (greatest(s.valuation, 1)::numeric / s.total_shares), 4);

  update startups set
    cash = cash + p_coins, share_capital = share_capital + p_coins,
    total_shares = total_shares + v_shares, founder_shares = founder_shares + v_shares,
    valuation = jfb_startup_valuation(cash + p_coins, customers, reputation, team)
  where id = s.id;

  insert into jfb_startup_books (startup_id, month, capital_in)
  values (s.id, date_trunc('month', current_date)::date, p_coins)
  on conflict (startup_id, month) do update set capital_in = jfb_startup_books.capital_in + excluded.capital_in;

  perform jfb_after_valuation_change(s.id, s.valuation);
  return v_balance;
end;
$$;

-- Closes a company for good. Called by jfb_check_bankruptcies.
create or replace function public.jfb_bankrupt_startup(p_startup_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s startups%rowtype; h record;
begin
  select * into s from startups where id = p_startup_id for update;
  if s.id is null or s.bankrupt_at is not null then return; end if;

  -- An open funding round ends now: its pledges go back to the investors.
  if s.round_ends_at is not null and s.round_ends_at > now() then
    update startups set round_ends_at = now() where id = s.id;
  end if;
  perform jfb_settle_startup_rounds(s.id);

  update startups set
    bankrupt_at = now(), valuation = 0, crisis_deadline = null, round_goal = null, round_ends_at = null
  where id = s.id;

  insert into jfb_startup_history (startup_id, day, valuation, customers, cash, reputation)
  values (s.id, current_date, 0, s.customers, s.cash, s.reputation)
  on conflict (startup_id, day) do update set valuation = 0;

  if s.child_id is not null then
    insert into jfb_notifications (child_id, type, message)
    values (s.child_id, 'startup',
      '🪦 Η ' || left(s.name, 40) || ' πτώχευσε, γιατί δεν πλήρωσε το χρέος της. Τα δικά σου KidsCoins είναι ασφαλή. ' ||
      'Δες τι πήγε στραβά και ξεκίνα μια νέα εταιρία.');
    perform jfb_give_badge(s.child_id, 'learned_from_failure');
  end if;

  for h in select distinct child_id from jfb_startup_holdings where startup_id = s.id and shares > 0 loop
    insert into jfb_notifications (child_id, type, message)
    values (h.child_id, 'startup',
      '🪦 Η ' || left(s.name, 40) || ' πτώχευσε. Τα μερίδιά σου δεν αξίζουν πια τίποτα. Αυτό είναι το ρίσκο κάθε επένδυσης.');
  end loop;
end;
$$;

-- The daily job: companies whose 7 days ran out with debt go bankrupt.
create or replace function public.jfb_check_bankruptcies()
returns integer language plpgsql security definer set search_path = public as $$
declare s record; v_count integer := 0;
begin
  for s in select id from startups
           where bankrupt_at is null and debt > 0 and crisis_deadline is not null and crisis_deadline < current_date loop
    perform jfb_bankrupt_startup(s.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Decisions: as in phase 2, but a bankrupt company takes none.
create or replace function public.jfb_guard_decision()
returns trigger language plpgsql set search_path = public as $$
begin
  if exists (select 1 from startups where id = new.startup_id and bankrupt_at is not null) then
    raise exception 'Company is bankrupt';
  end if;
  return new;
end;
$$;

drop trigger if exists jfb_decisions_not_bankrupt on public.jfb_startup_decisions;
create trigger jfb_decisions_not_bankrupt before insert on public.jfb_startup_decisions
  for each row execute function public.jfb_guard_decision();

-- Month closing: as in phase 2, plus the debt and the crisis, and the loan's
-- instalment (capital + interest; the interest is a cost).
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

    v_profit := (b.sales - b.vat) - b.wages - b.efka + b.other - b.setup - 40 - 15 - 15 - v_gemi - v_dep - v_loan_i;
    v_tax := greatest(round(v_profit * 0.22), 0);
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
             then ' 🚨 Χρωστάς ' || v_debt || ' 🪙. Έχεις 7 μέρες να το πληρώσεις, αλλιώς η εταιρία πτωχεύει.'
             else '' end);
    end if;

    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Leaderboards: bankrupt companies aren't in the race.
create or replace function public.jfb_startup_leaderboard()
returns table (id uuid, name text, emoji text, valuation integer, growth integer, ceo_streak integer)
language sql stable security definer set search_path = public as $$
  select s.id, s.name, s.emoji, s.valuation,
         s.valuation - coalesce((
           select h.valuation from jfb_startup_history h
           where h.startup_id = s.id and h.day <= current_date - 7
           order by h.day desc limit 1), s.start_valuation) as growth,
         case when s.last_decision_date >= current_date - 1 then s.ceo_streak else 0 end
  from startups s
  where s.bankrupt_at is null;
$$;

create or replace function public.jfb_startup_season_board(p_season date default null)
returns table (id uuid, name text, emoji text, valuation integer, growth integer)
language sql stable security definer set search_path = public as $$
  with season as (
    select date_trunc('month', coalesce(p_season, current_date))::date as starts,
           (date_trunc('month', coalesce(p_season, current_date)) + interval '1 month')::date as ends
  ),
  points as (
    select s.id, s.name, s.emoji, s.valuation as now_value, season.ends > current_date as running,
      coalesce((select h.valuation from jfb_startup_history h
                where h.startup_id = s.id and h.day < season.starts
                order by h.day desc limit 1), s.start_valuation) as start_value,
      (select h.valuation from jfb_startup_history h
       where h.startup_id = s.id and h.day >= season.starts and h.day < season.ends
       order by h.day desc limit 1) as last_in_season
    from startups s, season
    where s.created_at < season.ends
      and (s.bankrupt_at is null or s.bankrupt_at >= season.ends)
  )
  select id, name, emoji,
    case when running then now_value else coalesce(last_in_season, start_value) end,
    (case when running then now_value else coalesce(last_in_season, start_value) end) - start_value
  from points;
$$;

revoke all on function public.jfb_my_open_startup(uuid) from public, anon, authenticated;
revoke all on function public.jfb_bankrupt_startup(uuid) from public, anon, authenticated;
revoke all on function public.jfb_check_bankruptcies() from public, anon, authenticated;
revoke all on function public.jfb_close_startup_books(date) from public, anon, authenticated;
revoke all on function public.jfb_pay_company_debt(uuid) from public, anon;
revoke all on function public.jfb_take_loan(uuid, integer) from public, anon;
revoke all on function public.jfb_add_founder_capital(uuid, integer) from public, anon;
grant execute on function public.jfb_pay_company_debt(uuid) to authenticated;
grant execute on function public.jfb_take_loan(uuid, integer) to authenticated;
grant execute on function public.jfb_add_founder_capital(uuid, integer) to authenticated;
grant execute on function public.jfb_check_bankruptcies() to service_role;
grant execute on function public.jfb_close_startup_books(date) to service_role;
grant execute on function public.jfb_bankrupt_startup(uuid) to service_role;

notify pgrst, 'reload schema';
