# Supabase Setup for ReClaim 360

Target project: `https://twxdufrmmeaidvncigcb.supabase.co`

## How to Apply (Takes ~30 seconds)

1. Open your Supabase project Dashboard:
   `https://supabase.com/dashboard/project/twxdufrmmeaidvncigcb/sql/new`
2. Copy and paste the contents of **`supabase/schema.sql`** into the SQL Editor and click **Run**.
   - Creates all **11 tables** + `found_item_secrets` + `platform_stats` view.
   - Enables **Row Level Security (RLS)** on every table.
   - Installs an **immutability trigger** on `custody_history` blocking `UPDATE` and `DELETE`.
3. Create a second query, paste **`supabase/seed.sql`**, and click **Run**.
   - Populates realistic demo institutions, profiles, lost/found items, AI matches, custody ledger entries, and audit logs.
