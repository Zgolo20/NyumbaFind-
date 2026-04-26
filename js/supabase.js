/* ============================================================
   SUPABASE HELPERS — safe JSON parsing, token-aware
============================================================ */

// Safely parse JSON from any fetch response.
// Supabase returns 204 No Content on some success responses —
// calling .json() on an empty body throws "Unexpected end of JSON input".
async function safeJson(res) {
  const text = await res.text();
  if (!text || text.trim() === '') return {};
  try { return JSON.parse(text); } catch(e) { return {}; }
}

const SB = {
  headers: (token) => ({
    'apikey':        SB_ANON,
    'Authorization': 'Bearer ' + (token || SB_ANON),
    'Content-Type':  'application/json',
    // return=minimal avoids 204/empty-body issues on INSERT/UPDATE
    // while still raising errors correctly on failure
    'Prefer':        'return=minimal'
  }),

  // SELECT — always returns JSON array; safe to call .json()
  async select(table, filters='', opts='', token) {
    const res = await fetch(`${SB_URL}/rest/v1/${table}?${filters}${opts}`, {
      headers: { ...SB.headers(token), 'Prefer': '' }
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json(); // SELECT always returns JSON — safe
  },

  // INSERT — use return=minimal so body is empty (no crash)
  async insert(table, data, token) {
    const res = await fetch(`${SB_URL}/rest/v1/${table}`, {
      method:  'POST',
      headers: SB.headers(token),
      body:    JSON.stringify(data)
    });
    if (!res.ok) {
      const msg = await res.text();
      throw new Error(msg || 'Insert failed');
    }
    return true; // success — no body to parse
  },

  // UPSERT — insert or update on conflict (id column)
  async upsert(table, data, token) {
    const headers = { ...SB.headers(token), 'Prefer': 'resolution=merge-duplicates' };
    const res = await fetch(`${SB_URL}/rest/v1/${table}`, {
      method:  'POST',
      headers,
      body:    JSON.stringify(data)
    });
    if (!res.ok) {
      const msg = await res.text();
      throw new Error(msg || 'Upsert failed');
    }
    return true;
  },

  // UPDATE — use return=minimal so body is empty (no crash)
  async update(table, id, data, token) {
    const res = await fetch(
      `${SB_URL}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`,
      { method: 'PATCH', headers: SB.headers(token), body: JSON.stringify(data) }
    );
    if (!res.ok) {
      const msg = await res.text();
      throw new Error(msg || 'Update failed');
    }
    return true;
  },

  // AUTH — sign up
  async signUp(email, password, meta={}) {
    const res = await fetch(`${SB_URL}/auth/v1/signup`, {
      method:  'POST',
      headers: { 'apikey': SB_ANON, 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password, data: meta })
    });
    const json = await safeJson(res);
    if (!res.ok || json.error || json.error_description) {
      const msg = (json.error?.message || json.error_description || json.msg || '').toLowerCase();
      if (msg.includes('already registered') || msg.includes('already been registered') || msg.includes('user already'))
        throw new Error('ALREADY_REGISTERED');
      if (msg.includes('password') && (msg.includes('6') || msg.includes('weak')))
        throw new Error('WEAK_PASSWORD');
      if (msg.includes('invalid email') || msg.includes('valid email'))
        throw new Error('INVALID_EMAIL');
      throw new Error(json.error?.message || json.error_description || json.msg || 'SIGN_UP_FAILED');
    }
    // Supabase signUp returns { user, session } — session is null when email confirm is ON
    const user = json.user || json;
    if (!user?.id) throw new Error('SIGN_UP_FAILED');
    return { user, session: json.session || null, access_token: json.session?.access_token || null };
  },

  // AUTH — sign in
  async signIn(email, password) {
    const res = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, {
      method:  'POST',
      headers: { 'apikey': SB_ANON, 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password })
    });
    const json = await safeJson(res);
    // Map every Supabase auth error to a clear human message
    if (!res.ok || json.error || json.error_description) {
      const msg = (json.error_description || json.error || '').toLowerCase();
      if (msg.includes('email not confirmed'))
        throw new Error('EMAIL_NOT_CONFIRMED');
      if (msg.includes('invalid login') || msg.includes('invalid credentials') || msg.includes('wrong password'))
        throw new Error('WRONG_PASSWORD');
      if (msg.includes('user not found') || msg.includes('no user'))
        throw new Error('USER_NOT_FOUND');
      if (msg.includes('too many') || msg.includes('rate limit'))
        throw new Error('RATE_LIMIT');
      throw new Error(json.error_description || json.error || 'SIGN_IN_FAILED');
    }
    if (!json.access_token) throw new Error('NO_SESSION');
    return json; // { access_token, refresh_token, user }
  },

  // AUTH — sign out (returns 204 — no body)
  async signOut(token) {
    await fetch(`${SB_URL}/auth/v1/logout`, {
      method:  'POST',
      headers: { 'apikey': SB_ANON, 'Authorization': 'Bearer ' + token }
    }).catch(() => {}); // ignore errors on sign out
  },

  // AUTH — forgot password (returns 200 with empty body)
  async resetPassword(email) {
    const res = await fetch(`${SB_URL}/auth/v1/recover`, {
      method:  'POST',
      headers: { 'apikey': SB_ANON, 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email })
    });
    if (!res.ok) {
      const msg = await safeJson(res);
      throw new Error(msg?.error_description || 'Could not send reset email');
    }
  },

  // STORAGE — upload file, return public URL
  async uploadPhoto(uid, file, idx) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${uid}/${Date.now()}_${idx}_${safeName}`;
    const tok = (currentUser && currentUser.access_token) ? currentUser.access_token : SB_ANON;
    const res = await fetch(`${SB_URL}/storage/v1/object/${SB_BUCKET}/${path}`, {
      method:  'POST',
      headers: { 'Authorization': 'Bearer ' + tok, 'Content-Type': file.type, 'x-upsert': 'true' },
      body:    file
    });
    if (!res.ok) throw new Error(await res.text());
    return `${SB_URL}/storage/v1/object/public/${SB_BUCKET}/${path}`;
  }
};

