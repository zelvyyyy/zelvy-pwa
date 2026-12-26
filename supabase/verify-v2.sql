-- Run after the v2 migration. Expected: all listed objects exist and settings row is present.
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('products','product_variants','orders','order_items','store_settings','payment_events')
order by table_name;

select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'orders'
  and column_name in ('payment_method','payment_status','payment_reference','payment_submitted_at','payment_reviewed_at','shipping_paise')
order by column_name;

select routine_name
from information_schema.routines
where routine_schema = 'public'
  and routine_name in ('place_store_order','lookup_zelvy_order','submit_zelvy_payment','admin_review_zelvy_payment','admin_update_zelvy_order_status')
order by routine_name;

select id, store_name, enable_upi, enable_cod, shipping_fee_paise
from public.store_settings
where id = 1;
