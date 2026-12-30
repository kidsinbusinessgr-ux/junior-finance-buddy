-- The privacy policy says that only signed-in users see the children's
-- startups. Until now the tables and the community functions could also be read
-- without signing in, through the public API key. No page used that: /startups
-- already asks for a login.

alter policy "public read startups" on public.startups to authenticated;
alter policy "public read startups" on public.startups rename to "signed-in read startups";
alter policy "read startup history" on public.jfb_startup_history to authenticated;
alter policy "read dividends" on public.jfb_startup_dividends to authenticated;
alter policy "read season results" on public.jfb_startup_season_results to authenticated;

revoke select on public.startups, public.jfb_startup_history from anon;

revoke execute on function
  public.jfb_startup_leaderboard(),
  public.jfb_startup_season_board(date),
  public.jfb_startup_public_numbers(uuid),
  public.jfb_startup_reaction_counts(uuid),
  public.jfb_startup_investor_count(uuid)
from public, anon;

grant execute on function
  public.jfb_startup_leaderboard(),
  public.jfb_startup_season_board(date),
  public.jfb_startup_public_numbers(uuid),
  public.jfb_startup_reaction_counts(uuid),
  public.jfb_startup_investor_count(uuid)
to authenticated, service_role;
