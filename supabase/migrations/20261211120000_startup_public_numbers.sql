-- Investors see a startup's monthly results, the way real companies publish
-- their accounts: only totals. Closed months give sales, costs, profit, tax and
-- result; the running month gives only the sales so far. The detailed books
-- stay readable by the founder and their parent only (policy "founder reads books").

drop function if exists public.jfb_startup_public_numbers(uuid);
create function public.jfb_startup_public_numbers(p_startup_id uuid)
returns table (
  month date,
  closed boolean,
  net_sales integer,   -- sales without VAT
  costs integer,       -- everything subtracted before the profit (closed months only)
  profit integer,      -- before tax, negative = loss (closed months only)
  tax integer,
  result integer       -- profit after tax (closed months only)
)
language sql
stable
security definer
set search_path = public
as $$
  select b.month,
         b.closed_at is not null,
         b.sales - b.vat,
         case when b.closed_at is not null then (b.sales - b.vat) - coalesce(b.profit, 0) end,
         case when b.closed_at is not null then coalesce(b.profit, 0) end,
         case when b.closed_at is not null then b.tax end,
         case when b.closed_at is not null then coalesce(b.profit, 0) - b.tax end
  from jfb_startup_books b
  where b.startup_id = p_startup_id
  order by b.month desc
  limit 7;
$$;

revoke all on function public.jfb_startup_public_numbers(uuid) from public;
grant execute on function public.jfb_startup_public_numbers(uuid) to anon, authenticated;
