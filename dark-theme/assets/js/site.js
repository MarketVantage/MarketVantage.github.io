/* LIMFA site behaviour. Vanilla JS, no dependencies, works from file://.
   Progressive enhancement: nothing is hidden until this script has run. */
(function () {
  'use strict';
  var d = document, root = d.documentElement, LF = (window.LF = window.LF || {});
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var hasIO = 'IntersectionObserver' in window;
  function $(s, c) { return (c || d).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); }
  var params; try { params = new URLSearchParams(location.search); } catch (e) { params = { get: function () { return null; }, forEach: function () {} }; }

  /* ---------- motion ---------- */
  var reduce = mqReduce.matches || params.get('motion') === 'reduce';
  function applyMotion() {
    root.setAttribute('data-motion', reduce ? 'reduce' : 'full');
    $$('.pnp[data-scrub]').forEach(function (el) { el.classList.toggle('is-scrub', !reduce); });
    $$('[data-scrub-track]').forEach(function (el) { el.classList.toggle('is-pinned', !reduce); });
    if (reduce) $$('[data-ambient]').forEach(function (el) { el.classList.add('is-playing'); });
    scrub();
  }

  /* ---------- the mark's lines: fit the straight lead to the container ---------- */
  function fitLogoLines() {
    $$('svg[data-logo-fit]').forEach(function (svg) {
      var box = svg.parentNode.getBoundingClientRect();
      if (!box.width || !box.height) return;
      var vb = svg.getAttribute('data-vb').split(' ').map(parseFloat);      /* y, height of the drawing */
      var w = vb[1] * box.width / box.height, lead = Math.max(0, w - 743);
      svg.setAttribute('viewBox', (-lead).toFixed(1) + ' ' + vb[0] + ' ' + (743 + lead).toFixed(1) + ' ' + vb[1]);
      svg.setAttribute('preserveAspectRatio', 'xMaxYMid meet');
      $$('path', svg).forEach(function (p) {
        var base = p.getAttribute('data-d') || p.getAttribute('d').replace(/^M-?[\d.]+ /, 'M0 ');
        p.setAttribute('data-d', base);
        p.setAttribute('d', base.replace(/^M0 /, 'M' + (-lead).toFixed(1) + ' '));
      });
    });
  }

  LF.fit = fitLogoLines;

  /* ---------- reveal on scroll ---------- */
  function initReveal() {
    $$('[data-stagger]').forEach(function (g) {
      $$('[data-reveal]', g).forEach(function (el, i) { if (!el.style.getPropertyValue('--i')) el.style.setProperty('--i', i); });
    });
    var els = $$('[data-reveal]');
    if (!hasIO) { els.forEach(function (el) { el.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
    root.classList.add('js');
  }

  /* ---------- signal glyphs: one cycle on entry, again on hover or focus ---------- */
  function play(el) {
    if (reduce) { el.classList.add('is-playing'); return; }
    el.classList.remove('is-playing'); void el.getBoundingClientRect(); el.classList.add('is-playing');
  }
  LF.play = play;
  function initAmbient() {
    var els = $$('[data-ambient]');
    if (!hasIO) { els.forEach(function (el) { el.classList.add('is-playing'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) play(e.target); else if (!reduce) e.target.classList.remove('is-playing'); });
    }, { threshold: 0.25 });
    els.forEach(function (el) {
      io.observe(el);
      var host = el.closest('[data-ambient-host]');
      if (host) { host.addEventListener('mouseenter', function () { play(el); }); host.addEventListener('focusin', function () { play(el); }); }
    });
    $$('[data-replay]').forEach(function (b) { b.addEventListener('click', function () { var t = $(b.getAttribute('data-replay')); if (t) play(t); }); });
  }

  /* ---------- scroll-linked progress (--p from 0 to 1) ---------- */
  var scrubEls = [], ticking = false;
  function scrub() {
    ticking = false;
    var vh = window.innerHeight;
    scrubEls.forEach(function (el) {
      if (el._manual) return;
      var p, mode = el.getAttribute('data-scrub');
      if (reduce) p = 1;
      else if (mode === 'pin') { var r = el.closest('[data-scrub-track]').getBoundingClientRect(), total = r.height - vh; p = total > 0 ? -r.top / total : 0; }
      else { var b = el.getBoundingClientRect(), start = vh * 0.82, end = vh * 0.22; p = (start - b.top) / (start - end); }
      p = Math.max(0, Math.min(1, p));
      el.style.setProperty('--p', p.toFixed(4));
      if (el._input) el._input.value = Math.round(p * 100);
    });
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(scrub); } }
  function initScrub() {
    scrubEls = $$('[data-scrub]');
    scrubEls.forEach(function (el) {
      var input = $('[data-scrub-input]', el.closest('[data-scrub-track]') || el.parentNode);
      if (!input) return;
      el._input = input;                       /* the range input is the keyboard equivalent of scrolling */
      input.addEventListener('input', function () { el._manual = true; el.style.setProperty('--p', (input.value / 100).toFixed(3)); });
      input.addEventListener('blur', function () { el._manual = false; });
    });
    if (!scrubEls.length) return;
    var release = function () { scrubEls.forEach(function (el) { el._manual = false; }); };
    window.addEventListener('wheel', release, { passive: true });
    window.addEventListener('touchmove', release, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  }

  /* ---------- toast ---------- */
  var toastEl, toastT;
  function toast(msg) {
    if (!toastEl) { toastEl = d.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); d.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('is-on'); }, 3800);
  }
  LF.toast = toast;
  function initNotes() {
    d.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('[data-note]') : null;
      if (!a) return;
      e.preventDefault(); toast(a.getAttribute('data-note'));
    });
    $$('form[data-news]').forEach(function (f) {
      f.addEventListener('submit', function (e) { e.preventDefault(); f.reset(); toast('Thank you. You are on the list.'); });
    });
  }

  /* ---------- carousel, tabs, film ---------- */
  function initCarousels() {
    $$('.car').forEach(function (car) {
      var slides = $$('.car__slide', car), i = 0, pos = $('.car__pos', car);
      if (!slides.length) return;
      function show(n) {
        i = (n + slides.length) % slides.length;
        slides.forEach(function (s, k) { s.classList.toggle('is-current', k === i); s.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
        if (pos) pos.textContent = (i + 1) + ' / ' + slides.length;
      }
      $$('[data-car-prev]', car).forEach(function (b) { b.addEventListener('click', function () { show(i - 1); }); });
      $$('[data-car-next]', car).forEach(function (b) { b.addEventListener('click', function () { show(i + 1); }); });
      car.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { show(i + 1); e.preventDefault(); }
        if (e.key === 'ArrowLeft') { show(i - 1); e.preventDefault(); }
      });
      show(0);
    });
  }
  function initTabs() {
    $$('[role="tablist"]').forEach(function (list) {
      var tabs = $$('[role="tab"]', list);
      function select(tab, focus) {
        tabs.forEach(function (t) {
          var on = t === tab, panel = d.getElementById(t.getAttribute('aria-controls'));
          t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
          if (panel) panel.hidden = !on;
        });
        if (focus) tab.focus();
      }
      tabs.forEach(function (t, k) {
        t.addEventListener('click', function () { select(t); });
        t.addEventListener('keydown', function (e) {
          var n = null;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = tabs[(k + 1) % tabs.length];
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = tabs[(k - 1 + tabs.length) % tabs.length];
          if (e.key === 'Home') n = tabs[0];
          if (e.key === 'End') n = tabs[tabs.length - 1];
          if (n) { e.preventDefault(); select(n, true); }
        });
      });
      select(tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0]);
    });
  }
  function initFilm() {
    $$('[data-film]').forEach(function (b) {
      var dlg = d.getElementById(b.getAttribute('data-film'));
      if (!dlg) return;
      b.addEventListener('click', function () { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); });
      $$('[data-close]', dlg).forEach(function (c) { c.addEventListener('click', function () { dlg.close ? dlg.close() : dlg.removeAttribute('open'); }); });
      dlg.addEventListener('click', function (e) { if (e.target === dlg && dlg.close) dlg.close(); });
    });
  }

  /* ---------- header ---------- */
  function initHeader() {
    var h = $('[data-header]');
    if (h) { var set = function () { h.classList.toggle('is-scrolled', window.scrollY > 24); }; window.addEventListener('scroll', set, { passive: true }); set(); }
    $$('[data-menu-toggle]').forEach(function (b) {
      var panel = d.getElementById(b.getAttribute('aria-controls'));
      if (!panel) return;
      function setOpen(open) { b.setAttribute('aria-expanded', open ? 'true' : 'false'); panel.classList.toggle('is-open', open); if (open) { var f = $('a', panel); if (f) f.focus(); } }
      b.addEventListener('click', function () { setOpen(b.getAttribute('aria-expanded') !== 'true'); });
      panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setOpen(false); b.focus(); } });
    });
  }

  /* ---------- sequence builder + example calculator ---------- */
  function wave(kind, ph) { var s = Math.sin(ph); if (kind === 'tri') return 2 / Math.PI * Math.asin(s); if (kind === 'square') return s >= 0 ? 1 : -1; return s; }
  function burstPath(x0, x1, y, amp, cycles, kind, pol, lead) {
    var n = Math.max(8, Math.round((x1 - x0) / 0.6)), pts = [], last = null, k, t, x, env, v;
    for (k = 0; k <= n; k++) {
      t = k / n; x = x0 + (x1 - x0) * t; env = Math.sin(Math.PI * t); v = wave(kind, 2 * Math.PI * cycles * t);
      if (kind === 'square' && pol !== 'bi') v = v > 0 ? 1 : 0; else if (pol !== 'bi') v = Math.abs(v);
      if (pol === 'neg') v = -v;
      if (kind === 'square' && last !== null && v !== last) pts.push(x.toFixed(1) + ' ' + (y - amp * env * last).toFixed(1));
      pts.push(x.toFixed(1) + ' ' + (y - amp * env * v).toFixed(1));
      last = v;
    }
    return 'M' + lead[0] + ' ' + y + ' L' + x0 + ' ' + y + ' L' + pts.join(' L') + ' L' + lead[1] + ' ' + y;
  }
  function initBuilder() {
    $$('[data-builder]').forEach(function (form) {
      var path = $('.build__path', form.closest('.build'));
      if (!path) return;
      function draw() {
        var wv = form.elements.wave.value, pol = form.elements.pol.value;
        path.setAttribute('d', burstPath(60, 540, 80, +form.elements.amp.value, +form.elements.freq.value, wv, pol, [0, 600]));
        path.setAttribute('stroke-linejoin', wv === 'square' ? 'miter' : 'round');
      }
      form.addEventListener('input', draw); form.addEventListener('change', draw); draw();
    });
  }
  function money(n) { return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function initCalc() {
    $$('[data-calc]').forEach(function (calc) {
      function out(k, v) { var o = $('[data-out="' + k + '"]', calc); if (o) o.textContent = v; }
      function sum() {
        var e = +calc.elements.enr.value, s = +calc.elements.ses.value, f = +calc.elements.fee.value;
        out('enr', e); out('ses', s); out('fee', money(f)); out('total', e * s); out('rev', money(e * s * f));
      }
      calc.addEventListener('input', sum); sum();
    });
  }

  /* ---------- resources: search, filter, pages ---------- */
  function initArticles() {
    $$('[data-arts]').forEach(function (list) {
      var scope = list.closest('section') || d;
      var items = $$('.art', list), per = +list.getAttribute('data-per') || 6, cat = 'all', q = '', page = 1;
      var pager = $('[data-pager]', scope), empty = $('[data-arts-empty]', scope), search = $('[data-arts-search]', scope), chips = $$('[data-arts-filter]', scope);
      function render() {
        var hit = items.filter(function (a) {
          return (cat === 'all' || a.getAttribute('data-cat') === cat) && (!q || a.textContent.toLowerCase().indexOf(q) > -1);
        });
        var pages = Math.max(1, Math.ceil(hit.length / per)); if (page > pages) page = pages;
        items.forEach(function (a) { a.hidden = true; });
        hit.slice((page - 1) * per, page * per).forEach(function (a) { a.hidden = false; });
        if (empty) empty.hidden = hit.length > 0;
        if (pager) {
          pager.innerHTML = ''; pager.hidden = pages < 2;
          for (var i = 1; i <= pages; i++) (function (n) {
            var b = d.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = n;
            b.setAttribute('aria-label', 'Page ' + n); b.setAttribute('aria-pressed', n === page ? 'true' : 'false');
            if (n === page) b.setAttribute('aria-current', 'page');
            b.addEventListener('click', function () { page = n; render(); scope.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }); });
            pager.appendChild(b);
          })(i);
        }
      }
      chips.forEach(function (c) { c.addEventListener('click', function () { cat = c.getAttribute('data-arts-filter'); page = 1; chips.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); }); render(); }); });
      if (search) search.addEventListener('input', function () { q = search.value.trim().toLowerCase(); page = 1; render(); });
      render();
    });
  }

  /* ---------- contact form: intent and source page travel with the request ---------- */
  function initContact() {
    var form = $('[data-request]'); if (!form) return;
    var intent = params.get('intent'), from = params.get('from');
    if (intent) { var r = $('input[name="intent"][value="' + intent + '"]', form); if (r) r.checked = true; }
    var src = $('input[name="source_page"]', form); if (src) src.value = from || 'direct';
    /* the button says what the chosen intent will send */
    var btn = $('[data-submit]', form), labels = { demo: 'Schedule a Demo', trial: 'Request the 60-Day Trial', question: 'Send Your Question' };
    function label() { var c = $('input[name="intent"]:checked', form); if (btn && c) btn.textContent = labels[c.value] || labels.demo; }
    form.addEventListener('change', label); label();
    /* Prototype hand-off: only the intent and the source page travel in the address, never the person's details.
       In production this form posts to HubSpot instead. */
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var c = $('input[name="intent"]:checked', form), k = keepQuery();
      location.href = form.getAttribute('action') + '?intent=' + encodeURIComponent(c ? c.value : 'demo') + '&source_page=' + encodeURIComponent(src ? src.value : 'direct') + (k ? '&' + k : '');
    });
  }
  /* ---------- short form (hero, form strip, closing band). Same hand-off rule as the request form:
     only the intent and where the form sat travel in the address, never the person's details. ---------- */
  function initLead() {
    $$('form[data-lead]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var i = $('input[name="intent"]', form), src = $('input[name="source_page"]', form), k = keepQuery();
        location.href = form.getAttribute('action') + '?intent=' + encodeURIComponent(i ? i.value : 'demo') + '&source_page=' + encodeURIComponent(src ? src.value : 'direct') + (k ? '&' + k : '');
      });
    });
    /* "Schedule a Demo" in the bar, the header and the bands lands on the form and puts the cursor in it */
    $$('a[data-jump]').forEach(function (a) {
      var h = a.getAttribute('href') || '';
      if (h.charAt(0) !== '#') return;
      a.addEventListener('click', function () {
        var t = d.getElementById(h.slice(1)), f = t && $('input:not([type="hidden"])', t);
        if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (err) { f.focus(); } }, reduce ? 0 : 650);
      });
    });
  }
  function initThanks() {
    var el = $('[data-thanks]'); if (!el) return;
    var intent = params.get('intent') || 'demo', map = { demo: 'your demo request', trial: 'your 60-day trial request', question: 'your question' };
    var slot = $('[data-thanks-intent]', el); if (slot) slot.textContent = map[intent] || map.demo;
    /* conversion event for the tag manager */
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'limfa_request_submitted', request_intent: intent, source_page: params.get('source_page') || 'direct' });
  }

  /* ---------- skin and review switches follow you from page to page ---------- */
  function keepQuery() {
    var keep = [];
    ['corners', 'heads', 'scale', 'density', 'buttons', 'cta', 'theme', 'review'].forEach(function (k) { var v = params.get(k); if (v) keep.push(k + '=' + encodeURIComponent(v)); });
    return keep.join('&');
  }
  function carryParams() {
    var keep = keepQuery() ? [keepQuery()] : [];
    if (!keep.length) return;
    $$('a[href]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (!/^[a-z0-9_\-./]+\.html(\?[^#]*)?(#.*)?$/i.test(h)) return;
      var hash = '', i = h.indexOf('#'); if (i > -1) { hash = h.slice(i); h = h.slice(0, i); }
      a.setAttribute('href', h + (h.indexOf('?') > -1 ? '&' : '?') + keep.join('&') + hash);
    });
  }

  /* ---------- review mode: internal paper trail, shown only with ?review=1 ---------- */
  function initReview() {
    if (!/^(1|on)$/.test(params.get('review') || '')) return;
    var bar = d.createElement('div'); bar.className = 'rv'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Review controls');
    bar.innerHTML = '<button type="button" data-rv="review" aria-pressed="true">Review tags</button><button type="button" data-rv="motion" aria-pressed="false">Reduce motion</button><span class="rv__count"></span>';
    d.body.appendChild(bar);
    var bR = $('[data-rv="review"]', bar), bM = $('[data-rv="motion"]', bar);
    function set(on) {
      root.setAttribute('data-review', on ? 'on' : 'off'); bR.setAttribute('aria-pressed', on ? 'true' : 'false');
      $('.rv__count', bar).textContent = $$('[data-tag="sample"]').length + ' sample · ' + $$('[data-tag="review"]').length + ' review · ' + $$('[data-tag="lorem"]').length + ' lorem · ' + $$('[data-tag="mockup"]').length + ' images';
    }
    bR.addEventListener('click', function () { set(root.getAttribute('data-review') !== 'on'); });
    bM.addEventListener('click', function () { reduce = !reduce; bM.setAttribute('aria-pressed', reduce ? 'true' : 'false'); applyMotion(); });
    bM.setAttribute('aria-pressed', reduce ? 'true' : 'false');
    set(true);
  }

  function boot() {
    fitLogoLines(); initReveal(); initAmbient(); initScrub(); initNotes(); initCarousels(); initTabs(); initFilm(); initHeader();
    initBuilder(); initCalc(); initArticles(); initContact(); initLead(); initThanks(); initReview(); carryParams(); applyMotion();
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(fitLogoLines, 120); });
    if (mqReduce.addEventListener) mqReduce.addEventListener('change', function (e) { reduce = e.matches; applyMotion(); });
    d.dispatchEvent(new CustomEvent('lf:ready'));
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();
})();
