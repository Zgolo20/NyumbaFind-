/* ============================================================
   PLAN SELECTION
============================================================ */
window.openWhatsAppPlan = function() {
  const plan = AGENT_PLANS.find(p=>p.id===selectedAgentPlan)||AGENT_PLANS[0];
  const msg  = encodeURIComponent(
    `Hi NyumbaFind! I want to activate my agent account.\n\n`+
    `📦 Selected Plan: *${plan.name}* (${plan.price}/month)\n`+
    `👤 Name: ${currentProfile?.name||'—'}\n`+
    `📧 Email: ${currentProfile?.email||'—'}\n`+
    `📱 Phone: ${currentProfile?.wa||'—'}\n\n`+
    `I am paying via Mpamba. Please activate my account.`
  );
  window.open(`https://wa.me/${CONFIG.ADMIN_WA}?text=${msg}`,'_blank');
  closeModal('planModal');
  showToast('📲 Opening WhatsApp with your plan details…');
};

window.activatePremium = function() {
  const plan = PREM_PLANS.find(p=>p.id===selectedPremPlan)||PREM_PLANS[0];
  const msg  = encodeURIComponent(`Hi NyumbaFind! I want ${plan.name} Premium (${plan.price}/month). My phone: ${currentProfile?.phone||'—'}. I've paid via Mpamba.`);
  window.open(`https://wa.me/${CONFIG.ADMIN_WA}?text=${msg}`,'_blank');
  closeModal('premModal'); showToast('📲 Opening WhatsApp to confirm…');
};

/* ============================================================
   PHOTO UPLOAD — Supabase Storage
============================================================ */
window.handlePhotos = async function(e) {
  const files = [...e.target.files].slice(0,8);
  if (!files.length) return;
  uploadedPhotos=0; uploadedPhotoUrls=[];
  const lbl=document.getElementById('photo-count-lbl');
  const prev=document.getElementById('img-previews');
  const btn=document.getElementById('submit-listing-btn');
  prev.innerHTML='';
  lbl.textContent=`⏳ Uploading ${files.length} photo${files.length>1?'s':''}… do not close`;
  lbl.className='photo-count-lbl';
  if (btn) { btn.disabled=true; btn.innerHTML='⏳ Uploading photos…'; }
  const agentName = currentProfile ? currentProfile.name.split(' ')[0] : 'Agent';
  const uid       = currentProfile?.id || 'unknown';
  const promises  = files.map(async (file,idx) => {
    const wrap=document.createElement('div'); wrap.className='preview-thumb'; wrap.id=`pt-${idx}`;
    const localUrl=URL.createObjectURL(file);
    wrap.innerHTML=`<img src="${localUrl}"><div class="pwm" style="background:rgba(14,165,233,.9)">⏳${idx+1}</div>`;
    prev.appendChild(wrap);
    try {
      const url = await SB.uploadPhoto(uid, file, idx);
      wrap.innerHTML=`<img src="${localUrl}"><div class="pwm">📸 ${agentName}</div><div class="rm-photo" onclick="removePhoto(${idx},this)">✕</div>`;
      return url;
    } catch(err) {
      console.error(`Photo ${idx+1} failed:`, err.message);
      wrap.innerHTML=`<img src="${localUrl}"><div class="pwm" style="background:rgba(220,38,38,.9)">❌ ${idx+1}</div>`;
      showToast(`Photo ${idx+1} failed — check connection`, 'error');
      return null;
    }
  });
  const results = await Promise.all(promises);
  uploadedPhotoUrls = results.filter(Boolean);
  uploadedPhotos    = uploadedPhotoUrls.length;
  const ok = uploadedPhotos >= 3;
  lbl.textContent = ok
    ? `✅ ${uploadedPhotos} photo${uploadedPhotos!==1?'s':''} uploaded — fill in details and submit`
    : `⚠️ Only ${uploadedPhotos} uploaded — need at least 3`;
  lbl.className = 'photo-count-lbl'+(ok?'':' warn');
  if (btn) { btn.disabled=!ok; btn.innerHTML=ok?'✅ Submit for Review':'⚠️ Upload at least 3 photos first'; }
  if (ok)  showToast(`✅ ${uploadedPhotos} photo${uploadedPhotos!==1?'s':''} ready`,'success');
  else     showToast(`${uploadedPhotos} photos uploaded — need at least 3`,'error');
};

window.removePhoto = function(idx,btn) {
  uploadedPhotoUrls[idx]=null;
  uploadedPhotoUrls=uploadedPhotoUrls.filter(Boolean);
  uploadedPhotos=uploadedPhotoUrls.length;
  btn.parentElement.remove();
  const lbl=document.getElementById('photo-count-lbl');
  const sb=document.getElementById('submit-listing-btn');
  const ok=uploadedPhotos>=3;
  lbl.textContent=`${uploadedPhotos} photo${uploadedPhotos!==1?'s':''} ready ${ok?'✓':'— Need at least 3'}`;
  lbl.className='photo-count-lbl'+(ok?'':' warn');
  if (sb) { sb.disabled=!ok; sb.innerHTML=ok?'✅ Submit for Review':'⚠️ Upload at least 3 photos first'; }
};

/* ============================================================
   UI HELPERS
============================================================ */
window.renewListingWA = function(id,area) {
  const msg = encodeURIComponent(`Hi NyumbaFind, I want to renew my listing: ${area} (ID: ${id}). Please advise.`);
  window.open(`https://wa.me/${CONFIG.ADMIN_WA}?text=${msg}`,'_blank');
};

function resetListingForm() {
  ['l-area','l-rent','l-desc'].forEach(id=>{ const el=document.getElementById(id); if(el)el.value=''; });
  document.getElementById('l-beds').value='1';
  document.getElementById('img-previews').innerHTML='';
  document.getElementById('photo-count-lbl').textContent='';
  const btn=document.getElementById('submit-listing-btn');
  if (btn) { btn.disabled=false; btn.innerHTML='✅ Submit for Review'; }
  document.querySelectorAll('#feat-grid .feat-item').forEach(el=>{el.querySelector('input').checked=false;el.classList.remove('checked')});
  document.querySelectorAll('.exp-opt').forEach(el=>el.classList.remove('sel'));
  document.querySelector('.exp-opt[data-days="30"]').classList.add('sel');
  expiryDays=30; uploadedPhotos=0; uploadedPhotoUrls=[];
}

