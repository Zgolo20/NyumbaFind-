
/* ============================================================
   DARK MODE
============================================================ */
function detectTheme() {
  const hr=new Date().getHours(), saved=localStorage.getItem('nf_theme');
  setTheme(saved==='dark'||(saved===null&&(hr>=19||hr<6)));
}
function setTheme(dark) {
  isDark=dark;
  document.documentElement.setAttribute('data-theme',dark?'dark':'light');
  localStorage.setItem('nf_theme',dark?'dark':'light');
  document.querySelectorAll('.theme-toggle,#theme-toggle-t,#theme-toggle-a').forEach(t=>t.textContent=dark?'☀️':'🌙');
}
window.toggleTheme = ()=>setTheme(!isDark);

/* ============================================================
   OFFLINE
============================================================ */
function setupOffline() {
  const update=()=>document.getElementById('offline-bar').classList.toggle('show',!navigator.onLine);
  window.addEventListener('online',update); window.addEventListener('offline',update); update();
}

/* ============================================================
   MODALS
============================================================ */
window.showModal    = id=>document.getElementById(id).classList.add('open');
window.closeModal   = id=>document.getElementById(id).classList.remove('open');
window.closeModalOutside = (e,id)=>{if(e.target===document.getElementById(id))closeModal(id);};

/* ============================================================
   NAVIGATION
============================================================ */
window.goTo = function(id) {
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  const el=document.getElementById(id);
  if (el){el.classList.add('active','fade-up');setTimeout(()=>el.classList.remove('fade-up'),400);window.scrollTo(0,0);}
  else   {console.error('Screen not found:',id);showToast('Navigation error','error');}
};
window.switchTab = function(btn,prefix,panel) {
  if (!btn) return;
  btn.closest('.tab-row').querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  ['signin','signup'].forEach(s=>{const el=document.getElementById(prefix+'-'+s);if(el)el.style.display=panel===s?'block':'none';});
};

/* ============================================================
   TOAST & UTILS
============================================================ */
window.showToast = function(msg,type='') {
  const t=document.getElementById('toast');
  t.textContent=msg; t.className='toast show'+(type?' '+type:'');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'),3200);
};
function normaliseWA(raw) {
  if (!raw) return '';
  const d=String(raw).replace(/\D/g,'');
  if (d.startsWith('265')) return d;
  if (d.startsWith('0')&&d.length>=9) return '265'+d.slice(1);
  if (d.length===9) return '265'+d;
  return d;
}
function fmtR(n) {
  if (!n) return 'K—';
  if (n>=1000000) return 'K'+(n/1000000).toFixed(1)+'M';
  if (n>=1000)    return 'K'+(n/1000).toFixed(0)+'k';
  return 'K'+n;
}
function friendlyAuthError(code) {
  const map = {
    'EMAIL_NOT_CONFIRMED':  '📧 Please verify your email first — check your inbox and click the link, then sign in.',
    'WRONG_PASSWORD':       'Incorrect password. Please try again.',
    'USER_NOT_FOUND':       'No account found with this email. Please create an account.',
    'ALREADY_REGISTERED':   'This email is already registered. Please sign in instead.',
    'WEAK_PASSWORD':        'Password must be at least 6 characters.',
    'INVALID_EMAIL':        'Please enter a valid email address.',
    'RATE_LIMIT':           'Too many attempts. Please wait a few minutes.',
    'NO_SESSION':           'Sign in failed — please check your credentials.',
    'SIGN_IN_FAILED':       'Sign in failed — incorrect email or password.',
    'SIGN_UP_FAILED':       'Registration failed — please try again.',
  };
  if (map[code]) return map[code];
  // Fallback for raw strings
  const m = (code||'').toLowerCase();
  if (m.includes('network') || m.includes('fetch') || m.includes('failed to fetch'))
    return 'Network error — check your connection and try again.';
  if (m.includes('email not confirmed')) return map['EMAIL_NOT_CONFIRMED'];
  if (m.includes('already registered') || m.includes('already been')) return map['ALREADY_REGISTERED'];
  if (m.includes('invalid login') || m.includes('invalid credentials')) return map['SIGN_IN_FAILED'];
  return code || 'Something went wrong. Please try again.';
}
