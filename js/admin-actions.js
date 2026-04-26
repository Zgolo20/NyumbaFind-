window.activateTenantPlan = async function() {
  const uid    = document.getElementById('nt-uid').value.trim();
  const plan   = document.getElementById('nt-plan').value;
  const expiry = document.getElementById('nt-expiry').value;
  const ref    = document.getElementById('nt-ref').value;
  if (!uid) { showToast('Please enter a User ID','error'); return; }
  try {
    await sbUpdate('tenants', uid, { plan, plan_expiry: expiry, mpamba_ref: ref, status: 'active' });
    showToast('✅ Tenant plan activated','success'); closeM('addTenantM'); loadTenants();
  } catch(e) { showToast(e.message,'error'); }
};

window.updateTenantPlan = function(id) {
  const t = DATA.tenants.find(x=>x.id===id);
  document.getElementById('nt-uid').value = id;
  if (t) {
    document.getElementById('nt-plan').value   = t.plan||'free';
    document.getElementById('nt-expiry').value = t.plan_expiry||'';
    document.getElementById('nt-ref').value    = t.mpamba_ref||'';
  }
  openM('addTenantM');
};

window.activateAgentPlan = async function() {
  const uid    = document.getElementById('na-uid').value.trim();
  const plan   = document.getElementById('na-plan').value;
  const expiry = document.getElementById('na-expiry').value;
  const nrcV   = document.getElementById('na-nrc-v').value;
  const status = document.getElementById('na-status').value;
  if (!uid) { showToast('Please enter a User ID','error'); return; }
  const limits = {trial:25,starter:5,pro:25,agency:999};
  try {
    await sbUpdate('agents', uid, { plan, plan_expiry: expiry, nrc_verified: nrcV, status, listings_limit: limits[plan]||5 });
    showToast('✅ Agent plan activated','success'); closeM('addAgentM'); loadAgents();
  } catch(e) { showToast(e.message,'error'); }
};

window.verifyNRC = async function(id, wa, name) {
  try {
    await sbUpdate('agents', id, { nrc_verified: 'Yes' });
    showToast('✅ NRC verified for '+name,'success');
    quickWA(wa, `Hi ${name}, your NRC has been verified ✓. Your listings now show a Verified Agent badge. NyumbaFind Admin`);
    loadAgents();
  } catch(e) { showToast(e.message,'error'); }
};

window.suspendUser = async function(table, id, currentStatus) {
  const newStatus = currentStatus==='suspended' ? 'active' : 'suspended';
  if (!confirm(`${newStatus==='suspended'?'Suspend':'Reactivate'} this account?`)) return;
  try {
    await sbUpdate(table, id, { status: newStatus });
    showToast(newStatus==='suspended'?'⚠️ Account suspended':'✅ Account reactivated');
    table==='tenants' ? loadTenants() : loadAgents();
  } catch(e) { showToast(e.message,'error'); }
};

window.approveListing = async function(id, agentName, agentWa, area, beds, rent) {
  try {
    await sbUpdate('listings', id, { status: 'Live' });
    showToast('✅ Listing approved and live','success');
    const msg = TEMPLATES['listing-approved'].msg
      .replace('[Agent Name]',agentName).replace('[Area]',area)
      .replace('[Beds]',beds).replace('K[Rent]','K'+(+rent).toLocaleString());
    setTimeout(()=>quickWA(agentWa,msg),800);
    loadListings(); renderDashboard();
  } catch(e) { showToast(e.message,'error'); }
};

window.rejectListing = async function(id, agentWa, agentName) {
  const reason = prompt('Reason for rejection (sent to agent):');
  if (reason===null) return;
  try {
    await sbUpdate('listings', id, { status: 'Rejected' });
    showToast('❌ Listing rejected');
    const msg = TEMPLATES['listing-rejected'].msg.replace('[Agent Name]',agentName).replace('[Reason]',reason||'Insufficient photos or inaccurate details');
    setTimeout(()=>quickWA(agentWa,msg),800);
    loadListings(); renderDashboard();
  } catch(e) { showToast(e.message,'error'); }
};

window.openUpdateListing = function(id, status, featured) {
  document.getElementById('ul-id').value      = id;
  document.getElementById('ul-status').value  = status;
  document.getElementById('ul-featured').value= featured||'No';
  document.getElementById('ul-photo').value   = '';
  document.getElementById('ul-photo-preview').style.display = 'none';
  document.getElementById('ul-photo-lbl').textContent = '📷 Tap to upload a photo';
  openM('updateListingM');
};

window.updateListing = async function() {
  const id       = document.getElementById('ul-id').value;
  const photoUrl = document.getElementById('ul-photo').value;
  const updates  = {
    status:   document.getElementById('ul-status').value,
    featured: document.getElementById('ul-featured').value,
  };
  if (photoUrl) { updates.photo_url = photoUrl; updates.photo_urls = [photoUrl]; }
  try {
    await sbUpdate('listings', id, updates);
    showToast('✅ Listing updated','success'); closeM('updateListingM'); loadListings();
  } catch(e) { showToast(e.message,'error'); }
};

window.savePayment = async function() {
  const name   = document.getElementById('np-name').value.trim();
  const amount = document.getElementById('np-amount').value;
  if (!name||!amount) { showToast('Name and amount required','error'); return; }
  const btn = document.getElementById('save-payment-btn');
  btn.disabled=true; btn.textContent='Saving…';
  try {
    const payData = {
      from_name:  name,
      phone:      document.getElementById('np-phone').value,
      amount:     +amount,
      date:       document.getElementById('np-date').value,
      plan:       document.getElementById('np-plan').value,
      reference:  document.getElementById('np-ref').value,
      notes:      document.getElementById('np-notes').value,
      confirmed:  'Yes',
      created_at: new Date().toISOString()
    };
    await sbInsert('payments', payData);
    showToast('✅ Payment K'+(+amount).toLocaleString()+' logged','success');
    closeM('addPaymentM'); loadPayments();
    const phone = payData.phone.replace(/^0/,'265');
    setTimeout(()=>quickWA(phone,
      TEMPLATES['payment-confirmed'].msg
        .replaceAll('[Name]',name)
        .replaceAll('K[Amount]','K'+(+amount).toLocaleString())
        .replaceAll('[plan]',payData.plan)), 800);
  } catch(e) { showToast(e.message,'error'); }
  finally { btn.disabled=false; btn.textContent='Log Payment'; }
};

/* ============================================================
   ADMIN PHOTO UPLOAD — Supabase Storage
============================================================ */
window.handleListingPhoto = async function(e) {
  const file = e.target.files[0]; if (!file) return;
  const lbl  = document.getElementById('ul-photo-lbl');
  const prog = document.getElementById('ul-photo-prog');
  const prev = document.getElementById('ul-photo-preview');
  lbl.textContent='⏳ Uploading…'; prog.style.display='block'; prev.style.display='none';
  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
    const url = await sbUpload(`admin/${Date.now()}_${safeName}`, file);
    document.getElementById('ul-photo').value = url;
    prev.src=url; prev.style.display='block';
    lbl.textContent='✅ Uploaded — click Update to save';
    prog.style.display='none';
    showToast('✅ Photo uploaded','success');
  } catch(err) {
    lbl.textContent=`❌ Failed: ${err.message}`;
    prog.style.display='none';
    showToast('Upload failed: '+err.message,'error');
  }
};

/* ============================================================
   ALERTS
============================================================ */
