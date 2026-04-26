/* ============================================================
   SLIDESHOW HELPER — renders multi-image carousel in a .card-img
   Supports: swipe (touch), arrow keys (on focused card), auto-advance.
   Watermark overlay drawn via CSS data attribute.
============================================================ */
function buildSlideshow(containerEl, photos, agentName) {
  if (!photos || !photos.length) return; // no-op, emoji fallback stays

  const wm = agentName || 'NyumbaFind';

  // Build slides HTML
  const slidesHtml = photos.map((url, i) =>
    `<img src="${url}" alt="Property photo ${i+1}" loading="${i===0?'eager':'lazy'}"
          class="${i===0?'active':''}">`
  ).join('');

  // Navigation (only if >1 photo)
  const nav = photos.length > 1 ? `
    <button class="slide-arrow prev" aria-label="Previous photo" onclick="event.stopPropagation();_slideMove(this,-1)">&#8249;</button>
    <button class="slide-arrow next" aria-label="Next photo"     onclick="event.stopPropagation();_slideMove(this, 1)">&#8250;</button>
    <div class="slide-dots">${photos.map((_,i)=>`<div class="slide-dot${i===0?' active':''}" onclick="event.stopPropagation();_slideTo(this,${i})"></div>`).join('')}</div>
  ` : '';

  // Inject into container (keep overlay + price/area tags that are added by caller)
  const slidesEl = containerEl.querySelector('.img-slides');
  if (slidesEl) {
    slidesEl.innerHTML = slidesHtml;
  }
  const wmEl = containerEl.querySelector('.wm-overlay');
  if (wmEl) wmEl.setAttribute('data-wm', wm);
  if (photos.length > 1) {
    containerEl.insertAdjacentHTML('beforeend', nav);
  }

  // Auto-advance every 4s (pauses on hover/focus)
  if (photos.length > 1) {
    let timer = setInterval(() => _slideAdvance(containerEl), 4000);
    containerEl.addEventListener('mouseenter', () => clearInterval(timer));
    containerEl.addEventListener('mouseleave', () => { timer = setInterval(() => _slideAdvance(containerEl), 4000); });
    containerEl.addEventListener('touchstart', () => clearInterval(timer), {passive:true});
  }

  // Touch/swipe support
  let tx = 0;
  containerEl.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, {passive:true});
  containerEl.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 40) _slideMove(containerEl.querySelector('.slide-arrow.next'), dx < 0 ? 1 : -1);
  }, {passive:true});
}

function _getCurrentIdx(cardImg) {
  const imgs = cardImg.querySelectorAll('.img-slides img');
  return [...imgs].findIndex(img => img.classList.contains('active'));
}

function _slideAdvance(cardImg) {
  const imgs = cardImg.querySelectorAll('.img-slides img');
  if (!imgs.length) return;
  const cur = _getCurrentIdx(cardImg);
  _applySlide(cardImg, (cur + 1) % imgs.length);
}

window._slideMove = function(btn, dir) {
  const cardImg = btn.closest('.card-img');
  const imgs    = cardImg.querySelectorAll('.img-slides img');
  if (!imgs.length) return;
  const cur  = _getCurrentIdx(cardImg);
  const next = Math.max(0, Math.min(imgs.length - 1, cur + dir));
  _applySlide(cardImg, next);
};

window._slideTo = function(dot, idx) {
  const cardImg = dot.closest('.card-img');
  _applySlide(cardImg, idx);
};

function _applySlide(cardImg, idx) {
  const imgs = cardImg.querySelectorAll('.img-slides img');
  const dots = cardImg.querySelectorAll('.slide-dot');
  const prevBtn = cardImg.querySelector('.slide-arrow.prev');
  const nextBtn = cardImg.querySelector('.slide-arrow.next');
  imgs.forEach((img, i) => img.classList.toggle('active', i === idx));
  dots.forEach((d, i) => d.classList.toggle('active', i === idx));
  if (prevBtn) prevBtn.disabled = (idx === 0);
  if (nextBtn) nextBtn.disabled = (idx === imgs.length - 1);
}

/* ============================================================
   LOAD LISTINGS
============================================================ */
window.loadListings = async function() {
  showSkeletons();
  const area   = document.getElementById('f-area').value;
  const budget = document.getElementById('f-budget').value;
  const beds   = document.getElementById('f-beds').value;
  activeFilters = {};
  if (area)   activeFilters.area   = {val:area,   label:'📍 '+area};
  if (budget) { const [mn,mx]=budget.split('-'); activeFilters.budget={val:budget,label:'💰 '+fmtR(+mn)+'–'+fmtR(+mx),min:+mn,max:+mx}; }
  if (beds)   activeFilters.beds   = {val:beds,   label:'🛏 '+beds+' Bed'+(+beds>1?'s':'')};
  renderPills();
  try {
    // Fetch all live listings — client-side filter to avoid complex indexes
    let rows = await SB.select('listings', 'status=eq.Live', '&order=created_at.desc&limit=100');

    // Client-side sort: featured first, then newest
    rows.sort((a,b) => {
      if ((b.featured==='Yes') !== (a.featured==='Yes')) return b.featured==='Yes' ? 1 : -1;
      return new Date(b.created_at) - new Date(a.created_at);
    });

    if (area)   rows = rows.filter(l => l.area === area);
    if (budget) { const [mn,mx]=budget.split('-'); rows=rows.filter(l=>+l.rent>=+mn&&+l.rent<=+mx); }
    if (beds)   rows = rows.filter(l => +l.beds===+beds || (+beds===5&&+l.beds>=5));

    try { localStorage.setItem('nf_cache', JSON.stringify(rows)); } catch(e){}
    renderListings(rows);
  } catch(e) {
    const cached = localStorage.getItem('nf_cache');
    if (cached) { renderListings(JSON.parse(cached)); showToast('Showing cached listings',''); }
    else {
      document.getElementById('listings-wrap').innerHTML =
        `<div class="error-state"><div class="empty-state"><div class="ei">📡</div><h4>Could not load listings</h4><p>Check your connection and try again.</p><button class="retry-btn" onclick="loadListings()">Try Again</button></div></div>`;
      document.getElementById('result-count').textContent = '0 found';
    }
  }
};

/* ============================================================
   RENDER LISTINGS
============================================================ */
function showSkeletons() {
  document.getElementById('listings-wrap').innerHTML = [1,2,3].map(()=>`
    <div class="skel-card"><div class="skel-img"></div>
    <div class="skel-line" style="width:70%;margin-top:14px"></div>
    <div class="skel-line" style="width:50%"></div>
    <div class="skel-line" style="width:35%;margin-bottom:14px"></div></div>`).join('');
  document.getElementById('result-count').textContent = 'Loading…';
}

function renderListings(listings) {
  document.getElementById('result-count').textContent = listings.length + ' found';
  if (!listings.length) {
    document.getElementById('listings-wrap').innerHTML =
      `<div class="empty-state"><div class="ei">🏘️</div><h4>No properties found</h4><p>Try adjusting your filters or check back soon.</p></div>`;
    return;
  }
  window._listingsMap = {};
  listings.forEach(l => { window._listingsMap[l.id] = l; });
  const isPrem = currentProfile && currentProfile.plan !== 'free';
  document.getElementById('listings-wrap').innerHTML = listings.map((l,i) => {
    const isFav = favourites.has(l.id);
    const dLeft  = l.days_left||30;
    const expCls = dLeft<=2?'crit':dLeft<=7?'warn':'';
    const features = Array.isArray(l.features) ? l.features : (l.features||'').split(',').map(f=>f.trim()).filter(Boolean);
    const waMsg  = encodeURIComponent(`Hi! I found your listing on NyumbaFind — ${l.area}, ${l.beds} bed${+l.beds>1?'s':''}, ${fmtR(+l.rent)}/month. Is it still available?`);
    const waLink = `https://wa.me/${normaliseWA(l.agent_wa)}?text=${waMsg}`;
    return `
    <div class="listing-card${l.featured==='Yes'?' featured':''}" style="animation-delay:${i*.06}s" onclick="openListingDetail('${l.id}')">
      <div class="card-img" id="slide-${l.id}">
        ${(()=>{ const photos=Array.isArray(l.photo_urls)&&l.photo_urls.length?l.photo_urls:(l.photo_url?[l.photo_url]:[]); return photos.length?`<div class="img-slides"></div>`:`<span>🏠</span>`; })()}
        <div class="wm-overlay" data-wm="${l.agent_name||'NyumbaFind'}"></div>
        <div class="img-overlay"></div>
        <div class="price-tag">${fmtR(+l.rent)}/mo</div>
        <div class="area-tag">📍 ${l.area}</div>
        ${l.featured==='Yes'?'<div class="feat-badge">🔥 Featured</div>':''}
        <div class="wm">📸 ${l.agent_name||'NyumbaFind'}</div>
      </div>
      <div class="card-body">
        <h4>${l.beds} Bedroom${+l.beds>1?'s':''} in ${l.area}</h4>
        <div class="tag-row">
          <span class="tag">🛏 ${l.beds} bed${+l.beds>1?'s':''}</span>
          ${l.nrc_verified==='Yes'?'<span class="tag green">✓ Verified Agent</span>':''}
          ${features.slice(0,2).map(f=>`<span class="tag sky">✓ ${f}</span>`).join('')}
          ${features.length>2?`<span class="tag">+${features.length-2} more</span>`:''}
        </div>
        ${expCls?`<div class="expiry-strip ${expCls}">⏱ Listing expires in ${dLeft} day${dLeft!==1?'s':''}</div>`:''}
        ${l.description?`<p style="font-size:12px;color:var(--subtext);margin-bottom:10px;line-height:1.5">${l.description.substring(0,100)}${l.description.length>100?'…':''}</p>`:''}
        ${!isPrem?`<div class="lock-box" onclick="event.stopPropagation();showModal('premModal')"><span style="font-size:16px">🔒</span><div><strong>Unlock direct WhatsApp</strong><br><span style="color:var(--subtext)">Upgrade to Premium from K300/month</span></div></div>`:''}
        <div class="card-footer">
          <div class="agent-info">🏢 ${l.agent_name||'Agent'}</div>
          <div class="card-actions">
            <button class="fav-btn${isFav?' saved':''}" onclick="event.stopPropagation();toggleFav('${l.id}',this)">${isFav?'❤️':'🤍'}</button>
            ${isPrem?`<a class="wa-btn" href="${waLink}" target="_blank" rel="noopener" onclick="event.stopPropagation()">📲 WhatsApp</a>`:`<button class="wa-btn" onclick="event.stopPropagation();showModal('premModal')">🔒 Contact</button>`}
          </div>
        </div>
      </div>
    </div>`;
  }).join('');

  // Initialise slideshows for every card after DOM is ready
  listings.forEach(l => {
    const photos = Array.isArray(l.photo_urls)&&l.photo_urls.length ? l.photo_urls : (l.photo_url?[l.photo_url]:[]);
    const el = document.getElementById('slide-'+l.id);
    if (el && photos.length) buildSlideshow(el, photos, l.agent_name||'NyumbaFind');
  });
}

/* ============================================================
   LOAD AGENT LISTINGS
============================================================ */
async function loadAgentListings() {
  if (!currentProfile) return;
  document.getElementById('agent-listings-wrap').innerHTML =
    '<div class="loading-wrap"><div class="spinner"></div><p>Loading your listings…</p></div>';
  try {
    const rows = await SB.select('listings', `agent_id=eq.${currentProfile.id}`, '&order=created_at.desc');
    document.getElementById('agent-listing-count').textContent = rows.length;
    document.getElementById('dash-listings').textContent = rows.length;
    if (!rows.length) {
      document.getElementById('agent-listings-wrap').innerHTML =
        `<div class="empty-state"><div class="ei">🏘️</div><h4>No listings yet</h4><p>Tap "Add New Listing" to post your first property.</p></div>`;
      return;
    }
    const statusColor = {Live:'var(--moss)','Pending Review':'var(--gold)',Rejected:'var(--danger)',Expired:'var(--subtext)',Hidden:'var(--subtext)'};
    const statusIcon  = {Live:'✅','Pending Review':'⏳',Rejected:'❌',Expired:'⏱',Hidden:'👁'};
    document.getElementById('agent-listings-wrap').innerHTML = rows.map(l => `
      <div class="listing-card fade-up">
        <div class="card-img" id="aslide-${l.id}">
          ${(()=>{ const ph=Array.isArray(l.photo_urls)&&l.photo_urls.length?l.photo_urls:(l.photo_url?[l.photo_url]:[]); return ph.length?`<div class="img-slides"></div>`:`<span>🏠</span>`; })()}
          <div class="wm-overlay" data-wm="${currentProfile.name}"></div>
          <div class="img-overlay"></div>
          <div class="price-tag">${fmtR(+l.rent)}/mo</div>
          <div class="area-tag">📍 ${l.area}</div>
          <div class="wm">📸 ${currentProfile.name}</div>
        </div>
        <div class="card-body">
          <h4>${l.beds} Bedroom${+l.beds>1?'s':''} in ${l.area}</h4>
          <div class="tag-row">
            ${(Array.isArray(l.features)?l.features:(l.features||'').split(',').map(f=>f.trim()).filter(Boolean))
              .slice(0,3).map(f=>`<span class="tag sky">✓ ${f}</span>`).join('')}
          </div>
          <div class="card-footer">
            <span style="font-size:11px;font-weight:700;color:${statusColor[l.status]||'var(--subtext)'}">
              ${statusIcon[l.status]||'?'} ${l.status||'Pending Review'}
            </span>
            <button class="wa-btn" style="font-size:11px;padding:7px 12px" onclick="renewListingWA('${l.id}','${l.area}')">📲 Renew</button>
          </div>
        </div>
      </div>`).join('');
  } catch(e) {
    document.getElementById('agent-listings-wrap').innerHTML =
      `<div class="error-state"><div class="empty-state"><div class="ei">⚠️</div><h4>Could not load listings</h4><p>${e.message}</p><button class="retry-btn" onclick="loadAgentListings()">Try Again</button></div></div>`;
  }
}

/* ============================================================
   SUBMIT LISTING
============================================================ */
window.checkSubThenList = function() {
  if (!currentProfile) return;
  if (!['starter','pro','agency','trial'].includes(currentProfile.plan)) { showModal('planModal'); return; }
  showModal('addListingModal');
};

window.submitListing = async function() {
  if (!currentProfile) return;
  const area  = document.getElementById('l-area').value;
  const rent  = +document.getElementById('l-rent').value;
  const beds  = document.getElementById('l-beds').value;
  const desc  = document.getElementById('l-desc').value.trim();
  const features = [...document.querySelectorAll('#feat-grid input:checked')].map(i=>i.value);

  if (!area) { showToast('Please select an area','error'); return; }
  if (!rent||rent<20000||rent>1500000) { showToast('Rent must be K20,000–K1,500,000','error'); return; }
  if (uploadedPhotos < 3) { showToast('Please upload at least 3 photos first','error'); return; }

  const lim  = currentProfile.listings_limit||5;
  const used = currentProfile.listings_used||0;
  if (used >= lim) { showToast(`You've reached your ${lim} listing limit. Please upgrade.`,'error'); return; }

  const btn = document.getElementById('submit-listing-btn');
  btn.disabled=true; btn.innerHTML='<div class="spinner" style="width:18px;height:18px;border-width:2px"></div> Submitting…';
  try {
    const tok = currentUser?.access_token; // user's JWT for RLS
    const expiryDate = new Date(); expiryDate.setDate(expiryDate.getDate()+expiryDays);
    await SB.insert('listings', {
      agent_id:    currentProfile.id,
      agent_name:  currentProfile.name,
      agent_wa:    normaliseWA(currentProfile.wa||''),
      nrc_verified:currentProfile.nrc_verified||'No',
      area, rent, beds, description: desc,
      features:    features.join(','),
      photo_url:   uploadedPhotoUrls[0] || '',
      photo_urls:  uploadedPhotoUrls,
      days_left:   expiryDays,
      expiry_date: expiryDate.toISOString().split('T')[0],
      status:      'Pending Review',
      featured:    'No',
      views:       0,
      created_at:  new Date().toISOString()
    }, tok);
    // Update agent listings_used count
    await SB.update('agents', currentProfile.id, { listings_used: used + 1 }, tok);
    currentProfile.listings_used = used + 1;
    closeModal('addListingModal');
    showToast('✅ Listing submitted — live within 24hrs','success');
    loadAgentListings(); resetListingForm();
    setTimeout(() => {
      const msg = encodeURIComponent(`New listing by ${currentProfile.name}: ${area}, ${beds} beds, K${rent.toLocaleString()}/mo. Please review.`);
      window.open(`https://wa.me/${CONFIG.ADMIN_WA}?text=${msg}`,'_blank');
    }, 1500);
  } catch(e) {
    showToast('Submission failed: ' + e.message,'error');
  } finally { btn.disabled=false; btn.innerHTML='✅ Submit for Review'; }
};

/* ============================================================
   LISTING DETAIL MODAL
============================================================ */
window.openListingDetail = async function(id) {
  let l = (window._listingsMap||{})[id];
  if (!l) return;
  // Re-fetch for latest photo
  try {
    const rows = await SB.select('listings', `id=eq.${id}`);
    if (rows.length) { l = rows[0]; if (window._listingsMap) window._listingsMap[id] = l; }
  } catch(e) {}

  const isPrem  = currentProfile && currentProfile.plan !== 'free';
  const features = Array.isArray(l.features) ? l.features : (l.features||'').split(',').map(f=>f.trim()).filter(Boolean);
  const waMsg   = encodeURIComponent(`Hi! I found your listing on NyumbaFind — ${l.area}, ${l.beds} bed${+l.beds>1?'s':''}, ${fmtR(+l.rent)}/month. Is it still available?`);
  const waLink  = `https://wa.me/${normaliseWA(l.agent_wa)}?text=${waMsg}`;

  const imgEl  = document.getElementById('detail-img');
  const photos = Array.isArray(l.photo_urls) && l.photo_urls.length ? l.photo_urls : (l.photo_url ? [l.photo_url] : []);
  let curIdx = 0;
  function renderPhoto(idx) {
    const url  = photos[idx];
    const dots = photos.length > 1 ? `<div style="position:absolute;bottom:8px;left:0;right:0;display:flex;justify-content:center;gap:5px;z-index:2">${photos.map((_,i)=>`<div style="width:${i===idx?'16':'6'}px;height:6px;border-radius:3px;background:${i===idx?'white':'rgba(255,255,255,.5)'};transition:all .2s"></div>`).join('')}</div>` : '';
    const nav  = photos.length > 1 ? `<button onclick="event.stopPropagation();_dp(${idx-1})" style="position:absolute;left:8px;top:50%;transform:translateY(-50%);background:rgba(0,0,0,.5);color:white;border-radius:50%;width:32px;height:32px;font-size:18px;z-index:2;display:flex;align-items:center;justify-content:center;${idx===0?'opacity:.3;pointer-events:none':''}">‹</button><button onclick="event.stopPropagation();_dp(${idx+1})" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:rgba(0,0,0,.5);color:white;border-radius:50%;width:32px;height:32px;font-size:18px;z-index:2;display:flex;align-items:center;justify-content:center;${idx===photos.length-1?'opacity:.3;pointer-events:none':''}">›</button>` : '';
    imgEl.style.background = url ? '#000' : '';
    imgEl.innerHTML = url ? `<img src="${url}" style="width:100%;height:100%;object-fit:cover;display:block">${nav}${dots}` : `<span style="font-size:56px">🏠</span>`;
  }
  window._dp = function(idx) { if(idx>=0&&idx<photos.length){curIdx=idx;renderPhoto(idx);} };
  renderPhoto(0);

  document.getElementById('detail-price').textContent = fmtR(+l.rent)+'/mo';
  document.getElementById('detail-area-badge').textContent = '📍 '+l.area;
  document.getElementById('detail-title').textContent = `${l.beds} Bedroom${+l.beds>1?'s':''} in ${l.area}`;
  document.getElementById('detail-desc').textContent = l.description||'No description provided.';
  document.getElementById('detail-tags').innerHTML = [
    `<span class="tag">🛏 ${l.beds} bed${+l.beds>1?'s':''}</span>`,
    l.nrc_verified==='Yes'?'<span class="tag green">✓ Verified Agent</span>':'',
    l.featured==='Yes'?'<span class="tag sky">🔥 Featured</span>':'',
    ...features.map(f=>`<span class="tag sky">✓ ${f}</span>`)
  ].join('');
  document.getElementById('detail-avatar').textContent = (l.agent_name||'A').charAt(0).toUpperCase();
  document.getElementById('detail-agent-name').textContent = '🏢 '+(l.agent_name||'Agent');
  document.getElementById('detail-agent-badge').textContent = l.nrc_verified==='Yes'?'✓ Verified Agent':'Agent';
  document.getElementById('detail-cta').innerHTML = isPrem
    ? `<a class="pri-btn" href="${waLink}" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;gap:8px;background:#25D366;text-decoration:none">📲 WhatsApp Agent</a>`
    : `<button class="pri-btn" onclick="closeModal('listingDetailModal');showModal('premModal')" style="background:linear-gradient(135deg,var(--sky),var(--sky-dark))">🔒 Upgrade to Contact Agent</button>
       <button onclick="closeModal('listingDetailModal')" style="width:100%;margin-top:10px;padding:12px;font-size:13px;color:var(--subtext)">← Back to Listings</button>`;
  showModal('listingDetailModal');
};

