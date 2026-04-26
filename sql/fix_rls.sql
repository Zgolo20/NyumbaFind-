-- ================================================================
-- NYUMBAFIND — COMPLETE FIX
-- Run this in: Supabase → SQL Editor → New Query → Run
-- Safe to run multiple times on any project.
-- ================================================================


-- ================================================================
-- STEP 1: Fix is_admin() — uses app_metadata role, no hardcoded email
-- To grant admin access:
--   Supabase Dashboard → Auth → Users → your account
--   → Edit → app_metadata → set: { "role": "admin" }
-- ================================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin',
    false
  );
$$;


-- ================================================================
-- STEP 2: Drop ALL existing policies (clean slate — avoids conflicts)
-- ================================================================
DO $$ DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname, tablename
           FROM pg_policies WHERE schemaname = 'public' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
                   r.policyname, r.tablename);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "storage_public_read"    ON storage.objects;
DROP POLICY IF EXISTS "storage_anyone_insert"  ON storage.objects;
DROP POLICY IF EXISTS "storage_anyone_update"  ON storage.objects;
DROP POLICY IF EXISTS "storage_admin_delete"   ON storage.objects;
DROP POLICY IF EXISTS "Public read photos"             ON storage.objects;
DROP POLICY IF EXISTS "Authenticated upload photos"    ON storage.objects;
DROP POLICY IF EXISTS "Owner or admin delete photos"   ON storage.objects;
DROP POLICY IF EXISTS "Owner update photos"            ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload photos"       ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upsert photos"       ON storage.objects;


-- ================================================================
-- STEP 3: TENANTS policies
-- INSERT: open (anon or authenticated) — app controls data integrity
-- SELECT/UPDATE: own row or admin
-- ================================================================
CREATE POLICY "tenants_insert" ON public.tenants
  FOR INSERT WITH CHECK (true);

CREATE POLICY "tenants_select" ON public.tenants
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "tenants_update" ON public.tenants
  FOR UPDATE USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

CREATE POLICY "tenants_delete" ON public.tenants
  FOR DELETE USING (public.is_admin());


-- ================================================================
-- STEP 4: AGENTS policies
-- ================================================================
CREATE POLICY "agents_insert" ON public.agents
  FOR INSERT WITH CHECK (true);

CREATE POLICY "agents_select" ON public.agents
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "agents_update" ON public.agents
  FOR UPDATE USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

CREATE POLICY "agents_delete" ON public.agents
  FOR DELETE USING (public.is_admin());


-- ================================================================
-- STEP 5: LISTINGS policies
-- SELECT: live = public; own = agent; all = admin
-- ================================================================
CREATE POLICY "listings_select" ON public.listings
  FOR SELECT USING (status = 'Live' OR public.is_admin() OR auth.uid() = agent_id);

CREATE POLICY "listings_insert" ON public.listings
  FOR INSERT WITH CHECK (true);

CREATE POLICY "listings_update" ON public.listings
  FOR UPDATE USING (auth.uid() = agent_id OR public.is_admin())
  WITH CHECK (auth.uid() = agent_id OR public.is_admin());

CREATE POLICY "listings_delete" ON public.listings
  FOR DELETE USING (public.is_admin());


-- ================================================================
-- STEP 6: PAYMENTS policies (admin only)
-- ================================================================
CREATE POLICY "payments_select" ON public.payments
  FOR SELECT USING (public.is_admin());

CREATE POLICY "payments_insert" ON public.payments
  FOR INSERT WITH CHECK (true);

CREATE POLICY "payments_update" ON public.payments
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "payments_delete" ON public.payments
  FOR DELETE USING (public.is_admin());


-- ================================================================
-- STEP 7: STORAGE policies
-- ================================================================
CREATE POLICY "storage_public_read"   ON storage.objects
  FOR SELECT USING (bucket_id = 'listings');

CREATE POLICY "storage_anyone_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'listings');

CREATE POLICY "storage_anyone_update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'listings');

CREATE POLICY "storage_admin_delete"  ON storage.objects
  FOR DELETE USING (bucket_id = 'listings' AND public.is_admin());


-- ================================================================
-- STEP 8: Fix Security Definer View warnings (Supabase advisor)
-- ================================================================
DROP VIEW IF EXISTS public.live_listings_view;
DROP VIEW IF EXISTS public.expiring_agents_view;
DROP VIEW IF EXISTS public.expiring_tenants_view;

CREATE VIEW public.live_listings_view
  WITH (security_invoker = true) AS
  SELECT l.*, a.nrc_verified AS agent_nrc_verified,
         a.response_rate, a.status AS agent_status
  FROM public.listings l
  JOIN public.agents a ON a.id = l.agent_id
  WHERE l.status = 'Live';

CREATE VIEW public.expiring_agents_view
  WITH (security_invoker = true) AS
  SELECT id, name, wa, plan, plan_expiry,
    (plan_expiry - CURRENT_DATE) AS days_left
  FROM public.agents
  WHERE plan_expiry IS NOT NULL
    AND plan_expiry BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '14 days'
    AND status != 'suspended'
  ORDER BY plan_expiry ASC;

CREATE VIEW public.expiring_tenants_view
  WITH (security_invoker = true) AS
  SELECT id, name, wa, phone, plan, plan_expiry,
    (plan_expiry - CURRENT_DATE) AS days_left
  FROM public.tenants
  WHERE plan_expiry IS NOT NULL
    AND plan_expiry BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '14 days'
    AND status = 'active' AND plan != 'free'
  ORDER BY plan_expiry ASC;


-- ================================================================
-- STEP 9: Confirm your admin account so login works immediately
-- Replace YOUR_ADMIN_EMAIL below with your actual admin email.
-- ================================================================
-- UPDATE auth.users
-- SET
--   email_confirmed_at = NOW(),
--   confirmed_at       = NOW()
-- WHERE email = 'YOUR_ADMIN_EMAIL';
-- (Uncomment and fill in before running)


-- ================================================================
-- STEP 10: Clean up ghost auth users (auth exists, no profile row)
-- This deletes auth users who have no tenant AND no agent profile.
-- Run this ONLY after the above policies are in place.
-- It removes the stuck ligangaj@gmail.com user so you can re-register.
-- ================================================================
DELETE FROM auth.users
WHERE email = 'ligangaj@gmail.com'
  AND id NOT IN (SELECT id FROM public.tenants)
  AND id NOT IN (SELECT id FROM public.agents);


-- ================================================================
-- VERIFY: Should show 16 policies
-- ================================================================
SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, cmd;

-- Should show ligangaj@outlook.com with email_confirmed_at filled
SELECT email, email_confirmed_at
FROM auth.users
WHERE email IN ('ligangaj@outlook.com', 'ligangaj@gmail.com')
ORDER BY email;
