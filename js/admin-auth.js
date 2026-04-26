/* ============================================================
   AUTH — Login / Logout / Session restore
============================================================ */
window.adminLogin = async function() {
  const email = document.getElementById('login-email').value.trim();
  const pass  = document.getElementById('login-pass').value;
  if (!email || !pass) return;
  const btn = document.getElementById('login-btn');
  btn.disabled = true; btn.textContent = 'Signing in…';
  const errEl = document.getElementById('login-err');
  errEl.style.display = 'none';
  try {
    const session = await sbSignIn(email, pass);
    // Check admin role via app_metadata (set in Supabase Dashboard)
    // instead of comparing against a hardcoded email string.
    const role = session.user?.app_metadata?.role;
    if (role !== 'admin') {
      await sbSignOut(session.access_token).catch(() => {});
      throw new Error('This account does not have admin access.');
    }
    adminSession = session;
    localStorage.setItem('nf_admin', JSON.stringify(session));
    launchShell();
  } catch(e) {
    errEl.textContent = e.message || 'Sign in failed.';
    errEl.style.display = 'block';
  } finally { btn.disabled = false; btn.textContent = 'Sign In →'; }
};

window.adminSignOut = function() {
  if (!confirm('Sign out?')) return;
  if (adminSession?.access_token) sbSignOut(adminSession.access_token).catch(() => {});
  adminSession = null;
  localStorage.removeItem('nf_admin');
  location.reload();
};

// Restore session on load
(function restoreAdmin() {
  const saved = localStorage.getItem('nf_admin');
  if (!saved) return;
  try {
    const s = JSON.parse(saved);
    if (s.user?.app_metadata?.role === 'admin' && s.access_token) {
      adminSession = s;
      launchShell();
    }
  } catch(e) { localStorage.removeItem('nf_admin'); }
})();

function launchShell() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('shell').classList.add('show');
  setDefaultDates();
  buildTmplList();
  loadAll();
}

function setDefaultDates() {
  const nm = new Date(); nm.setMonth(nm.getMonth() + 1);
  ['nt-expiry','na-expiry'].forEach(id => { const el=document.getElementById(id); if(el) el.value=nm.toISOString().split('T')[0]; });
  const npd = document.getElementById('np-date'); if (npd) npd.value = new Date().toISOString().split('T')[0];
}

/* ============================================================
   LOAD ALL DATA
============================================================ */
