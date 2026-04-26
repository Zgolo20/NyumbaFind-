async function loadAll() {
  // Use allSettled so one failing fetch never blocks the rest
  await Promise.allSettled([loadTenants(), loadAgents(), loadListings(), loadPayments()]);
  renderDashboard();
}
window.refreshAll = () => { showToast('🔄 Refreshing…'); loadAll(); };

async function loadTenants() {
  try {
    DATA.tenants = await sbSelect('tenants','','&order=created_at.desc');
    document.getElementById('tenant-nb').textContent = DATA.tenants.length;
    renderTenantsTable();
  } catch(e) {
    showToast('Tenants: '+e.message,'error');
    const el = document.getElementById('t-loading');
    if (el) el.innerHTML = '<p style="color:var(--danger);font-size:12px">Failed to load — check Supabase config</p>';
  }
}
async function loadAgents() {
  try {
    DATA.agents = await sbSelect('agents','','&order=created_at.desc');
    document.getElementById('agent-nb').textContent = DATA.agents.length;
    renderAgentsTable();
  } catch(e) {
    showToast('Agents: '+e.message,'error');
    const el = document.getElementById('a-loading');
    if (el) el.innerHTML = '<p style="color:var(--danger);font-size:12px">Failed to load — check Supabase config</p>';
  }
}
async function loadListings() {
  try {
    DATA.listings = await sbSelect('listings','','&order=created_at.desc');
    const pending = DATA.listings.filter(l=>l.status==='Pending Review').length;
    document.getElementById('listing-nb').textContent = pending || '—';
    renderListingsTable();
  } catch(e) {
    showToast('Listings: '+e.message,'error');
    const el = document.getElementById('l-loading');
    if (el) el.innerHTML = '<p style="color:var(--danger);font-size:12px">Failed to load — check Supabase config</p>';
  }
}
async function loadPayments() {
  try {
    DATA.payments = await sbSelect('payments','','&order=created_at.desc');
    renderPaymentsTable();
  } catch(e) {
    showToast('Payments: '+e.message,'error');
    const el = document.getElementById('p-loading');
    if (el) el.innerHTML = '<p style="color:var(--danger);font-size:12px">Failed to load — check Supabase config</p>';
  }
}

/* ============================================================
   DASHBOARD
============================================================ */
function renderDashboard() {
  const activeTenants   = DATA.tenants.filter(t=>t.status==='active').length;
  const premTenants     = DATA.tenants.filter(t=>['premium','basic','family'].includes(t.plan)).length;
  const activeAgents    = DATA.agents.filter(a=>['active','trial'].includes(a.status)).length;
  const trialAgents     = DATA.agents.filter(a=>a.status==='trial').length;
  const liveListings    = DATA.listings.filter(l=>l.status==='Live').length;
  const pendingListings = DATA.listings.filter(l=>l.status==='Pending Review').length;
  const totalRev        = DATA.payments.filter(p=>p.confirmed==='Yes').reduce((s,p)=>s+(+p.amount||0),0);

  document.getElementById('s-rev').textContent = 'K'+totalRev.toLocaleString();
  document.getElementById('s-ten').textContent = activeTenants;
  document.getElementById('s-ten-sub').textContent = premTenants+' premium';
  document.getElementById('s-ag').textContent  = activeAgents;
  document.getElementById('s-ag-sub').textContent = trialAgents+' on trial';
  document.getElementById('s-lst').textContent = liveListings;
  document.getElementById('s-lst-sub').textContent = pendingListings+' pending';
  document.getElementById('page-sub').textContent = 'Updated: '+new Date().toLocaleTimeString('en-GB');
  document.getElementById('alert-nb').textContent =
    pendingListings +
    DATA.tenants.filter(t=>daysLeft(t.plan_expiry)<=5&&t.status==='active'&&t.plan!=='free').length +
    DATA.agents.filter(a=>daysLeft(a.plan_expiry)<=10).length;

  // Revenue chart — last 6 months
  const now = new Date();
  const revData = Array.from({length:6},(_,i)=>{
    const d = new Date(now.getFullYear(), now.getMonth()-5+i, 1);
    const key = d.toISOString().slice(0,7);
    const lbl = d.toLocaleString('en-GB',{month:'short'});
    const val = i===5 ? totalRev
      : DATA.payments.filter(p=>p.confirmed==='Yes'&&(p.date||'').startsWith(key)).reduce((s,p)=>s+(+p.amount||0),0);
    return {m:lbl,v:val};
  });
  const maxR = Math.max(...revData.map(r=>r.v),1);
  document.getElementById('rev-chart').innerHTML = revData.map(r=>`<div class="rev-bar" style="height:${Math.round(r.v/maxR*52)}px"><div class="rvt">K${r.v.toLocaleString()}</div></div>`).join('');
  document.getElementById('rev-lbls').innerHTML  = revData.map(r=>`<span>${r.m}</span>`).join('');

  // Plan breakdown
  const plans = [
    {n:'Free',   v:DATA.tenants.filter(t=>t.plan==='free').length,    c:'var(--sub)'},
    {n:'Basic',  v:DATA.tenants.filter(t=>t.plan==='basic').length,   c:'var(--sky-l)'},
    {n:'Premium',v:DATA.tenants.filter(t=>t.plan==='premium').length, c:'var(--gold)'},
    {n:'Family', v:DATA.tenants.filter(t=>t.plan==='family').length,  c:'var(--moss)'},
    {n:'Trial',  v:DATA.agents.filter(a=>a.plan==='trial').length,    c:'var(--info)'},
    {n:'Starter',v:DATA.agents.filter(a=>a.plan==='starter').length,  c:'var(--sky)'},
    {n:'Pro',    v:DATA.agents.filter(a=>a.plan==='pro').length,      c:'var(--sky-l)'},
    {n:'Agency', v:DATA.agents.filter(a=>a.plan==='agency').length,   c:'var(--gold)'},
  ];
  const pt = Math.max(plans.reduce((s,p)=>s+p.v,0),1);
  document.getElementById('plan-breakdown').innerHTML = plans.map(p=>`
    <div class="plan-row">
      <div style="display:flex;align-items:center;gap:8px"><div style="width:7px;height:7px;border-radius:50%;background:${p.c}"></div><span style="font-size:12px">${p.n}</span></div>
      <div style="display:flex;align-items:center;gap:8px">
        <div class="plan-bar-wrap"><div class="plan-bar" style="width:${Math.round(p.v/pt*100)}%;background:${p.c}"></div></div>
        <span style="font-size:11px;font-family:var(--mono);color:var(--sub);width:18px;text-align:right">${p.v}</span>
      </div>
    </div>`).join('');

  // Expiring soon
  const expiring = [
    ...DATA.tenants.filter(t=>{const d=daysLeft(t.plan_expiry);return d<=14&&d>=0&&t.status==='active'&&t.plan!=='free';}).map(t=>({name:t.name,wa:t.wa,plan:t.plan,days:daysLeft(t.plan_expiry)})),
    ...DATA.agents.filter(a=>{const d=daysLeft(a.plan_expiry);return d<=14&&d>=0;}).map(a=>({name:a.name,wa:a.wa,plan:a.plan,days:daysLeft(a.plan_expiry)})),
  ].sort((a,b)=>a.days-b.days);
  document.getElementById('expiry-panel').innerHTML = expiring.length ? expiring.map(e=>`
    <div class="exp-row">
      <div class="exp-name" title="${e.name}">${e.name}</div>
      <div class="exp-bar-wrap"><div class="exp-bar ${e.days<=2?'crit':e.days<=7?'warn':'ok'}" style="width:${Math.min(100,Math.round(e.days/14*100))}%"></div></div>
      <div class="exp-days">${e.days}d</div>
      <button class="ab wa" onclick="quickWA('${e.wa}','Hi ${e.name}, your NyumbaFind ${e.plan} expires in ${e.days} day${e.days!==1?'s':''}. Please renew!')">📲</button>
    </div>`).join('') : '<div class="empty"><div class="ei">✅</div><p>Nothing expiring in 14 days</p></div>';

  // Pending listings
  document.getElementById('pending-panel').innerHTML = pendingListings > 0
    ? DATA.listings.filter(l=>l.status==='Pending Review').map(l=>`
        <div class="alert-item info" style="margin-bottom:8px">
          <div class="alert-icon">📋</div>
          <div class="alert-body"><h4>${l.agent_name} — ${l.area}</h4><p>${l.beds} beds · K${(+l.rent).toLocaleString()}/mo</p></div>
          <div class="alert-actions">
            <button class="ab approve" onclick="approveListing('${l.id}','${l.agent_name}','${l.agent_wa}','${l.area}',${l.beds},${l.rent})">✅</button>
            <button class="ab reject" onclick="rejectListing('${l.id}','${l.agent_wa}','${l.agent_name}')">❌</button>
          </div>
        </div>`).join('')
    : '<div class="empty"><div class="ei">✅</div><p>No pending listings</p></div>';
}

/* ============================================================
   RENDER TABLES
============================================================ */
function renderTenantsTable() {
  document.getElementById('t-loading').style.display='none';
  document.getElementById('t-tbl-wrap').style.display='block';
  document.getElementById('t-tbody').innerHTML = DATA.tenants.length ? DATA.tenants.map(t=>`
    <tr>
      <td class="td-mono" style="font-size:9px;white-space:normal;word-break:break-all;min-width:140px;max-width:180px">
        <span style="cursor:pointer;text-decoration:underline dotted" title="Click to copy" onclick="copyUID('${t.id}')">${t.id}</span>
      </td>
      <td class="td-name">${t.name||'—'}</td>
      <td class="td-mono">${t.wa||t.phone||'—'}</td>
      <td><span class="badge ${t.plan||'free'}">${t.plan||'free'}</span></td>
      <td class="td-mono" style="font-size:11px">${t.email||'—'}</td>
      <td style="font-size:11px;${daysLeft(t.plan_expiry)<=5?'color:var(--danger)':daysLeft(t.plan_expiry)<=14?'color:var(--gold)':''}">${t.plan_expiry||'—'}</td>
      <td class="td-mono" style="font-size:10px">${t.created_at?new Date(t.created_at).toLocaleDateString('en-GB'):'—'}</td>
      <td class="td-mono">${t.mpamba_ref||'—'}</td>
      <td><span class="badge ${t.status||'active'}">${t.status||'active'}</span></td>
      <td><div class="act-row">
        <button class="ab wa" onclick="quickWA('${t.wa||t.phone||''}','Hi ${(t.name||'').replace(/'/g,"\\'")}!')">📲</button>
        <button class="ab approve" onclick="updateTenantPlan('${t.id}')">Activate</button>
        <button class="ab suspend" onclick="suspendUser('tenants','${t.id}','${t.status||'active'}')">${t.status==='suspended'?'Unsuspend':'Suspend'}</button>
      </div></td>
    </tr>`).join('') : '<tr><td colspan="10"><div class="empty"><div class="ei">🔍</div><p>No tenants yet</p></div></td></tr>';
}

function renderAgentsTable() {
  document.getElementById('a-loading').style.display='none';
  document.getElementById('a-tbl-wrap').style.display='block';
  document.getElementById('a-tbody').innerHTML = DATA.agents.length ? DATA.agents.map(a=>{
    const rc = +a.response_rate||0;
    const rcColor = rc<50?'color:var(--danger)':rc<80?'color:var(--gold)':'color:var(--moss)';
    return `<tr>
      <td class="td-mono" style="font-size:9px;white-space:normal;word-break:break-all;min-width:140px;max-width:180px">
        <span style="cursor:pointer;text-decoration:underline dotted" title="Click to copy" onclick="copyUID('${a.id}')">${a.id}</span>
      </td>
      <td class="td-name">${a.name||'—'}</td>
      <td class="td-mono">${a.wa||'—'}</td>
      <td class="td-mono" style="font-size:10px">${a.nrc||'—'}</td>
      <td><span class="badge ${a.plan||'trial'}">${a.plan||'trial'}</span></td>
      <td class="td-mono">${a.listings_used||0}/${+a.listings_limit===999?'∞':a.listings_limit||5}</td>
      <td style="font-size:11px;${daysLeft(a.plan_expiry)<=10?'color:var(--gold)':''}">${a.plan_expiry||'—'}</td>
      <td><span class="badge ${a.nrc_verified==='Yes'?'yes':'no'}">${a.nrc_verified==='Yes'?'✓ Yes':'Pending'}</span></td>
      <td style="${rcColor};font-family:var(--mono);font-size:11px;font-weight:700">${rc}%</td>
      <td><span class="badge ${a.status||'trial'}">${a.status||'trial'}</span></td>
      <td><div class="act-row">
        <button class="ab wa" onclick="quickWA('${a.wa||''}','Hi ${(a.name||'').replace(/'/g,"\\'")}!')">📲</button>
        ${a.nrc_verified!=='Yes'?`<button class="ab approve" onclick="verifyNRC('${a.id}','${a.wa}','${(a.name||'').replace(/'/g,"\\'")}')">Verify NRC</button>`:''}
        <button class="ab" onclick="sendAgentReport('${a.id}')">📊</button>
        <button class="ab suspend" onclick="suspendUser('agents','${a.id}','${a.status||'trial'}')">${a.status==='suspended'?'Unsuspend':'Suspend'}</button>
      </div></td>
    </tr>`;
  }).join('') : '<tr><td colspan="11"><div class="empty"><div class="ei">🏢</div><p>No agents yet</p></div></td></tr>';
}

function renderListingsTable() {
  document.getElementById('l-loading').style.display='none';
  document.getElementById('l-tbl-wrap').style.display='block';
  document.getElementById('l-tbody').innerHTML = DATA.listings.length ? DATA.listings.map(l=>`
    <tr data-status="${l.status}">
      <td class="td-mono" style="font-size:9px;white-space:normal;word-break:break-all;min-width:140px;max-width:180px">
        <span style="cursor:pointer;text-decoration:underline dotted" title="Click to copy" onclick="copyUID('${l.id}')">${l.id}</span>
      </td>
      <td class="td-name">${l.agent_name||'—'}</td>
      <td>${l.area||'—'}</td>
      <td class="td-mono">${l.beds||'—'}</td>
      <td class="td-mono">K${(+l.rent||0).toLocaleString()}</td>
      <td style="font-size:10px;color:var(--sub);max-width:140px;overflow:hidden;text-overflow:ellipsis">${l.features||'—'}</td>
      <td style="font-size:11px;font-family:var(--mono);${+l.days_left<=5?'color:var(--danger)':+l.days_left<=14?'color:var(--gold)':''}">${l.days_left||'—'}d</td>
      <td><span class="badge ${l.status==='Live'?'live':l.status==='Pending Review'?'pending':l.status==='Rejected'?'rejected':'suspended'}">${l.status||'—'}</span></td>
      <td><div class="act-row">
        ${l.status==='Pending Review'?`<button class="ab approve" onclick="approveListing('${l.id}','${(l.agent_name||'').replace(/'/g,"\\'")}','${l.agent_wa}','${l.area}',${l.beds},${l.rent})">Approve</button><button class="ab reject" onclick="rejectListing('${l.id}','${l.agent_wa}','${(l.agent_name||'').replace(/'/g,"\\'")}')">Reject</button>`:''}
        <button class="ab" onclick="openUpdateListing('${l.id}','${l.status}','${l.featured||'No'}')">Edit</button>
      </div></td>
    </tr>`).join('') : '<tr><td colspan="9"><div class="empty"><div class="ei">🏠</div><p>No listings yet</p></div></td></tr>';
}

function renderPaymentsTable() {
  document.getElementById('p-loading').style.display='none';
  document.getElementById('p-tbl-wrap').style.display='block';
  const confirmed = DATA.payments.filter(p=>p.confirmed==='Yes');
  const total  = confirmed.reduce((s,p)=>s+(+p.amount||0),0);
  const month  = new Date().toISOString().slice(0,7);
  const monthT = confirmed.filter(p=>(p.date||'').startsWith(month)).reduce((s,p)=>s+(+p.amount||0),0);
  document.getElementById('p-total').textContent = 'K'+total.toLocaleString();
  document.getElementById('p-month').textContent = 'K'+monthT.toLocaleString();
  document.getElementById('p-count').textContent = DATA.payments.length;
  document.getElementById('p-tbody').innerHTML = DATA.payments.length ? DATA.payments.map(p=>`
    <tr>
      <td class="td-mono" style="font-size:10px">${p.date||'—'}</td>
      <td class="td-name">${p.from_name||'—'}</td>
      <td class="td-mono">${p.phone||'—'}</td>
      <td style="font-family:var(--mono);font-size:12px;color:var(--moss);font-weight:700">K${(+p.amount||0).toLocaleString()}</td>
      <td><span class="badge starter">${p.plan||'—'}</span></td>
      <td class="td-mono">${p.reference||'—'}</td>
      <td><span class="badge ${p.confirmed==='Yes'?'yes':'pending'}">${p.confirmed==='Yes'?'✓ Yes':'Pending'}</span></td>
      <td><button class="ab wa" onclick="quickWA('${(p.phone||'').replace(/^0/,'265')}','${TEMPLATES['payment-confirmed'].msg.replace('[Name]',p.from_name||'').replace('K[Amount]','K'+(+p.amount||0).toLocaleString()).replace('[plan]',p.plan||'plan').replace(/'/g,"\\'")}')">📲</button></td>
    </tr>`).join('') : '<tr><td colspan="8"><div class="empty"><div class="ei">💳</div><p>No payments logged</p></div></td></tr>';
}

/* ============================================================
   SUPABASE ACTIONS
============================================================ */
