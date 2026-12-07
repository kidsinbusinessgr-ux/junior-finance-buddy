-- Parents no longer give investment coins: KidsCoins come only from the game.
-- Investment capital stays for season prizes (jfb_finalize_startup_season),
-- and children keep what they already have.
revoke execute on function public.jfb_parent_give_invest_capital(uuid, integer) from public, anon, authenticated;
