-- "Γίνε CEO", phase 2: daily challenges a CEO accepts or declines, surprises
-- that can't be declined, equipment and sponsorships.
--
-- * Equipment (startups.equipment_value): buying it is an investment, not a
--   cost of the month. It raises sales per customer (up to +50% at 600), and
--   loses 5% of its value every month (απόσβεση), which counts as a cost in
--   the books and lowers the tax, without taking cash.
-- * A choice can cost more than the cash in the till only when it can't be
--   avoided (a surprise). The part the cash can't cover is owed (books.owed)
--   and paid with the month's bills.
-- * The server picks the card and the outcome (some choices are a gamble);
--   the browser never sends effects.

alter table public.startups
  add column if not exists equipment_value integer not null default 0 check (equipment_value >= 0);

alter table public.jfb_startup_books
  add column if not exists equipment integer not null default 0,     -- equipment bought this month
  add column if not exists depreciation integer not null default 0,  -- set at closing
  add column if not exists owed integer not null default 0;          -- surprises the cash couldn't cover

drop function if exists public.jfb_apply_startup_decision(uuid, date, text, integer, integer, integer, integer, integer);

create or replace function public.jfb_apply_startup_decision(
  p_startup_id uuid, p_day date, p_card_id text, p_choice integer,
  p_customers integer, p_cash integer, p_reputation integer, p_team integer,
  p_equipment integer default 0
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
  v_owed integer;
  v_equipment integer;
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
  v_owed := greatest(-(s.cash + p_cash), 0);
  v_cash := greatest(s.cash + p_cash, 0);
  v_equipment := greatest(s.equipment_value + greatest(p_equipment, 0), 0);

  -- Equipment makes each customer worth more: up to +50% at 600.
  v_revenue := round(v_customers * 2 * (1 + least(v_equipment, 600) / 1200.0));
  v_costs := v_team * 8;   -- wages 6 + ΕΦΚΑ 2 per person

  v_effects := jsonb_build_object(
    'customers', v_customers - v_base_customers,
    'cash', s.cash + p_cash - s.cash,
    'reputation', v_reputation - v_base_reputation,
    'team', v_team - s.team,
    'equipment', v_equipment - s.equipment_value,
    'owed', v_owed,
    'revenue', v_revenue, 'costs', v_costs, 'missed', v_missed,
    'vat', round(v_revenue * 24 / 124.0),
    'valuationBefore', s.valuation
  );

  -- Equipment is an investment, so its price isn't in "other".
  insert into jfb_startup_books (startup_id, month, sales, vat, wages, efka, other, equipment, owed)
  values (p_startup_id, date_trunc('month', p_day)::date, v_revenue, round(v_revenue * 24 / 124.0),
          v_team * 6, v_team * 2, p_cash + greatest(p_equipment, 0), greatest(p_equipment, 0), v_owed)
  on conflict (startup_id, month) do update set
    sales = jfb_startup_books.sales + excluded.sales,
    vat = jfb_startup_books.vat + excluded.vat,
    wages = jfb_startup_books.wages + excluded.wages,
    efka = jfb_startup_books.efka + excluded.efka,
    other = jfb_startup_books.other + excluded.other,
    equipment = jfb_startup_books.equipment + excluded.equipment,
    owed = jfb_startup_books.owed + excluded.owed;

  v_cash := greatest(v_cash + v_revenue - v_costs, 0);
  v_streak := case when s.last_decision_date = p_day - 1 then s.ceo_streak + 1 else 1 end;
  v_valuation := jfb_startup_valuation(v_cash, v_customers, v_reputation, v_team);
  v_effects := v_effects || jsonb_build_object('valuationAfter', v_valuation);

  update startups set
    customers = v_customers, reputation = v_reputation, team = v_team, cash = v_cash,
    equipment_value = v_equipment,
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

-- Month closing: as in phase 1, plus depreciation of the equipment and the
-- surprises that are still owed.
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
  v_profit integer;
  v_tax integer;
  v_bill integer;
  v_paid integer;
  v_reputation integer;
  v_valuation integer;
  v_count integer := 0;
begin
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
    v_dep := ceil(s.equipment_value * 0.05);

    v_profit := (b.sales - b.vat) - b.wages - b.efka + b.other - b.setup - 40 - 15 - 15 - v_gemi - v_dep;
    v_tax := greatest(round(v_profit * 0.22), 0);
    v_bill := b.vat + 40 + 15 + 15 + v_gemi + v_tax + b.owed + v_carried + v_fine;
    v_paid := least(s.cash, v_bill);
    v_reputation := case when v_bill > v_paid then greatest(s.reputation - 5, 0) else s.reputation end;
    v_valuation := jfb_startup_valuation(s.cash - v_paid, s.customers, v_reputation, s.team);

    update jfb_startup_books set
      rent = 40, power = 15, accountant = 15, gemi = v_gemi, depreciation = v_dep, profit = v_profit, tax = v_tax,
      carried = v_carried, fine = v_fine, paid = v_paid, unpaid = v_bill - v_paid, closed_at = now()
    where startup_id = s.id and month = v_month;

    update startups set cash = s.cash - v_paid, reputation = v_reputation, valuation = v_valuation,
                        equipment_value = s.equipment_value - v_dep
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
        case when v_bill > v_paid then ' Χρωστάς ακόμα ' || (v_bill - v_paid) || ' 🪙.' else '' end);
    end if;

    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.jfb_apply_startup_decision(uuid, date, text, integer, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.jfb_apply_startup_decision(uuid, date, text, integer, integer, integer, integer, integer, integer) to service_role;
revoke all on function public.jfb_close_startup_books(date) from public, anon, authenticated;
grant execute on function public.jfb_close_startup_books(date) to service_role;

notify pgrst, 'reload schema';
