insert into public.staff_profiles (user_id, role, display_name, created_at)
select admin_users.id, admin_users.role, admin_users.display_name, admin_users.created_at
from public.admin_users
where not exists (
  select 1
  from public.staff_profiles
  where staff_profiles.user_id = admin_users.id
);

alter table public.admin_users
  drop column role;
