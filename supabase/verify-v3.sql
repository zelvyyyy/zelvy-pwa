-- Run after 202612260002_zelvy_storefront_analytics_v3.sql.
-- Confirms the new V3 product and storefront columns exist.
select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and (
    (table_name = 'products' and column_name = 'display_sold_count')
    or
    (table_name = 'store_settings' and column_name in (
      'owner_name', 'brand_tagline', 'home_eyebrow', 'home_story_title',
      'home_story_text', 'home_story_image_url', 'shop_section_eyebrow',
      'shop_section_title', 'shop_section_description', 'theme_primary',
      'theme_accent', 'announcement_text', 'hero_slides'
    ))
  )
order by table_name, column_name;

-- Current admin-entered sold-count labels by category (shown on customer storefront).
select category, sum(display_sold_count)::bigint as storefront_sold_count
from public.products
where is_active = true
group by category
order by storefront_sold_count desc, category;

-- Reports data is derived from orders and order_items in the application.
select count(*) as total_orders from public.orders;
