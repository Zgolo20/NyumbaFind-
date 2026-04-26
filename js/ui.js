function applyFilters() {
  activeFilters={};
  const area=document.getElementById('f-area').value,budget=document.getElementById('f-budget').value,beds=document.getElementById('f-beds').value;
  if(area)   activeFilters.area  ={val:area,  label:'📍 '+area};
  if(budget) {const[mn,mx]=budget.split('-');activeFilters.budget={val:budget,label:'💰 '+fmtR(+mn)+'–'+fmtR(+mx),min:+mn,max:+mx};}
  if(beds)   activeFilters.beds  ={val:beds,  label:'🛏 '+beds+' Bed'+(+beds>1?'s':'')};
  renderPills(); loadListings();
}
window.applyFilters = applyFilters;

function renderPills() {
  const bar=document.getElementById('pills-bar');
  const keys=Object.keys(activeFilters);
  if (!keys.length){bar.innerHTML='';return;}
  let html=keys.map(k=>`<div class="pill">${activeFilters[k].label}<div class="pill-x" onclick="removePill('${k}')">✕</div></div>`).join('');
  if(keys.length>=2) html+=`<button class="clear-pills" onclick="clearFilters()">Clear all</button>`;
  bar.innerHTML=html;
}
window.removePill = function(key) {
  if(key==='area')  document.getElementById('f-area').value='';
  if(key==='budget')document.getElementById('f-budget').value='';
  if(key==='beds')  document.getElementById('f-beds').value='';
  delete activeFilters[key]; renderPills(); loadListings();
};
window.clearFilters = function() {
  activeFilters={};
  ['f-area','f-budget','f-beds'].forEach(id=>document.getElementById(id).value='');
  renderPills(); loadListings();
};

window.toggleFav = function(id,btn) {
  if(favourites.has(id)){favourites.delete(id);btn.innerHTML='🤍';btn.classList.remove('saved');showToast('Removed from saved');}
  else{favourites.add(id);btn.innerHTML='❤️';btn.classList.add('saved');showToast('💙 Saved to favourites');}
  try{localStorage.setItem('nf_favs',JSON.stringify([...favourites]));}catch(e){}
};

/* ============================================================
   UI BUILDERS
============================================================ */
function populateAreaSelects() {
  ['f-area','l-area'].forEach(id=>{
    const sel=document.getElementById(id); if(!sel)return;
    AREAS.forEach(a=>{const o=document.createElement('option');o.value=a;o.textContent=a;sel.appendChild(o);});
  });
}
function buildZoneGrid() {
  document.getElementById('zone-grid').innerHTML = ZONES.map(z=>`
    <div class="zone-card" onclick="toggleZone(this)">
      <h4>${z.name} ${z.hot?'🔥':''}</h4><p>${z.desc}</p>
      <div class="zone-avg">${z.avg}</div>
      <div class="zone-areas">${z.areas.map(a=>`<span class="z-area-tag" onclick="pickArea('${a}',event)">${a}</span>`).join('')}</div>
    </div>`).join('');
}
window.toggleZone = el => el.classList.toggle('open');
window.pickArea = function(area,e) {
  e.stopPropagation();
  document.getElementById('f-area').value=area;
  activeFilters.area={val:area,label:'📍 '+area};
  renderPills(); closeModal('mapModal'); loadListings();
  showToast('📍 Filtering by '+area);
};
function buildFeatGrid() {
  document.getElementById('feat-grid').innerHTML = FEATURES.map(f=>`
    <div class="feat-item" onclick="toggleFeat(this)">
      <input type="checkbox" value="${f}"> ${f}
    </div>`).join('');
}
window.toggleFeat = el=>{const cb=el.querySelector('input');cb.checked=!cb.checked;el.classList.toggle('checked',cb.checked);};
function buildPremPlans() {
  document.getElementById('prem-plans').innerHTML = PREM_PLANS.map(p=>`
    <div class="prem-card${p.id===selectedPremPlan?' sel':''}" onclick="selPremPlan(this,'${p.id}')">
      <div><h4>${p.name}</h4><p>${p.desc}</p></div>
      <div class="prem-price">${p.price}<span>${p.period}</span></div>
    </div>`).join('');
}
window.selPremPlan = function(el,id){document.querySelectorAll('.prem-card').forEach(c=>c.classList.remove('sel'));el.classList.add('sel');selectedPremPlan=id;};
function buildAgentPlans() {
  document.getElementById('plan-cards').innerHTML = AGENT_PLANS.map((p,i)=>`
    <div class="plan-card${p.pop?' pop':''}${i===0?' sel':''}" id="apc-${p.id}" onclick="selAgentPlan('${p.id}')" style="cursor:pointer">
      <div class="plan-top"><div><h4>${p.name} ${p.pop?'<span class="pop-badge">Most Popular</span>':''}</h4></div>
      <div class="plan-price">${p.price}<span>${p.period}</span></div></div>
      <ul>${p.features.map(f=>`<li>${f}</li>`).join('')}</ul>
    </div>`).join('');
  selectedAgentPlan = AGENT_PLANS[0].id;
}
window.selAgentPlan = function(id) {
  selectedAgentPlan=id;
  document.querySelectorAll('.plan-card').forEach(c=>c.classList.remove('sel'));
  const el=document.getElementById('apc-'+id); if(el) el.classList.add('sel');
};
window.selExpiry = function(el){document.querySelectorAll('.exp-opt').forEach(e=>e.classList.remove('sel'));el.classList.add('sel');expiryDays=+el.dataset.days;};
