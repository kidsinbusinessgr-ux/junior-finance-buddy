-- Spelling, following the school grammar (Γραμματική Νέας Ελληνικής Γλώσσας,
-- Γυμνασίου), as in 20261119090000: «εταιρεία», not «εταιρία». The «Γίνε CEO»
-- phases 1-3 brought «εταιρία» back in badges, functions and coin entries.
-- Also «Δες τι πήγε στραβά» becomes «Δες τι έφταιξε».

update public.jfb_achievements
set name_gr = regexp_replace(name_gr, 'εταιρί(α|ας|ες|ών)', 'εταιρεί\1', 'g'),
    description_gr = regexp_replace(description_gr, 'εταιρί(α|ας|ες|ών)', 'εταιρεί\1', 'g')
where name_gr ~ 'εταιρί' or description_gr ~ 'εταιρί';

update public.jfb_transactions
set description = regexp_replace(description, 'εταιρί(α|ας|ες|ών)', 'εταιρεί\1', 'g')
where description ~ 'εταιρί';

update public.jfb_notifications
set message = regexp_replace(message, 'εταιρί(α|ας|ες|ών)', 'εταιρεί\1', 'g')
where message ~ 'εταιρί';

-- The functions that write these texts: the same definition with the spelling fixed.
do $$
declare
  f record;
  def text;
begin
  for f in
    select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public'
      and p.proname in ('jfb_found_startup', 'jfb_add_founder_capital', 'jfb_close_startup_books', 'jfb_bankrupt_startup')
  loop
    def := pg_get_functiondef(f.oid);
    def := regexp_replace(def, 'εταιρί(α|ας|ες|ών)', 'εταιρεί\1', 'g');
    def := replace(def, 'Δες τι πήγε στραβά', 'Δες τι έφταιξε');
    execute def;
  end loop;
end $$;
