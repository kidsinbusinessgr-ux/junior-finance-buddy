-- Parents no longer send chores or pay KidsCoins to children (the euro ledger
-- /money holds real money; KidsCoins come only from the game). The app does
-- not call these functions any more, so nobody signed in may call them.
-- Old rows stay in the database; the app hides their notifications.
revoke execute on function public.jfb_approve_chore(uuid) from public, anon, authenticated;
revoke execute on function public.jfb_parent_give_coins(uuid, integer, text) from public, anon, authenticated;
