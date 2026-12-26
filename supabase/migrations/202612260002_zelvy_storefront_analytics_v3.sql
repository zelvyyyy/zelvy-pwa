-- Zelvy V3: editable storefront design, hero carousel and admin-managed sold-count labels.
-- Apply this AFTER the V1 and V2 migrations.

alter table public.products
  add column if not exists display_sold_count integer not null default 0;

alter table public.products
  drop constraint if exists products_display_sold_count_check;
alter table public.products
  add constraint products_display_sold_count_check check (display_sold_count >= 0);

alter table public.store_settings
  add column if not exists owner_name text not null default 'Sumita Banerjee',
  add column if not exists brand_tagline text not null default 'HOMEMADE ACHAR',
  add column if not exists home_eyebrow text not null default 'A TASTE OF HOME, MADE WITH CARE',
  add column if not exists home_story_title text not null default 'Good things take time, and tradition.',
  add column if not exists home_story_text text not null default 'At Zelvy, every jar celebrates familiar flavours, thoughtful preparation and the joy of sharing something homemade.',
  add column if not exists home_story_image_url text not null default 'https://images.unsplash.com/photo-1599909533607-1c6f3a4b3a3f?auto=format&fit=crop&w=900&q=80',
  add column if not exists shop_section_eyebrow text not null default 'THE ZELVY PANTRY',
  add column if not exists shop_section_title text not null default 'Find your favourite.',
  add column if not exists shop_section_description text not null default 'Small-batch achar made with familiar flavours and a whole lot of care.',
  add column if not exists theme_primary text not null default '#7b3023',
  add column if not exists theme_accent text not null default '#d69b50',
  add column if not exists announcement_text text not null default 'Homemade with care · Delivering across India',
  add column if not exists hero_slides jsonb not null default '[
    {"eyebrow":"SMALL-BATCH · HOMEMADE","title":"A little jar of home.","body":"Traditional Bengali achar, prepared with care and delivered to your doorstep.","image_url":"https://images.unsplash.com/photo-1599909533607-1c6f3a4b3a3f?auto=format&fit=crop&w=1500&q=85","cta_label":"Explore the collection"},
    {"eyebrow":"ROOTED IN TRADITION","title":"Recipes worth sharing.","body":"Familiar flavours, honest ingredients and the joy of a homemade table.","image_url":"https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1500&q=85","cta_label":"Find your favourite"},
    {"eyebrow":"MADE WITH A PERSONAL TOUCH","title":"From Sumita’s kitchen to yours.","body":"Discover the care and tradition behind every Zelvy jar.","image_url":"https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1500&q=85","cta_label":"Shop handmade achar"}
  ]'::jsonb;

-- Keep the storefront settings accessible for public display (same RLS as V2),
-- while updates remain restricted to authenticated store admins.
-- Product admin writes remain protected by the V1 is_store_admin() policies.

comment on column public.products.display_sold_count is
  'Admin-maintained lifetime sold-count label shown on the storefront; analytics uses verified delivered order data separately.';
comment on column public.store_settings.hero_slides is
  'Admin-editable homepage carousel slides. Each item contains eyebrow, title, body, image_url and cta_label.';
comment on column public.store_settings.owner_name is
  'Store owner name displayed on homepage banner and footer.';

-- Quick verification query; run manually after migration if desired.
-- select column_name from information_schema.columns
-- where table_schema='public' and table_name in ('products','store_settings')
-- order by table_name, ordinal_position;
