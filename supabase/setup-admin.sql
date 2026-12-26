-- After creating your admin account in Supabase Authentication > Users,
-- replace the email below with the exact email address of that account.
-- Run this in Supabase SQL Editor while signed in as the project owner.

update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || '{"role":"admin"}'::jsonb
where email = 'CHANGE_TO_YOUR_ADMIN_EMAIL@example.com';

-- Check that exactly the intended account has the admin role.
select email, raw_app_meta_data ->> 'role' as assigned_role
from auth.users
where email = 'CHANGE_TO_YOUR_ADMIN_EMAIL@example.com';
