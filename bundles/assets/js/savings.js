/* Bundle savings: one calculation and one set of builders for /bundles and /reports, so the figures cannot disagree.
   Needs reports/assets/js/config.js and common.js first. All text goes in with textContent. Nothing is cached in the browser. */
(function () {
  "use strict";
  var R = window.Reports, el = R.el;

  /* what the client sees; "set 1 / set 2" stays our internal wording (database, anchors) */
  var SETS = { 1: { name: "Web & Marketing Monthly Plan", plans: "Web & Marketing Monthly Plan/s" },
               2: { name: "Retainer Bundle", plans: "Retainer Bundle Plans" } };
  /* client ids whose figures for a set are still being compiled. The placeholder goes by itself once real data arrives. */
  var AWAITING = { 1: [1, 2] };

  /* sums are done in pence so that long additions stay exact */
  function pence(n) { return Math.round(Number(n || 0) * 100); }
  function sum(list, field) { return list.reduce(function (t, x) { return t + pence(x[field]); }, 0); }
  function money(p) {
    var whole = p % 100 === 0;
    return (p < 0 ? "-" : "") + "\u00A3" + (Math.abs(p) / 100).toLocaleString("en-GB", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
  }
  function monthText(ym) { var m = R.month(ym); return m ? m.text : "N/A"; }
  function monthIndex(ym) { return Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)); }
  /* "Jan–Mar", "Jan, Mar"; with years: "Jan–Mar 2026", "Dec 2026–Jan 2027" */
  function monthList(months, withYear) {
    var runs = [];
    unique(months).forEach(function (m) {
      var last = runs[runs.length - 1];
      if (last && monthIndex(m) === monthIndex(last[1]) + 1) last[1] = m; else runs.push([m, m]);
    });
    return runs.map(function (r) {
      var a = R.month(r[0]), b = R.month(r[1]);
      if (!a || !b) return "";
      if (r[0] === r[1]) return withYear ? a.text : a.mon;
      if (!withYear) return a.mon + "\u2013" + b.mon;
      return (a.yr === b.yr ? a.mon : a.text) + "\u2013" + b.text;
    }).join(", ");
  }
  function unique(list) { return list.filter(function (x, i) { return list.indexOf(x) === i; }).sort(); }

  /* ---------- data ---------- */
  function load() {
    var cr = R.creds();
    if (!cr) return Promise.reject(new Error("incomplete-link"));
    return R.rpc("get_bundle_savings", { p_client_id: cr.c, p_auth_key: cr.k }).then(function (data) {
      if (!data) throw new Error("not-found");
      return model(data, cr.c);
    });
  }

  function model(data, clientId) {
    var months = data.months || [], lines = data.lines || [];
    var quarters = (data.quarters || []).map(function (q) {
      var v = R.quarter(q);
      return { id: String(q.quarter_id), label: v.label, q: v.q, year: v.year, range: v.range,
               from: String(q.period_start).slice(0, 7), to: String(q.period_end).slice(0, 7) };
    });
    var bundles = (data.bundles || []).map(function (b) {
      var own = months.filter(function (m) { return m.version_id === b.version_id; });
      return { id: b.version_id, set: b.bundle_set, name: b.bundle_name, version: b.version_label,
               title: b.bundle_name + " " + b.version_label, from: b.from_month, to: b.to_month,
               current: !!b.is_current, charge: pence(b.charge_gbp), months: own,
               lines: lines.filter(function (l) { return l.version_id === b.version_id; }),
               saving: sum(own, "saving_gbp") };
    });
    function quarterOf(ym) {
      for (var i = 0; i < quarters.length; i++) if (ym >= quarters[i].from && ym <= quarters[i].to) return quarters[i];
      return null;
    }
    var awaiting = [1, 2].filter(function (set) {
      return (AWAITING[set] || []).indexOf(clientId) >= 0 && !bundles.some(function (b) { return b.set === set && b.months.length; });
    });
    return { clientName: data.client_name, asOf: data.as_of_month, bundles: bundles, quarters: quarters, quarterOf: quarterOf, awaiting: awaiting };
  }

  /* quarters in which one bundle has completed months, newest first */
  function bundleQuarters(M, b) {
    var groups = [], byId = {};
    b.months.forEach(function (m) {
      var q = M.quarterOf(m.month) || { id: "other-" + m.month.slice(0, 4), label: "Other months", q: "Other months", year: m.month.slice(0, 4), range: "", from: "", to: "" };
      if (!byId[q.id]) { byId[q.id] = { quarter: q, months: [] }; groups.push(byId[q.id]); }
      byId[q.id].months.push(m);
    });
    groups.forEach(function (g) {
      var names = g.months.map(function (m) { return m.month; });
      g.saving = sum(g.months, "saving_gbp");
      g.lines = b.lines.filter(function (l) { return names.indexOf(l.month) >= 0; });
      g.open = g.quarter.to > M.asOf;   /* quarter still running */
    });
    return groups.sort(function (x, y) { return x.months[0].month < y.months[0].month ? 1 : -1; });
  }

  /* ---------- per set ---------- */
  /* one entry per set that has something to show, newest plan first; a plan appears once it has a completed month */
  function setSummaries(M) {
    return [1, 2].map(function (set) {
      var plans = M.bundles.filter(function (b) { return b.set === set && b.months.length; })
                   .sort(function (x, y) { return x.from < y.from ? 1 : -1; });
      return { set: set, plans: plans, awaiting: M.awaiting.indexOf(set) >= 0,
               saving: plans.reduce(function (t, b) { return t + b.saving; }, 0) };
    }).filter(function (s) { return s.plans.length || s.awaiting; });
  }

  /* set > year > quarter > plan, all newest first */
  function yearTree(M, set) {
    var quarters = [], byId = {};
    M.bundles.filter(function (b) { return b.set === set; }).forEach(function (b) {
      bundleQuarters(M, b).forEach(function (g) {
        var id = g.quarter.id;
        if (!byId[id]) { byId[id] = { quarter: g.quarter, plans: [], saving: 0, open: g.open, first: g.months[0].month }; quarters.push(byId[id]); }
        byId[id].plans.push({ b: b, g: g });
        byId[id].saving += g.saving;
        if (g.months[0].month < byId[id].first) byId[id].first = g.months[0].month;
      });
    });
    quarters.sort(function (x, y) { return x.first < y.first ? 1 : -1; });
    var years = [], byYear = {};
    quarters.forEach(function (q) {
      q.plans.sort(function (x, y) { return x.g.months[0].month < y.g.months[0].month ? 1 : -1; });
      var y = q.quarter.year;
      if (!byYear[y]) { byYear[y] = { year: y, quarters: [], saving: 0 }; years.push(byYear[y]); }
      byYear[y].quarters.push(q); byYear[y].saving += q.saving;
    });
    return years;
  }

  /* ---------- builders ---------- */
  function detailLink(anchor, extra, text) {
    var a = el("a", "bx-more", (text || "See full details") + " \u203A");
    a.href = R.link("../bundles/detail.html", extra) + "#" + anchor;
    return a;
  }
  function row(name, note, saving, savingNote, anchor, extra, linkText) {
    var d = el("div", "bx-row"), n = el("div", "bx-name", name), v = el("div", "bx-val", money(saving) + " ");
    if (note) n.appendChild(el("small", null, note));
    v.appendChild(el("small", null, savingNote));
    d.appendChild(n); d.appendChild(v);
    if (anchor) d.appendChild(detailLink(anchor, extra, linkText));
    return d;
  }
  function asOfNote(M) {
    return el("div", "bx-note", "Estimated saving = vendor list price (RRP) of the tools counted, less your bundle price. Completed months only, to the end of " + monthText(M.asOf) + ".");
  }

  /* closed toggle for one set: its total, then one line per plan. Plan names and totals only, no tool lines. */
  function setToggle(M, s, extra) {
    var d = el("details", "bx-set-sum"), body = el("div", "bx-set-body");
    d.appendChild(el("summary", null, SETS[s.set].plans + ": " + (s.plans.length ? money(s.saving) + " total lifetime saving" : "figures to follow")));
    if (!s.plans.length) body.appendChild(el("div", "bx-note", "We\u2019re compiling these figures and will add them here."));
    s.plans.forEach(function (b) {
      var span = monthText(b.from) + " \u2013 " + (b.current ? "now" : monthText(b.to || b.months[b.months.length - 1].month));
      body.appendChild(row(b.title, span, b.saving, "saved (est.)", "set-" + s.set + "-b" + b.id, extra, "See details"));
    });
    if (s.plans.length) body.appendChild(detailLink("set-" + s.set, extra));
    d.appendChild(body);
    return d;
  }
  function setToggles(M, extra) {
    var list = setSummaries(M), out = list.map(function (s) { return setToggle(M, s, extra); });
    if (list.some(function (s) { return s.plans.length; })) out.push(asOfNote(M));
    return out;
  }

  /* the closed dropdown at the top of the reports page; null when there is nothing to show yet */
  function topToggle(M) {
    var parts = setToggles(M);
    if (!parts.length) return null;
    var d = el("details", "qt bx-top"), b = el("div", "qt-body");
    d.appendChild(el("summary", null, "\uD83D\uDCB7 Your savings so far"));
    parts.forEach(function (p) { b.appendChild(p); });
    d.appendChild(b);
    return d;
  }

  /* rows for one quarter: one per plan held in it (a quarter can span two plans) */
  function quarterRows(M, quarterId, extra) {
    var held = [];
    M.bundles.forEach(function (b) {
      bundleQuarters(M, b).forEach(function (g) { if (g.quarter.id === String(quarterId)) held.push({ b: b, g: g }); });
    });
    held.sort(function (x, y) { return x.b.set - y.b.set || (x.g.months[0].month > y.g.months[0].month ? 1 : -1); });
    return held.map(function (h) {
      var note = monthList(h.g.months.map(function (m) { return m.month; })) + (h.g.open ? " so far" : "");
      return row(SETS[h.b.set].name + ": " + h.b.title, note, h.g.saving, "estimated saving this quarter",
                 "q-" + quarterId + "-set-" + h.b.set + "-b" + h.b.id, extra);
    });
  }
  function quarterBox(M, quarterId) {
    var rows = quarterRows(M, quarterId);
    if (!rows.length) return null;
    var box = el("div", "bx-quarter");
    box.appendChild(el("h3", null, "Bundle savings"));
    rows.forEach(function (r) { box.appendChild(r); });
    return box;
  }

  window.Bundles = { load: load, model: model, sets: SETS, money: money, pence: pence, sum: sum, monthText: monthText, monthList: monthList,
                     unique: unique, asOfNote: asOfNote, setSummaries: setSummaries, setToggles: setToggles, yearTree: yearTree,
                     topToggle: topToggle, quarterRows: quarterRows, quarterBox: quarterBox };
})();
