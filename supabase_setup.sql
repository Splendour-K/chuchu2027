-- Run this idempotent script in your Supabase Dashboard -> SQL Editor.
-- It safely upgrades existing `products` & `orders` tables, provisions
-- subscriptions / RBAC admin / audit / security tables, enables Row Level
-- Security (RLS), and enforces database-level authorization.

-- 1. Optional extended columns on existing `products` and `orders` tables
alter table public.products add column if not exists category text;
alter table public.products add column if not exists price_ghs numeric;
alter table public.products add column if not exists stock_qty integer;
alter table public.products add column if not exists created_at timestamptz default now();

alter table public.orders add column if not exists currency text default 'NGN';
alter table public.orders add column if not exists created_at timestamptz default now();

-- 2. Admin RBAC Directory
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  full_name text not null default 'Administrator',
  role text not null default 'operations' check (role in ('super_admin', 'operations', 'support', 'analyst')),
  is_active boolean not null default true,
  mfa_enforced boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);

insert into public.admin_users (email, full_name, role, is_active, mfa_enforced)
values ('splendourkalu0@gmail.com', 'Founder & Super Admin', 'super_admin', true, true)
on conflict (email) do nothing;

-- 3. Subscriptions Catalog & Customer Plans
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  plan_name text not null,
  product_name text not null,
  cadence text not null check (cadence in ('monthly', 'quarterly')),
  amount numeric not null check (amount >= 0),
  currency text not null default 'NGN' check (currency in ('NGN', 'GHS')),
  status text not null default 'active' check (status in ('active', 'past_due', 'paused', 'cancelled', 'expired')),
  next_billing_at text not null,
  created_at timestamptz not null default now()
);

-- 4. Immutable Audit Logs & Security Monitoring Events
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  actor_role text not null,
  action text not null,
  target_type text not null,
  target_id text not null,
  details jsonb not null default '{}'::jsonb,
  severity text not null default 'info' check (severity in ('info', 'warning', 'critical')),
  created_at timestamptz not null default now()
);

create table if not exists public.security_events (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  event_type text not null check (
    event_type in (
      'login_success',
      'login_failed',
      'lockout_triggered',
      'mfa_enrolled',
      'mfa_verified',
      'session_timeout',
      'unauthorized_attempt'
    )
  ),
  detail text not null,
  created_at timestamptz not null default now()
);

-- 5. Security Definer Helper Functions (never trust raw client role claims)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'splendourkalu0@gmail.com'
    or exists (
      select 1
      from public.admin_users au
      where lower(au.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        and au.is_active = true
    );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'splendourkalu0@gmail.com'
    or exists (
      select 1
      from public.admin_users au
      where lower(au.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        and au.is_active = true
        and au.role = 'super_admin'
    );
$$;

-- 6. Enable RLS Across All Tables
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.admin_users enable row level security;
alter table public.subscriptions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.security_events enable row level security;

-- Products policies
drop policy if exists "Public can read products" on public.products;
create policy "Public can read products"
  on public.products
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin can manage products" on public.products;
create policy "Admin can manage products"
  on public.products
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Orders policies
drop policy if exists "Customers can create pending orders" on public.orders;
create policy "Customers can create pending orders"
  on public.orders
  for insert
  to anon, authenticated
  with check (status = 'pending');

drop policy if exists "Admin can view orders" on public.orders;
create policy "Admin can view orders"
  on public.orders
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admin can update orders" on public.orders;
create policy "Admin can update orders"
  on public.orders
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Admin Users (RBAC) policies
drop policy if exists "Admins can view admin directory" on public.admin_users;
create policy "Admins can view admin directory"
  on public.admin_users
  for select
  to authenticated
  using (public.is_admin() or lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists "Super admin can manage team" on public.admin_users;
create policy "Super admin can manage team"
  on public.admin_users
  for all
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- Subscriptions policies
drop policy if exists "Admin can manage subscriptions" on public.subscriptions;
create policy "Admin can manage subscriptions"
  on public.subscriptions
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Audit logs policies (append-only for admins)
drop policy if exists "Admin can read audit logs" on public.audit_logs;
create policy "Admin can read audit logs"
  on public.audit_logs
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admin can append audit logs" on public.audit_logs;
create policy "Admin can append audit logs"
  on public.audit_logs
  for insert
  to authenticated
  with check (public.is_admin());

-- Security events policies (admin read; controlled event append)
drop policy if exists "Admin can read security events" on public.security_events;
create policy "Admin can read security events"
  on public.security_events
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Log login security events" on public.security_events;
create policy "Log login security events"
  on public.security_events
  for insert
  to anon, authenticated
  with check (
    event_type in (
      'login_success',
      'login_failed',
      'lockout_triggered',
      'mfa_enrolled',
      'mfa_verified',
      'session_timeout',
      'unauthorized_attempt'
    )
  );

-- 6b. Customer Contact Messages Inbox (public submit with validation, admin review only)
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null,
  topic text not null check (topic in ('order', 'partnership', 'creator', 'general')),
  target_email text not null,
  sender_name text not null check (char_length(trim(sender_name)) between 2 and 120),
  sender_email text not null check (char_length(trim(sender_email)) between 5 and 160),
  sender_phone text default '',
  message text not null check (char_length(trim(message)) between 10 and 3000),
  status text not null default 'new' check (status in ('new', 'in_progress', 'replied', 'archived')),
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

drop policy if exists "Visitors can submit contact messages" on public.contact_messages;
create policy "Visitors can submit contact messages"
  on public.contact_messages
  for insert
  to anon, authenticated
  with check (status = 'new');

drop policy if exists "Admin can view contact messages" on public.contact_messages;
create policy "Admin can view contact messages"
  on public.contact_messages
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admin can update contact messages" on public.contact_messages;
create policy "Admin can update contact messages"
  on public.contact_messages
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 7. Optional Supabase Storage bucket & policies for product media uploads
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "Admin can upload product images" on storage.objects;
create policy "Admin can upload product images"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admin can update product images" on storage.objects;
create policy "Admin can update product images"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admin can delete product images" on storage.objects;
create policy "Admin can delete product images"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
