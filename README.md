# NyumbaFind — Project Structure

Lilongwe house rental marketplace. 100% Supabase, zero Firebase, no build tools.

---

## File Structure

```
nyumbafind/
│
├── index.html              ← Main app (tenants + agents)
├── admin.html              ← Admin panel
│
├── css/
│   ├── tokens.css          ← Edit colours and fonts here
│   ├── base.css            ← Reset, animations, toast, spinner
│   ├── components.css      ← Buttons, forms, cards, modals, tags
│   ├── screens.css         ← Landing, auth, search, dashboard layouts
│   └── admin.css           ← Admin panel dark theme (self-contained)
│
├── js/
│   ├── config.js           ← ⚙️  EDIT THIS: SB_URL, SB_ANON, MPAMBA_TILL, ADMIN_WA
│   ├── supabase.js         ← All Supabase REST helpers (select/insert/update/auth/storage)
│   ├── state.js            ← Global state variables + AREAS, ZONES, FEATURES, PLANS
│   ├── utils.js            ← Theme, offline, modals, navigation, toast, normaliseWA, fmtR
│   ├── auth.js             ← signIn, signUp, signOut, session restore, forgotPassword
│   ├── dashboards.js       ← enterTenantDashboard(), enterAgentDashboard()
│   ├── listings.js         ← loadListings, renderListings, loadAgentListings, submitListing, openListingDetail
│   ├── plans.js            ← Plan selection, photo upload, WhatsApp plan messages
│   ├── ui.js               ← Filters, pills, area selects, feat grid, plan card builders
│   │
│   ├── admin-supabase.js   ← Admin Supabase helpers (uses admin JWT token)
│   ├── admin-state.js      ← Admin data store + WA message templates
│   ├── admin-auth.js       ← Admin login, logout, session restore
│   ├── admin-data.js       ← Load all data, render dashboard, render all 4 tables
│   ├── admin-actions.js    ← Activate plans, verify NRC, suspend, approve/reject listings, log payments
│   └── admin-ui.js         ← Alerts, risk panel, WA centre, tab nav, table filters, utils
│
└── sql/
    ├── setup.sql           ← Run ONCE to create all tables + indexes + initial RLS
    └── fix_rls.sql         ← Run to fix/reset all RLS policies, views, and confirm admin account
```

---

## Quick Start

### 1. Configure Supabase
Open **`js/config.js`** and fill in:
```js
const SB_URL  = 'https://xxxx.supabase.co';   // Your project URL
const SB_ANON = 'eyJ...';                      // Your anon public key
```
These same values are read by both `index.html` and `admin.html`.

### 2. Run SQL
In Supabase → SQL Editor:
1. Run `sql/setup.sql` (first time only — creates tables)
2. Run `sql/fix_rls.sql` (always safe to re-run — fixes RLS + confirms admin account)

### 3. Create Storage Bucket
Supabase → Storage → New bucket → Name: `listings` → Public: **ON**

### 4. Deploy
Upload the entire `nyumbafind/` folder to Cloudflare Pages:
- `index.html` → `nyumbafind.pages.dev`
- `admin.html` → `nyumbafind-admin.pages.dev`

> Cloudflare Pages serves static files including CSS/JS subfolders automatically.

---

## What to Edit and Where

| Task | File to edit |
|---|---|
| Change brand colours | `css/tokens.css` |
| Change Mpamba till number | `js/config.js` → `MPAMBA_TILL` |
| Change admin WhatsApp | `js/config.js` → `ADMIN_WA` |
| Change admin email | `js/admin-supabase.js` → `ADMIN_EMAIL` constant |
| Add a new Lilongwe area | `js/state.js` → `AREAS` array |
| Add a new house feature | `js/state.js` → `FEATURES` array |
| Change plan prices | `js/state.js` → `PREM_PLANS` / `AGENT_PLANS` |
| Edit WA message templates | `js/admin-state.js` → `TEMPLATES` object |
| Change listing card layout | `css/components.css` → `.listing-card` |
| Change landing page copy | `index.html` → landing section |
| Add a new admin tab | `admin.html` + `js/admin-ui.js` → `PAGE_META` |

---

## Tech Stack
- **Auth**: Supabase Auth (REST)
- **Database**: Supabase PostgreSQL (REST)
- **Storage**: Supabase Storage (photos)
- **Hosting**: Cloudflare Pages
- **Frontend**: Vanilla HTML/CSS/JS — no framework, no build step
