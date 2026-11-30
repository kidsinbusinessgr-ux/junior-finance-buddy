-- Virtual card: three new designs (holo, stars, rings) besides the existing ones.

alter table public.jfb_children
  drop constraint if exists jfb_children_card_pattern_check,
  add constraint jfb_children_card_pattern_check check (
    card_pattern in ('none', 'lines', 'dots', 'waves', 'grid', 'glow', 'holo', 'stars', 'rings')
  );
