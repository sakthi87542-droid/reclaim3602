-- =====================================================================
-- ReClaim 360 — Supabase (PostgreSQL) Complete Schema Migration
-- Target project: https://twxdufrmmeaidvncigcb.supabase.co
-- Run this in Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Helper: updated_at trigger
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. INSTITUTIONS
-- ---------------------------------------------------------------------
create table if not exists public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  code text not null unique,
  type text not null default 'university'
    check (type in ('university', 'college', 'office', 'transport_hub', 'hospital', 'public_venue', 'other')),
  address text not null,
  city text not null default '',
  contact_email text not null,
  contact_number text not null,
  registration_status text not null default 'pending'
    check (registration_status in ('pending', 'approved', 'rejected', 'suspended')),
  administrator_id uuid,
  description text not null default '',
  storage_locations text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_institutions_updated_at on public.institutions;
create trigger trg_institutions_updated_at
  before update on public.institutions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 2. PROFILES (Users, linked optionally to auth.users)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  full_name text not null,
  email text not null unique,
  phone text not null default '',
  role text not null default 'user' check (role in ('user', 'staff', 'admin')),
  institution_id uuid references public.institutions(id) on delete set null,
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'pending')),
  avatar_url text not null default '',
  risk_score integer not null default 0 check (risk_score between 0 and 100),
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.institutions
  drop constraint if exists fk_institutions_admin;
alter table public.institutions
  add constraint fk_institutions_admin
  foreign key (administrator_id) references public.profiles(id) on delete set null;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Helper functions for RLS role checks
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
as $$
  select role from public.profiles where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
as $$
  select id from public.profiles where auth_user_id = auth.uid() limit 1;
$$;

-- ---------------------------------------------------------------------
-- 3. LOST ITEMS
-- ---------------------------------------------------------------------
create table if not exists public.lost_items (
  id uuid primary key default gen_random_uuid(),
  item_code text not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  institution_id uuid references public.institutions(id) on delete set null,
  item_name text not null,
  category text not null check (category in (
    'Electronics', 'Mobile Phones', 'Laptops', 'Bags', 'Wallets',
    'Documents', 'Jewellery', 'Clothing', 'Books', 'Accessories', 'Other'
  )),
  brand text not null default '',
  colour text not null default '',
  description text not null,
  last_seen_location text not null,
  lost_date timestamptz not null,
  approximate_time text not null default '',
  images jsonb not null default '[]'::jsonb,
  identifying_info text not null default '',
  ai_summary text not null default '',
  status text not null default 'open'
    check (status in ('open', 'matched', 'claim_submitted', 'recovered', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lost_items_user on public.lost_items(user_id);
create index if not exists idx_lost_items_category on public.lost_items(category);
create index if not exists idx_lost_items_status on public.lost_items(status);

drop trigger if exists trg_lost_items_updated_at on public.lost_items;
create trigger trg_lost_items_updated_at
  before update on public.lost_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. FOUND ITEMS (Public fields separated from sensitive_details)
-- ---------------------------------------------------------------------
create table if not exists public.found_items (
  id uuid primary key default gen_random_uuid(),
  item_code text not null unique,
  reporter_id uuid not null references public.profiles(id) on delete restrict,
  institution_id uuid not null references public.institutions(id) on delete restrict,
  current_custodian_id uuid references public.profiles(id) on delete set null,
  item_name text not null,
  category text not null check (category in (
    'Electronics', 'Mobile Phones', 'Laptops', 'Bags', 'Wallets',
    'Documents', 'Jewellery', 'Clothing', 'Books', 'Accessories', 'Other'
  )),
  brand text not null default '',
  colour text not null default '',
  description text not null,
  found_location text not null,
  storage_location text not null default 'Pending intake storage',
  found_date timestamptz not null,
  approximate_time text not null default '',
  images jsonb not null default '[]'::jsonb,
  verification_questions jsonb not null default '[
    "What unique mark, scratch, or feature does the item have?",
    "What was stored inside or attached to the item?",
    "Can you describe an exact model number, wallpaper, or purchase proof?"
  ]'::jsonb,
  ai_summary text not null default '',
  status text not null default 'reported'
    check (status in ('reported', 'in_custody', 'in_transit', 'claim_pending', 'approved_for_pickup', 'recovered', 'archived')),
  recovered_at timestamptz,
  recovered_by_user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Confidential intake details stored in a separate staff/admin-only table
create table if not exists public.found_item_secrets (
  found_item_id uuid primary key references public.found_items(id) on delete cascade,
  sensitive_details text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists idx_found_items_institution on public.found_items(institution_id);
create index if not exists idx_found_items_category on public.found_items(category);
create index if not exists idx_found_items_status on public.found_items(status);

drop trigger if exists trg_found_items_updated_at on public.found_items;
create trigger trg_found_items_updated_at
  before update on public.found_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 5. AI MATCHES
-- ---------------------------------------------------------------------
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  lost_item_id uuid not null references public.lost_items(id) on delete cascade,
  found_item_id uuid not null references public.found_items(id) on delete cascade,
  lost_owner_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null check (score between 0 and 100),
  score_breakdown jsonb not null default '{}'::jsonb,
  explanation text not null,
  matching_engine text not null default 'hybrid_heuristic'
    check (matching_engine in ('gemini', 'hybrid_heuristic')),
  status text not null default 'suggested'
    check (status in ('suggested', 'reviewed', 'dismissed', 'claimed')),
  flagged_for_staff_review boolean not null default false,
  staff_review_note text not null default '',
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lost_item_id, found_item_id)
);

create index if not exists idx_matches_owner on public.matches(lost_owner_id);
create index if not exists idx_matches_score on public.matches(score desc);

-- ---------------------------------------------------------------------
-- 6. OWNERSHIP CLAIMS
-- ---------------------------------------------------------------------
create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  claim_code text not null unique,
  found_item_id uuid not null references public.found_items(id) on delete cascade,
  lost_item_id uuid references public.lost_items(id) on delete set null,
  match_id uuid references public.matches(id) on delete set null,
  claimant_id uuid not null references public.profiles(id) on delete cascade,
  institution_id uuid not null references public.institutions(id) on delete restrict,
  assigned_staff_id uuid references public.profiles(id) on delete set null,
  ownership_statement text not null,
  verification_answers jsonb not null default '[]'::jsonb,
  proof_images jsonb not null default '[]'::jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'under_review', 'additional_info_required', 'approved', 'rejected', 'completed')),
  staff_notes text not null default '',
  decision_reason text not null default '',
  additional_info_request text not null default '',
  additional_info_response text not null default '',
  risk_level text not null default 'low' check (risk_level in ('low', 'medium', 'high')),
  risk_score integer not null default 0 check (risk_score between 0 and 100),
  risk_flags text[] not null default '{}',
  history jsonb not null default '[]'::jsonb,
  reviewed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_claims_claimant on public.claims(claimant_id);
create index if not exists idx_claims_institution on public.claims(institution_id);
create index if not exists idx_claims_status on public.claims(status);

drop trigger if exists trg_claims_updated_at on public.claims;
create trigger trg_claims_updated_at
  before update on public.claims
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 7. DIGITAL CHAIN-OF-CUSTODY (APPEND-ONLY & TAMPER-EVIDENT)
-- ---------------------------------------------------------------------
create table if not exists public.custody_history (
  id uuid primary key default gen_random_uuid(),
  event_id text not null unique,
  found_item_id uuid not null references public.found_items(id) on delete restrict,
  item_code text not null,
  event_type text not null check (event_type in (
    'item_discovered', 'item_reported', 'received_by_staff', 'stored',
    'internal_transfer', 'institution_transfer_dispatched', 'institution_transfer_received',
    'ownership_verified', 'collection_approved', 'handed_over', 'recovery_completed'
  )),
  event_title text not null,
  previous_custodian_id uuid references public.profiles(id) on delete set null,
  previous_custodian_name text not null default 'N/A',
  new_custodian_id uuid references public.profiles(id) on delete set null,
  new_custodian_name text not null,
  institution_id uuid not null references public.institutions(id) on delete restrict,
  institution_name text not null,
  transfer_location text not null,
  transfer_reason text not null,
  responsible_staff_id uuid not null references public.profiles(id) on delete restrict,
  responsible_staff_name text not null,
  confirmation_status text not null default 'confirmed'
    check (confirmation_status in ('confirmed', 'pending_confirmation', 'verified')),
  idempotency_key text unique,
  previous_hash text not null default 'GENESIS',
  record_hash text not null,
  server_timestamp timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_custody_found_item on public.custody_history(found_item_id);
create index if not exists idx_custody_item_code on public.custody_history(item_code);

-- Enforce strict immutability: block UPDATE and DELETE on custody_history
create or replace function public.prevent_custody_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Chain-of-custody records are append-only and cannot be modified or deleted.';
end;
$$;

drop trigger if exists trg_custody_immutable on public.custody_history;
create trigger trg_custody_immutable
  before update or delete on public.custody_history
  for each row execute function public.prevent_custody_mutation();

-- ---------------------------------------------------------------------
-- 8. INSTITUTION-TO-INSTITUTION TRANSFER REQUESTS
-- ---------------------------------------------------------------------
create table if not exists public.transfer_requests (
  id uuid primary key default gen_random_uuid(),
  transfer_code text not null unique,
  found_item_id uuid not null references public.found_items(id) on delete cascade,
  from_institution_id uuid not null references public.institutions(id) on delete restrict,
  to_institution_id uuid not null references public.institutions(id) on delete restrict,
  requested_by_staff_id uuid not null references public.profiles(id) on delete restrict,
  receiving_staff_id uuid references public.profiles(id) on delete set null,
  reason text not null,
  notes text not null default '',
  status text not null default 'requested'
    check (status in ('requested', 'approved', 'in_transit', 'received', 'rejected', 'cancelled')),
  dispatched_at timestamptz,
  received_at timestamptz,
  receiving_location text not null default '',
  rejection_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_transfers_updated_at on public.transfer_requests;
create trigger trg_transfers_updated_at
  before update on public.transfer_requests
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 9. ONE-TIME COLLECTION QR CODES
-- ---------------------------------------------------------------------
create table if not exists public.collection_codes (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims(id) on delete cascade,
  found_item_id uuid not null references public.found_items(id) on delete cascade,
  claimant_id uuid not null references public.profiles(id) on delete cascade,
  institution_id uuid not null references public.institutions(id) on delete restrict,
  generated_by_staff_id uuid not null references public.profiles(id) on delete restrict,
  token_hash text not null unique,
  short_code text not null,
  qr_data_url text not null,
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'used', 'expired', 'revoked')),
  used_at timestamptz,
  used_by_staff_id uuid references public.profiles(id) on delete set null,
  handover_note text not null default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 10. NOTIFICATIONS
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  message text not null,
  link text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user on public.notifications(user_id, is_read);

-- ---------------------------------------------------------------------
-- 11. SECURITY AUDIT LOGS
-- ---------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text not null default 'system',
  actor_role text not null default 'system',
  action text not null,
  entity_type text not null,
  entity_id text not null default '',
  status text not null default 'success' check (status in ('success', 'failure', 'warning')),
  ip_address text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);

-- ---------------------------------------------------------------------
-- Public Statistics View (Safe aggregated counts for landing page)
-- ---------------------------------------------------------------------
create or replace view public.platform_stats as
select
  (select count(*) from public.lost_items) + (select count(*) from public.found_items) as total_items_reported,
  (select count(*) from public.found_items where status = 'recovered') as items_recovered,
  (select count(*) from public.institutions where registration_status = 'approved') as registered_institutions,
  (select count(*) from public.profiles where account_status = 'active') as active_users;

-- ---------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- ---------------------------------------------------------------------
alter table public.institutions enable row level security;
alter table public.profiles enable row level security;
alter table public.lost_items enable row level security;
alter table public.found_items enable row level security;
alter table public.found_item_secrets enable row level security;
alter table public.matches enable row level security;
alter table public.claims enable row level security;
alter table public.custody_history enable row level security;
alter table public.transfer_requests enable row level security;
alter table public.collection_codes enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Public read policies (safe non-sensitive data)
drop policy if exists "Public can read approved institutions" on public.institutions;
create policy "Public can read approved institutions"
  on public.institutions for select
  using (registration_status = 'approved' or public.current_user_role() = 'admin');

drop policy if exists "Public can browse available found items" on public.found_items;
create policy "Public can browse available found items"
  on public.found_items for select
  using (
    status in ('reported', 'in_custody', 'claim_pending')
    or public.current_user_role() in ('staff', 'admin')
  );

-- Confidential found item secrets: staff & admin ONLY
drop policy if exists "Staff and admin can read item secrets" on public.found_item_secrets;
create policy "Staff and admin can read item secrets"
  on public.found_item_secrets for all
  using (public.current_user_role() in ('staff', 'admin'));

-- Profiles: self read/update, admin full read
drop policy if exists "Users read own profile or admin reads all" on public.profiles;
create policy "Users read own profile or admin reads all"
  on public.profiles for select
  using (auth_user_id = auth.uid() or public.current_user_role() in ('staff', 'admin'));

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  using (auth_user_id = auth.uid() or public.current_user_role() = 'admin');

-- Lost items: owner, staff, admin
drop policy if exists "Lost items owner or staff" on public.lost_items;
create policy "Lost items owner or staff"
  on public.lost_items for select
  using (user_id = public.current_profile_id() or public.current_user_role() in ('staff', 'admin'));

-- Claims: claimant, staff, admin
drop policy if exists "Claims claimant or staff" on public.claims;
create policy "Claims claimant or staff"
  on public.claims for select
  using (claimant_id = public.current_profile_id() or public.current_user_role() in ('staff', 'admin'));

-- Custody history: authenticated read, staff/admin insert only (append-only enforced by trigger)
drop policy if exists "Authenticated can read custody history" on public.custody_history;
create policy "Authenticated can read custody history"
  on public.custody_history for select
  using (true);

drop policy if exists "Staff and admin can append custody events" on public.custody_history;
create policy "Staff and admin can append custody events"
  on public.custody_history for insert
  with check (public.current_user_role() in ('staff', 'admin'));

-- Notifications: owner only
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications"
  on public.notifications for select
  using (user_id = public.current_profile_id());

-- Audit logs: admin only
drop policy if exists "Admin reads audit logs" on public.audit_logs;
create policy "Admin reads audit logs"
  on public.audit_logs for select
  using (public.current_user_role() = 'admin');
