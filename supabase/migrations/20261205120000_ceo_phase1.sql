-- "Γίνε CEO", phase 1: the company's starting capital comes from the lessons,
-- and the company has real running costs and Greek taxes (simplified).
--
-- * Lessons now give KidsCoins too: half the XP gained (best score only, so a
--   lesson can't be farmed). Lessons already finished get their coins once.
-- * Founding a company needs 300 KidsCoins of share capital (μετοχικό
--   κεφάλαιο), taken from the child. Founding costs 50 (ΓΕΜΗ 30, λογιστής 20),
--   so the company starts with 250 in cash.
-- * Every company keeps monthly books (jfb_startup_books). Each played day adds
--   sales (VAT 24% included), wages (6 per person) and ΕΦΚΑ (2 per person), and
--   the decision's own cash effect. At the end of the month the daily job
--   closes the books: rent 40, electricity 15, accountant 15, the yearly ΓΕΜΗ
--   fee 30 on the company's birthday month, the VAT collected, and 22% tax on
--   profit. What the cash can't cover is carried to next month with a 10% fine
--   and costs reputation. (Bankruptcy is phase 3.)
-- * Companies that already exist keep going; their books start this month.

-- ── Lessons give KidsCoins ────────────────────────────────────────────────────

create or replace function public.jfb_complete_lesson(
  p_child_id uuid, p_lesson_id text, p_lesson_title text, p_score integer, p_total integer
) returns integer language plpgsql security definer set search_path = public as $$
declare
  v_max integer := jfb_lesson_max_xp(p_lesson_id);
  v_earned integer;
  v_before integer;
  v_gain integer;
  v_coins integer;
begin
  if not jfb_is_child(p_child_id) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if v_max is null then raise exception 'Unknown lesson'; end if;
  if p_total is null or p_total <= 0 or p_total > 50 or p_score is null or p_score < 0 or p_score > p_total then
    raise exception 'Invalid score';
  end if;

  v_earned := round(v_max * p_score::numeric / p_total);

  select xp_earned into v_before from jfb_lesson_progress
  where child_id = p_child_id and lesson_id = p_lesson_id for update;

  if v_before is null then
    insert into jfb_lesson_progress (child_id, lesson_id, lesson_title, xp_earned, coins_earned)
    values (p_child_id, p_lesson_id, left(coalesce(p_lesson_title, ''), 120), v_earned, 0);
    v_gain := v_earned;
  elsif v_earned > v_before then
    update jfb_lesson_progress set xp_earned = v_earned, completed_at = now()
    where child_id = p_child_id and lesson_id = p_lesson_id;
    v_gain := v_earned - v_before;
  else
    v_gain := 0;
  end if;

  if v_gain > 0 then
    update jfb_children
    set xp = coalesce(xp, 0) + v_gain,
        level = jfb_xp_to_level(coalesce(xp, 0) + v_gain)
    where id = p_child_id;

    v_coins := round(v_gain / 2.0);
    if v_coins > 0 then
      perform jfb_apply_coins(p_child_id, v_coins, 'lesson',
        'Μάθημα: ' || left(coalesce(nullif(p_lesson_title, ''), p_lesson_id), 80), '📚');
      update jfb_lesson_progress set coins_earned = coalesce(coins_earned, 0) + v_coins
      where child_id = p_child_id and lesson_id = p_lesson_id;
    end if;
  end if;

  return v_gain;
end;
$$;

-- Lessons finished before today: their coins, once.
do $$
declare r record; v integer;
begin
  for r in select child_id, sum(xp_earned) as xp from jfb_lesson_progress
           where coalesce(coins_earned, 0) = 0 and xp_earned > 0 group by child_id loop
    v := round(r.xp / 2.0);
    if v > 0 then
      perform jfb_apply_coins(r.child_id, v, 'lesson', 'Τα μαθήματα που είχες ήδη τελειώσει', '📚');
    end if;
  end loop;
  update jfb_lesson_progress set coins_earned = round(xp_earned / 2.0)
  where coalesce(coins_earned, 0) = 0 and xp_earned > 0;
end $$;

-- ── Founding with share capital ───────────────────────────────────────────────

alter table public.startups
  add column if not exists share_capital integer not null default 0,
  add column if not exists start_valuation integer not null default 640;

-- Creates the signed-in child's company: takes 300 KidsCoins (fails with
-- 'Not enough coins'), pays the founding costs and opens this month's books.
-- Called only by the server (service role), which checks the texts.
create or replace function public.jfb_found_startup(p_child_id uuid, p_fields jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_capital constant integer := 300;
  v_setup constant integer := 50;
  v_id uuid;
  v_cash integer := v_capital - v_setup;
  v_valuation integer := jfb_startup_valuation(v_capital - v_setup, 0, 50, 1);
  v_name text := p_fields->>'name';
begin
  perform jfb_apply_coins(p_child_id, -v_capital, 'investment',
    'Ίδρυση της εταιρίας «' || left(v_name, 40) || '»: μετοχικό κεφάλαιο', '🏢');

  insert into startups (name, emoji, creator_name, problem, solution, customer, model, coins_raised,
                        child_id, plan, cash, valuation, start_valuation, share_capital)
  values (v_name, p_fields->>'emoji', p_fields->>'creator_name', p_fields->>'problem', p_fields->>'solution',
          p_fields->>'customer', p_fields->>'model', 0, p_child_id, coalesce(p_fields->'plan', '{}'::jsonb),
          v_cash, v_valuation, v_valuation, v_capital)
  returning id into v_id;

  insert into jfb_startup_books (startup_id, month, setup)
  values (v_id, date_trunc('month', current_date)::date, v_setup);

  insert into jfb_startup_history (startup_id, day, valuation, customers, cash, reputation)
  values (v_id, current_date, v_valuation, 0, v_cash, 50)
  on conflict (startup_id, day) do nothing;

  return v_id;
end;
$$;

-- ── Monthly books ─────────────────────────────────────────────────────────────

create table if not exists public.jfb_startup_books (
  startup_id uuid not null references public.startups(id) on delete cascade,
  month date not null check (month = date_trunc('month', month)::date),
  sales integer not null default 0,        -- what customers paid, VAT included
  vat integer not null default 0,          -- the VAT inside the sales (owed to the state)
  wages integer not null default 0,
  efka integer not null default 0,
  other integer not null default 0,        -- cash effects of the daily decisions (+/-)
  setup integer not null default 0,        -- founding costs (ΓΕΜΗ, λογιστής)
  rent integer not null default 0,
  power integer not null default 0,
  accountant integer not null default 0,
  gemi integer not null default 0,
  profit integer,                          -- before tax, set when the month closes
  tax integer not null default 0,
  carried integer not null default 0,      -- unpaid from last month
  fine integer not null default 0,
  paid integer not null default 0,         -- paid from cash at closing
  unpaid integer not null default 0,       -- carried to next month
  closed_at timestamptz,
  primary key (startup_id, month)
);

alter table public.jfb_startup_books enable row level security;

-- The founder (and their parent) read their company's books; writes are server-only.
drop policy if exists "founder reads books" on public.jfb_startup_books;
create policy "founder reads books" on public.jfb_startup_books for select to authenticated
  using (exists (select 1 from startups s where s.id = startup_id
                 and (jfb_is_child(s.child_id) or jfb_is_parent_of(s.child_id))));

-- Daily decision: as before, plus the day's line in this month's books.
create or replace function public.jfb_apply_startup_decision(
  p_startup_id uuid, p_day date, p_card_id text, p_choice integer,
  p_customers integer, p_cash integer, p_reputation integer, p_team integer
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s startups%rowtype;
  v_missed integer;
  v_base_customers integer;
  v_base_reputation integer;
  v_customers integer;
  v_reputation integer;
  v_team integer;
  v_cash integer;
  v_revenue integer;
  v_costs integer;
  v_streak integer;
  v_valuation integer;
  v_effects jsonb;
begin
  select * into s from startups where id = p_startup_id for update;
  if s.id is null then raise exception 'Unknown startup'; end if;
  if exists (select 1 from jfb_startup_decisions where startup_id = p_startup_id and day = p_day) then
    raise exception 'Already decided today';
  end if;

  v_missed := least(greatest(p_day - coalesce(s.last_decision_date, p_day - 1) - 1, 0), 7);
  v_base_reputation := greatest(s.reputation - 3 * v_missed, 0);
  v_base_customers := floor(s.customers * (1 - 0.05 * v_missed));

  v_customers := greatest(v_base_customers + p_customers, 0);
  v_reputation := least(greatest(v_base_reputation + p_reputation, 0), 100);
  v_team := least(greatest(s.team + p_team, 1), 50);
  v_cash := greatest(s.cash + p_cash, 0);

  v_revenue := v_customers * 2;
  v_costs := v_team * 8;   -- wages 6 + ΕΦΚΑ 2 per person

  v_effects := jsonb_build_object(
    'customers', v_customers - v_base_customers,
    'cash', v_cash - s.cash,
    'reputation', v_reputation - v_base_reputation,
    'team', v_team - s.team,
    'revenue', v_revenue, 'costs', v_costs, 'missed', v_missed,
    'vat', round(v_revenue * 24 / 124.0),
    'valuationBefore', s.valuation
  );

  insert into jfb_startup_books (startup_id, month, sales, vat, wages, efka, other)
  values (p_startup_id, date_trunc('month', p_day)::date, v_revenue, round(v_revenue * 24 / 124.0),
          v_team * 6, v_team * 2, v_cash - s.cash)
  on conflict (startup_id, month) do update set
    sales = jfb_startup_books.sales + excluded.sales,
    vat = jfb_startup_books.vat + excluded.vat,
    wages = jfb_startup_books.wages + excluded.wages,
    efka = jfb_startup_books.efka + excluded.efka,
    other = jfb_startup_books.other + excluded.other;

  v_cash := greatest(v_cash + v_revenue - v_costs, 0);
  v_streak := case when s.last_decision_date = p_day - 1 then s.ceo_streak + 1 else 1 end;
  v_valuation := jfb_startup_valuation(v_cash, v_customers, v_reputation, v_team);
  v_effects := v_effects || jsonb_build_object('valuationAfter', v_valuation);

  update startups set
    customers = v_customers, reputation = v_reputation, team = v_team, cash = v_cash,
    valuation = v_valuation, ceo_streak = v_streak, last_decision_date = p_day
  where id = p_startup_id;

  insert into jfb_startup_decisions (startup_id, day, card_id, choice, effects)
  values (p_startup_id, p_day, p_card_id, p_choice, v_effects);

  insert into jfb_startup_history (startup_id, day, valuation, customers, cash, reputation)
  values (p_startup_id, p_day, v_valuation, v_customers, v_cash, v_reputation)
  on conflict (startup_id, day) do update set
    valuation = excluded.valuation, customers = excluded.customers,
    cash = excluded.cash, reputation = excluded.reputation;

  perform jfb_after_valuation_change(p_startup_id, s.valuation);
  if v_streak >= 7 then perform jfb_give_badge(s.child_id, 'ceo_streak_7'); end if;

  return v_effects || jsonb_build_object('streak', v_streak);
end;
$$;

-- Closes one month's books for every company (once). Called by the daily job
-- with last month. Returns how many companies were closed now.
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
  v_profit integer;
  v_tax integer;
  v_bill integer;
  v_paid integer;
  v_reputation integer;
  v_valuation integer;
  v_count integer := 0;
begin
  -- Books started in December 2026; nothing to close before, nor a month still running.
  if v_month < date '2026-12-01' or v_end >= current_date then return 0; end if;

  for s in select * from startups where created_at::date <= v_end for update loop
    insert into jfb_startup_books (startup_id, month) values (s.id, v_month)
    on conflict (startup_id, month) do nothing;
    select * into b from jfb_startup_books where startup_id = s.id and month = v_month for update;
    if b.closed_at is not null then continue; end if;

    select coalesce(unpaid, 0) into v_carried from jfb_startup_books
    where startup_id = s.id and month = (v_month - interval '1 month')::date;
    v_carried := coalesce(v_carried, 0);
    v_fine := ceil(v_carried * 0.10);
    v_gemi := case when extract(month from s.created_at) = extract(month from v_month)
                    and s.created_at < v_month then 30 else 0 end;

    v_profit := (b.sales - b.vat) - b.wages - b.efka + b.other - b.setup - 40 - 15 - 15 - v_gemi;
    v_tax := greatest(round(v_profit * 0.22), 0);
    -- Wages, ΕΦΚΑ, the decisions and the founding costs were paid on the day;
    -- now: VAT, rent, electricity, accountant, ΓΕΜΗ, tax and last month's debt.
    v_bill := b.vat + 40 + 15 + 15 + v_gemi + v_tax + v_carried + v_fine;
    v_paid := least(s.cash, v_bill);
    v_reputation := case when v_bill > v_paid then greatest(s.reputation - 5, 0) else s.reputation end;
    v_valuation := jfb_startup_valuation(s.cash - v_paid, s.customers, v_reputation, s.team);

    update jfb_startup_books set
      rent = 40, power = 15, accountant = 15, gemi = v_gemi, profit = v_profit, tax = v_tax,
      carried = v_carried, fine = v_fine, paid = v_paid, unpaid = v_bill - v_paid, closed_at = now()
    where startup_id = s.id and month = v_month;

    update startups set cash = s.cash - v_paid, reputation = v_reputation, valuation = v_valuation
    where id = s.id;

    -- The month's last point on the chart includes the bills, so they count in that season.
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
        case when v_bill > v_paid then ' Χρωστάς ακόμα ' || (v_bill - v_paid) || ' 🪙.' else '' end);
    end if;

    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Leaderboard and seasons start from each company's own starting value.
create or replace function public.jfb_startup_leaderboard()
returns table (id uuid, name text, emoji text, valuation integer, growth integer, ceo_streak integer)
language sql stable security definer set search_path = public as $$
  select s.id, s.name, s.emoji, s.valuation,
         s.valuation - coalesce((
           select h.valuation from jfb_startup_history h
           where h.startup_id = s.id and h.day <= current_date - 7
           order by h.day desc limit 1), s.start_valuation) as growth,
         case when s.last_decision_date >= current_date - 1 then s.ceo_streak else 0 end
  from startups s;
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
  )
  select id, name, emoji,
    case when running then now_value else coalesce(last_in_season, start_value) end,
    (case when running then now_value else coalesce(last_in_season, start_value) end) - start_value
  from points;
$$;

revoke all on function public.jfb_found_startup(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.jfb_close_startup_books(date) from public, anon, authenticated;
grant execute on function public.jfb_found_startup(uuid, jsonb) to service_role;
grant execute on function public.jfb_close_startup_books(date) to service_role;
revoke all on function public.jfb_apply_startup_decision(uuid, date, text, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.jfb_apply_startup_decision(uuid, date, text, integer, integer, integer, integer, integer) to service_role;
grant select on public.jfb_startup_books to authenticated;

notify pgrst, 'reload schema';
