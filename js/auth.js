/* ============================================================
   auth.js — NyumbaFind Authentication
   Production rewrite — v2.0.0
   
   Architecture:
   - Single source of truth: Supabase is canonical.
     localStorage is a performance cache only.
   - Sign-out clears ALL auth-related localStorage keys.
   - Profile lookup uses token from signIn, guaranteeing
     RLS auth.uid() = id passes on every read.
   - Ghost recovery uses UPSERT, never INSERT — safe to call
     multiple times without duplicate-key errors.
   - No browser prompt() calls after first successful upsert.
============================================================ */


/* ============================================================
   INTERNAL HELPERS
============================================================ */

/** All keys this module owns in localStorage */
const LS = {
  SESSION:        'nf_session',
  TENANT_PROFILE: 'nf_tenant_profile',
  AGENT_PROFILE:  'nf_agent_profile',
  PENDING_TENANT: 'nf_pending_tenant',
  PENDING_AGENT:  'nf_pending_agent',
};

/** Write to localStorage safely (quota errors shouldn't crash auth) */
function lsSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch(e) {}
}

/** Read and JSON-parse from localStorage; returns null on any error */
function lsGet(key) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; }
  catch(e) { return null; }
}

/** Remove one or more localStorage keys */
function lsDel(...keys) {
  keys.forEach(k => { try { localStorage.removeItem(k); } catch(e) {} });
}

/** Clear every auth key — called on sign-out and on auth failure */
function clearAllAuth() {
  lsDel(LS.SESSION, LS.TENANT_PROFILE, LS.AGENT_PROFILE,
        LS.PENDING_TENANT, LS.PENDING_AGENT);
}

/**
 * Fetch the profile row for a user, with localStorage cache fallback.
 *
 * Supabase RLS:  SELECT requires auth.uid() = id, which requires a valid
 * Bearer token.  We always pass the fresh token obtained from signIn so
 * this should succeed — but if it returns empty (race condition, RLS lag,
 * cold-start), we fall back to the cache before deciding the user is a ghost.
 *
 * @param {string} table     - 'tenants' | 'agents'
 * @param {string} uid       - auth user UUID
 * @param {string} tok       - access_token from signIn
 * @param {string} cacheKey  - LS.TENANT_PROFILE | LS.AGENT_PROFILE
 * @returns {object|null}    - profile row or null
 */
async function fetchProfile(table, uid, tok, cacheKey) {
  // Pass the live token so RLS auth.uid() = id passes.
  const rows = await SB.select(table, `id=eq.${uid}`, '', tok);
  if (rows.length) {
    lsSet(cacheKey, rows[0]); // keep cache current
    return rows[0];
  }

  // Supabase returned empty — check the cache before treating as ghost
  const cached = lsGet(cacheKey);
  if (cached && cached.id === uid) {
    return cached; // stale cache rescues a good user from the ghost path
  }

  return null; // genuine ghost: auth row exists but profile row does not
}

/**
 * Build a trial-period expiry date string (YYYY-MM-DD, 30 days from now).
 */
function trialExpiry() {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().split('T')[0];
}


/* ============================================================
   SESSION RESTORE — runs on page load
============================================================ */
async function restoreSession() {
  const session = lsGet(LS.SESSION);
  if (!session?.access_token || !session?.user) return;

  const uid = session.user.id;
  currentUser = session;

  try {
    // Try tenant — pass live token so RLS passes
    const tenant = await fetchProfile('tenants', uid, session.access_token, LS.TENANT_PROFILE);
    if (tenant) {
      currentRole = 'tenant'; currentProfile = tenant;
      enterTenantDashboard(); return;
    }
    const agent = await fetchProfile('agents', uid, session.access_token, LS.AGENT_PROFILE);
    if (agent) {
      currentRole = 'agent'; currentProfile = agent;
      enterAgentDashboard(); return;
    }
    // Token valid but no profile — ghost; clear session
    clearAllAuth();
    currentUser = null;
  } catch(e) {
    // Token likely expired or network offline — clear and let user sign in
    clearAllAuth();
    currentUser = null;
  }
}


/* ============================================================
   TENANT SIGN IN
============================================================ */
window.tenantSignIn = async function() {
  const email = document.getElementById('t-signin-email').value.trim();
  const pass  = document.getElementById('t-signin-pass').value;
  if (!email || !pass) { showToast('Please fill in all fields', 'error'); return; }

  const btn = document.getElementById('t-signin-btn');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner" style="width:18px;height:18px;border-width:2px"></div>';

  try {
    // 1. Authenticate — get fresh token
    const session = await SB.signIn(email, pass);
    const uid = session.user.id;
    const tok = session.access_token;

    // 2. Fetch profile (with cache fallback)
    let profile = await fetchProfile('tenants', uid, tok, LS.TENANT_PROFILE);

    // 3. Ghost recovery: profile missing from both Supabase and cache
    if (!profile) {
      profile = await recoverTenantGhost(uid, email, tok);
      if (!profile) return; // recovery failed — error already shown
    }

    // 4. Commit session
    currentUser = session; currentRole = 'tenant'; currentProfile = profile;
    lsSet(LS.SESSION, session);
    lsSet(LS.TENANT_PROFILE, profile);
    enterTenantDashboard();

  } catch(e) {
    showToast(friendlyAuthError(e.message), 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Sign In →';
  }
};

/**
 * Recover a tenant whose auth row exists but profile row does not.
 * Uses pending data saved at signup if available; otherwise prompts once.
 * Uses UPSERT so calling this multiple times is always safe.
 */
async function recoverTenantGhost(uid, email, tok) {
  // Check for data saved at signup time
  let data = lsGet(LS.PENDING_TENANT);
  if (data && data.id !== uid) data = null; // wrong user's pending data

  if (!data) {
    // No saved data: prompt once. User sees this only on a true ghost account.
    const name = prompt(
      'Your registration was incomplete.\n\nEnter your full name to complete setup:'
    );
    if (!name?.trim()) {
      showToast('Name required to complete registration.', 'error');
      return null;
    }
    const phone = prompt('Enter your WhatsApp/phone number:') || '';
    data = {
      id: uid, name: name.trim(), email,
      phone: normaliseWA(phone), wa: normaliseWA(phone),
      plan: 'free', status: 'active',
      created_at: new Date().toISOString(),
    };
  }

  // Always stamp the live uid/email in case the pending data is from a
  // different unconfirmed signup on the same device.
  data.id    = uid;
  data.email = email;

  try {
    await SB.upsert('tenants', data, tok);
    lsDel(LS.PENDING_TENANT);
    lsSet(LS.TENANT_PROFILE, data);
    showToast('✅ Registration completed!', 'success');
    return data;
  } catch(err) {
    showToast('Setup failed: ' + err.message + ' — Please run fix_rls.sql in Supabase', 'error');
    return null;
  }
}


/* ============================================================
   TENANT SIGN UP
============================================================ */
window.tenantSignUp = async function() {
  const name  = document.getElementById('t-name').value.trim();
  const email = document.getElementById('t-signup-email').value.trim();
  const phone = document.getElementById('t-phone').value.trim();
  const pass  = document.getElementById('t-pass').value;
  const pass2 = document.getElementById('t-pass2').value;

  if (!name || !email || !phone || !pass) { showToast('Please fill all fields', 'error'); return; }
  if (pass !== pass2)   { showToast('Passwords do not match', 'error'); return; }
  if (pass.length < 6)  { showToast('Password must be at least 6 characters', 'error'); return; }

  const btn = document.getElementById('t-signup-btn');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner" style="width:18px;height:18px;border-width:2px"></div> Creating account…';

  try {
    const phoneNorm = normaliseWA(phone);
    const result    = await SB.signUp(email, pass, { name, phone: phoneNorm });
    const uid       = result.user.id;
    const tok       = result.access_token; // null when email confirm is ON

    const profileData = {
      id: uid, name, email,
      phone: phoneNorm, wa: phoneNorm,
      plan: 'free', status: 'active',
      created_at: new Date().toISOString(),
    };

    if (tok) {
      // Email confirmation OFF — session available immediately
      await SB.upsert('tenants', profileData, tok); // upsert = safe on retry
      currentUser    = { ...result.session, access_token: tok };
      currentRole    = 'tenant';
      currentProfile = profileData;
      lsSet(LS.SESSION, currentUser);
      lsSet(LS.TENANT_PROFILE, profileData);
      showToast('🎉 Welcome to NyumbaFind!', 'success');
      enterTenantDashboard();
    } else {
      // Email confirmation ON — INSERT will fail (no token, RLS blocks it).
      // Save profile locally so recoverTenantGhost() can upsert on first login
      // without prompting the user.
      lsSet(LS.PENDING_TENANT, profileData);
      showToast('✅ Account created! Check your email, click the link, then sign in.', 'success');
      goTo('pending-screen');
    }
  } catch(e) {
    showToast(friendlyAuthError(e.message), 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Create Free Account →';
  }
};


/* ============================================================
   AGENT SIGN IN
============================================================ */
window.agentSignIn = async function() {
  const email = document.getElementById('a-signin-email').value.trim();
  const pass  = document.getElementById('a-signin-pass').value;
  if (!email || !pass) { showToast('Please fill in all fields', 'error'); return; }

  const btn = document.getElementById('a-signin-btn');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner" style="width:18px;height:18px;border-width:2px"></div>';

  try {
    // 1. Authenticate
    const session = await SB.signIn(email, pass);
    const uid = session.user.id;
    const tok = session.access_token;

    // 2. Fetch profile (with cache fallback)
    let profile = await fetchProfile('agents', uid, tok, LS.AGENT_PROFILE);

    // 3. Ghost recovery
    if (!profile) {
      profile = await recoverAgentGhost(uid, email, tok);
      if (!profile) return;
    }

    // 4. Commit session
    currentUser = session; currentRole = 'agent'; currentProfile = profile;
    lsSet(LS.SESSION, session);
    lsSet(LS.AGENT_PROFILE, profile);
    enterAgentDashboard();

  } catch(e) {
    showToast(friendlyAuthError(e.message), 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Sign In →';
  }
};

/**
 * Recover an agent whose auth row exists but profile row does not.
 */
async function recoverAgentGhost(uid, email, tok) {
  let data = lsGet(LS.PENDING_AGENT);
  if (data && data.id !== uid) data = null;

  if (!data) {
    const name = prompt(
      'Your agent registration was incomplete.\n\nEnter your agency/agent name to complete setup:'
    );
    if (!name?.trim()) {
      showToast('Name required to complete registration.', 'error');
      return null;
    }
    const wa  = prompt('Enter your WhatsApp number:') || '';
    const nrc = prompt('Enter your NRC number:') || '';
    data = {
      id: uid, name: name.trim(), email,
      wa: normaliseWA(wa), nrc,
      plan: 'trial', plan_expiry: trialExpiry(),
      listings_used: 0, listings_limit: 25,
      nrc_verified: 'No', response_rate: 0,
      total_views: 0, total_enquiries: 0,
      status: 'trial', created_at: new Date().toISOString(),
    };
  }

  data.id    = uid;
  data.email = email;

  try {
    await SB.upsert('agents', data, tok);
    lsDel(LS.PENDING_AGENT);
    lsSet(LS.AGENT_PROFILE, data);
    showToast('✅ Registration completed!', 'success');
    return data;
  } catch(err) {
    showToast('Setup failed: ' + err.message + ' — Please run fix_rls.sql in Supabase', 'error');
    return null;
  }
}


/* ============================================================
   AGENT SIGN UP
============================================================ */
window.agentSignUp = async function() {
  const name  = document.getElementById('a-name').value.trim();
  const email = document.getElementById('a-signup-email').value.trim();
  const wa    = document.getElementById('a-wa').value.trim();
  const nrc   = document.getElementById('a-nrc').value.trim();
  const pass  = document.getElementById('a-pass').value;
  const pass2 = document.getElementById('a-pass2').value;

  if (!name || !email || !wa || !nrc || !pass) { showToast('Please fill all required fields', 'error'); return; }
  if (pass !== pass2)  { showToast('Passwords do not match', 'error'); return; }
  if (pass.length < 6) { showToast('Password must be at least 6 characters', 'error'); return; }

  const btn = document.getElementById('a-signup-btn');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner" style="width:18px;height:18px;border-width:2px"></div> Creating account…';

  const waNorm = normaliseWA(wa);

  try {
    const result = await SB.signUp(email, pass, { name, wa: waNorm });
    const uid    = result.user.id;
    const tok    = result.access_token;
    const expiry = trialExpiry();

    const profileData = {
      id: uid, name, email, wa: waNorm, nrc,
      plan: 'trial', plan_expiry: expiry,
      listings_used: 0, listings_limit: 25,
      nrc_verified: 'No', response_rate: 0,
      total_views: 0, total_enquiries: 0,
      status: 'trial', created_at: new Date().toISOString(),
    };

    if (tok) {
      await SB.upsert('agents', profileData, tok);
      currentUser = { ...result.session, access_token: tok };
      currentRole = 'agent';
      currentProfile = profileData;
      lsSet(LS.SESSION, currentUser);
      lsSet(LS.AGENT_PROFILE, profileData);
      showToast('🎉 Account created! Choose a plan to start listing.', 'success');
      enterAgentDashboard();
    } else {
      lsSet(LS.PENDING_AGENT, profileData);
      showToast('✅ Account created! Check your email, click the link, then sign in.', 'success');
      goTo('pending-screen');
    }
  } catch(e) {
    showToast(friendlyAuthError(e.message), 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Create Free Account →';
  }
};


/* ============================================================
   FORGOT PASSWORD
============================================================ */
window.forgotPassword = async function(role) {
  const id    = role === 'tenant' ? 't-signin-email' : 'a-signin-email';
  const email = document.getElementById(id).value.trim();
  if (!email) { showToast('Enter your email address first', 'error'); return; }
  try {
    await SB.resetPassword(email);
    showToast('📧 Password reset email sent!', 'success');
  } catch(e) {
    showToast('Could not send reset email. Try again.', 'error');
  }
};


/* ============================================================
   SIGN OUT — clears ALL auth state
============================================================ */
window.showTenantMenu = function() {
  if (confirm('Sign out of NyumbaFind?')) _signOut();
};
window.agentSignOut = function() {
  if (confirm('Sign out?')) _signOut();
};

function _signOut() {
  if (currentUser?.access_token) SB.signOut(currentUser.access_token).catch(() => {});
  currentUser = null; currentRole = null; currentProfile = null;
  clearAllAuth(); // clears session + both profile caches + pending keys
  goTo('landing');
  showToast('Signed out');
}
