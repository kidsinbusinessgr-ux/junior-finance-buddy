-- «Η αγορά», phase 1, part 2: the decision card of the day no longer brings
-- sales or wages (they come from the market move, jfb_market_day). Applied
-- together with the app code that shows the market move.

create or replace function public.jfb_apply_startup_decision(
  p_startup_id uuid, p_day date, p_card_id text, p_choice integer,
  p_customers integer, p_cash integer, p_reputation integer, p_team integer,
  p_equipment integer default 0
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s startups%rowtype;
  v_customers integer;
  v_reputation integer;
  v_team integer;
  v_cash integer;
  v_owed integer;
  v_equipment integer;
  v_streak integer;
  v_valuation integer;
  v_effects jsonb;
begin
  select * into s from startups where id = p_startup_id for update;
  if s.id is null then raise exception 'Unknown startup'; end if;
  if exists (select 1 from jfb_startup_decisions where startup_id = p_startup_id and day = p_day) then
    raise exception 'Already decided today';
  end if;

  v_customers := greatest(s.customers + p_customers, 0);
  v_reputation := least(greatest(s.reputation + p_reputation, 0), 100);
  v_team := least(greatest(s.team + p_team, 1), 50);
  v_owed := greatest(-(s.cash + p_cash), 0);
  v_cash := greatest(s.cash + p_cash, 0);
  v_equipment := greatest(s.equipment_value + greatest(p_equipment, 0), 0);

  v_effects := jsonb_build_object(
    'customers', v_customers - s.customers,
    'cash', p_cash,
    'reputation', v_reputation - s.reputation,
    'team', v_team - s.team,
    'equipment', v_equipment - s.equipment_value,
    'owed', v_owed,
    'valuationBefore', s.valuation
  );

  -- Equipment is an investment, so its price isn't in "other".
  insert into jfb_startup_books (startup_id, month, other, equipment, owed)
  values (p_startup_id, date_trunc('month', p_day)::date,
          p_cash + greatest(p_equipment, 0), greatest(p_equipment, 0), v_owed)
  on conflict (startup_id, month) do update set
    other = jfb_startup_books.other + excluded.other,
    equipment = jfb_startup_books.equipment + excluded.equipment,
    owed = jfb_startup_books.owed + excluded.owed;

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
revoke all on function public.jfb_apply_startup_decision(uuid, date, text, integer, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.jfb_apply_startup_decision(uuid, date, text, integer, integer, integer, integer, integer, integer) to service_role;

