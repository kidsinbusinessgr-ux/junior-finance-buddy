-- Every night the 30-day window moves on, so every company's value is
-- recomputed and written to its history (a company that stops selling loses
-- value even if nobody opens it).
create or replace function public.jfb_refresh_company_values()
returns integer language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  update startups set valuation = valuation where bankrupt_at is null;
  get diagnostics v_count = row_count;
  insert into jfb_startup_history (startup_id, day, valuation, customers, cash, reputation)
  select id, current_date, valuation, customers, cash, reputation from startups where bankrupt_at is null
  on conflict (startup_id, day) do update set valuation = excluded.valuation;
  return v_count;
end;
$$;
revoke all on function public.jfb_refresh_company_values() from public, anon, authenticated;
grant execute on function public.jfb_refresh_company_values() to service_role;

select cron.unschedule('company-values-refresh') where exists (select 1 from cron.job where jobname = 'company-values-refresh');
select cron.schedule('company-values-refresh', '5 0 * * *', 'select public.jfb_refresh_company_values()');
