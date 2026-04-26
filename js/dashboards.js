/* ============================================================
   ENTER DASHBOARDS
============================================================ */
function enterTenantDashboard() {
  if (!currentProfile) return;
  const initials = (currentProfile.name||'T').charAt(0).toUpperCase();
  document.getElementById('t-avatar').textContent = initials;
  document.getElementById('t-name-short').textContent = (currentProfile.name||'').split(' ')[0]||'Me';
  goTo('tenant-search');
  loadListings();
}

async function enterAgentDashboard() {
  if (!currentProfile) return;
  // Refresh profile
  try {
    const rows = await SB.select('agents', `id=eq.${currentProfile.id}`);
    if (rows.length) currentProfile = rows[0];
  } catch(e) {}
  const firstName = (currentProfile.name||'Agent').split(' ')[0];
  document.getElementById('a-name-short').textContent = firstName;
  document.getElementById('agent-greeting').textContent = firstName + "'s Dashboard";
  document.getElementById('agent-plan-label').textContent =
    currentProfile.name + ' · ' + (currentProfile.nrc_verified==='Yes' ? 'Verified ✓' : 'Verification Pending');
  document.getElementById('agent-sub-plan').textContent =
    (currentProfile.plan||'trial').charAt(0).toUpperCase() + (currentProfile.plan||'trial').slice(1) + ' Plan';
  document.getElementById('agent-sub-detail').textContent = 'Expires: ' + (currentProfile.plan_expiry||'—');
  document.getElementById('hd-expiry').textContent = currentProfile.plan_expiry||'—';

  const nrcOk = currentProfile.nrc_verified === 'Yes';
  document.getElementById('hd-nrc').className = 'h-dot ' + (nrcOk?'ok':'warn');
  document.getElementById('hd-nrc-lbl').textContent = nrcOk ? '✓ Verified' : 'Pending — send NRC photo';
  document.getElementById('hd-nrc-lbl').style.color = nrcOk ? 'var(--moss)' : 'var(--gold)';

  const hasSub = ['starter','pro','agency','trial'].includes(currentProfile.plan);
  document.getElementById('hd-sub').className = 'h-dot ' + (hasSub?'ok':'bad');
  document.getElementById('hd-sub-lbl').textContent = hasSub ? '✓ '+currentProfile.plan : 'No active subscription';
  document.getElementById('hd-sub-lbl').style.color = hasSub ? 'var(--moss)' : 'var(--danger)';

  const needsSub = !currentProfile.plan || currentProfile.plan === 'free';
  document.getElementById('sub-required-notice').style.display = needsSub ? 'block' : 'none';
  document.getElementById('dash-listings').textContent = currentProfile.listings_used||0;
  document.getElementById('dash-views').textContent = currentProfile.total_views||0;
  document.getElementById('dash-enquiries').textContent = currentProfile.total_enquiries||0;

  goTo('agent-dashboard');
  loadAgentListings();
}

