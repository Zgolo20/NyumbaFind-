/* ============================================================
   STATE
============================================================ */
let currentUser      = null;   // { id, email, access_token, ... }
let currentRole      = null;   // 'tenant' | 'agent'
let currentProfile   = null;   // row from tenants or agents table
let activeFilters    = {};
let favourites       = new Set();
let uploadedPhotos   = 0;
let uploadedPhotoUrls = [];
let expiryDays       = 30;
let isDark           = false;
let selectedPremPlan  = 'premium';
let selectedAgentPlan = 'starter';
let toastTimer;

/* ============================================================
   CONSTANTS
============================================================ */
const AREAS = [
  'Area 3','Area 6','Area 9','Area 10','Area 12','Area 14','Area 15','Area 18',
  'Area 22','Area 23','Area 24','Area 25','Area 36','Area 38','Area 43','Area 44',
  'Area 49','Area 50','Area 51','Kawale 1','Kawale 2','Kaliyeka','Chilinde',
  'Barracks','Biwi','Kaphiri','6 Mile','Likuni','Chinsopo','Airwing'
];
const ZONES = [
  {name:'🏙 Central',desc:'Areas 9,10,12,14',    avg:'~K180k/mo',hot:true, areas:['Area 9','Area 10','Area 12','Area 14']},
  {name:'🌿 North',  desc:'Kawale, Chilinde, Biwi',avg:'~K75k/mo', hot:true, areas:['Kawale 1','Kawale 2','Chilinde','Biwi','Barracks']},
  {name:'🏘 East',   desc:'Areas 43,44,49–51',    avg:'~K320k/mo',hot:false,areas:['Area 43','Area 44','Area 49','Area 50','Area 51']},
  {name:'🌄 South',  desc:'Likuni, Airwing, 6 Mile',avg:'~K90k/mo',hot:false,areas:['Likuni','Airwing','6 Mile','Chinsopo','Kaphiri']},
  {name:'📍 West',   desc:'Areas 3,6,23,24,25',   avg:'~K220k/mo',hot:true, areas:['Area 3','Area 6','Area 23','Area 24','Area 25']},
  {name:'🌾 Outer',  desc:'Areas 15,18,22,36,38', avg:'~K55k/mo', hot:false,areas:['Area 15','Area 18','Area 22','Area 36','Area 38','Kaliyeka']},
];
const FEATURES = [
  'Self-Contained','Master Ensuite','Fully Tiled','Ceiling Boards',
  'Stand Alone + SQ','Stand Alone','Slab All Over','Shared Bills',
  'Kitchen Unit','Wardrobe','Kitchen Sink','Borehole',
  'Perimeter Wall','Security Guard','Solar Power','Parking'
];
const PREM_PLANS = [
  {id:'basic',  name:'Basic',  price:'K300',   period:'/month',desc:'Unlock agent WhatsApp · Save up to 10 listings'},
  {id:'premium',name:'Premium',price:'K700',   period:'/month',desc:'Everything + WhatsApp alerts + 24hr early access'},
  {id:'family', name:'Family', price:'K1,000', period:'/month',desc:'3 accounts under one payment'},
];
const AGENT_PLANS = [
  {id:'starter',name:'Starter',price:'K1,500', period:'/month',limit:5,  features:['5 active listings','Standard placement','Basic analytics'],pop:false},
  {id:'pro',    name:'Pro',    price:'K4,000', period:'/month',limit:25, features:['25 listings','1 featured boost/month','Full analytics','Priority WA support'],pop:true},
  {id:'agency', name:'Agency', price:'K10,000',period:'/month',limit:999,features:['Unlimited listings','Branded profile','3 featured boosts/month','Monthly WA report'],pop:false},
];

