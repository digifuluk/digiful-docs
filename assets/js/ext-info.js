/* Digiful "more information" buttons and overlay. Shared by every page on docs.digiful.io.
   Data: public.get_ext_info(client id, access key), read only. Items are videos, images, web links, framed pages or plain text,
   attached to a quarter, to a service within a quarter, or to a service for everyone.
   Needs window.Reports (reports/assets/js/common.js) first: the allow-listed video embeds live there. */
(function () {
  'use strict';
  var R = window.Reports;
  var LABELS = { video:'Video', image:'Mockup', text:'Info', link:'Link', iframe:'Preview' };
  /* ▶️ video, ℹ️ text, ↗️ link, 🔍 images, framed pages and anything else. The page adds the icon, so labels are typed without one */
  var ICONS = { video:'▶️', text:'ℹ️', link:'↗️' };
  var byId = {}, dlg = null;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  /* https only; the one exception is the fictional demo media that ships in /assets/demo */
  function mediaUrl(u) {
    if (/^\.\.\/assets\/demo\/[a-z0-9-]+\.(html|svg)$/.test(String(u || ''))) return { href:u, demo:true };
    var x = R.safeHttps(u); return x ? { href:x.href, demo:false } : null;
  }

  /* ---- data ---- */
  function store(raw) {
    var items = (raw || []).filter(function (i) {
      return i && LABELS[i.kind] && (i.kind === 'text' ? !!i.body : !!mediaUrl(i.url));
    });
    items.sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0) || a.ext_info_id - b.ext_info_id; });
    function pick(test) {
      var seen = {};
      return items.filter(function (i) { if (!test(i) || seen[i.ext_info_id]) return false; seen[i.ext_info_id] = true; return true; });
    }
    return {
      items: items,
      forQuarter: function (qid) {
        return pick(function (i) { return qid != null && !i.is_global && i.service_id == null && Number(i.quarter_id) === Number(qid); });
      },
      /* service items: global ones always; quarter ones only when that quarter is the one on screen */
      forService: function (sid, qid) {
        return pick(function (i) {
          return sid != null && Number(i.service_id) === Number(sid) && (i.is_global || (qid != null && Number(i.quarter_id) === Number(qid)));
        });
      }
    };
  }
  /* never rejects: if the database function is missing or slow, the page simply shows no buttons */
  function load(o) {
    if (!o || !o.url || !o.key || !o.clientId || !o.authKey) return Promise.resolve(store([]));
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, o.timeout || 4000) : null;
    return fetch(o.url + '/rest/v1/rpc/get_ext_info', {
      method:'POST', cache:'no-store', signal:ctl ? ctl.signal : undefined,
      headers:{ 'apikey':o.key, 'Content-Type':'application/json' },
      body:JSON.stringify({ p_client_id:Number(o.clientId), p_auth_key:o.authKey })
    }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (p) { return store(p && p.status === 'ok' ? p.items : []); })
      .catch(function () { return store([]); })
      .then(function (s) { if (timer) clearTimeout(timer); return s; });
  }

  /* ---- buttons ---- */
  function button(item, context, cls) {
    byId[item.ext_info_id] = item;
    var label = String(item.button_label || '').replace(/^[\p{Extended_Pictographic}\u24D8\uFE0F\s]+/u, '') || LABELS[item.kind];
    var b = el('button', 'xi-btn' + (cls ? ' ' + cls : ''), (ICONS[item.kind] || '🔍') + ' ' + label);
    b.type = 'button';
    b.setAttribute('data-xi', item.ext_info_id);
    b.setAttribute('data-xi-context', context || '');
    b.setAttribute('aria-label', label + (context ? ': ' + context : ''));
    return b;
  }
  function row(list, context, cls) {
    if (!list.length) return null;
    var r = el('div', 'xi-row' + (cls ? ' ' + cls : ''));
    list.forEach(function (i) { r.appendChild(button(i, context)); });
    return r;
  }
  /* service titles: one item sits beside the title (head); several get their own row under it */
  function serviceButtons(list, context) {
    return { head: list.length === 1 ? button(list[0], context, 'xi-side') : null, row: list.length > 1 ? row(list, context) : null };
  }
  /* quarter boxes (<details>): one item = button at top right; several = "More details" there, which opens the box
     and jumps to a row of buttons placed straight after the heading and subtitle */
  function decorateQuarter(details, list, context, body) {
    if (!details || !list.length || !details.parentNode || details.parentNode.classList.contains('xi-host')) return;
    var host = el('div', 'xi-host' + (details.classList.contains('qgroup') ? ' xi-qgroup' : ''));
    details.parentNode.insertBefore(host, details); host.appendChild(details);
    var summary = details.querySelector('summary'); summary.classList.add('xi-has-head');
    if (list.length === 1) { host.appendChild(button(list[0], context, 'xi-head-btn')); return; }
    var r = row(list, context, 'xi-row-quarter');
    if (body) body.insertBefore(r, body.firstChild); else details.insertBefore(r, summary.nextSibling);
    var more = el('button', 'xi-btn xi-head-btn xi-more', '➕ Details');
    more.type = 'button';
    more.setAttribute('aria-label', 'More details: ' + (context || ''));
    more.addEventListener('click', function () {
      details.open = true;
      var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      host.scrollIntoView({ behavior:calm ? 'auto' : 'smooth', block:'start' });
      r.firstChild.focus({ preventScroll:true });
    });
    host.appendChild(more);
  }

  /* ---- overlay ---- */
  function dialog() {
    if (dlg) return dlg;
    dlg = el('dialog', 'xi-dialog');
    dlg.setAttribute('aria-labelledby', 'xi-title');
    var panel = el('div', 'xi-panel'), head = el('div', 'xi-head'), titles = el('div', 'xi-titles');
    var h = el('h3'); h.id = 'xi-title';
    titles.appendChild(h); titles.appendChild(el('p', 'xi-context'));
    var x = el('button', 'xi-close', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', close);
    head.appendChild(titles); head.appendChild(x);
    panel.appendChild(head); panel.appendChild(el('div', 'xi-content'));
    dlg.appendChild(panel);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });   /* tap outside the panel */
    dlg.addEventListener('close', tidy);
    document.body.appendChild(dlg);
    return dlg;
  }
  function tidy() { dlg.querySelector('.xi-content').textContent = ''; document.documentElement.classList.remove('xi-lock'); }  /* emptying stops any video */
  function close() { if (!dlg) return; if (dlg.close) dlg.close(); else { dlg.removeAttribute('open'); } tidy(); }
  function newTab(href, text, cls) { var a = el('a', 'xi-btn ' + cls, '↗️ ' + text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }

  function fill(box, item) {
    var m = item.kind === 'text' ? null : mediaUrl(item.url);
    if (item.kind === 'image') {
      var wrap = el('div', 'xi-image'), img = el('img');
      img.referrerPolicy = 'no-referrer'; img.alt = item.title || 'Mockup'; img.src = m.href;
      img.addEventListener('click', function () { wrap.classList.toggle('zoom'); });
      img.addEventListener('error', function () { wrap.textContent = 'This image couldn’t be loaded here. Use the button below.'; });
      wrap.appendChild(img); box.appendChild(wrap);
      box.appendChild(el('p', 'xi-hint', 'Tap the image to zoom.'));
      box.appendChild(newTab(m.href, 'Open image in a new tab', 'xi-open'));
    } else if (item.kind === 'video') {
      if (m.demo) {
        var demo = el('div', 'videoWrapper'), f = el('iframe'); f.src = m.href; f.title = item.title || 'Demo video';
        demo.appendChild(f); box.appendChild(demo);
      } else if (/\.(mp4|webm|mov)$/i.test(new URL(m.href).pathname)) {
        var v = el('video'); v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.src = m.href; box.appendChild(v);
      } else {
        var parsed = R.parseEmbeds(m.href)[0];
        if (parsed && parsed.kind === 'video') R.embedNodes(m.href).forEach(function (n) { box.appendChild(n); });
        else box.appendChild(el('p', 'xi-hint', 'This video plays on its own page.'));
      }
      var open = box.querySelector('figcaption');
      if (open) open.parentNode.removeChild(open);
      box.appendChild(newTab(m.href, 'Open video in a new tab', 'xi-open'));
    } else if (item.kind === 'iframe') {
      var fr = el('iframe', 'xi-frame'); fr.title = item.title || 'Preview'; fr.referrerPolicy = 'no-referrer';
      fr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
      fr.src = m.href; box.appendChild(fr);
      /* some sites refuse to be framed and the page can't detect it, so the link is always offered */
      box.appendChild(newTab(m.href, 'Open in a new tab', 'xi-open'));
    } else if (item.kind === 'link') {
      box.appendChild(newTab(m.href, 'Open in a new tab', 'xi-open'));
    }
    if (item.body) box.appendChild(el('p', 'xi-text', item.body));
  }
  function open(item, context) {
    var d = dialog(), box = d.querySelector('.xi-content'), title = item.title || context || 'More information';
    d.querySelector('#xi-title').textContent = title;
    d.querySelector('.xi-context').textContent = context && context !== title ? context : '';
    box.textContent = '';
    d.classList.toggle('xi-wide', item.kind === 'iframe');
    fill(box, item);
    document.documentElement.classList.add('xi-lock');
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-xi]') : null;
    if (!b) return;
    var item = byId[b.getAttribute('data-xi')];
    if (item) { e.preventDefault(); open(item, b.getAttribute('data-xi-context')); }
  });

  window.ExtInfo = { load:load, store:store, row:row, serviceButtons:serviceButtons, decorateQuarter:decorateQuarter, open:open, close:close };
})();
