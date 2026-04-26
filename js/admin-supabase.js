/* ============================================================
   ⚙️ CONFIG — values are loaded from config.js
   Do NOT hardcode credentials here.
   Copy config.example.js → config.js and fill in your values.
============================================================ */
// SB_URL, SB_ANON, SB_BUCKET and CONFIG are declared in config.js
// ADMIN_EMAIL and ADMIN_WA are declared in config.js

/* ============================================================
   SUPABASE REST HELPERS — admin panel
   All requests carry admin's access_token so is_admin() = true.
============================================================ */
function adminToken() {
  return (adminSession && adminSession.access_token) ? adminSession.access_token : SB_ANON;
}

// Safe JSON parser — handles 204 No Content (empty body) gracefully
async function safeJson(res) {
  const text = await res.text();
  if (!text || text.trim() === '') return {};
  try { return JSON.parse(text); } catch(e) { return {}; }
}

function sbHeaders(token) {
  return {
    'apikey':        SB_ANON,
    'Authorization': 'Bearer ' + (token || adminToken()),
    'Content-Type':  'application/json',
    'Prefer':        'return=minimal'   // avoids empty-body JSON crash
  };
}

// SELECT always returns a JSON array — safe to .json()
async function sbSelect(table, filter='', opts='') {
  const res = await fetch(`${SB_URL}/rest/v1/${table}?${filter}${opts}`, {
    headers: { ...sbHeaders(), 'Prefer': '' }
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// INSERT — return=minimal → 201 empty body → no crash
async function sbInsert(table, data) {
  const res = await fetch(`${SB_URL}/rest/v1/${table}`, {
    method: 'POST', headers: sbHeaders(), body: JSON.stringify(data)
  });
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(msg || 'Insert failed');
  }
  return true;
}

// UPDATE — return=minimal → 204 empty body → no crash
async function sbUpdate(table, id, data) {
  const res = await fetch(`${SB_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH', headers: sbHeaders(), body: JSON.stringify(data)
  });
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(msg || 'Update failed');
  }
  return true;
}

async function sbSignIn(email, password) {
  const res = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'apikey': SB_ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const j = await safeJson(res);
  if (!res.ok || j.error || j.error_description) {
    const m = (j.error_description || j.error || '').toLowerCase();
    if (m.includes('email not confirmed'))
      throw new Error('Your admin email is not confirmed. Go to Supabase → Auth → Users → find your admin account → click the 3-dot menu → Send confirmation email. Then confirm it and try again.');
    if (m.includes('invalid login') || m.includes('invalid credentials') || m.includes('wrong'))
      throw new Error('Incorrect email or password.');
    throw new Error(j.error_description || j.error || 'Sign in failed.');
  }
  if (!j.access_token) throw new Error('No session returned — your admin account may not be confirmed. Check Supabase → Auth → Users.');
  return j;
}

async function sbSignOut(token) {
  await fetch(`${SB_URL}/auth/v1/logout`, {
    method: 'POST',
    headers: { 'apikey': SB_ANON, 'Authorization': 'Bearer ' + token }
  }).catch(() => {});
}

async function sbUpload(path, file) {
  const res = await fetch(`${SB_URL}/storage/v1/object/${SB_BUCKET}/${path}`, {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + adminToken(), 'Content-Type': file.type, 'x-upsert': 'true' },
    body: file
  });
  if (!res.ok) throw new Error(await res.text());
  return `${SB_URL}/storage/v1/object/public/${SB_BUCKET}/${path}`;
}

