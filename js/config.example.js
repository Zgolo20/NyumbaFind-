/* ============================================================
   ⚙️ NYUMBAFIND CONFIG TEMPLATE
   -------------------------------------------------------
   This file IS committed to GitHub — it contains NO real values.
   
   HOW TO SET UP:
   1. Copy this file → rename to config.js
   2. Fill in your real values in config.js
   3. config.js is in .gitignore — it will NOT be pushed to GitHub
   -------------------------------------------------------
   ADMIN ACCESS:
   Admin is no longer controlled by email in code.
   To grant yourself admin access:
     Supabase Dashboard → Auth → Users → your account
     → Edit → app_metadata → paste: { "role": "admin" }
     → Save
============================================================ */

const SB_URL    = 'YOUR_SUPABASE_PROJECT_URL';  // https://xxxx.supabase.co
const SB_ANON   = 'YOUR_SUPABASE_ANON_KEY';     // eyJ... (from Supabase Settings → API)
const SB_BUCKET = 'listings';

const CONFIG = {
  MPAMBA_TILL: 'YOUR_MPAMBA_TILL_NUMBER',  // e.g. 202890654
  ADMIN_WA:    'YOUR_WHATSAPP_NUMBER',     // e.g. 265123457890 (no + sign)
  APP_VERSION: '1.0.0'
};

const ADMIN_WA = CONFIG.ADMIN_WA;
