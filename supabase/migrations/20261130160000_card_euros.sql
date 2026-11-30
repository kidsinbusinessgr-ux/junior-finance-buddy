-- The Junior card holds real pocket money in euros, separate from KidsCoins.
--
--   * The parent loads the month's pocket money onto the card
--     (jfb_parent_card_topup).
--   * The parent keeps a list of real things with real prices in the Shop
--     (jfb_rewards.price_cents), e.g. ice cream 2 €, cinema 6 €, a t-shirt.
--   * The child pays from that list with the card (jfb_card_pay_item). The
--     payment waits as «to buy» until the parent buys the thing and marks it
--     (jfb_parent_mark_bought).
--   * The child marks each payment as a need or a want (jfb_card_tag) for the
--     monthly statement.
--
-- Amounts are in euro cents. Every change of the balance goes through these
-- functions and writes one row in jfb_card_eur, so the statement can show the
-- balance at the start and end of each month. Children cannot change the
-- balance or the rows directly (no column or table grants).

alter table public.jfb_children
  add column if not exists card_eur_cents integer not null default 0,
  add column if not exists card_weekly_limit_cents integer;

alter table public.jfb_children
  drop constraint if exists jfb_children_card_eur_cents_check,
  add constraint jfb_children_card_eur_cents_check check (card_eur_cents >= 0),
  drop constraint if exists jfb_children_card_weekly_limit_cents_check,
  add constraint jfb_children_card_weekly_limit_cents_check check (
    card_weekly_limit_cents is null or card_weekly_limit_cents between 1 and 1000000
  );

alter table public.jfb_rewards
  add column if not exists price_cents integer;

alter table public.jfb_rewards
  drop constraint if exists jfb_rewards_price_cents_check,
  add constraint jfb_rewards_price_cents_check check (
    price_cents is null or price_cents between 1 and 100000
  );

create table if not exists public.jfb_card_eur (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.jfb_children(id) on delete cascade,
  kind text not null check (kind in ('topup', 'payment')),
  amount_cents integer not null,
  description text not null,
  emoji text,
  reward_id uuid references public.jfb_rewards(id) on delete set null,
  status text check (status in ('to_buy', 'bought')),
  spend_kind text check (spend_kind in ('need', 'want')),
  created_at timestamptz not null default now(),
  check ((kind = 'topup' and amount_cents > 0 and status is null)
      or (kind = 'payment' and amount_cents < 0 and status is not null))
);

create index if not exists jfb_card_eur_child_time_idx on public.jfb_card_eur (child_id, created_at);

alter table public.jfb_card_eur enable row level security;
revoke all on public.jfb_card_eur from public, anon, authenticated;
grant select on public.jfb_card_eur to authenticated;

drop policy if exists "child_reads_own_card_eur" on public.jfb_card_eur;
create policy "child_reads_own_card_eur" on public.jfb_card_eur for select
  using (child_id in (select c.id from public.jfb_children c where c.user_id = auth.uid()));

drop policy if exists "parent_reads_card_eur" on public.jfb_card_eur;
create policy "parent_reads_card_eur" on public.jfb_card_eur for select
  using (child_id in (
    select c.id from public.jfb_children c
    join public.jfb_parents p on p.id = c.parent_id
    where p.user_id = auth.uid()
  ));

-- Helper: is the signed-in user this child's parent?
create or replace function public.jfb_is_parent_of(p_child_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from jfb_children c join jfb_parents p on p.id = c.parent_id
    where c.id = p_child_id and p.user_id = auth.uid()
  );
$$;
revoke all on function public.jfb_is_parent_of(uuid) from public, anon;

-- Card spending (in cents) over the last 7 days.
create or replace function public.jfb_card_eur_week_spent(p_child_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(-sum(amount_cents), 0)::integer from jfb_card_eur
  where child_id = p_child_id and kind = 'payment'
    and created_at > now() - interval '7 days'
    and (jfb_is_parent_of(p_child_id)
         or p_child_id in (select id from jfb_children where user_id = auth.uid()));
$$;
revoke all on function public.jfb_card_eur_week_spent(uuid) from public, anon;
grant execute on function public.jfb_card_eur_week_spent(uuid) to authenticated;

-- Parent: load pocket money onto the card.
create or replace function public.jfb_parent_card_topup(p_child_id uuid, p_cents integer, p_note text)
returns integer language plpgsql security definer set search_path = public as $$
declare v_balance integer;
begin
  if not jfb_is_parent_of(p_child_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_cents is null or p_cents < 1 or p_cents > 100000 then
    raise exception 'bad_amount' using errcode = 'P0001';
  end if;
  update jfb_children set card_eur_cents = card_eur_cents + p_cents
  where id = p_child_id returning card_eur_cents into v_balance;
  insert into jfb_card_eur (child_id, kind, amount_cents, description, emoji)
  values (p_child_id, 'topup', p_cents, coalesce(nullif(trim(left(p_note, 60)), ''), 'Χαρτζιλίκι'), '💶');
  return v_balance;
end;
$$;
revoke all on function public.jfb_parent_card_topup(uuid, integer, text) from public, anon;
grant execute on function public.jfb_parent_card_topup(uuid, integer, text) to authenticated;

-- Parent: weekly limit in euro cents (null = no limit).
create or replace function public.jfb_parent_card_limit_eur(p_child_id uuid, p_cents integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not jfb_is_parent_of(p_child_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update jfb_children set card_weekly_limit_cents = case when p_cents is null or p_cents < 1 then null else least(p_cents, 1000000) end
  where id = p_child_id;
end;
$$;
revoke all on function public.jfb_parent_card_limit_eur(uuid, integer) from public, anon;
grant execute on function public.jfb_parent_card_limit_eur(uuid, integer) to authenticated;

-- Child: pay for a thing from the parent's list.
create or replace function public.jfb_card_pay_item(p_reward_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_child jfb_children%rowtype;
  v_item jfb_rewards%rowtype;
  v_spent integer;
begin
  -- Lock the child's row so two payments at once can't both pass the checks.
  select * into v_child from jfb_children where user_id = auth.uid() for update;
  if not found then raise exception 'Not allowed' using errcode = '42501'; end if;

  select * into v_item from jfb_rewards
  where id = p_reward_id and parent_id = v_child.parent_id and active and price_cents is not null;
  if not found then raise exception 'item_not_found' using errcode = 'P0001'; end if;

  if v_child.card_locked or v_child.card_parent_locked then
    raise exception 'card_locked' using errcode = 'P0001';
  end if;

  if v_child.card_weekly_limit_cents is not null then
    select coalesce(-sum(amount_cents), 0) into v_spent from jfb_card_eur
    where child_id = v_child.id and kind = 'payment' and created_at > now() - interval '7 days';
    if v_spent + v_item.price_cents > v_child.card_weekly_limit_cents then
      raise exception 'over_limit' using errcode = 'P0001';
    end if;
  end if;

  if v_child.card_eur_cents < v_item.price_cents then
    raise exception 'not_enough_money' using errcode = 'P0001';
  end if;

  update jfb_children set card_eur_cents = card_eur_cents - v_item.price_cents where id = v_child.id;
  insert into jfb_card_eur (child_id, kind, amount_cents, description, emoji, reward_id, status)
  values (v_child.id, 'payment', -v_item.price_cents, v_item.name, coalesce(v_item.emoji, '🛍️'), v_item.id, 'to_buy');
  return v_child.card_eur_cents - v_item.price_cents;
end;
$$;
revoke all on function public.jfb_card_pay_item(uuid) from public, anon;
grant execute on function public.jfb_card_pay_item(uuid) to authenticated;

-- Parent: the thing was bought (or back to «to buy»).
create or replace function public.jfb_parent_mark_bought(p_payment_id uuid, p_bought boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_child uuid;
begin
  select child_id into v_child from jfb_card_eur where id = p_payment_id and kind = 'payment';
  if v_child is null or not jfb_is_parent_of(v_child) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update jfb_card_eur set status = case when p_bought then 'bought' else 'to_buy' end where id = p_payment_id;
end;
$$;
revoke all on function public.jfb_parent_mark_bought(uuid, boolean) from public, anon;
grant execute on function public.jfb_parent_mark_bought(uuid, boolean) to authenticated;

-- Child: mark a payment as a need or a want (null clears it).
create or replace function public.jfb_card_tag(p_payment_id uuid, p_kind text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_kind is not null and p_kind not in ('need', 'want') then
    raise exception 'bad_kind' using errcode = 'P0001';
  end if;
  update jfb_card_eur set spend_kind = p_kind
  where id = p_payment_id and kind = 'payment'
    and child_id in (select id from jfb_children where user_id = auth.uid());
  if not found then raise exception 'Not allowed' using errcode = '42501'; end if;
end;
$$;
revoke all on function public.jfb_card_tag(uuid, text) from public, anon;
grant execute on function public.jfb_card_tag(uuid, text) to authenticated;

notify pgrst, 'reload schema';
