-- ============================================================
-- NYUMBAFIND — SUPABASE COMPLETE SETUP
-- Run this entire file in: Supabase → SQL Editor → New Query
-- ============================================================


-- ============================================================
-- STEP 1: TENANTS TABLE
-- Stores tenant user profiles (linked to Supabase Auth)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.tenants (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  phone         TEXT,
  wa            TEXT,                          -- WhatsApp number (normalised to 265xxxxxxx)
  plan          TEXT NOT NULL DEFAULT 'free',  -- free | basic | premium | family
  plan_expiry   DATE,                          -- NULL = no expiry (free accounts)
  mpamba_ref    TEXT,                          -- Mpamba payment reference
  status        TEXT NOT NULL DEFAULT 'active',-- active | suspended
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast lookups by email and status
CREATE INDEX IF NOT EXISTS tenants_email_idx  ON public.tenants(email);
CREATE INDEX IF NOT EXISTS tenants_status_idx ON public.tenants(status);
CREATE INDEX IF NOT EXISTS tenants_plan_idx   ON public.tenants(plan);


-- ============================================================
-- STEP 2: AGENTS TABLE
-- Stores agent/landlord profiles (linked to Supabase Auth)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.agents (
  id               UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  email            TEXT NOT NULL,
  wa               TEXT,                            -- WhatsApp (normalised to 265xxxxxxx)
  nrc              TEXT,                            -- National Registration Card number
  plan             TEXT NOT NULL DEFAULT 'trial',  -- trial | starter | pro | agency
  plan_expiry      DATE,
  listings_used    INTEGER NOT NULL DEFAULT 0,
  listings_limit   INTEGER NOT NULL DEFAULT 25,     -- 25 on trial, 5 starter, 25 pro, 999 agency
  nrc_verified     TEXT NOT NULL DEFAULT 'No',      -- No | Yes
  response_rate    INTEGER NOT NULL DEFAULT 0,      -- 0-100 percent
  total_views      INTEGER NOT NULL DEFAULT 0,
  total_enquiries  INTEGER NOT NULL DEFAULT 0,
  status           TEXT NOT NULL DEFAULT 'trial',   -- trial | active | expired | suspended
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS agents_email_idx  ON public.agents(email);
CREATE INDEX IF NOT EXISTS agents_status_idx ON public.agents(status);
CREATE INDEX IF NOT EXISTS agents_plan_idx   ON public.agents(plan);


-- ============================================================
-- STEP 3: LISTINGS TABLE
-- Property listings posted by agents
-- ============================================================
CREATE TABLE IF NOT EXISTS public.listings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id      UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  agent_name    TEXT NOT NULL,
  agent_wa      TEXT,                                -- Agent WhatsApp (normalised)
  nrc_verified  TEXT NOT NULL DEFAULT 'No',          -- Copied from agent at submit time
  area          TEXT NOT NULL,
  rent          INTEGER NOT NULL,                    -- Monthly rent in MK (Malawi Kwacha)
  beds          TEXT NOT NULL DEFAULT '1',
  description   TEXT,
  features      TEXT,                                -- Comma-separated: 'Self-Contained,Borehole,...'
  photo_url     TEXT,                                -- Primary/first photo URL (Supabase Storage)
  photo_urls    TEXT[],                              -- All photo URLs as array
  days_left     INTEGER NOT NULL DEFAULT 30,
  expiry_date   DATE,
  status        TEXT NOT NULL DEFAULT 'Pending Review', -- Pending Review | Live | Rejected | Expired | Hidden
  featured      TEXT NOT NULL DEFAULT 'No',           -- No | Yes (admin sets this)
  views         INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS listings_status_idx   ON public.listings(status);
CREATE INDEX IF NOT EXISTS listings_agent_idx    ON public.listings(agent_id);
CREATE INDEX IF NOT EXISTS listings_area_idx     ON public.listings(area);
CREATE INDEX IF NOT EXISTS listings_created_idx  ON public.listings(created_at DESC);


-- ============================================================
-- STEP 4: PAYMENTS TABLE
-- Mpamba payment records (logged manually by admin)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.payments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_name   TEXT NOT NULL,
  phone       TEXT,
  amount      INTEGER NOT NULL,               -- Amount in MK
  date        DATE,
  plan        TEXT,                           -- e.g. 'Starter K1500', 'Premium K700'
  reference   TEXT,                           -- Mpamba reference number
  notes       TEXT,
  confirmed   TEXT NOT NULL DEFAULT 'Yes',    -- Yes | Pending
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS payments_date_idx ON public.payments(date DESC);


-- ============================================================
-- STEP 5: ROW LEVEL SECURITY (RLS)
-- Controls who can read/write each table
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE public.tenants  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agents   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Helper function: check if the caller is the admin
-- Uses app_metadata->>'role' = 'admin' instead of a hardcoded email.
-- To grant admin: Supabase Dashboard → Auth → Users → your account
--   → Edit → app_metadata → add: { "role": "admin" }
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin',
    false
  );
$$;

-- ---- TENANTS policies ----
-- A tenant can read and update their own row; admin can do anything
CREATE POLICY "Tenant: read own row"
  ON public.tenants FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Tenant: insert own row"
  ON public.tenants FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Tenant: update own row"
  ON public.tenants FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

CREATE POLICY "Admin: delete tenant"
  ON public.tenants FOR DELETE
  USING (public.is_admin());

-- ---- AGENTS policies ----
CREATE POLICY "Agent: read own row"
  ON public.agents FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Agent: insert own row"
  ON public.agents FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Agent: update own row"
  ON public.agents FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

CREATE POLICY "Admin: delete agent"
  ON public.agents FOR DELETE
  USING (public.is_admin());

-- ---- LISTINGS policies ----
-- PUBLIC: anyone can read Live listings (no auth needed)
CREATE POLICY "Public: read live listings"
  ON public.listings FOR SELECT
  USING (
    status = 'Live'
    OR public.is_admin()
    OR auth.uid() = agent_id
  );

-- Authenticated users (agents) can create listings
CREATE POLICY "Agent: create listing"
  ON public.listings FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Agent can update their own listing; admin can update any
CREATE POLICY "Agent/Admin: update listing"
  ON public.listings FOR UPDATE
  USING (auth.uid() = agent_id OR public.is_admin())
  WITH CHECK (auth.uid() = agent_id OR public.is_admin());

CREATE POLICY "Admin: delete listing"
  ON public.listings FOR DELETE
  USING (public.is_admin());

-- ---- PAYMENTS policies ----
-- Admin only
CREATE POLICY "Admin: full access payments"
  ON public.payments FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());


-- ============================================================
-- STEP 6: STORAGE BUCKET POLICIES
-- Run these AFTER creating the "listings" bucket in the
-- Supabase dashboard (Storage → New Bucket → listings → Public ON)
-- ============================================================

-- Allow anyone to read (download) photos from the listings bucket
CREATE POLICY "Public read photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'listings');

-- Allow authenticated users to upload photos
CREATE POLICY "Authenticated upload photos"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'listings'
    AND auth.role() = 'authenticated'
  );

-- Allow agents to delete their own photos; admin can delete any
CREATE POLICY "Owner or admin delete photos"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'listings'
    AND (
      auth.uid()::text = (storage.foldername(name))[1]
      OR public.is_admin()
    )
  );

-- Allow authenticated users to update (upsert) their own photos
CREATE POLICY "Owner update photos"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'listings'
    AND auth.role() = 'authenticated'
  );


-- ============================================================
-- STEP 7: USEFUL VIEWS (optional but helpful for admin)
-- ============================================================

-- Live listings with agent info joined
CREATE OR REPLACE VIEW public.live_listings_view AS
  SELECT
    l.*,
    a.nrc_verified AS agent_nrc_verified,
    a.response_rate AS agent_response_rate,
    a.status AS agent_status
  FROM public.listings l
  JOIN public.agents a ON a.id = l.agent_id
  WHERE l.status = 'Live';

-- Expiring agent plans (next 14 days)
CREATE OR REPLACE VIEW public.expiring_agents_view AS
  SELECT id, name, wa, plan, plan_expiry,
    (plan_expiry - CURRENT_DATE) AS days_left
  FROM public.agents
  WHERE plan_expiry IS NOT NULL
    AND plan_expiry BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '14 days'
    AND status != 'suspended'
  ORDER BY plan_expiry ASC;

-- Expiring tenant plans (next 14 days)
CREATE OR REPLACE VIEW public.expiring_tenants_view AS
  SELECT id, name, wa, phone, plan, plan_expiry,
    (plan_expiry - CURRENT_DATE) AS days_left
  FROM public.tenants
  WHERE plan_expiry IS NOT NULL
    AND plan_expiry BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '14 days'
    AND status = 'active'
    AND plan != 'free'
  ORDER BY plan_expiry ASC;


-- ============================================================
-- STEP 8: VERIFY EVERYTHING WORKED
-- Run each of these lines one at a time to confirm
-- ============================================================

-- Should show 4 tables:
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('tenants','agents','listings','payments')
ORDER BY table_name;

-- Should show all policies (16+ rows):
SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, cmd;

-- Should return true if you are logged in as admin:
SELECT public.is_admin();


-- ============================================================
-- DONE. Your database is ready.
-- Next step: paste your Supabase URL and anon key into
-- both index.html and admin.html.
-- ============================================================
