/* ============================================================
   INIT
============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  detectTheme();
  setupOffline();
  populateAreaSelects();
  buildZoneGrid();
  buildFeatGrid();
  buildPremPlans();
  buildAgentPlans();
  loadConfig();
  loadLegalContent();
  restoreSession();
});

function loadConfig() {
  document.querySelectorAll('.till').forEach(el => el.textContent = CONFIG.MPAMBA_TILL);
}

function loadLegalContent() {
  document.getElementById('terms-content').innerHTML = `
    <p><strong>1. Registration</strong><br>Signing up is free for all users. Tenants may optionally subscribe to Premium plans (K300–K1,000/month). Agents must subscribe (K1,500–K10,000/month) to post listings. All fees paid via TNM Mpamba.</p><br>
    <p><strong>2. Listings</strong><br>Agents must post accurate, genuine properties only. Fraudulent listings result in immediate account termination.</p><br>
    <p><strong>3. Authentication & Data</strong><br>NyumbaFind uses Supabase for authentication and data storage. Your data is securely managed.</p><br>
    <p><strong>4. Payments</strong><br>All payments are made via TNM Mpamba. NyumbaFind does not store card details.</p><br>
    <p><strong>5. Contact</strong><br>WhatsApp: +${CONFIG.ADMIN_WA}</p>`;
  document.getElementById('privacy-content').innerHTML = `
    <p><strong>What we collect</strong><br>Name, email, phone number, NRC number (agents), search preferences, listing data, and payment references.</p><br>
    <p><strong>Supabase</strong><br>Authentication and data are handled by Supabase. Your email and password are securely stored.</p><br>
    <p><strong>What we don't do</strong><br>We do not sell your data. We do not share NRC numbers publicly.</p><br>
    <p><strong>Data deletion</strong><br>WhatsApp us at +${CONFIG.ADMIN_WA} to delete your account and all associated data.</p>`;
}

