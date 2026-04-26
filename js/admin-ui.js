function loadAlerts() {
  document.getElementById('alerts-loading').style.display='flex';
  document.getElementById('alerts-list').style.display='none';
  const alerts = [];
  DATA.tenants.forEach(t=>{
    const d=daysLeft(t.plan_expiry);
    if(d<=5&&d>=0&&t.status==='active'&&t.plan!=='free')
      alerts.push({type:'critical',icon:'⏰',title:`${t.name}'s ${t.plan} expires in ${d} day${d!==1?'s':''}`,sub:`WA: ${t.wa||t.phone}`,wa:t.wa||t.phone,msg:`Hi ${t.name}, your NyumbaFind ${t.plan} plan expires in ${d} day${d!==1?'s':''}. Pay to renew!`});
  });
  DATA.agents.forEach(a=>{
    const d=daysLeft(a.plan_expiry);
    if(d<=10&&d>=0) alerts.push({type:'warning',icon:'⚠️',title:`${a.name}'s ${a.plan} expires in ${d} days`,sub:`${a.listings_used||0} listings`,wa:a.wa,msg:TEMPLATES['trial-warning'].msg.replace('[Agent Name]',a.name).replace('[X]',d)});
    if((+a.response_rate||0)<50&&a.status==='active') alerts.push({type:'warning',icon:'👻',title:`Low response: ${a.name} (${a.response_rate||0}%)`,sub:'Risk of suspension',wa:a.wa,msg:TEMPLATES['ghost-warning'].msg.replace('[Agent Name]',a.name)});
    if(a.nrc_verified==='No'&&a.status!=='suspended') alerts.push({type:'info',icon:'🪪',title:`NRC not submitted: ${a.name}`,sub:'Send WhatsApp reminder',wa:a.wa,msg:TEMPLATES['nrc-reminder'].msg.replace('[Agent Name]',a.name)});
  });
  DATA.listings.forEach(l=>{
    if(l.status==='Pending Review') alerts.push({type:'info',icon:'📋',title:`Listing pending: ${l.agent_name} — ${l.area}`,sub:`${l.beds} beds · K${(+l.rent).toLocaleString()}/mo`,wa:null,listId:l.id,agentWa:l.agent_wa,agentName:l.agent_name,area:l.area,beds:l.beds,rent:l.rent});
  });
  document.getElementById('alert-nb').textContent = alerts.length;
  document.getElementById('alerts-loading').style.display='none';
  document.getElementById('alerts-list').style.display='block';
  document.getElementById('alerts-list').innerHTML = alerts.length ? alerts.map((a,i)=>`
    <div class="alert-item ${a.type}" id="al-${i}">
      <div class="alert-icon">${a.icon}</div>
      <div class="alert-body"><h4>${a.title}</h4><p>${a.sub||''}</p></div>
      <div class="alert-actions">
        ${a.wa?`<button class="ab wa" onclick="quickWA('${a.wa}','${(a.msg||'').replace(/'/g,"\\'")}')">📲</button>`:''}
        ${a.listId?`<button class="ab approve" onclick="approveListing('${a.listId}','${(a.agentName||'').replace(/'/g,"\\'")}','${a.agentWa}','${a.area}',${a.beds},${a.rent})">✅</button><button class="ab reject" onclick="rejectListing('${a.listId}','${a.agentWa}','${(a.agentName||'').replace(/'/g,"\\'")}')">❌</button>`:''}
        <button class="ab" onclick="document.getElementById('al-${i}').remove()">Dismiss</button>
      </div>
    </div>`).join('') : '<div class="empty"><div class="ei">✅</div><p>No alerts — all good!</p></div>';
}

/* ============================================================
   RISK PANEL
============================================================ */
function buildRiskPanel() {
  const flags = [];
  DATA.agents.forEach(a=>{
    if((+a.response_rate||0)<50&&a.status!=='suspended') flags.push({sev:'bad',icon:'👻',title:'Low response: '+a.name,sub:a.response_rate+'%',wa:a.wa,msg:TEMPLATES['ghost-warning'].msg.replace('[Agent Name]',a.name)});
    if(a.nrc_verified==='No'&&a.status!=='suspended') flags.push({sev:'warn',icon:'🪪',title:'NRC pending: '+a.name,sub:'Listings live without full verification',wa:a.wa,msg:TEMPLATES['nrc-reminder'].msg.replace('[Agent Name]',a.name)});
    if((+a.listings_used||0)===0&&a.status==='trial') flags.push({sev:'warn',icon:'📭',title:'No listings: '+a.name,sub:'Trial agent with no listings posted',wa:a.wa,msg:`Hi ${a.name}, you're on trial but haven't posted a listing yet! Post at nyumbafind.pages.dev 🏠`});
  });
  document.getElementById('risk-flags').innerHTML = flags.length ? flags.map((f,i)=>`
    <div class="alert-item ${f.sev==='bad'?'critical':'warning'}" id="rf-${i}">
      <div class="alert-icon">${f.icon}</div>
      <div class="alert-body"><h4>${f.title}</h4><p>${f.sub}</p></div>
      <div class="alert-actions"><button class="ab wa" onclick="quickWA('${f.wa}','${f.msg.replace(/'/g,"\\'")}')">📲</button><button class="ab" onclick="document.getElementById('rf-${i}').remove()">Dismiss</button></div>
    </div>`).join('') : '<div class="empty"><div class="ei">✅</div><p>No risk flags</p></div>';

  const ghosts = DATA.agents.filter(a=>(+a.response_rate||0)<30||(+a.listings_used||0)===0);
  document.getElementById('ghost-agents').innerHTML = ghosts.length ? ghosts.map(a=>`
    <div class="risk-item">
      <div class="ri-left"><div class="rdot ${+a.response_rate<30?'bad':'warn'}"></div>
        <div><div style="font-size:12px;font-weight:600">${a.name}</div>
        <div style="font-size:10px;color:var(--sub)">Response: ${a.response_rate||0}% · Listings: ${a.listings_used||0}</div></div>
      </div>
      <div class="act-row">
        <button class="ab wa" onclick="quickWA('${a.wa}','${TEMPLATES['ghost-warning'].msg.replace('[Agent Name]',a.name).replace(/'/g,"\\'")}')">📲</button>
        <button class="ab suspend" onclick="suspendUser('agents','${a.id}','${a.status}')">Suspend</button>
      </div>
    </div>`).join('') : '<div class="empty"><div class="ei">👻</div><p>No ghost agents</p></div>';
}

function sendAgentReport(id) {
  const a = DATA.agents.find(x=>x.id===id); if (!a) return;
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const msg = TEMPLATES['monthly-report'].msg
    .replace(/\[Agent Name\]/g,a.name).replace('[Month]',months[new Date().getMonth()])
    .replace('[Plan]',a.plan||'trial').replace('[X]',a.listings_used||0)
    .replace('[Y]',a.total_views||0).replace('[Z]',a.total_enquiries||0).replace('[Date]',a.plan_expiry||'—');
  quickWA(a.wa, msg);
}

/* ============================================================
   WA CENTRE
============================================================ */
function buildTmplList() {
  const c = document.getElementById('tmpl-list'); if (!c) return;
  c.innerHTML = Object.entries(TEMPLATES).map(([k,t])=>`
    <div style="padding:10px 12px;border:1px solid var(--border);border-radius:var(--r);margin-bottom:7px;cursor:pointer;transition:border-color .15s"
      onmouseover="this.style.borderColor='var(--sky-l)'" onmouseout="this.style.borderColor='var(--border)'"
      onclick="loadTmplKey('${k}')">
      <div style="font-size:12px;font-weight:600;margin-bottom:2px">${t.label}</div>
      <div style="font-size:10px;color:var(--sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${t.msg.substring(0,60)}…</div>
    </div>`).join('');
}
window.loadTmpl = function() {
  const k = document.getElementById('wa-tmpl').value;
  if (k&&TEMPLATES[k]) { document.getElementById('wa-msg').value=TEMPLATES[k].msg; updatePreview(); }
};
window.loadTmplKey = function(k) {
  document.getElementById('wa-tmpl').value = k;
  document.getElementById('wa-msg').value = TEMPLATES[k].msg;
  updatePreview();
};
window.updatePreview = function() {
  document.getElementById('wa-preview').textContent = document.getElementById('wa-msg').value || 'Your message will appear here…';
};
window.updateWANum = function() {
  document.getElementById('wa-num-wrap').style.display = document.getElementById('wa-type').value==='single' ? 'block' : 'none';
};
window.sendWA = function() {
  const msg  = document.getElementById('wa-msg').value;
  const type = document.getElementById('wa-type').value;
  if (!msg) { showToast('Please write a message','error'); return; }
  if (type==='single') {
    const num = document.getElementById('wa-num').value.replace(/\s/g,'');
    if (!num) { showToast('Enter a number','error'); return; }
    quickWA(num, msg);
  } else {
    showToast(`📲 Use WA Business Broadcast Lists for ${getBroadcastCount(type)} recipients`,'wa-t');
  }
};
function getBroadcastCount(t) {
  if(t==='all-tenants')     return DATA.tenants.filter(x=>x.status==='active').length;
  if(t==='premium-tenants') return DATA.tenants.filter(x=>['premium','basic','family'].includes(x.plan)).length;
  if(t==='all-agents')      return DATA.agents.filter(x=>x.status==='active').length;
  if(t==='trial-agents')    return DATA.agents.filter(x=>x.status==='trial').length;
  return 0;
}
window.sendBroadcast = function() {
  const msg = document.getElementById('bc-msg').value;
  if (!msg) { showToast('Please write a message','error'); return; }
  closeM('broadcastM');
  showToast(`📲 ${getBroadcastCount(document.getElementById('bc-type').value)} recipients — use WA Business Broadcast`,'wa-t');
};

/* ============================================================
   NAVIGATION & TABS
============================================================ */
const PAGE_META = {
  dashboard:  {title:'Dashboard',   sub:'Live data from Supabase'},
  alerts:     {title:'Alerts',      sub:'Items requiring your attention'},
  tenants:    {title:'Tenants',     sub:'All tenant accounts'},
  agents:     {title:'Agents',      sub:'All agent accounts and subscriptions'},
  listings:   {title:'Listings',    sub:'Review and manage property listings'},
  payments:   {title:'Payments',    sub:'Mpamba payment records'},
  'wa-centre':{title:'WA Centre',   sub:'Send messages via WhatsApp'},
  risk:       {title:'Risk Panel',  sub:'Flagged accounts and suspicious activity'},
};
window.showTab = function(id, navEl) {
  document.querySelectorAll('.tab-pane').forEach(p=>p.classList.remove('active'));
  document.getElementById('tab-'+id).classList.add('active');
  document.querySelectorAll('.ni').forEach(n=>n.classList.remove('active'));
  if (navEl) navEl.classList.add('active');
  const m = PAGE_META[id]||{};
  document.getElementById('page-title').textContent = m.title||id;
  document.getElementById('page-sub').textContent   = m.sub||'';
  if (id==='alerts') loadAlerts();
  if (id==='risk')   buildRiskPanel();
};

/* ============================================================
   TABLE FILTERS
============================================================ */
window.filterTbl = function(id,q) {
  const lq = q.toLowerCase();
  Array.from(document.getElementById(id).rows).forEach(r=>r.style.display=r.textContent.toLowerCase().includes(lq)?'':'none');
};
window.filterTblCol = function(id,ci,v) {
  Array.from(document.getElementById(id).rows).forEach(r=>{
    if (!v) { r.style.display=''; return; }
    const c = r.cells[ci];
    r.style.display = c&&c.textContent.toLowerCase().includes(v.toLowerCase()) ? '' : 'none';
  });
};
window.filterTblByStatus = function(id,v) {
  Array.from(document.getElementById(id).rows).forEach(r=>r.style.display=!v||r.dataset.status===v?'':'none');
};

/* ============================================================
   MODALS
============================================================ */
window.openM  = id => document.getElementById(id).classList.add('open');
window.closeM = id => document.getElementById(id).classList.remove('open');

/* ============================================================
   COPY UID
============================================================ */
window.copyUID = function(uid) {
  navigator.clipboard.writeText(uid).then(()=>{
    showToast('✅ ID copied: '+uid.slice(0,8)+'…','success');
  }).catch(()=>{
    const ta=document.createElement('textarea');
    ta.value=uid; ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); document.body.removeChild(ta);
    showToast('✅ ID copied','success');
  });
};

/* ============================================================
   WHATSAPP
============================================================ */
function quickWA(number, message) {
  if (!number) { showToast('No WhatsApp number','error'); return; }
  const digits = String(number).replace(/\D/g,'');
  const clean  = digits.startsWith('0') ? '265'+digits.slice(1) : digits;
  window.open(`https://wa.me/${clean}?text=${encodeURIComponent(message)}`,'_blank');
  showToast('📲 Opening WhatsApp…','wa-t');
}
window.quickWA = quickWA;

/* ============================================================
   UTILS
============================================================ */
function daysLeft(dateStr) {
  if (!dateStr) return 999;
  return Math.floor((new Date(dateStr) - new Date()) / 86400000);
}
window.showToast = function(msg, type='') {
  const t = document.getElementById('toast');
  t.textContent=msg; t.className='toast show'+(type?' '+type:'');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(()=>t.classList.remove('show'), 3200);
};
