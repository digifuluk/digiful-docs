(function(){
'use strict';

/* ══════════ CONFIG ══════════
   Project URL + publishable key live in assets/js/config.js (public by design: they only allow
   calling the token-authed RPC). The client's access key is NEVER stored here: it arrives in the
   link's query string (?c=<client_id>&k=<access key>).
   DATA_SOURCE is the single seam between data and renderer:
     'supabase' -> public.get_qof_form (live, token-authed; only a published, open form is returned) - default
     'local'    -> embedded fictional demo fixture - ?src=local
                   (&fixture=pick = service picking on, &fixture=plain = picking only, &fixture=closed = no live form)
   The renderer only ever sees the CONTRACT object built by toContract(). Nothing is stored on the device. */
var CFG          = window.QOF_CONFIG || {};
var SUPABASE_URL = CFG.SUPABASE_URL;
var SUPABASE_KEY = CFG.SUPABASE_KEY;
var RPC_NAME     = CFG.RPC_NAME || 'get_qof_form';
var params       = new URLSearchParams(location.search);
var DATA_SOURCE  = params.get('src') === 'local' ? 'local' : 'supabase';
var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var BONUS_LABEL = { SIGNUP:'Sign-up bonus', UPGRADE:'Upgrade bonus', EARLY_ADOPTER:'Early adopter bonus', SERVICE_SPECIFIC:'Service-specific bonus' };
var R = window.Reports;   // shared helpers from /reports/assets/js/common.js (chips, dates, order status)

/* ══════════ DEMO FIXTURE (fictional client; same shape as the live payload, for ?src=local and tests) ══════════ */
function svc(id,name,desc,credits,gbp,req,dep){ return {service_id:id, name:name, description:desc, credits:credits, price_gbp:gbp, requires_service_id:req||null, dependency_type:dep||null, dependency_renewal_days:null}; }
var DEMO_SERVICES = [
  svc(1,'Brand & Strategy Report','A clear brand and strategy report.',150,200),
  svc(4,'Analytics Setup (Starter)','Analytics set up and checked so you can trust the numbers.',150,200),
  svc(8,'Ads Account Audit (Starter)','A starter audit of your ads account.',150,200),
  svc(14,'Conversion Landing Page x1','A conversion-focused landing page.',150,250),
  svc(18,'Email Platform Setup & Tidy','Install and clean your email platform.',150,250),
  svc(19,'Email Automation','Automated follow-up emails.',150,250,18,'ONE_TIME'),
  svc(21,'Workflow Engine','The logic behind a custom internal tool, with checks.',250,350),
  svc(22,'Tool Screens & Integration','Build and connect the screens for the tool.',250,350,21,'ONE_TIME'),
  svc(24,'Web App','A small web app for your team.',200,300),
  svc(28,'Setup Enhancement (Minor)','A small improvement to something already set up.',50,75),
  svc(30,'Data Modelling','Design how your core data fits together.',150,250),
  svc(36,'Ai Search Optimisation (Starter)','Monitoring and structured data for up to 3 pages.',150,250)];
function demoItems(ids, months, base){
  return ids.map(function(id,i){ var s=DEMO_SERVICES.filter(function(x){return x.service_id===id;})[0];
    return {item_id:base+i, service_id:id, name:s.name, description:s.description, credits:s.credits, price_gbp:s.price_gbp, bonus_credits:0, skip_dependency_check:false, month_key:months?months[i]:null}; });
}
function demoPlan(id,code,name,rank,pm,cur){ return {plan_id:id, plan_code:code, plan_name:name, tier_rank:rank, is_current:cur, credits_per_month:pm, quarter_cap:pm*3, monthly_cost_gbp:pm, upgrade_bonus_credits:0, upgrade_bonus_eligible:false}; }
var D1='2026-12', D2='2027-01', D3='2027-02';
var STD = {plan_id:3, plan_code:'P2_MOMENTUM', plan_name:'Momentum', quarter_cap:900, is_standard:true};
var ADV = {plan_id:4, plan_code:'P3_ADVANCE', plan_name:'Advance', quarter_cap:1200, is_standard:false};
function demoUplift(term){ return {term:term, plan_id:4, plan_code:'P3_ADVANCE', plan_name:'Advance', tier_rank:4, credits_per_month:400, quarter_cap:1200, monthly_cost_gbp:400,
  delta_credits:300, delta_cost:300, upgrade_bonus:{credits:0, eligible:false},
  reverts_to:term==='ONGOING'?null:{plan_id:3, plan_code:'P2_MOMENTUM', plan_name:'Momentum', credits_per_month:300, monthly_cost_gbp:300, on_date:'2027-03-01'}}; }
var FIXTURE = {
  status:'ok', rpc_version:'qof-form-v1', generated_at:'2026-11-27T10:30:00Z',
  client:{client_id:0, client_name:'Example Client Ltd'},
  last_confirmed:{quarter_id:10, q_name:'Q2 2026', label:'Sep–Nov 26'},
  form:{qof_id:1, allow_service_pick:false, intro_note:null, priced_on:'2026-11-27'},
  quarter:{quarter_id:11, quarter_number:3, q_name:'Q3 2026', year:2026, period_start:'2026-12-01', period_end:'2027-02-28', deadline_date:'2026-12-07', status:'draft', label:'Dec–Feb 27',
    months:[{month:12,key:D1,label:'Dec 26'},{month:1,key:D2,label:'Jan 27'},{month:2,key:D3,label:'Feb 27'}]},
  plan:{client_plan_id:2, plan_id:3, plan_code:'P2_MOMENTUM', plan_name:'Momentum', credits_per_month:300, quarter_cap:900, projected:true},
  plan_options:[demoPlan(3,'P2_MOMENTUM','Momentum',3,300,true), demoPlan(4,'P3_ADVANCE','Advance',4,400,false), demoPlan(5,'P4_ELEVATE','Elevate',5,600,false)],
  credits:{quarter_id:11, allowance_credits:900, bonus_credits:0, refund_credits:0, adjustment_credits:0, reserved_credits:0, spent_credits:0, available_credits:900, allowance_projected:true},
  bonuses:[], services:DEMO_SERVICES,
  prior_completed:[{service_id:4,times_completed:1,last_service_month:'2026-01',last_completed_date:null}],
  proposals:[],
  strategies:[
    {strategy_id:1, ref:'Strategy A', name:'Full build', description:'Build the data foundations, the internal tool and the follow-up emails together.', outcome:'By the end of the quarter your team has one working tool and enquiries are followed up automatically.',
      focus:'Getting the whole system live', not_focus:'New marketing campaigns', recommended:true, plan_notice:'This is an ongoing plan change, not a temporary uplift. Standard contract downgrade conditions apply.',
      uplift:demoUplift('ONGOING'), items:demoItems([30,21,22,18,19,24,28],[D1,D1,D2,D2,D3,D3,D3],100),
      future:[
        {step:1, strategy_id:5, name:'Measure and refine', description:'Check what the new tool and emails are doing, then tighten them.', outcome:'Decisions based on real numbers.', credits:450, plan:ADV, items:demoItems([4,36,1],null,500)},
        {step:2, strategy_id:6, name:'Grow and automate', description:'Extend the tool and automate more follow-up.', outcome:null, credits:400, plan:ADV, items:demoItems([24,19,28],null,600)}]},
    {strategy_id:2, ref:'Strategy B', name:'Essentials', description:'Tidy the foundations and set up the follow-up emails.', outcome:'Reliable tracking and a working follow-up sequence.', focus:'Core improvements at your standard plan', not_focus:'Building new tools', recommended:false, plan_notice:null,
      uplift:null, items:demoItems([4,30,14,18,19,8],[D1,D1,D1,D2,D2,D3],200).map(function(i){ if (i.service_id===4) i.bonus_credits=50; return i; }), future:[]},
    {strategy_id:3, ref:'Strategy C', name:'One-quarter sprint', description:'A busier quarter, then back to your standard plan.', outcome:null, focus:'Speed this quarter', not_focus:'A longer commitment', recommended:false, plan_notice:null,
      uplift:demoUplift('ONE_QUARTER'), items:demoItems([30,21,22,18,19,14],[D1,D1,D2,D2,D3,D3],300),
      future:[{step:1, strategy_id:5, name:'Measure and refine', description:'Check what is working, then tighten it.', outcome:null, credits:450, plan:STD, items:demoItems([4,36,1],null,700)}]}],
  work_summary:{quarter_id:10, q:'Q2', year:2026, label:'Sep–Nov 26', in_progress:true, credits_used:550, reports_key:null,
    orders:[
      {service_id:4, title:'Website tracking review', service_month:'2026-09', status:'Completed', credits:150, has_report:true},
      {service_id:14, title:'Landing page', service_month:'2026-10', status:'Completed', credits:150, has_report:true},
      {service_id:18, title:'Email platform setup', service_month:'2026-11', status:'In Progress', credits:200, has_report:false},
      {service_id:28, title:'Small setup enhancement', service_month:null, status:'Approved', credits:50, has_report:false}]}
};
/* "more information" demo items (same shape as get_ext_info). &media=one = a single quarter button; &media=none = no buttons */
function xi(id, kind, label, title, url, body, quarter, service, global){
  return {ext_info_id:id, kind:kind, button_label:label, title:title, url:url, body:body, quarter_id:quarter, service_id:service, is_global:!!global, sort_order:id}; }
var DEMO_VIDEO='../assets/demo/walkthrough.html', DEMO_IMAGE='../assets/demo/mockup.svg';
var DEMO_EXT = [
  xi(1,'video','Overview','Quarter walkthrough',DEMO_VIDEO,null,10,null),
  xi(2,'image','Highlights','Quarter highlights',DEMO_IMAGE,null,10,null),
  xi(3,'video',null,'Tracking walkthrough',DEMO_VIDEO,null,10,4),
  xi(4,'text',null,'What this covers',null,'We install your email platform, tidy your contact list and check that sending works.\n\nThis note shows for every client who sees this service.',null,18,true),
  xi(5,'image',null,'Data model mockup',DEMO_IMAGE,'An example of how the pieces could connect.',11,30),
  xi(6,'video',null,'Workflow walkthrough',DEMO_VIDEO,null,11,21),
  xi(7,'image',null,'Workflow mockup',DEMO_IMAGE,null,11,21)];
function demoExt(){ var mode=params.get('media'); return mode==='none' ? [] : mode==='one' ? DEMO_EXT.filter(function(i){ return i.ext_info_id!==2; }) : DEMO_EXT; }
function fixtureFor(){
  var f = JSON.parse(JSON.stringify(FIXTURE)), mode = params.get('fixture');
  if (mode === 'closed') return {status:'error', code:'no_live_form', last_confirmed:f.last_confirmed, client:f.client};
  if (mode === 'pick') f.form.allow_service_pick = true;
  /* &borrow=1: last quarter's revision work borrowed credits from this one (rare) */
  if (params.get('borrow') === '1'){ f.credits.borrowed_credits = 50; f.credits.reserved_credits = 50; f.credits.available_credits -= 50; }
  if (mode === 'plain'){ f.form.allow_service_pick = true; f.strategies = []; f.work_summary = null; }
  return f;
}

/* ══════════ CONNECTORS ══════════ */
/* earlier versions kept an offline copy on the device: remove it (a closed quote must not linger) */
function dropOldCache(){
  try{ Object.keys(window.localStorage).forEach(function(k){ if (k.indexOf('qof-v5-cache:')===0) window.localStorage.removeItem(k); }); }catch(e){}
}
function fetchLive(cid, key){
  return fetch(SUPABASE_URL + '/rest/v1/rpc/' + RPC_NAME, {
    method:'POST', cache:'no-store',
    headers:{'Content-Type':'application/json','apikey':SUPABASE_KEY},
    body:JSON.stringify({p_client_id:cid, p_auth_key:key})
  }).then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); });
}
function accept(p, origin){
  if (p.status !== 'ok'){
    if (p.code === 'unauthorised') throw {kind:'auth'};
    throw {kind:'state', code:p.code, last:p.last_confirmed, client:p.client};
  }
  return {payload:p, origin:origin};
}
function load(){
  if (DATA_SOURCE === 'local') return Promise.resolve().then(function(){ return accept(fixtureFor(), 'demo'); });
  var cid = Number(params.get('c')), key = params.get('k');
  if (!cid || !key) return Promise.reject({kind:'link'});
  return fetchLive(cid, key).then(function(p){ return accept(p, 'live'); })
    .catch(function(e){ if (e && (e.kind === 'auth' || e.kind === 'state')) throw e; throw {kind:'network', err:e}; });
}

/* optional extras (videos, mockups, notes). Loaded alongside the form; the page works without them */
function loadExtras(){
  if (!window.ExtInfo) return Promise.resolve(null);
  if (DATA_SOURCE === 'local') return Promise.resolve(window.ExtInfo.store(demoExt()));
  return window.ExtInfo.load({url:SUPABASE_URL, key:SUPABASE_KEY, clientId:Number(params.get('c')), authKey:params.get('k')});
}

/* ══════════ CONTRACT (the only shape the renderer reads) ══════════ */
var C, SVCID = {};
var XI = null;   // "more information" items (assets/js/ext-info.js)
/* higher plan offered by a strategy: ONE_QUARTER uplift (reverts) or ONGOING change; null when there is none.
   The server decides validity and bonus eligibility. */
var ONGOING_NOTICE = 'This is an ongoing plan, not a temporary one-quarter uplift. Standard contract downgrade conditions apply.';
function toUplift(u){
  if (!u) return null;
  var ongoing = u.term === 'ONGOING';
  if (!ongoing && !u.reverts_to) return null;
  var b = u.upgrade_bonus || {};
  return {
    ongoing:ongoing,
    plan:{ id:u.plan_id, code:u.plan_code, name:u.plan_name, perMonth:u.credits_per_month, quarterCap:u.quarter_cap, costGBP:u.monthly_cost_gbp,
           current:false, upBonus:b.eligible?Number(b.credits||0):0, oneQuarter:!ongoing, ongoing:ongoing },
    deltaCredits:Number(u.delta_credits), deltaCost:Number(u.delta_cost),
    revert:ongoing ? null : { code:u.reverts_to.plan_code, name:u.reverts_to.plan_name, current:true, costGBP:u.reverts_to.monthly_cost_gbp, onDate:u.reverts_to.on_date } };
}
function toContract(p, meta){
  var q = p.quarter;
  var plans = p.plan_options.map(function(o){ return {
    id:o.plan_id, code:o.plan_code, name:o.plan_name, perMonth:o.credits_per_month, quarterCap:o.quarter_cap,
    costGBP:o.monthly_cost_gbp, current:!!o.is_current, upBonus:o.upgrade_bonus_eligible?o.upgrade_bonus_credits:0 }; });
  var done = {};
  (p.prior_completed||[]).forEach(function(d){ done[d.service_id] = {times:d.times_completed, lastMonth:d.last_service_month}; });
  var cr = p.credits || {};
  var catalogue = p.services.map(function(s){ return {
    id:s.service_id, name:s.name, desc:s.description, credits:s.credits, gbp:s.price_gbp,
    req:s.requires_service_id, depType:s.dependency_type, renewDays:s.dependency_renewal_days }; });
  var proposals = (p.proposals||[]).map(function(x){ return {
    key:'p:'+x.proposal_id, pid:x.proposal_id, serviceId:x.service_id, name:x.name, desc:x.description,
    credits:x.credits, gbp:x.price_gbp, bonus:x.bonus_credits||0, skipDep:!!x.skip_dependency_check }; });
  var usingProposals = proposals.length > 0;
  var options = usingProposals ? proposals : catalogue.map(function(s){ return {
    key:'s:'+s.id, pid:null, serviceId:s.id, name:s.name, desc:s.desc, credits:s.credits, gbp:s.gbp, bonus:0, skipDep:false }; });
  var byKey = {};
  options.forEach(function(o){ byKey[o.key]=o; });
  function itemOpt(i){ return {key:'si:'+i.item_id, pid:null, itemId:i.item_id, serviceId:i.service_id, name:i.name, desc:i.description,
    credits:Number(i.credits), gbp:i.price_gbp, bonus:Number(i.bonus_credits||0), skipDep:!!i.skip_dependency_check}; }
  var strategies = (p.strategies||[]).map(function(st){ return {
    id:st.strategy_id, ref:st.ref||st.name, name:st.name, desc:st.description, outcome:st.outcome, focus:st.focus, notFocus:st.not_focus, recommended:!!st.recommended,
    uplift:toUplift(st.uplift),
    notice:st.plan_notice || (st.uplift && st.uplift.term==='ONGOING' ? ONGOING_NOTICE : ''),
    items:(st.items||[]).map(function(i){
      var mi = -1; if (i.month_key) q.months.forEach(function(m,ix){ if (m.key===i.month_key) mi=ix; });
      return {opt:itemOpt(i), month:mi>=0?mi:null}; }),
    /* proposed future work linked to this strategy on THIS form; information only, never part of the selection */
    future:(st.future||[]).map(function(f){ return {
      step:f.step, name:f.name, desc:f.description, outcome:f.outcome, credits:Number(f.credits||0),
      plan:f.plan ? {code:f.plan.plan_code, name:f.plan.plan_name, quarterCap:f.plan.quarter_cap, current:!!f.plan.is_standard} : null,
      items:(f.items||[]).map(itemOpt) }; }) }; })
    .filter(function(st){ return st.items.length>0; });
  var w = p.work_summary, form = p.form || {};
  return {
    origin:meta.origin, generatedAt:p.generated_at,
    clientId:p.client.client_id, clientName:p.client.client_name, lastConfirmed:p.last_confirmed,
    qofId:form.qof_id, allowPick:!!form.allow_service_pick, introNote:form.intro_note||'', pricedOn:form.priced_on||null,
    quarter:{ id:q.quarter_id, label:q.label, qName:q.q_name, year:q.year, periodStart:q.period_start, deadline:q.deadline_date, months:q.months },
    perMonth:p.plan.credits_per_month,
    plans:plans,
    credits:{ allowance:Number(cr.allowance_credits||0), bonus:Number(cr.bonus_credits||0), refund:Number(cr.refund_credits||0),
              adjustment:Number(cr.adjustment_credits||0), committed:Number(cr.spent_credits||0)+Number(cr.reserved_credits||0),
              borrowed:Number(cr.borrowed_credits||0),   // part of committed: taken by last quarter's revision work
              available:Number(cr.available_credits||0), projected:!!cr.allowance_projected },
    bonuses:(p.bonuses||[]).map(function(b){ return {type:b.type, credits:Number(b.credits)}; }),
    catalogue:catalogue, options:options, byKey:byKey, usingProposals:usingProposals, strategies:strategies,
    work: (w && w.orders && w.orders.length) ? { quarterId:w.quarter_id, q:w.q, year:w.year, label:w.label, creditsUsed:w.credits_used, orders:w.orders, reportsKey:w.reports_key } : null,
    done:done
  };
}

/* ══════════ STATE & HELPERS ══════════ */
var rows = [];            // manual picker rows: [{rid, key|null, month(index)|null}]
var ridCounter = 0;
var stratId = null;       // chosen strategy (hides the manual picker; manual rows are kept in case it is removed)
var planId = null;        // plan being explored (when no uplift strategy is chosen)
var upliftOff = false;    // uplift strategy chosen, but comparing it on the current plan

function $(id){ return document.getElementById(id); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function fmtGBP(n){ return '£'+Number(n).toLocaleString('en-GB'); }
function plus(n){ return (n>0?'+':'')+n; }
function curPlan(){ return C.plans.filter(function(p){return p.current;})[0] || C.plans[0]; }
function uplift(){ var st=strategy(); return st ? st.uplift : null; }
/* an uplift strategy decides the plan view (uplift, or the current plan to compare); planId is left alone so the normal toggle returns afterwards */
function explorePlan(){
  var u=uplift();
  if (u) return upliftOff ? curPlan() : u.plan;
  if (strategy()) return curPlan();
  return C.plans.filter(function(p){return p.id===planId;})[0] || curPlan();
}
/* clients forget plan names, so lead with the number: P2_MOMENTUM -> "Plan 2: Momentum". Codes without a number show the name only. */
function planShort(p){ var m=/^P(\d+)_/.exec(p.code||''); return m ? 'Plan '+m[1]+': '+p.name : p.name; }
function planTitle(p){ return planShort(p)+(p.current?' (Standard plan)':' (Upgraded plan)'); }
function chipHtml(cls, text){ return R.chip(cls, text).outerHTML; }
function planChip(p){ return chipHtml('pl', planTitle(p)+' · 🪙 '+p.quarterCap+' credits/quarter'); }
function longDate(iso){ return R ? R.fmtDate(iso) : iso; }
function monthsText(){ return nMonths()>1 ? monthShort(0)+'–'+monthShort(nMonths()-1) : monthShort(0); }
function extraCost(n){ return n>0 ? '+'+fmtGBP(n)+' for the quarter' : 'no extra cost for the quarter'; }
function keyLabel(k){ var y=k.slice(2,4), m=Number(k.slice(5,7)); return MON[m-1]+' '+y; }
function nMonths(){ return C.quarter.months.length; }
function monthShort(i){ return C.quarter.months[i].label.split(' ')[0]; }
function svcName(id){ return SVCID[id] ? SVCID[id].name : ('service '+id); }
function strategy(){ for (var i=0;i<C.strategies.length;i++) if (C.strategies[i].id===stratId) return C.strategies[i]; return null; }

function monthLabel(qi, mi){
  if (qi===0) return C.quarter.months[mi].label;
  var first = C.quarter.months[0].key, y=Number(first.slice(0,4)), m=Number(first.slice(5,7))-1 + qi*nMonths() + mi;
  var d = new Date(Date.UTC(y, m, 1));
  return MON[d.getUTCMonth()]+' '+String(d.getUTCFullYear()).slice(2);
}
function quarterRangeLabel(qi){
  if (qi===0) return C.quarter.label;
  return monthLabel(qi,0).split(' ')[0]+'–'+monthLabel(qi,nMonths()-1);
}

/* the current selection, whichever way it was made: [{opt, month|null, ord, rid?}] */
function selection(){
  var st = strategy();
  if (st) return st.items.map(function(i,ix){ return {opt:i.opt, month:i.month, ord:ix}; });
  var out = [];
  if (!C.allowPick) return out;
  rows.forEach(function(r,ix){ if (r.key && C.byKey[r.key]) out.push({opt:C.byKey[r.key], month:r.month, ord:ix, rid:r.rid}); });
  return out;
}

/* ── dependencies (catalogue rules; a proposal can opt out with skip_dependency_check) ── */
function histOk(s){                          // prerequisite already completed (and not expired)?
  var d = C.done[s.req]; if (!d) return false;
  if (s.depType!=='RECURRING' || !s.renewDays) return true;
  var y=Number(d.lastMonth.slice(0,4)), m=Number(d.lastMonth.slice(5,7));
  return Date.UTC(y, m, 0) + s.renewDays*86400000 >= Date.parse(C.quarter.periodStart);
}
function needs(opt){ var s=SVCID[opt.serviceId]; return (s && s.req && !opt.skipDep) ? s : null; }
function prereqState(opt, sel){
  var s=needs(opt); if (!s) return {ok:true, via:'none'};
  if (histOk(s)) return {ok:true, via:'history'};
  for (var i=0;i<sel.length;i++) if (sel[i].opt.serviceId===s.req) return {ok:true, via:'selection'};
  return {ok:false};
}
function monthRange(entry, sel){
  var lo=0, hi=nMonths()-1, s=needs(entry.opt);
  if (s && !histOk(s)) sel.forEach(function(o){ if (o.opt.serviceId===s.req && o.month!=null) lo=Math.max(lo,o.month); });
  sel.forEach(function(o){ var os=needs(o.opt); if (os && os.req===entry.opt.serviceId && !histOk(os) && o.month!=null) hi=Math.min(hi,o.month); });
  return lo<=hi ? [lo,hi] : [0,nMonths()-1];
}
function removeRow(rid){
  var removed=[];
  rows = rows.filter(function(r){ return r.rid!==rid; });
  var changed=true;
  while (changed){
    changed=false;
    var sel=selection();
    for (var i=0;i<rows.length;i++){
      var r=rows[i]; if (!r.key) continue;
      var o=C.byKey[r.key];
      if (o && !prereqState(o, sel).ok){ removed.push(o.name); r.key=null; r.month=null; changed=true; break; }
    }
  }
  if (!rows.length) rows.push({rid:++ridCounter, key:null, month:null});
  return removed;
}

/* ══════════ ATOMIC PACKER ══════════
   Services are funded in the order shown. A service funds wholly within one quarter or moves whole to the next;
   unused credits do not roll over. Quarter 1 capacity = the server's available credits, adjusted for the plan being explored.
   A service-specific bonus raises the capacity of the quarter that service sits in.
   A one-quarter uplift (plan.oneQuarter) raises quarter 1 only; every later quarter is packed on the current (revert) plan. */
function capBase(plan){
  return C.credits.available + (plan.quarterCap - curPlan().quarterCap) + (plan.current ? 0 : plan.upBonus);
}
function pack(its, plan){
  function newQ(i){ return {idx:i, used:0, bonus:0, items:[], cap:(i===0?capBase(plan):(plan.oneQuarter?curPlan():plan).quarterCap)}; }
  var qs=[], q=newQ(0);
  its.forEach(function(it){
    var b=it.opt.bonus||0;
    if ((q.items.length>0 || q.idx===0) && q.used+it.opt.credits > q.cap+q.bonus+b){ qs.push(q); q=newQ(q.idx+1); }
    q.items.push(it); q.used+=it.opt.credits; q.bonus+=b;
  });
  qs.push(q);
  return qs;
}
function keysOf(q){ var o={}; q.items.forEach(function(i){o[i.opt.key]=true;}); return o; }

/* ══════════ RENDER ══════════ */
function renderInfo(){
  var ib=$('info-bar'); ib.style.display='';
  var dl='';
  var dd=Date.parse(C.quarter.deadline), today=new Date(); today.setHours(0,0,0,0);
  if (dd && dd>=today.getTime()) dl+='<div class="l3">Selection deadline: '+esc(longDate(C.quarter.deadline))+'</div>';
  if (C.lastConfirmed) dl+='<div class="l3">Last confirmed quarter: '+esc(C.lastConfirmed.q_name)+' ('+esc(C.lastConfirmed.label)+')</div>';
  if (C.pricedOn) dl+='<div class="l3">Credits and prices quoted on '+esc(longDate(C.pricedOn))+', held while this form is open.</div>';
  if (C.introNote) dl+='<p class="intro-note">'+esc(C.introNote)+'</p>';
  ib.innerHTML='<summary><h2>'+esc(C.clientName)+'</h2></summary><div class="box-body"><div class="l2"><span>'+esc(planTitle(curPlan()))+'</span><span class="sep">·</span><span>'+C.perMonth+' credits/month</span><span class="sep">·</span><span>'+esc(C.quarter.qName)+' ('+esc(C.quarter.label)+')</span></div>'+dl+'</div>';

  var sb=$('status-bar');
  if (C.origin==='live'){ sb.className='status live'; sb.textContent='● Up to date as of '+new Date(C.generatedAt).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'}); }
  else { sb.className='status demo'; sb.textContent='Demo data (fictional client) — not a live account.'; }
  var has=C.strategies.length>0;
  var pn=$('proto-note'); pn.style.display='';
  pn.innerHTML='<strong>How to confirm:</strong> '+(gated()
    ? 'Pick an option in Pt.1, then Pt.2 will show and you can confirm your choices.'
    : has ? 'view the options in Pt.1, select your best fit in Pt.2, then create your order and send it to us in your client portal or on WhatsApp.'
    : 'nothing is sent automatically from this page. Create your order in Pt.2, copy it and send it to us in your client portal or on WhatsApp.');
  var intro=['This form shows your quarter strategies for comparison.'];
  if (C.work) intro.push('You can also view a summary of your last quarter’s work.');
  if (C.strategies.some(function(s){return s.recommended;})) intro.push('Our recommended strategy is marked with a star ⭐.');
  if (C.strategies.some(function(s){return s.future.length>0;})) intro.push('We’ve also shown how the work in some strategies could progress in future, so you can see the longer-term picture.');
  $('header-desc').textContent = has ? intro.join(' ')
                  : C.allowPick ? 'Choose the services you’d like this quarter and see how your credits are used.' : 'Your quarter options will appear here.';
  $('p1-title').textContent = has ? 'Part 1: Your quarter strategies' : C.allowPick ? 'Part 1: Choose your services' : 'Part 1: No options available yet';
  var sub = has ? 'Select a strategy for more options'+(C.allowPick?', or choose services one at a time.':':')
          : !C.allowPick ? 'There’s nothing to choose just yet — we’ll be in touch.'
          : C.usingProposals ? 'These are your service options for this quarter.' : 'Choose from all of our available services.';
  if (C.allowPick) sub+=' Some services need an earlier one first — we’ll show you when that’s the case. Choosing a month is optional.';
  $('p1-sub').textContent=sub;
  $('part2-empty').textContent = !C.allowPick ? 'Select a strategy to see your credits.'
          : has ? 'Select a strategy, or choose at least one service, to see your credits.' : 'Choose at least one service above to see your credits.';
  $('part2').style.display = (!has && !C.allowPick) ? 'none' : '';
}

/* ── "more information" buttons beside service titles: {head: beside the title, row: under it} ── */
function xiService(serviceId, quarterId, name){
  if (!XI) return {head:'', row:''};
  var b = window.ExtInfo.serviceButtons(XI.forService(serviceId, quarterId), name);
  return {head:b.head ? b.head.outerHTML : '', row:b.row ? b.row.outerHTML : ''};
}

/* ── previous quarter work summary (collapsed) ── */
function reportsUrl(w){
  var q=new URLSearchParams();
  q.set('c', C.clientId); q.set('k', w.reportsKey); q.set('y', w.year); q.set('from', 'qof');
  return '../reports/index.html?'+q.toString()+'#q-'+w.quarterId;
}
/* " (SID 28)" after a service title; the no-break space keeps the number with its label */
function sidTag(id){ return id==null || id==='' ? '' : ' (SID\u00a0'+esc(id)+')'; }

function renderWork(){
  var box=$('work-box'), w=C.work;
  if (!w){ box.style.display='none'; box.innerHTML=''; return; }
  var total=Number(w.creditsUsed); if (!isFinite(total) || w.creditsUsed===null) total=w.orders.reduce(function(a,o){return a+Math.abs(Number(o.credits)||0);},0);
  var rows=w.orders.map(function(o){
    var m=R.month(o.service_month), x=xiService(o.service_id, w.quarterId, o.title);
    return '<div class="work-row"><div class="wr-main"><span class="svc-name">'+esc(R.wrapSlashes(o.title))+sidTag(o.service_id)+'</span>'+x.row+
      '<span class="wr-sub"><span class="stchip '+R.statusClass(o.status)+'">'+esc(R.status(o.status))+'</span>'+(m?'<span>'+esc(m.text)+'</span>':'')+'</span></div>'+
      '<div class="si-side">'+x.head+'<span class="cc">'+Math.abs(Number(o.credits)||0)+' cr</span></div></div>';
  }).join('');
  var label='View full '+esc(w.q)+' reports →';
  var link = C.origin==='demo' ? '<button type="button" class="btn secondary" id="work-link" disabled>'+label+'</button><div class="svc-hint">The reports button works on a live client link.</div>'
           : w.reportsKey ? '<a class="btn secondary" id="work-link" rel="noreferrer" href="'+esc(reportsUrl(w))+'">'+label+'</a>' : '';
  /* "to date" only while something in the list is not yet marked Completed */
  var done=w.orders.filter(function(o){ return o.status==='Completed'; }).length;
  var toDate=done<w.orders.length ? '<p class="work-todate">Work shown to date: '+done+' of '+w.orders.length+' item'+(w.orders.length!==1?'s':'')+' completed.</p>' : '';
  box.style.display='';
  box.innerHTML='<details class="box box-work" id="work-fold"><summary><h2>'+esc(w.q)+' Summary</h2>'+
    '<span class="fold-meta">'+esc(w.label)+' · '+w.orders.length+' item'+(w.orders.length!==1?'s':'')+' · '+total.toLocaleString('en-GB')+' credits</span></summary>'+
    '<div class="box-body">'+toDate+'<div class="work-list">'+rows+'</div>'+link+'</div></details>';
  /* the reports open in the same frame; remember this form so they can offer a way back */
  var go=$('work-link');
  if (go && go.tagName==='A') go.addEventListener('click', function(){
    try{ sessionStorage.setItem('df.qofReturn', location.href); }
    catch(e){ go.target='_blank'; }   /* the way back cannot be saved: open a new tab, as before */
  });
  if (XI) window.ExtInfo.decorateQuarter($('work-fold'), XI.forQuarter(w.quarterId), w.q+' '+w.year+' ('+w.label+')', box.querySelector('.box-body'));
}

/* ── strategies ── */
/* one card set per place; all are built once and kept in step by updateCards() */
var CARD_SETS=['cards-top','cards-p2','cards-bottom'];
/* the plan tied to a strategy, shown at the foot of the main cards */
function cardPlanHtml(s){
  var u=s.uplift, p=u ? u.plan : curPlan();
  var kind=u ? '<span class="sp-kind up">⬆ Upgrade</span>' : '<span class="sp-kind">Standard plan</span>';
  return '<div class="s-plan" data-pick="'+s.id+'">'+kind+'<span class="sp-name">'+esc(planShort(p))+'</span>'+
    (p.costGBP!=null?'<span class="sp-cost">'+fmtGBP(p.costGBP)+'/month</span>':'')+
    (u && !u.ongoing?'<span class="sp-term">This quarter only</span>':'')+'</div>';
}
function buildCards(){
  CARD_SETS.forEach(function(id){
    var box=$(id), p2=id==='cards-p2', slim=id==='cards-bottom';
    box.style.setProperty('--n', Math.min(Math.max(C.strategies.length,1),3));
    box.innerHTML=C.strategies.map(function(s,i){
      return '<div class="s-card c'+(i%3)+'" data-card="'+s.id+'"><button type="button" class="s-pick" data-pick="'+s.id+'" aria-pressed="false">'+
        '<span class="s-ref">'+(s.recommended?'⭐ ':'')+esc(s.ref)+'</span>'+
        (!slim && s.name && s.name!==s.ref?'<span class="s-name">'+esc(s.name)+'</span>':'')+
        (!slim && s.recommended?'<span class="s-rec">Recommended</span>':'')+
        (p2?'<span class="s-sel">✓ Selected</span>':'')+'</button>'+
        (p2?'<button type="button" class="s-view" data-view="'+s.id+'" aria-label="View details of '+esc(s.ref)+'">View details</button>':'')+
        (slim?'':cardPlanHtml(s))+'</div>';
    }).join('');
    if (!C.strategies.length) box.hidden=true;
  });
}
function updateCards(){
  var st=strategy();
  Array.prototype.forEach.call(document.querySelectorAll('.s-card'), function(c){
    var on=Number(c.getAttribute('data-card'))===stratId;
    c.classList.toggle('on', on);
    c.querySelector('.s-pick').setAttribute('aria-pressed', on?'true':'false');
  });
  $('p1-end').hidden=!st;
  $('p2-title').textContent = st ? 'Part 2: Confirm '+st.ref : 'Part 2: Your credits';
  Array.prototype.forEach.call(document.querySelectorAll('.go-p2'), function(b){ b.textContent=st?'Confirm '+st.ref+' in Pt.2':''; });
  $('review-btn').hidden=!C.strategies.length;
}
function itemHtml(opt, side, warn, quarterId){
  var x=xiService(opt.serviceId, quarterId, opt.name);
  return '<div class="strat-item"><div class="si-main"><span class="svc-name">'+esc(opt.name)+(quarterId!=null?sidTag(opt.serviceId):'')+'</span>'+x.row+
    '<span class="svc-desc">'+esc(opt.desc||'')+'</span>'+(warn||'')+'</div>'+
    '<div class="si-side">'+x.head+'<span class="cc">'+opt.credits+' cr</span>'+(side||'')+
    (opt.bonus?'<span class="tag tag-now">🎁 +'+opt.bonus+' bonus</span>':'')+'</div></div>';
}
function whyHtml(t){ return t ? '<div class="why"><span class="why-label">Why this</span><p>'+esc(t)+'</p></div>' : ''; }
function prioHtml(st){
  function card(cls, label, text){ return text ? '<div class="prio-card '+cls+'"><span class="prio-label">'+label+'</span><span>'+esc(text)+'</span></div>' : ''; }
  var h=card('high','High priority',st.focus)+card('low','Lower priority',st.notFocus);
  return h ? '<div class="prio">'+h+'</div>' : '';
}
function renderStrat(){
  var box=$('strat-box');
  if (!C.strategies.length){ box.style.display='none'; return; }
  box.style.display='';
  $('strat-remove').hidden = !(stratId && C.allowPick);
  var st=strategy(), d=$('strat-detail');
  if (!st){ d.innerHTML=''; return; }
  var sel=selection(), credits=0, bonus=0, blocked=false;
  var list=st.items.map(function(i){
    credits+=i.opt.credits; bonus+=i.opt.bonus;
    var ps=prereqState(i.opt, sel), warn=ps.ok?'':'<div class="svc-hint warn">Needs <strong>'+esc(svcName(needs(i.opt).req))+'</strong> first.</div>';
    if (!ps.ok) blocked=true;
    return itemHtml(i.opt, i.month!=null?'<span class="si-month">Start: '+esc(monthShort(i.month))+'</span>':'', warn, C.quarter.id);
  }).join('');
  /* keep the future block as the client left it when the same strategy is redrawn */
  var open={}; Array.prototype.forEach.call(d.querySelectorAll('details[data-fold]'), function(x){ open[x.getAttribute('data-fold')]=x.open; });
  d.innerHTML='<div class="strat-card c'+(C.strategies.indexOf(st)%3)+'"><div class="strat-head"><span class="strat-ref">'+esc(st.ref)+'</span><span class="strat-name">'+esc(st.name)+'</span>'+(st.recommended?'<span class="tag tag-rec">⭐ Recommended</span>':'')+(st.uplift?'<span class="tag tag-up">'+(st.uplift.ongoing?'Ongoing upgrade':'One-quarter uplift')+'</span>':'')+'</div>'+
    (st.desc?'<p class="strat-desc">'+esc(st.desc)+'</p>':'')+
    whyHtml(st.outcome)+
    prioHtml(st)+
    '<details class="fold inner" id="services-block" data-fold="s'+st.id+'"><summary><span class="fold-title">Strategy Services</span>'+
    (blocked?'<span class="fold-meta warn">⚠ A service here needs an earlier one first</span>':'')+'</summary><div class="fold-body"><div class="strat-items">'+list+'</div></div></details>'+
    '<div class="strat-total"><span>Strategy total</span><span class="cc">'+credits+' cr'+(bonus?' · includes 🎁 +'+bonus+' bonus credits':'')+'</span></div></div>'+
    planCard(st)+futureHtml(st);
  Array.prototype.forEach.call(d.querySelectorAll('details[data-fold]'), function(x){ var k=x.getAttribute('data-fold'); if (k in open) x.open=open[k]; });
}
/* the plan that goes with a strategy: ongoing change, one-quarter uplift, or the client's standard plan */
function planCard(st){
  var u=st.uplift;
  if (u) return u.ongoing ? ongoingCard(u, st.notice) : upliftCard(u, st.notice);
  var base=curPlan();
  return '<div class="uplift-card plain"><div class="up-head">Your plan for '+esc(C.quarter.qName)+' ('+esc(C.quarter.label)+')</div>'+
    '<div class="up-flow">'+planChip(base)+'</div><ul><li><strong>'+fmtGBP(base.costGBP)+' / month</strong>, no plan change</li></ul>'+noticeHtml(st.notice)+'</div>';
}
function noticeHtml(t){ return t ? '<p class="plan-notice">'+esc(t)+'</p>' : ''; }
function ongoingCard(u, notice){
  var base=curPlan(), p=u.plan;
  return '<div class="uplift-card ongoing"><div class="up-head">Ongoing upgrade from '+esc(longDate(C.quarter.periodStart))+'</div>'+
    '<div class="up-flow">'+planChip(p)+'</div><ul>'+
    '<li><strong>'+p.quarterCap+' plan credits every quarter</strong> ('+plus(u.deltaCredits)+' compared with '+esc(planShort(base))+')</li>'+
    '<li><strong>'+fmtGBP(p.costGBP)+' / month</strong>, ongoing ('+esc(planShort(base))+' is '+fmtGBP(base.costGBP)+' / month)</li>'+
    (p.upBonus>0?'<li>🎁 Plus a one-time <strong>'+p.upBonus+' credit</strong> upgrade bonus</li>':'')+
    '</ul>'+noticeHtml(notice)+'</div>';
}
function upliftCard(u, notice){
  var base=curPlan(), p=u.plan;
  return '<div class="uplift-card"><div class="up-head">One-quarter uplift for '+esc(C.quarter.qName)+' ('+esc(C.quarter.label)+')</div>'+
    '<div class="up-flow">'+planChip(base)+'<span aria-label="to">→</span>'+planChip(p)+'</div><ul>'+
    '<li><strong>+'+u.deltaCredits+' plan credits</strong>, this quarter only</li>'+
    '<li><strong>'+fmtGBP(p.costGBP)+' / month</strong> for '+esc(monthsText())+' instead of '+fmtGBP(base.costGBP)+' (<strong>'+extraCost(u.deltaCost)+'</strong>)</li>'+
    (p.upBonus>0?'<li>🎁 Plus a one-time <strong>'+p.upBonus+' credit</strong> upgrade bonus</li>':'')+
    '<li>Returns to <strong>'+esc(planShort(u.revert))+'</strong> ('+fmtGBP(u.revert.costGBP)+' / month) from <strong>'+esc(longDate(u.revert.onDate))+'</strong>. No ongoing change.</li>'+
    '</ul>'+noticeHtml(notice)+'</div>';
}

/* ── future work aligned with the chosen strategy (information only) ── */
var FUTURE_NOTE = 'Proposed future work. Not confirmed until you formally choose it at a future quarter review, or authorise it.';
function futureHtml(st){
  if (!st.future.length) return '';
  var steps=st.future.map(function(f,i){
    var when=(i===0?'Next quarter':'Following quarter')+' (potentially)';
    return '<details class="future-step" data-fold="f'+st.id+'-'+i+'"'+(i===0?' open':'')+'><summary><span class="fs-when">'+when+'</span>'+
      '<span class="fs-name">'+esc(f.name)+'</span><span class="cc">'+f.credits+' cr</span></summary><div class="fs-body">'+
      (f.desc?'<p class="strat-desc">'+esc(f.desc)+'</p>':'')+whyHtml(f.outcome)+
      '<div class="strat-items">'+f.items.map(function(o){ return itemHtml(o,''); }).join('')+'</div>'+
      '<div class="fs-plan"><span>Plan needed</span>'+(f.plan?planChip(f.plan):'<strong>To be agreed</strong>')+'</div></div></details>';
  }).join('');
  return '<details class="fold inner future" id="future-block" data-fold="f'+st.id+'"><summary><span class="fold-title">Future work aligned with this strategy</span>'+
    '<span class="fold-meta">Optional to view · not part of your selection</span></summary><div class="fold-body"><p class="future-note">'+esc(FUTURE_NOTE)+'</p>'+steps+'</div></details>';
}

/* ── service information (read only: never changes the selection) ── */
/* picking off: only the services in this quarter's strategies (each title once); picking on: everything on offer */
function infoOptions(){
  if (C.allowPick || !C.strategies.length) return C.options;
  var seen={}, out=[];
  C.strategies.forEach(function(st){ st.items.forEach(function(i){
    var k=i.opt.serviceId+'|'+i.opt.name;
    if (!seen[k]){ seen[k]=true; out.push(i.opt); }
  }); });
  return out;
}
function infoTitle(o){ return o.name+' (SID '+o.serviceId+')'; }
function renderInfoPick(){
  var box=$('info-box'), list=infoOptions();
  if (!list.length){ box.style.display='none'; return; }
  box.style.display='';
  $('info-select').innerHTML='<option value="">— Select a service to read about —</option>'+list.map(function(o){ return '<option value="'+esc(o.key)+'">'+esc(infoTitle(o))+'</option>'; }).join('');
}
function showServiceInfo(key){
  var o=infoOptions().filter(function(x){ return x.key===key; })[0], d=$('info-detail');
  if (!o){ d.innerHTML=''; return; }
  var s=needs(o), x=xiService(o.serviceId, C.quarter.id, o.name);
  d.innerHTML='<div class="info-card"><div class="xi-titlerow"><h4>'+esc(infoTitle(o))+'</h4>'+x.head+'</div>'+x.row+(o.desc?'<p>'+esc(o.desc)+'</p>':'')+
    (s&&!histOk(s)?'<div class="svc-hint">Needs <strong>'+esc(svcName(s.req))+'</strong> first.</div>':'')+
    '<div class="info-pills">'+R.creditsChip(o.credits).outerHTML+(o.bonus?chipHtml('bn','🎁 '+o.bonus+' bonus credits (one time)'):'')+'</div></div>';
}

/* ── manual picker rows ── */
function rowHtml(r, sel){
  var chosenElsewhere={};
  rows.forEach(function(o){ if (o.rid!==r.rid && o.key) chosenElsewhere[o.key]=true; });
  var cur = r.key ? C.byKey[r.key] : null;
  var opts='<option value="">— Choose a service —</option>'+C.options.map(function(o){
    var elsewhere=!!chosenElsewhere[o.key], ps=prereqState(o, sel), locked=!ps.ok && o.key!==r.key;
    var label=o.name+' — '+o.credits+' cr'+(o.bonus?' (🎁 +'+o.bonus+' bonus)':'')+(elsewhere?' (already added)':'')+(locked?' (needs '+svcName(needs(o).req)+' first)':'');
    return '<option value="'+esc(o.key)+'"'+(o.key===r.key?' selected':'')+((elsewhere||locked)?' disabled':'')+'>'+esc(label)+'</option>';
  }).join('');
  var mopts='<option value="">Any month</option>', rng=cur?monthRange({opt:cur}, sel):[0,nMonths()-1];
  C.quarter.months.forEach(function(m,i){ mopts+='<option value="'+i+'"'+(r.month===i?' selected':'')+((i<rng[0]||i>rng[1])?' disabled':'')+'>'+esc(m.label.split(' ')[0])+'</option>'; });
  var info='';
  if (cur){
    var ps=prereqState(cur, sel), d=C.done[cur.serviceId];
    var more=XI ? window.ExtInfo.row(XI.forService(cur.serviceId, C.quarter.id), cur.name) : null;
    info+=(more?more.outerHTML:'')+'<div class="svc-desc">'+esc(cur.desc||'')+'</div>';
    if (ps.via==='selection') info+='<div class="svc-hint">Follows <strong>'+esc(svcName(needs(cur).req))+'</strong>.</div>';
    if (ps.via==='history') info+='<div class="svc-hint ok">Prerequisite ('+esc(svcName(needs(cur).req))+') already completed.</div>';
    if (cur.bonus) info+='<div class="svc-hint ok">🎁 Ordering this adds <strong>+'+cur.bonus+' bonus credits</strong> to this quarter.</div>';
    if (d) info+='<div class="svc-hint">You’ve had this before (last '+esc(keyLabel(d.lastMonth))+(d.times>1?', ×'+d.times:'')+').</div>';
  }
  var showRemove = !!r.key || rows.length>1;
  return '<div class="svc-pick'+(cur?' on':'')+'" data-rid="'+r.rid+'"><div class="pick-grid">'+
    '<label class="pick-field"><span class="pick-label">Select service</span><select class="pick-select svc-select" data-rid="'+r.rid+'">'+opts+'</select></label>'+
    '<label class="pick-field pick-month"><span class="pick-label">Select month <span class="opt">(optional)</span></span><select class="pick-select month-pick" data-rid="'+r.rid+'"'+(cur?'':' disabled')+'>'+mopts+'</select></label>'+
    (showRemove?'<button type="button" class="link-btn remove-svc" data-rid="'+r.rid+'">❌ Remove service</button>':'')+
    '</div>'+(info?'<div class="pick-info">'+info+'</div>':'')+'</div>';
}
function renderRows(){
  var show = C.allowPick && !stratId;
  $('svc-box').style.display = show ? '' : 'none';
  if (!show) return;
  var sel=selection();
  $('svc-rows').innerHTML = rows.map(function(r){ return rowHtml(r, sel); }).join('');
}

/* ── part 2: credits + plan view ── */
function renderPart2(){
  var sel=selection(), has=sel.length>0;
  $('part2-empty').style.display = has?'none':'';
  $('part2-body').style.display = has?'':'none';
  if (!has){ shownFor=undefined; return; }

  var plan=explorePlan(), cur=curPlan(), packed=pack(sel, plan), q1=packed[0];
  var allowance = C.credits.allowance + (plan.quarterCap - cur.quarterCap);
  var cc;
  if (plan.oneQuarter){
    cc='<div class="credit-row"><span>This quarter’s '+esc(planShort(cur))+' credits'+(C.credits.projected?' (scheduled)':'')+'</span><span class="v">'+C.credits.allowance+' cr</span></div>'+
       '<div class="credit-row uplift"><span> ↳ One-quarter uplift to '+esc(planShort(plan))+'</span><span class="v">'+plus(allowance-C.credits.allowance)+'</span></div>';
  } else cc='<div class="credit-row"><span>This quarter’s plan credits'+(plan.current?'':' on '+esc(planShort(plan)))+(C.credits.projected&&plan.current?' (scheduled)':'')+'</span><span class="v">'+allowance+' cr</span></div>';
  var listed=0;
  C.bonuses.forEach(function(b){ listed+=b.credits; cc+='<div class="credit-row green"><span> ↳ 🎁 '+esc(BONUS_LABEL[b.type]||'Bonus credits')+'</span><span class="v">'+plus(b.credits)+'</span></div>'; });
  if (C.credits.bonus-listed!==0) cc+='<div class="credit-row green"><span> ↳ 🎁 Other bonus credits</span><span class="v">'+plus(C.credits.bonus-listed)+'</span></div>';
  var adj=C.credits.refund+C.credits.adjustment;
  if (adj) cc+='<div class="credit-row muted"><span> ↳ Refunds &amp; adjustments</span><span class="v">'+plus(adj)+'</span></div>';
  var booked=C.credits.committed-C.credits.borrowed;
  if (booked>0) cc+='<div class="credit-row muted"><span> ↳ Already booked this quarter</span><span class="v">−'+booked+'</span></div>';
  if (C.credits.borrowed>0) cc+='<div class="credit-row borrowed"><span> ↳ ➖ Borrowed for last quarter’s revision work</span><span class="v">−'+C.credits.borrowed+'</span></div>';
  if (!plan.current && plan.upBonus>0) cc+='<div class="credit-row green"><span> ↳ 🎁 One-time upgrade bonus</span><span class="v">+'+plan.upBonus+'</span></div>';
  if (q1.bonus>0) cc+='<div class="credit-row green"><span> ↳ 🎁 Service-specific bonus (your choices)</span><span class="v">+'+q1.bonus+'</span></div>';
  var total=q1.cap+q1.bonus;
  cc+='<div class="credit-row"><span>Selected for this quarter</span><span class="v">'+q1.used+' cr</span></div>'+
      '<div class="credit-row total"><span>Credits left this quarter</span><span class="v">'+(total-q1.used)+' cr</span></div>';
  $('credit-counter').innerHTML=cc;

  renderFolds();
  renderReach(sel);
  renderPlanView(packed, plan);
}

/* ── Pt.2 sections ── */
/* plans are compared when the strategy proposes an upgrade, or when services are picked by hand */
function comparing(){ return !strategy() || !!uplift(); }
var shownFor;                                        // folds start closed for each newly chosen strategy
function renderFolds(){
  var key=String(stratId);
  if (key!==shownFor){ ['reach-fold','diff-fold','plan-fold'].forEach(function(id){ $(id).open=false; }); shownFor=key; }
  $('plan-fold').hidden=!comparing();
}

/* the same services in the same order. With an upgrade on offer: where each plan stops this quarter, plus quarters needed.
   Otherwise: simply what the strategy contains (and anything that moves to a later quarter). */
function renderReach(sel){
  var st=strategy(), u=uplift(), box=$('reach'), qn=$('qn'), base=curPlan(), b=pack(sel, base), baseN=b[0].items.length;
  var high=u ? u.plan : null, h=high ? pack(sel, high) : null, highN=h ? h[0].items.length : baseN;
  function marker(cls, plan, count){
    var txt = count===0 ? 'nothing fits this quarter' : count===sel.length ? 'completes all '+count+' this quarter' : 'reaches here this quarter';
    return '<li class="reach-mark '+cls+'">'+esc(planShort(plan))+' '+txt+'</li>';
  }
  $('reach-title').textContent = u ? 'How far each plan reaches' : st ? 'What your strategy contains' : 'What your selection contains';
  /* a quarter always takes services from the top of the list (see pack), so each plan's reach is a simple cut-off */
  var html='';
  if (u && baseN===0) html+=marker('base', base, 0);
  if (u && highN===0) html+=marker('high', high, 0);
  sel.forEach(function(it,i){
    var zone = i<baseN ? 'in-base' : i<highN ? 'in-high' : 'beyond';
    if (!u && i===baseN) html+='<li class="reach-mark later">The services below move to a later quarter</li>';
    html+='<li class="reach-row '+zone+'"><span class="rn">'+(i+1)+'</span><span class="rname">'+esc(it.opt.name)+'</span><span class="cc">'+it.opt.credits+' cr</span></li>';
    if (u && i+1===baseN) html+=marker('base', base, baseN);
    if (u && i+1===highN) html+=marker('high', high, highN);
  });
  box.innerHTML=(u?'<div class="fb-cap">The same services in the same order, showing where each plan gets to this quarter.</div>':'')+'<ol class="reach-list">'+html+'</ol>';
  qn.hidden=!u;
  if (!u){ qn.innerHTML=''; return; }
  var max=Math.max(b.length, h.length);
  function bar(cls, plan, q){
    return '<div class="qn-row '+cls+'"><span class="qn-label">'+esc(planShort(plan))+'</span><span class="qn-track"><span class="qn-bar" style="width:'+Math.round(q/max*100)+'%"></span></span><span class="qn-val">'+q+' quarter'+(q!==1?'s':'')+'</span></div>';
  }
  qn.innerHTML='<div class="qn-title">Quarters needed</div>'+bar('base', base, b.length)+bar('high', high, h.length);
}

function renderPlanView(packed, plan){
  var u=uplift(), onUp=!!plan.oneQuarter, onOn=!!plan.ongoing, tabs=C.plans, base=curPlan();
  if (u){   // the uplift plan may sit above the two tiers normally offered
    tabs = C.plans.map(function(p){ return p.id===u.plan.id ? u.plan : p; });
    if (tabs.indexOf(u.plan)<0) tabs.push(u.plan);
  }
  $('plan-tabs').innerHTML = tabs.map(function(p){
    var locked = !!u && !p.current && p.id!==u.plan.id;
    return '<button type="button" class="plan-tab'+(p.id===plan.id?' active':'')+(p.oneQuarter||p.ongoing?' up':'')+'" data-plan="'+p.id+'"'+(locked?' disabled':'')+'>'+esc(planShort(p))+
      '<small>'+p.perMonth+' cr/mo'+(p.current?' · standard plan':' · '+fmtGBP(p.costGBP)+'/mo')+(p.oneQuarter?' · this quarter only':'')+(p.ongoing?' · ongoing':'')+'</small></button>';
  }).join('');
  var cap=$('def-caption');
  var back=function(id, label){ return '<a data-plan="'+id+'">'+esc(label)+'</a>'; };
  var pn=esc(planShort(plan)), bn=planShort(base);
  if (onUp){ cap.className='def-caption upl'; cap.innerHTML='THIS QUARTER — with a one-quarter uplift to '+pn+' (to be confirmed)'+back(base.id,'Compare without uplift'); }
  else if (onOn){ cap.className='def-caption upl'; cap.innerHTML='THIS QUARTER — on '+pn+', ongoing from '+esc(longDate(C.quarter.periodStart))+' (to be confirmed)'+back(base.id,'Compare on '+bn); }
  else if (u){ cap.className='def-caption'; cap.innerHTML='THIS QUARTER — on '+pn+', '+(u.ongoing?'for comparison':'without the uplift')+back(u.plan.id, u.ongoing?'Back to '+planShort(u.plan):'Show with uplift'); }
  else if (plan.current){ cap.className='def-caption'; cap.textContent='THIS QUARTER — on '+planShort(plan)+' (standard plan)'; }
  else { cap.className='def-caption upg'; cap.innerHTML='THIS QUARTER — if you move to '+pn+' (to be confirmed)'+back(base.id,'Back to '+bn); }

  var out=$('q-lists'); out.innerHTML='';
  var last=packed.length-1;
  packed.forEach(function(q, qi){
    var total=q.cap+q.bonus;
    var held=(qi<last && total-q.used>0) ? ' · '+(total-q.used)+' held for flex & priority support' : '';
    var items=q.items.map(function(it){
      return '<div class="q-item"><span class="qi-name">'+esc(it.opt.name)+(qi===0?sidTag(it.opt.serviceId):'')+'</span>'+
        '<span class="qi-side">'+(qi===0 && it.month!=null?'<span class="si-month">'+esc(monthShort(it.month))+'</span>':'')+
        (it.opt.bonus?'<span class="tag tag-now">🎁 +'+it.opt.bonus+'</span>':'')+'<span class="cc">'+it.opt.credits+' cr</span></span></div>'; }).join('')
      || '<div class="q-item none">Nothing fits this quarter on this plan yet.</div>';
    var wr=document.createElement('div'); wr.className='quarter'+(qi>0?' later':'');
    wr.innerHTML='<div class="q-head"><span class="q-label">'+(qi===0?'This quarter':'Possible quarter '+(qi+1))+' · '+esc(quarterRangeLabel(qi))+
      (qi===0?'<span class="q-tag auth">Included</span>':'<span class="q-tag ind">Possible</span>')+
      (onUp?'<span class="q-tag upl">'+(qi===0?'Uplift':'Back on '+esc(planShort(u.revert)))+'</span>':'')+'</span>'+
      '<span class="q-meta">'+q.used+' / '+total+' cr'+held+'</span></div><div class="q-items">'+items+'</div>';
    out.appendChild(wr);
  });

  var hn=$('horizon-note');
  if (packed.length>1){
    hn.style.display='';
    hn.innerHTML='<strong>Only this quarter is confirmed.</strong> Anything that doesn’t fit moves, whole, to a later quarter. Later quarters show what’s possible — you choose your services afresh each quarter, so nothing later is locked in.'+
      (onUp?' The uplift covers this quarter only, so later quarters are shown on '+esc(planShort(u.revert))+'.':'')+
      (onOn?' Later quarters are shown on '+esc(planShort(plan))+', as this plan is ongoing.':'');
  } else hn.style.display='none';

  renderDiff(u ? u.plan : plan, base);
}
/* "Plan difference overview": for a strategy it always describes the upgrade on offer, whichever plan tab is open below */
function renderDiff(plan, base){
  var u=uplift(), onUp=!!plan.oneQuarter, onOn=!!plan.ongoing, sel=selection(), packed=pack(sel, plan);
  var up=$('cc-upgrade'), re=$('cc-reassure');
  var basePacked=pack(sel, base);
  up.className='callout upgrade'; re.className='callout reassure';
  if (comparing()) diffCallouts();
  $('diff-fold').hidden = !(up.classList.contains('show') || re.classList.contains('show'));
  function diffCallouts(){
  var P=esc(planShort(plan)), B=esc(planShort(base));
  function names(list){ return list.map(function(g){return esc(g.opt.name);}).join(', '); }
  if (onOn){
    var had=keysOf(basePacked[0]), more=packed[0].items.filter(function(i){return !had[i.opt.key];});
    var ol = more.length ? '<li>This quarter you’d also reach: <strong>'+names(more)+'</strong></li>'
                         : '<li>Everything here also fits this quarter on '+B+'.</li>';
    if (plan.upBonus>0) ol+='<li>🎁 Includes a one-time <strong>'+plan.upBonus+' credit</strong> upgrade bonus.</li>';
    if (basePacked.length>packed.length) ol+='<li>The work completes in '+packed.length+' quarter'+(packed.length!==1?'s':'')+' instead of '+basePacked.length+'.</li>';
    if (strategy().notice) ol+='<li>'+esc(strategy().notice)+'</li>';
    up.className='callout upgrade uplift show';
    up.innerHTML='<div class="head">On '+P+', ongoing</div><div class="big">'+fmtGBP(plan.costGBP)+' / month</div><ul>'+ol+'</ul>';
    re.className='callout reassure show';
    re.innerHTML='<div class="head">'+B+' is completely fine too</div>'+
      (basePacked.length>1 ? 'On '+B+' the same work spreads across '+basePacked.length+' quarters, one confirmed quarter at a time. The choice is yours.'
                           : 'This work also fits this quarter on '+B+'. The choice is yours.');
    return;
  }
  if (onUp){
    var inBase=keysOf(basePacked[0]), extra=packed[0].items.filter(function(i){return !inBase[i.opt.key];});
    var ul = extra.length ? '<li>This quarter you’d also reach: <strong>'+names(extra)+'</strong></li>'
                          : '<li>Everything here already fits this quarter on '+B+', so the uplift isn’t needed for this work.</li>';
    if (basePacked.length>packed.length) ul+='<li>The work completes in '+packed.length+' quarter'+(packed.length!==1?'s':'')+' instead of '+basePacked.length+'.</li>';
    ul+='<li>Back to '+esc(planShort(u.revert))+' from '+esc(longDate(u.revert.onDate))+'.</li>';
    up.className='callout upgrade uplift show';
    up.innerHTML='<div class="head">With the one-quarter uplift to '+P+'</div><div class="big">'+extraCost(u.deltaCost)+'</div><ul>'+ul+'</ul>';
    re.className='callout reassure show';
    re.innerHTML='<div class="head">'+B+' is completely fine too</div>'+
      (basePacked.length>1 ? 'Without the uplift the same work spreads across '+basePacked.length+' quarters, one confirmed quarter at a time. The uplift is optional — it buys speed, never access.'
                           : 'This work also fits this quarter without the uplift.');
    return;
  }
  if (!plan.current){
    var baseKeys=keysOf(basePacked[0]), gained=packed[0].items.filter(function(i){return !baseKeys[i.opt.key];});
    var li='';
    if (gained.length) li+='<li>This quarter you’d also reach: <strong>'+names(gained)+'</strong></li>';
    else li+='<li>Everything you’ve chosen already fits this quarter on '+B+'.</li>';
    if (plan.upBonus>0) li+='<li>🎁 Includes a one-time <strong>'+plan.upBonus+' credit</strong> upgrade bonus.</li>';
    if (basePacked.length>packed.length) li+='<li>The rest completes in '+packed.length+' quarter'+(packed.length!==1?'s':'')+' instead of '+basePacked.length+'.</li>';
    up.className='callout upgrade show';
    up.innerHTML='<div class="head">On '+P+'</div><div class="big">'+fmtGBP(plan.costGBP)+' / month</div><ul>'+li+'</ul>';
  } else up.className='callout upgrade';
  if (plan.current && packed.length>1){
    re.className='callout reassure show';
    re.innerHTML='<div class="head">'+B+' is completely fine</div>The work simply spreads across '+packed.length+' quarters, one confirmed quarter at a time. Upgrading is optional — it buys speed, never access.';
  } else re.className='callout reassure';
  }
}

function renderAll(){ renderStrat(); renderRows(); renderPart2(); updateCards(); }

/* ══════════ SUMMARY (read-only for now — nothing is saved) ══════════ */
function buildSummary(){
  var plan=explorePlan(), sel=selection(), packed=pack(sel, plan), q=packed[0], total=q.cap+q.bonus, st=strategy();
  function line(it){ return ' • '+it.opt.name+' — '+it.opt.credits+' cr'+(it.month!=null?' — preferred start: '+monthShort(it.month):''); }
  var lines=[];
  lines.push(C.clientName+' — '+C.quarter.qName+' ('+C.quarter.label+')');
  var u=uplift(), onUp=!!plan.oneQuarter, onOn=!!plan.ongoing, note=st?st.notice:'';
  var ps=planShort(plan);
  lines.push((/^Plan /.test(ps)?'':'Plan: ')+ps+(onUp?' — one-quarter uplift (to be confirmed)'
    : onOn?' — ongoing from '+longDate(C.quarter.periodStart)+' (to be confirmed)'
    : plan.current?(u?' (standard plan, without the '+(u.ongoing?'upgrade':'uplift')+')':' (standard plan)')
    : ' (to be confirmed)'));
  if (st) lines.push((/^strategy\b/i.test(st.ref)?'':'Strategy: ')+st.ref+(st.name && st.name!==st.ref?' · '+st.name:''));
  if (C.pricedOn) lines.push('Credits and prices quoted on '+longDate(C.pricedOn));
  lines.push('');
  lines.push('THIS QUARTER ('+q.used+' of '+total+' credits'+(q.bonus?', incl. 🎁 '+q.bonus+' service bonus':'')+'):');
  q.items.forEach(function(i){ lines.push(line(i)); });
  if (!q.items.length) lines.push(' (nothing selected for this quarter)');
  if (C.credits.borrowed>0) lines.push('➖ '+C.credits.borrowed+' credits already borrowed for last quarter’s revision work');
  if (u && u.ongoing){
    lines.push('');
    lines.push(onOn?'PLAN CHANGE (ongoing):':'ONGOING PLAN OFFERED WITH THIS STRATEGY (not selected):');
    lines.push(' • '+planShort(u.plan)+' from '+longDate(C.quarter.periodStart)+' — '+u.plan.quarterCap+' credits per quarter — '+fmtGBP(u.plan.costGBP)+'/month');
    if (u.plan.upBonus>0) lines.push(' • 🎁 One-time upgrade bonus: +'+u.plan.upBonus+' credits');
    if (note) lines.push(' • '+note);
  } else if (u){
    lines.push('');
    lines.push(onUp?'UPLIFT (this quarter only):':'UPLIFT OFFERED WITH THIS STRATEGY (not applied):');
    lines.push(' • '+planShort(curPlan())+' → '+planShort(u.plan)+' for '+C.quarter.qName+' ('+C.quarter.label+')');
    lines.push(' • +'+u.deltaCredits+' plan credits — '+fmtGBP(u.plan.costGBP)+'/month — '+extraCost(u.deltaCost));
    if (u.plan.upBonus>0) lines.push(' • 🎁 One-time upgrade bonus: +'+u.plan.upBonus+' credits');
    lines.push(' • Returns to '+planShort(u.revert)+' from '+longDate(u.revert.onDate));
    if (note) lines.push(' • '+note);
  } else if (note){
    lines.push(''); lines.push('PLAN NOTE: '+note);
  }
  if (packed.length>1){
    lines.push(''); lines.push('POSSIBLE LATER (not committed'+(onUp?', on '+planShort(u.revert):onOn?', on '+planShort(plan):'')+'):');
    packed.slice(1).forEach(function(pq,i){ pq.items.forEach(function(it){ lines.push(' • '+it.opt.name+' — '+quarterRangeLabel(i+1)+' — '+it.opt.credits+' cr'); }); });
  }
  var payload={ qof_id:C.qofId, client:C.clientName, quarter:C.quarter.qName, plan:plan.name, plan_is_current:plan.current,
    strategy:st?{id:st.id, ref:st.ref, name:st.name}:null,
    credits_available:total, credits_selected:q.used,
    this_quarter:q.items.map(function(i){return {proposal_id:i.opt.pid, strategy_item_id:i.opt.itemId||null, service_id:i.opt.serviceId, name:i.opt.name, credits:i.opt.credits, preferred_month:i.month!=null?C.quarter.months[i.month].key:null};}),
    possible_later:packed.slice(1).map(function(pq,i){return {quarter_offset:i+1,services:pq.items.map(function(it){return {proposal_id:it.opt.pid, service_id:it.opt.serviceId,name:it.opt.name,credits:it.opt.credits};})};}) };
  if (note) payload.plan_notice=note;
  if (u) payload.uplift={ term:u.ongoing?'ONGOING':'ONE_QUARTER', applied:onUp||onOn, plan_id:u.plan.id, plan:u.plan.name, quarter:C.quarter.qName, delta_credits:u.deltaCredits, delta_cost_gbp:u.deltaCost,
    upgrade_bonus_credits:u.plan.upBonus, reverts_to:u.revert?u.revert.name:null, reverts_on:u.revert?u.revert.onDate:null };
  return {text:lines.join('\n'), payload:payload};
}
/* "click to chat" link that opens WhatsApp with the order typed in, ready to send. Emojis are
   swapped out first because they do not always survive a pre-filled link. */
function whatsappLink(text){
  var num=String((window.QOF_CONFIG||{}).WHATSAPP_NUMBER||'').replace(/\D/g,'');
  if (!num) return '';
  var plain=text.replace(/➖/g,'-').replace(/🎁 ?/g,'');
  return 'https://wa.me/'+num+'?text='+encodeURIComponent(plain);
}
var CHAT_ICON='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3 5v2h10V8H7zm0 4v2h7v-2H7z"/></svg>';
function showSummary(){
  var s=buildSummary(), box=$('summary-box'), wa=whatsappLink(s.text);
  box.innerHTML='<pre id="sum-text">'+esc(s.text)+'</pre><div class="order-actions">'+
    (wa?'<a class="btn wa" id="wa-btn" href="'+esc(wa)+'" target="_blank" rel="noopener noreferrer">'+CHAT_ICON+'<span>WhatsApp order</span></a>':'')+
    '<button class="btn secondary" id="copy-btn" type="button">Copy order</button></div>'+
    '<div class="svc-hint" style="margin-top:8px">'+(wa
      ?'This isn’t sent automatically. Tap WhatsApp order and press send in WhatsApp, or copy it into your client portal.'
      :'This isn’t sent automatically. Copy it and send it to us in your client portal or on WhatsApp.')+'</div>'+
    (params.get('debug')==='1'?'<details><summary>Structured data (JSON)</summary><pre>'+esc(JSON.stringify(s.payload,null,2))+'</pre></details>':'');
  box.className='summary-box show';
  $('copy-btn').addEventListener('click', function(){
    var btn=this;
    function ok(){ btn.textContent='Copied ✓'; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s.text).then(ok, function(){});
    else { var ta=document.createElement('textarea'); ta.value=s.text; document.body.appendChild(ta); ta.select(); try{document.execCommand('copy'); ok();}catch(e){} document.body.removeChild(ta); }
  });
}

/* a summary made for a different uplift state would be misleading, so it is cleared */
function clearSummary(){ var b=$('summary-box'); b.className='summary-box'; b.innerHTML=''; }

/* ══════════ EVENTS ══════════ */
var toastTimer;
function toast(msg){ var t=$('toast'); t.textContent=msg; t.className='toast show'; clearTimeout(toastTimer); toastTimer=setTimeout(function(){ t.className='toast'; }, 6000); }
function rowOf(rid){ for (var i=0;i<rows.length;i++) if (rows[i].rid===rid) return rows[i]; return null; }

function wire(){
  $('svc-rows').addEventListener('change', function(e){
    var el=e.target, r=rowOf(Number(el.getAttribute('data-rid'))); if (!r) return;
    if (el.classList.contains('svc-select')){ r.key=el.value||null; r.month=null; }
    else if (el.classList.contains('month-pick')){ r.month=el.value===''?null:Number(el.value); }
    clearSummary(); renderAll();
  });
  $('svc-rows').addEventListener('click', function(e){
    var b=e.target.closest ? e.target.closest('.remove-svc') : null; if (!b) return;
    var removed=removeRow(Number(b.getAttribute('data-rid')));
    clearSummary();
    if (removed.length) toast('Also removed (they depend on it): '+removed.join(', '));
    renderAll();
  });
  $('add-svc').addEventListener('click', function(){
    var empty=rows.filter(function(r){return !r.key;})[0];
    if (!empty){ rows.push({rid:++ridCounter, key:null, month:null}); renderAll(); empty=rows[rows.length-1]; }
    var s=document.querySelector('.svc-select[data-rid="'+empty.rid+'"]'); if (s && s.focus) s.focus();
  });
  function chooseStrategy(id){
    if (id===stratId) return;                 // re-tapping the selected card changes nothing (and keeps any summary)
    stratId=id; upliftOff=false; clearSummary();
    renderAll();
  }
  $('strat-remove').addEventListener('click', function(){ chooseStrategy(null); });
  $('main').addEventListener('click', function(e){
    var t=e.target.closest ? e.target.closest('[data-pick],[data-view],[data-jump]') : null; if (!t) return;
    var jump=t.getAttribute('data-jump');
    if (jump==='p2'){ showPart2(); return; }
    if (jump==='p1'){ openAndShow('part1', $('cards-top')); hidePart2(HIDE_AFTER_SCROLL); return; }
    if (t.hasAttribute('data-view')){ chooseStrategy(Number(t.getAttribute('data-view'))); openAndShow('part1', $('strat-detail')); hidePart2(HIDE_AFTER_SCROLL); return; }
    var id=Number(t.getAttribute('data-pick')), set=t.closest('.s-cards').id;
    if (set==='cards-p2') keepInPlace($('cards-p2'), function(){ chooseStrategy(id); });
    else { if (id!==stratId) hidePart2(); chooseStrategy(id); scrollToEl(set==='cards-top' ? $('strat-detail') : $('cards-top')); }
  });
  function onPlan(e){
    var t=e.target.closest ? e.target.closest('[data-plan]') : null; if (!t) return;
    var id=Number(t.getAttribute('data-plan')), u=uplift();
    if (u){
      if (id!==curPlan().id && id!==u.plan.id) return;
      upliftOff = (id===curPlan().id); clearSummary();
    } else { planId=id; clearSummary(); }
    renderPart2();
  }
  $('plan-tabs').addEventListener('click', onPlan);
  $('def-caption').addEventListener('click', onPlan);
  $('summary-btn').addEventListener('click', showSummary);
  $('info-select').addEventListener('change', function(){ showServiceInfo(this.value); });
}

/* ══════════ MOVING BETWEEN PARTS ══════════ */
function scrollToEl(el){
  var calm=window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({behavior:calm?'auto':'smooth', block:'start'});
}
function openAndShow(boxId, target){ $(boxId).open=true; scrollToEl(target); }
/* Strategy-only forms: Part 2 stays hidden until a strategy is confirmed from Part 1, and closes again on the way back.
   Forms that allow picking services have no confirm step, so Part 2 stays visible there. */
var HIDE_AFTER_SCROLL=1000, hideTimer;               // ms: lets the scroll back to Part 1 finish before Part 2 goes
function gated(){ return C.strategies.length>0 && !C.allowPick; }
function showPart2(){ clearTimeout(hideTimer); $('part2').hidden=false; openAndShow('part2', $('part2')); }
function hidePart2(delay){
  if (!gated()) return;
  clearTimeout(hideTimer);
  if (delay) hideTimer=setTimeout(function(){ $('part2').hidden=true; }, delay);
  else $('part2').hidden=true;
}
/* changing strategy in Part 2 changes the height of Part 1 above it: hold the tapped cards still on screen */
function keepInPlace(el, change){
  var before=el.getBoundingClientRect().top; change();
  var moved=el.getBoundingClientRect().top-before; if (!moved) return;
  var root=document.documentElement, was=root.style.scrollBehavior;
  root.style.scrollBehavior='auto'; window.scrollBy(0, moved); root.style.scrollBehavior=was;
}

function fail(msg, cls){ var sb=$('status-bar'); sb.className='status '+(cls||'err'); sb.innerHTML=msg; }

document.addEventListener('DOMContentLoaded', function(){
  dropOldCache();
  Promise.all([load(), loadExtras()]).then(function(both){
    var res=both[0]; XI=both[1];
    C = toContract(res.payload, res);
    C.catalogue.forEach(function(s){ SVCID[s.id]=s; });
    planId = curPlan().id;
    rows = [{rid:++ridCounter, key:null, month:null}];
    renderInfo(); renderWork(); renderInfoPick(); buildCards(); wire(); renderAll();
    $('part2').hidden=gated();
    $('main').style.display='';
  }).catch(function(e){
    if (e && e.kind==='link') fail('This page needs your personal link. Please open it from the link we sent you.');
    else if (e && e.kind==='auth') fail('This link isn’t valid or has expired. Please contact us for a fresh one.');
    else if (e && e.kind==='state' && e.code==='no_live_form')
      fail((e.last ? '<strong>Your choices are confirmed up to '+esc(e.last.q_name)+' ('+esc(e.last.label)+').</strong>' : '<strong>There isn’t a live form for your account right now.</strong>')+
           ' Your next options will appear here after your quarter review.', 'live');
    else if (e && e.kind==='state') fail('We couldn’t find a current plan for your account. Please contact us.');
    else { console.error(e && e.err || e); fail('We couldn’t load your live data. Check your connection and refresh the page.'); }
  });
});

/* test hook (harmless in production) */
window.__QOF = { pack:pack, selection:selection, summary:buildSummary, explorePlan:function(){return explorePlan();}, state:function(){return {rows:rows, stratId:stratId, upliftOff:upliftOff, C:C};}, setPlan:function(id){planId=id;} };

})();
