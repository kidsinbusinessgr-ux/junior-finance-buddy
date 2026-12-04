-- "Γίνε CEO" and lesson 12: the company's legal form.
--
-- * startups.legal_form: 'ike' (ΙΚΕ, the default and every company so far) or
--   'atomiki' (ατομική επιχείρηση). Chosen at founding, never changed.
-- * Founding costs: ΙΚΕ 50 (ΓΕΜΗ and λογιστής), ατομική 20 (έναρξη στην εφορία).
-- * Profit tax: ΙΚΕ 22% flat. Ατομική: a progressive scale like the Greek
--   one for 2026 (9%, 20%, 26%, 34%, 39%, 44%), with brackets made small for
--   the game: 0-100, 100-200, 200-300, 300-400, 400-600, over 600 per month.
-- * Liability: when an ατομική goes bankrupt, its debt is taken from the
--   founder's own KidsCoins (as much as they have). A ΙΚΕ's founder keeps theirs.
-- * An ατομική has no shares: no investors, no funding rounds, and new money
--   from the founder doesn't create shares.

alter table public.startups
  add column if not exists legal_form text not null default 'ike'
  check (legal_form in ('ike', 'atomiki'));

-- The month's profit tax for a legal form (same numbers as src/lib/ceo.ts).
create or replace function public.jfb_startup_tax(p_form text, p_profit integer)
returns integer language plpgsql immutable set search_path = public as $$
declare
  v_tax numeric := 0;
  v_low integer := 0;
  b record;
begin
  if p_profit is null or p_profit <= 0 then return 0; end if;
  if p_form <> 'atomiki' then return round(p_profit * 0.22); end if;
  for b in select * from (values (100, 0.09), (200, 0.20), (300, 0.26), (400, 0.34), (600, 0.39), (2147483647, 0.44))
           as t(top, rate) loop
    exit when p_profit <= v_low;
    v_tax := v_tax + (least(p_profit, b.top) - v_low) * b.rate;
    v_low := b.top;
  end loop;
  return round(v_tax);
end;
$$;

-- The form is set once.
create or replace function public.jfb_guard_legal_form()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.legal_form is distinct from old.legal_form then
    raise exception 'The legal form cannot change';
  end if;
  if new.legal_form = 'atomiki' then
    if new.total_shares is distinct from old.total_shares then
      raise exception 'A sole trader has no shares';
    end if;
    if new.round_goal is not null and old.round_goal is null then
      raise exception 'A sole trader has no shares';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists jfb_startups_legal_form on public.startups;
create trigger jfb_startups_legal_form before update on public.startups
  for each row execute function public.jfb_guard_legal_form();

-- Founding, with the legal form.
create or replace function public.jfb_found_startup(p_child_id uuid, p_fields jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_capital constant integer := 300;
  v_form text := case when p_fields->>'legal_form' = 'atomiki' then 'atomiki' else 'ike' end;
  v_setup integer := case when p_fields->>'legal_form' = 'atomiki' then 20 else 50 end;
  v_id uuid;
  v_cash integer;
  v_valuation integer;
  v_name text := p_fields->>'name';
begin
  v_cash := v_capital - v_setup;
  v_valuation := jfb_startup_valuation(v_cash, 0, 50, 1);

  perform jfb_apply_coins(p_child_id, -v_capital, 'investment',
    case when v_form = 'atomiki'
      then 'Ίδρυση της ατομικής επιχείρησης «' || left(v_name, 40) || '»: αρχικό κεφάλαιο'
      else 'Ίδρυση της εταιρείας «' || left(v_name, 40) || '»: μετοχικό κεφάλαιο' end, '🏢');

  insert into startups (name, emoji, creator_name, problem, solution, customer, model, coins_raised,
                        child_id, plan, cash, valuation, start_valuation, share_capital, legal_form)
  values (v_name, p_fields->>'emoji', p_fields->>'creator_name', p_fields->>'problem', p_fields->>'solution',
          p_fields->>'customer', p_fields->>'model', 0, p_child_id, coalesce(p_fields->'plan', '{}'::jsonb),
          v_cash, v_valuation, v_valuation, v_capital, v_form)
  returning id into v_id;

  insert into jfb_startup_books (startup_id, month, setup)
  values (v_id, date_trunc('month', current_date)::date, v_setup);

  insert into jfb_startup_history (startup_id, day, valuation, customers, cash, reputation)
  values (v_id, current_date, v_valuation, 0, v_cash, 50)
  on conflict (startup_id, day) do nothing;

  return v_id;
end;
$$;

-- New money from the founder: shares only in a ΙΚΕ.
create or replace function public.jfb_add_founder_capital(p_startup_id uuid, p_coins integer)
returns integer language plpgsql security definer set search_path = public as $$
declare s startups%rowtype; v_balance integer; v_shares numeric := 0;
begin
  s := jfb_my_open_startup(p_startup_id);
  if p_coins is null or p_coins < 10 or p_coins > 1000 then raise exception 'Invalid amount'; end if;

  v_balance := jfb_apply_coins(s.child_id, -p_coins, 'investment',
    case when s.legal_form = 'atomiki'
      then 'Νέα χρήματα στην ατομική επιχείρηση «' || left(s.name, 40) || '»'
      else 'Αύξηση κεφαλαίου στην εταιρεία «' || left(s.name, 40) || '»' end, '🏢');
  if s.legal_form <> 'atomiki' then
    v_shares := round(p_coins / (greatest(s.valuation, 1)::numeric / s.total_shares), 4);
  end if;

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

-- Bankruptcy, with the founder's liability for an ατομική.
create or replace function public.jfb_bankrupt_startup(p_startup_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s startups%rowtype; h record; v_coins integer; v_take integer := 0;
begin
  select * into s from startups where id = p_startup_id for update;
  if s.id is null or s.bankrupt_at is not null then return; end if;

  -- An open funding round ends now: its pledges go back to the investors.
  if s.round_ends_at is not null and s.round_ends_at > now() then
    update startups set round_ends_at = now() where id = s.id;
  end if;
  perform jfb_settle_startup_rounds(s.id);

  -- Ατομική: unlimited liability, the founder pays the debt from their own coins.
  if s.legal_form = 'atomiki' and s.child_id is not null and s.debt > 0 then
    select coins into v_coins from jfb_children where id = s.child_id;
    v_take := least(s.debt, greatest(coalesce(v_coins, 0), 0));
    if v_take > 0 then
      perform jfb_apply_coins(s.child_id, -v_take, 'investment',
        'Χρέος της ατομικής επιχείρησης «' || left(s.name, 40) || '»', '🪦');
    end if;
  end if;

  update startups set
    bankrupt_at = now(), valuation = 0, crisis_deadline = null, round_goal = null, round_ends_at = null
  where id = s.id;

  insert into jfb_startup_history (startup_id, day, valuation, customers, cash, reputation)
  values (s.id, current_date, 0, s.customers, s.cash, s.reputation)
  on conflict (startup_id, day) do update set valuation = 0;

  if s.child_id is not null then
    insert into jfb_notifications (child_id, type, message)
    values (s.child_id, 'startup',
      case when s.legal_form = 'atomiki'
        then '🪦 Η ' || left(s.name, 40) || ' πτώχευσε, γιατί δεν πλήρωσε το χρέος της. Ήταν ατομική επιχείρηση, γι'' αυτό ' ||
             'πλήρωσες ' || v_take || ' 🪙 από τα δικά σου KidsCoins. Δες τι έφταιξε και ξεκίνα μια νέα επιχείρηση.'
        else '🪦 Η ' || left(s.name, 40) || ' πτώχευσε, γιατί δεν πλήρωσε το χρέος της. Τα δικά σου KidsCoins είναι ασφαλή. ' ||
             'Δες τι έφταιξε και ξεκίνα μια νέα εταιρεία.' end);
    perform jfb_give_badge(s.child_id, 'learned_from_failure');
  end if;

  for h in select distinct child_id from jfb_startup_holdings where startup_id = s.id and shares > 0 loop
    insert into jfb_notifications (child_id, type, message)
    values (h.child_id, 'startup',
      '🪦 Η ' || left(s.name, 40) || ' πτώχευσε. Τα μερίδιά σου δεν αξίζουν πια τίποτα. Αυτό είναι το ρίσκο κάθε επένδυσης.');
  end loop;
end;
$$;

-- Month closing: the tax of the company's legal form.
do $$
declare
  v_def text := pg_get_functiondef('public.jfb_close_startup_books(date)'::regprocedure);
begin
  if position('v_tax := greatest(round(v_profit * 0.22), 0);' in v_def) = 0 then
    raise exception 'jfb_close_startup_books: tax line not found';
  end if;
  execute replace(v_def, 'v_tax := greatest(round(v_profit * 0.22), 0);', 'v_tax := jfb_startup_tax(s.legal_form, v_profit);');
end $$;

revoke all on function public.jfb_found_startup(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.jfb_found_startup(uuid, jsonb) to service_role;
revoke all on function public.jfb_bankrupt_startup(uuid) from public, anon, authenticated;
grant execute on function public.jfb_bankrupt_startup(uuid) to service_role;
grant execute on function public.jfb_startup_tax(text, integer) to authenticated, service_role;

notify pgrst, 'reload schema';
