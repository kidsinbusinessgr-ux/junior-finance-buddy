-- Monthly statement: the child marks each card payment as a need or a want,
-- and the statement shows how the month's card spending splits.
--
-- Children have no UPDATE right on jfb_transactions, so the mark goes through
-- jfb_tag_spend, which checks that the payment is the child's own and is a
-- card payment. Only the spend_kind column changes.

alter table public.jfb_transactions
  add column if not exists spend_kind text;

alter table public.jfb_transactions
  drop constraint if exists jfb_transactions_spend_kind_check,
  add constraint jfb_transactions_spend_kind_check check (
    spend_kind is null or spend_kind in ('need', 'want')
  );

create or replace function public.jfb_tag_spend(p_tx_id uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind is not null and p_kind not in ('need', 'want') then
    raise exception 'bad_kind';
  end if;

  update jfb_transactions t
     set spend_kind = p_kind
   where t.id = p_tx_id
     and t.type = 'card'
     and t.amount < 0
     and t.child_id in (select c.id from jfb_children c where c.user_id = auth.uid());

  if not found then
    raise exception 'not_allowed';
  end if;
end;
$$;

revoke all on function public.jfb_tag_spend(uuid, text) from public, anon;
grant execute on function public.jfb_tag_spend(uuid, text) to authenticated;

notify pgrst, 'reload schema';
