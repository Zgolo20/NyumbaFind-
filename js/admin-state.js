/* ============================================================
   STATE & TEMPLATES
============================================================ */
let DATA = { tenants:[], agents:[], listings:[], payments:[] };
let adminSession = null;
let toastTimer;

const TEMPLATES = {
  'welcome-tenant':   {label:'Welcome Tenant 🎉',       msg:`Welcome to NyumbaFind! 🏠🎉\n\nHi [Name], your account is now ACTIVE.\n\n🔍 Browse listings: nyumbafind.pages.dev\n\n⭐ Upgrade to Premium from K300/month to unlock direct agent WhatsApp numbers.\n\nReply PREMIUM to upgrade.\n\nNyumbaFind Team`},
  'welcome-agent':    {label:'Welcome Agent 🏢',         msg:`Welcome to NyumbaFind! 🏠\n\nHi [Agent Name], your account is created and your 30-day FREE trial has started!\n\n✅ Post listings: nyumbafind.pages.dev\n📸 Upload 3–8 photos per listing\n🪪 Send your NRC photo to verify\n⏰ Trial ends: [Date]\n\nNyumbaFind Admin`},
  'renewal-tenant':   {label:'Tenant Renewal Reminder',  msg:`Hi [Name] 👋\n\nYour NyumbaFind *[Plan] Premium* expires in *[X] days*.\n\nPay via TNM Mpamba:\n📱 Till: 2024329 · Amount: K[Amount]\nReference: Your phone number\n\nReply RENEWED after paying.\n\nNyumbaFind 🏠`},
  'renewal-agent':    {label:'Agent Renewal Reminder',   msg:`Hi [Agent Name] 👋\n\nYour NyumbaFind *[Plan]* expires in *[X] days*.\n\nRenew via Mpamba:\n📱 Till: 2024329 · Reference: Your phone\n\nNyumbaFind 🏠`},
  'trial-warning':    {label:'Trial Ending Warning',     msg:`Hi [Agent Name] 👋\n\nYour *30-day free trial* ends in *[X] days*.\n\n⭐ Starter — K1,500/mo (5 listings)\n🔥 Pro — K4,000/mo (25 listings)\n👑 Agency — K10,000/mo (unlimited)\n\nPay via Mpamba Till: 2024329\n\nNyumbaFind 🏠`},
  'listing-approved': {label:'Listing Approved ✅',      msg:`Hi [Agent Name] ✅\n\nYour listing is now *LIVE* on NyumbaFind!\n\n📍 *[Area]* · [Beds] Bedrooms · K[Rent]/month\n\nTenants can now find and contact you.\n\nNyumbaFind 🏠`},
  'listing-rejected': {label:'Listing Rejected ❌',      msg:`Hi [Agent Name] ⚠️\n\nYour listing was not approved.\n\n❌ Reason: [Reason]\n\nPlease fix and resubmit:\n• Minimum 3 clear photos required\n• Rent must be K20,000–K1,500,000\n• All details must be accurate\n\nNyumbaFind 🏠`},
  'monthly-report':   {label:'Monthly Agent Report',    msg:`📊 *NyumbaFind — [Month] Report*\nFor: [Agent Name]\n\n🏠 Active listings: [X]\n👀 Total views: [Y]\n💬 Enquiries: [Z]\n📅 Plan: [Plan] · Renews [Date]\n\nNyumbaFind 🏠`},
  'premium-activated':{label:'Premium Activated ⭐',    msg:`⭐ *Premium Activated!*\n\nHi [Name], your *[Plan] Premium* is now active until [Date].\n\n✅ Direct agent WhatsApp — UNLOCKED\n✅ New listing alerts — ACTIVE\n\nNyumbaFind Team 🏠`},
  'payment-confirmed':{label:'Payment Confirmed 💳',    msg:`✅ *Payment Confirmed!*\n\nHi [Name], we received *K[Amount]*.\n\nYour [plan] is now activated.\n\nThank you!\nNyumbaFind Team 🏠`},
  'ghost-warning':    {label:'Ghost Agent Warning 👻',  msg:`Hi [Agent Name] ⚠️\n\nTenants are enquiring but getting no response for *7+ days*.\n\nPlease respond to keep your account active.\n\nNyumbaFind Admin 🏠`},
  'nrc-reminder':     {label:'NRC Submission Reminder 🪪', msg:`Hi [Agent Name] 🪪\n\nPlease send a *clear photo of your NRC card* to this WhatsApp to complete verification.\n\nNyumbaFind Admin 🏠`},
  'plan-activated':   {label:'Plan Activated 🚀',       msg:`🚀 *[Plan] Plan Activated!*\n\nHi [Agent Name], your *[Plan] subscription* is active until [Date].\n\n✅ Post up to [Limit] listings\n✅ Listings visible to all tenants\n\nNyumbaFind Admin 🏠`},
};

/* ============================================================
   CLOCK
============================================================ */
setInterval(() => {
  const el = document.getElementById('sb-time');
  if (el) el.textContent = new Date().toLocaleTimeString('en-GB', {hour:'2-digit',minute:'2-digit'});
}, 1000);

