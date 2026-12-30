-- =====================================================================
-- ReClaim 360 — Demo Seed Data for Supabase (PostgreSQL)
-- Run AFTER supabase/schema.sql in Supabase SQL Editor.
-- Safe to re-run (uses ON CONFLICT DO NOTHING).
-- =====================================================================

-- 1. Institutions
insert into public.institutions (id, name, code, type, address, city, contact_email, contact_number, registration_status, description, storage_locations)
values
  (
    '11111111-1111-1111-1111-111111111101',
    'National Institute of Technology Campus',
    'NIT-MAIN',
    'university',
    '100 Academic Boulevard, Knowledge Park',
    'Bengaluru',
    'lostfound@nitcampus.edu',
    '+91 80 4100 2200',
    'approved',
    'Central campus security and student property recovery desk serving 12,000+ students and faculty.',
    array['Main Security Vault', 'Library Front Desk', 'Admin Block Locker B2']
  ),
  (
    '11111111-1111-1111-1111-111111111102',
    'Metro Central Transit Authority',
    'MCTA-HUB',
    'transport_hub',
    '45 Station Concourse Road, Central District',
    'Bengaluru',
    'recovery@metrocentral.org',
    '+91 80 4900 8800',
    'approved',
    'Interchange transit hub lost property office connected across 18 commuter stations.',
    array['Concourse Vault A', 'Platform 2 Intake Desk']
  ),
  (
    '11111111-1111-1111-1111-111111111103',
    'Apex Innovation Tech Park',
    'AITP-OFF',
    'office',
    '88 Outer Ring Tech Corridor',
    'Hyderabad',
    'security@apextechpark.com',
    '+91 40 6700 1100',
    'pending',
    'Multi-tenant corporate campus awaiting final onboarding approval.',
    array['Tower A Security Room']
  )
on conflict (code) do nothing;

-- 2. Demo Profiles
insert into public.profiles (id, full_name, email, phone, role, institution_id, account_status)
values
  ('22222222-2222-2222-2222-222222222201', 'Aarav Mehta', 'admin@reclaim360.com', '+91 98000 00001', 'admin', null, 'active'),
  ('22222222-2222-2222-2222-222222222202', 'Priya Nair', 'staff@nitcampus.edu', '+91 98000 00002', 'staff', '11111111-1111-1111-1111-111111111101', 'active'),
  ('22222222-2222-2222-2222-222222222203', 'Rohan Kulkarni', 'staff@metrocentral.org', '+91 98000 00003', 'staff', '11111111-1111-1111-1111-111111111102', 'active'),
  ('22222222-2222-2222-2222-222222222204', 'Ananya Sharma', 'user@reclaim360.com', '+91 98000 00004', 'user', null, 'active'),
  ('22222222-2222-2222-2222-222222222205', 'Kabir Verma', 'kabir@example.com', '+91 98000 00005', 'user', null, 'active')
on conflict (email) do nothing;

update public.institutions set administrator_id = '22222222-2222-2222-2222-222222222202'
  where id = '11111111-1111-1111-1111-111111111101' and administrator_id is null;
update public.institutions set administrator_id = '22222222-2222-2222-2222-222222222203'
  where id = '11111111-1111-1111-1111-111111111102' and administrator_id is null;

-- 3. Lost Items
insert into public.lost_items (id, item_code, user_id, institution_id, item_name, category, brand, colour, description, last_seen_location, lost_date, approximate_time, identifying_info, status)
values
  ('33333333-3333-3333-3333-333333333301', 'LST-DEMO-001', '22222222-2222-2222-2222-222222222204', '11111111-1111-1111-1111-111111111101', 'Silver MacBook Air M2 13-inch', 'Laptops', 'Apple', 'Silver', 'Left my silver Apple MacBook Air M2 in a dark grey sleeve near the second-floor reading room tables.', 'Central Library 2nd Floor, NIT Campus', now() - interval '3 days', '16:30', 'Small blue hexagon sticker near bottom-right corner and serial ends in 7K9Q.', 'matched'),
  ('33333333-3333-3333-3333-333333333302', 'LST-DEMO-002', '22222222-2222-2222-2222-222222222204', '11111111-1111-1111-1111-111111111102', 'Black Sony WH-1000XM5 Headphones', 'Electronics', 'Sony', 'Black', 'Black over-ear wireless noise cancelling headphones inside a hard zip carrying case.', 'Metro Central Platform 2', now() - interval '5 days', '09:15', 'USB-C braided blue charging cable tucked inside the pouch.', 'claim_submitted'),
  ('33333333-3333-3333-3333-333333333303', 'LST-DEMO-003', '22222222-2222-2222-2222-222222222205', '11111111-1111-1111-1111-111111111101', 'Brown Leather Bi-Fold Wallet', 'Wallets', 'Tommy Hilfiger', 'Brown', 'Dark brown leather wallet with student ID card and metro pass inside.', 'Cafeteria Courtyard', now() - interval '12 days', '13:00', 'Student ID inside.', 'recovered')
on conflict (item_code) do nothing;

-- 4. Found Items
insert into public.found_items (id, item_code, reporter_id, institution_id, current_custodian_id, item_name, category, brand, colour, description, found_location, storage_location, found_date, approximate_time, status, recovered_at, recovered_by_user_id)
values
  ('44444444-4444-4444-4444-444444444401', 'FND-DEMO-001', '22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222202', 'Apple MacBook Air Laptop (Silver)', 'Laptops', 'Apple', 'Silver', 'Silver thin Apple laptop found inside a grey protective fabric sleeve near library study desks.', 'Central Library 2nd Floor', 'Main Security Vault — Shelf A3', now() - interval '3 days', '17:10', 'in_custody', null, null),
  ('44444444-4444-4444-4444-444444444402', 'FND-DEMO-002', '22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222203', 'Sony Over-Ear Wireless Headphones', 'Electronics', 'Sony', 'Black', 'Black wireless headphones in a matte dark carrying case handed in by a commuter.', 'Metro Central Platform 2 Bench', 'Concourse Vault A — Bin 14', now() - interval '5 days', '09:45', 'approved_for_pickup', null, null),
  ('44444444-4444-4444-4444-444444444403', 'FND-DEMO-003', '22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222202', 'Leather Wallet (Brown)', 'Wallets', 'Tommy Hilfiger', 'Brown', 'Brown leather bi-fold wallet turned in at the campus security desk.', 'Cafeteria Seating Area', 'Main Security Vault', now() - interval '12 days', '13:30', 'recovered', now() - interval '10 days', '22222222-2222-2222-2222-222222222205'),
  ('44444444-4444-4444-4444-444444444404', 'FND-DEMO-004', '22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222202', 'Navy Blue Hiking Backpack', 'Bags', 'Wildcraft', 'Navy Blue', 'Medium navy backpack with two side mesh pockets found near the main auditorium entrance.', 'Auditorium Lobby', 'Admin Block Locker B2', now() - interval '1 day', '18:20', 'in_custody', null, null)
on conflict (item_code) do nothing;

-- Confidential intake secrets
insert into public.found_item_secrets (found_item_id, sensitive_details)
values
  ('44444444-4444-4444-4444-444444444401', 'Has a small blue sticker near hinge; serial ends in 7K9Q.'),
  ('44444444-4444-4444-4444-444444444402', 'Blue braided USB-C cable inside the case pocket.')
on conflict (found_item_id) do nothing;

-- 5. Append-Only Chain-of-Custody Events
insert into public.custody_history (event_id, found_item_id, item_code, event_type, event_title, previous_custodian_name, new_custodian_id, new_custodian_name, institution_id, institution_name, transfer_location, transfer_reason, responsible_staff_id, responsible_staff_name, confirmation_status, previous_hash, record_hash)
values
  ('CUS-DEMO-001', '44444444-4444-4444-4444-444444444401', 'FND-DEMO-001', 'item_reported', 'Item Reported in ReClaim 360', 'N/A', '22222222-2222-2222-2222-222222222202', 'Priya Nair', '11111111-1111-1111-1111-111111111101', 'National Institute of Technology Campus', 'Central Library 2nd Floor', 'Initial discovery logged by campus security desk.', '22222222-2222-2222-2222-222222222202', 'Priya Nair', 'confirmed', 'GENESIS', encode(digest('CUS-DEMO-001|FND-DEMO-001|GENESIS', 'sha256'), 'hex')),
  ('CUS-DEMO-002', '44444444-4444-4444-4444-444444444401', 'FND-DEMO-001', 'received_by_staff', 'Received by Security Office', 'Priya Nair', '22222222-2222-2222-2222-222222222202', 'Priya Nair', '11111111-1111-1111-1111-111111111101', 'National Institute of Technology Campus', 'Main Security Vault — Shelf A3', 'Physical item tagged and placed into secure vault storage.', '22222222-2222-2222-2222-222222222202', 'Priya Nair', 'verified', encode(digest('CUS-DEMO-001|FND-DEMO-001|GENESIS', 'sha256'), 'hex'), encode(digest('CUS-DEMO-002|FND-DEMO-001', 'sha256'), 'hex')),
  ('CUS-DEMO-003', '44444444-4444-4444-4444-444444444403', 'FND-DEMO-003', 'recovery_completed', 'Successfully Returned to Verified Owner', 'Priya Nair', '22222222-2222-2222-2222-222222222205', 'Kabir Verma', '11111111-1111-1111-1111-111111111101', 'National Institute of Technology Campus', 'Main Security Vault Handover Desk', 'Verified via one-time QR collection pass.', '22222222-2222-2222-2222-222222222202', 'Priya Nair', 'verified', 'GENESIS', encode(digest('CUS-DEMO-003|FND-DEMO-003', 'sha256'), 'hex'))
on conflict (event_id) do nothing;

-- 6. AI Matches
insert into public.matches (lost_item_id, found_item_id, lost_owner_id, score, explanation, matching_engine, status)
values
  ('33333333-3333-3333-3333-333333333301', '44444444-4444-4444-4444-444444444401', '22222222-2222-2222-2222-222222222204', 92, 'Strong match across category (Laptops), brand (Apple), colour (Silver), library 2nd floor location, and identical report date.', 'gemini', 'suggested'),
  ('33333333-3333-3333-3333-333333333302', '44444444-4444-4444-4444-444444444402', '22222222-2222-2222-2222-222222222204', 94, 'High attribute alignment for Black Sony over-ear headphones in a hard case found on Platform 2 the same morning.', 'gemini', 'claimed')
on conflict (lost_item_id, found_item_id) do nothing;

-- 7. Audit log
insert into public.audit_logs (actor_id, actor_email, actor_role, action, entity_type, status, details)
values
  ('22222222-2222-2222-2222-222222222201', 'admin@reclaim360.com', 'admin', 'DATABASE_SEEDED', 'System', 'success', '{"message": "Supabase schema and demo seed applied for ReClaim 360."}'::jsonb);
