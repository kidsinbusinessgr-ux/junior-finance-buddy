-- The old money model is gone from the app: no euro top-ups on the Junior
-- card, no card shop, no rewards to approve, no chores. Nobody signed in may
-- call these functions any more. Still in use and left open: jfb_my_card and
-- jfb_card_check (paying with the card in stocks and startups), jfb_tag_spend
-- (the KidsCoins statement) and jfb_goal_put_aside (goals in euros).
-- Functions stay in the database; old rows are kept.
revoke execute on function public.jfb_parent_card_topup(uuid, integer, text) from public, anon, authenticated;
revoke execute on function public.jfb_parent_card_limit_eur(uuid, integer) from public, anon, authenticated;
revoke execute on function public.jfb_parent_card_settings(uuid, boolean, integer) from public, anon, authenticated;
revoke execute on function public.jfb_parent_mark_bought(uuid, boolean) from public, anon, authenticated;
revoke execute on function public.jfb_card_pay(uuid) from public, anon, authenticated;
revoke execute on function public.jfb_card_pay_item(uuid) from public, anon, authenticated;
revoke execute on function public.jfb_card_tag(uuid, text) from public, anon, authenticated;
revoke execute on function public.jfb_card_week_spent(uuid) from public, anon, authenticated;
revoke execute on function public.jfb_card_eur_week_spent(uuid) from public, anon, authenticated;
revoke execute on function public.jfb_approve_reward(uuid) from public, anon, authenticated;
revoke execute on function public.jfb_seed_default_chores(uuid) from public, anon, authenticated;
revoke execute on function public.jfb_deposit_to_goal(uuid, integer) from public, anon, authenticated;
