/* PLS-SEM (SemInR) Web clickable prototype. Vanilla JS, no build step. Every visible string comes from i18n.js. */
(function () {
  'use strict';
  const D = window.DEMO;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const SVGNS = 'http://www.w3.org/2000/svg';

  // ---------------- i18n ----------------
  const app = {
    lang: localStorage.getItem('plsweb.lang') || 'vi',
    model: JSON.parse(JSON.stringify(D.model)),
    name: '',
    dataLoaded: false,
    hasResults: false,
    metric: 'coef',
    resultTab: 'basic',
    discView: 'fl',
    sel: [], // selected ids: construct ids or 'path:ID'
    mode: null, // 'connect' | 'moderate'
    pending: null,
    zoom: 1,
    pan: [0, 0], // viewport offset in diagram units (hand tool, wheel zoom)
    hand: false, // hand tool: drag moves the view
    sticky: false, // double-clicked Connect / Moderator: the tool stays on after each link
    ssoKnown: false, // prototype: does the Google / Microsoft (Apple sign-in removed for now) account already exist here?
    hist: [], future: [],
    sharedState: 'ok',
    admin: JSON.parse(JSON.stringify(D.adminModels)),
    adminDetail: null,
    adminTab: 'diagram',
    user: null, // signed-in account (prototype)
    myModels: D.adminModels.filter(m => m.owner === 'lan@truong.edu.vn') // same objects: admin sees owner changes
  };
  function t(key, vars) {
    let s = (I18N[app.lang] && I18N[app.lang][key]);
    if (s == null) { console.warn('missing i18n', app.lang, key); s = key; }
    if (vars) Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  function applyI18n(root = document) {
    $$('[data-i18n]', root).forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-ph]', root).forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    $$('[data-i18n-title]', root).forEach(el => { el.title = t(el.dataset.i18nTitle); });
    document.documentElement.lang = app.lang;
    $$('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === app.lang));
    if (typeof applyTheme === 'function') applyTheme();
  }
  function setLang(l) { app.lang = l; localStorage.setItem('plsweb.lang', l); applyI18n(); route(); }
  $$('.lang button').forEach(b => b.onclick = () => setLang(b.dataset.lang));

  // ---- Light / dark theme (creative variant). Default dark; choice kept in the browser ----
  const THEME_ICON = {
    sun: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    moon: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
  };
  // Colour family of the theme (chosen in the profile page): jade (default), night (black), blue
  const PALETTES = ['jade', 'night', 'blue'];
  const IS_CREATIVE = !!document.querySelector('link[href="creative.css"]');
  const getPalette = () => { const p = localStorage.getItem('plsweb.palette'); return PALETTES.includes(p) ? p : 'jade'; };
  function applyTheme() {
    const light = (localStorage.getItem('plsweb.theme') || 'dark') === 'light';
    document.documentElement.classList.toggle('light', light);
    PALETTES.forEach(p => document.documentElement.classList.toggle('p-' + p, IS_CREATIVE && getPalette() === p));
    const b = $('#theme-toggle'); if (!b) return;
    b.innerHTML = light ? THEME_ICON.moon : THEME_ICON.sun;
    b.title = t(light ? 'theme.toDark' : 'theme.toLight'); b.setAttribute('aria-label', b.title);
  }
  if ($('#theme-toggle')) $('#theme-toggle').onclick = () => { localStorage.setItem('plsweb.theme', document.documentElement.classList.contains('light') ? 'dark' : 'light'); applyTheme(); };

  // ---------------- helpers ----------------
  const f3 = v => (v == null ? '' : Number(v).toFixed(3));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function toast(msg) {
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
    $('#toasts').appendChild(el); setTimeout(() => el.remove(), 2800);
  }
  function nowStamp() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  function copyText(txt) {
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast(t('common.copied')), () => toast(t('common.copied')));
  }
  const ICON = { copy: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 3.5V3a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>', ok: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>', refresh: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5V5h-2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' };
  // Icon button that copies text and briefly shows "Copied"
  ICON.download = '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M2.5 12.5v1h11v-1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // Save text as a file (R code boxes: the download icon sits at the far left of each box's buttons)
  function downloadText(name, text) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast(t('toast.downloaded'));
  }
  function dlBtn(id, dark) { return `<button class="icon-btn${dark ? ' dark' : ''}" id="${id}" title="${esc(t('rcode.dl'))}" aria-label="${esc(t('rcode.dl'))}">${ICON.download}</button>`; }
  ICON.expand = '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5L9 7M2.5 13.5L7 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // ---- Enlarge an R code box: a window grows out of the button and slows down as it opens (ease-out) ----
  function openCodeZoom(title, html, getText, fromEl) {
    closeCodeZoom(true);
    const ov = document.createElement('div'); ov.className = 'czoom'; ov.id = 'czoom';
    ov.innerHTML = `<div class="czoom-win" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="czoom-head"><span class="czoom-title">${esc(title)}</span><span class="spacer"></span>
        ${/\.R$/.test(title) ? dlBtn('cz-dl', true) : ''}<button class="icon-btn dark" id="cz-copy" title="${esc(t('common.copy'))}" aria-label="${esc(t('common.copy'))}">${ICON.copy}</button>
        <button class="icon-btn dark" id="cz-x" title="${esc(t('code.shrink'))}" aria-label="${esc(t('code.shrink'))}">✕</button></div>
      <pre class="czoom-pre">${html}</pre></div>`;
    document.body.appendChild(ov);
    const win = $('.czoom-win', ov), r = fromEl ? fromEl.getBoundingClientRect() : null, w = win.getBoundingClientRect();
    if (r && w.width) { // start as the size and place of the button, then grow
      win.style.transformOrigin = 'top left';
      win.style.transform = `translate(${r.left - w.left}px, ${r.top - w.top}px) scale(${Math.max(.05, r.width / w.width)}, ${Math.max(.05, r.height / w.height)})`;
    }
    ov.dataset.from = r ? JSON.stringify([r.left - w.left, r.top - w.top, r.width / w.width, r.height / w.height]) : '';
    requestAnimationFrame(() => requestAnimationFrame(() => { ov.classList.add('open'); win.style.transform = ''; }));
    iconCopy($('#cz-copy', ov), getText);
    if ($('#cz-dl', ov)) $('#cz-dl', ov).onclick = () => downloadText(title, getText());
    $('#cz-x', ov).onclick = () => closeCodeZoom();
    ov.addEventListener('mousedown', e => { if (e.target === ov) closeCodeZoom(); });
    setTimeout(() => $('#cz-x', ov) && $('#cz-x', ov).focus(), 50);
  }
  function closeCodeZoom(now) {
    const ov = $('#czoom'); if (!ov) return;
    if (now) { ov.remove(); return; }
    const win = $('.czoom-win', ov), f = ov.dataset.from && JSON.parse(ov.dataset.from);
    ov.classList.remove('open'); ov.classList.add('closing');
    if (f) win.style.transform = `translate(${f[0]}px, ${f[1]}px) scale(${Math.max(.05, f[2])}, ${Math.max(.05, f[3])})`;
    setTimeout(() => ov.remove(), 260);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#czoom')) { e.stopImmediatePropagation(); closeCodeZoom(); } }, true);
  function zoomBtn(id, dark) { return `<button class="icon-btn${dark ? ' dark' : ''}" id="${id}" title="${esc(t('code.enlarge'))}" aria-label="${esc(t('code.enlarge'))}">${ICON.expand}</button>`; }
  function iconCopy(btn, getText) {
    btn.onclick = e => {
      e.stopPropagation();
      const txt = getText();
      const done = () => {
        btn.classList.add('done'); btn.innerHTML = ICON.ok + `<span>${t('common.copied')}</span>`;
        clearTimeout(btn._t); btn._t = setTimeout(() => { btn.classList.remove('done'); btn.innerHTML = ICON.copy; }, 1800);
      };
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(done, done);
    };
  }
  function tableTSV(table) {
    return $$('tr', table).map(tr => $$('th,td', tr).map(c => c.textContent.replace(/^⚠\s*/, '').trim()).join('\t')).join('\n');
  }
  function wireTableCopy(root) { $$('.tcopy', root).forEach(b => iconCopy(b, () => tableTSV(b.closest('.xl-wrap').querySelector('table')))); }
  function mk(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function openModal(html, cls = '') {
    const root = $('#overlay-root');
    root.innerHTML = `<div class="overlay"><div class="modal ${cls}">${html}</div></div>`;
    const ov = $('.overlay', root);
    ov.addEventListener('mousedown', e => { if (e.target === ov && !ov.dataset.locked) closeModal(); });
    return $('.modal', root);
  }
  function closeModal() { $('#overlay-root').innerHTML = ''; }

  // ---------------- diagram ----------------
  const R = 44, IW = 70, IH = 30;
  function cById(m, id) { return m.constructs.find(c => c.id === id); }
  function indPos(c) {
    const n = c.ind.length, out = [];
    for (let i = 0; i < n; i++) {
      const o = i - (n - 1) / 2;
      const cu = c.ipos && c.ipos[c.ind[i]];
      if (cu) { out.push([c.x + cu[0], c.y + cu[1]]); continue; }
      if (c.side === 'left') out.push([c.x - 150, c.y + o * 34]);
      else if (c.side === 'right') out.push([c.x + 150, c.y + o * 34]);
      else if (c.side === 'top') out.push([c.x + o * 76, c.y - 108]);
      else out.push([c.x + o * 76, c.y + 108]);
    }
    return out;
  }
  function circEdge(cx, cy, tx, ty, r = R) { const dx = tx - cx, dy = ty - cy, L = Math.hypot(dx, dy) || 1; return [cx + dx / L * r, cy + dy / L * r]; }
  function rectEdge(cx, cy, tx, ty, w = IW, h = IH) {
    const dx = tx - cx, dy = ty - cy; const s = Math.min((w / 2) / Math.abs(dx || 1e-6), (h / 2) / Math.abs(dy || 1e-6));
    return [cx + dx * s, cy + dy * s];
  }
  function pathMid(m, p) {
    const A = cById(m, p.from), B = cById(m, p.to);
    const a = circEdge(A.x, A.y, B.x, B.y), b = circEdge(B.x, B.y, A.x, A.y, R + 2);
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  }

  // Construct name position: default under the circle (above when indicators sit below); c.npos = dragged offset
  function namePos(c) {
    if (c.npos) return [c.x + c.npos[0], c.y + c.npos[1]];
    return [c.x, c.side === 'bottom' ? c.y - 44 - 16 : c.y + 44 + 18];
  }
  function renderDiagram(svg, m, o = {}) {
    const pre = svg.id;
    svg.innerHTML = '';
    if (!o.editable) { const b = bbox(m); svg.setAttribute('viewBox', `${b[0]} ${b[1]} ${b[2]} ${b[3]}`); }
    const defs = mk('defs', {}, svg);
    [['path', '#1A1A1A'], ['meas', '#1A1A1A'], ['mod', '#1A1A1A'], ['sel', '#0B5CC2'], ['ns', '#1A1A1A']].forEach(([n, c]) => {
      const mkr = mk('marker', { id: `${pre}-${n}`, viewBox: '0 0 10 10', refX: n === 'mod' ? 10 : 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
      mk('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, mkr);
    });
    const gL = mk('g', {}, svg), gN = mk('g', {}, svg), gT = mk('g', {}, svg);
    const res = o.results ? D.res : null;
    const sel = o.sel || [];
    const bad = o.bad || new Set();

    // measurement model
    m.constructs.forEach(c => {
      indPos(c).forEach(([x, y], i) => {
        const name = c.ind[i];
        const ce = circEdge(c.x, c.y, x, y), re = rectEdge(x, y, c.x, c.y);
        const [a, b] = c.mode === 'formative' ? [re, ce] : [ce, re];
        mk('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'meas', 'marker-end': `url(#${pre}-meas)` }, gL);
        const g = mk('g', { class: 'indicator' + (sel.includes(`ind:${c.id}:${name}`) ? ' sel' : ''), 'data-ind': `${c.id}:${name}` }, gN);
        mk('rect', { x: x - IW / 2, y: y - IH / 2, width: IW, height: IH }, g);
        const it = mk('text', { x, y }, g); it.textContent = name;
        if (o.editable) { g.classList.add('editable'); g.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); o.onInd && o.onInd(c.id, name, x, y, it, e); }); }
        if (res && res.loadings[name] != null) {
          const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
          const lg = mk('g', { class: 'llabel' }, gT);
          mk('text', { x: mx, y: my }, lg).textContent = f3(res.loadings[name]);
        }
      });
    });
    // higher-order links
    m.constructs.filter(c => c.hoc).forEach(h => h.hoc.forEach(cid => {
      const ch = cById(m, cid); if (!ch) return;
      const a = circEdge(h.x, h.y, ch.x, ch.y), b = circEdge(ch.x, ch.y, h.x, h.y);
      mk('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'hocl', 'marker-end': `url(#${pre}-sel)` }, gL);
    }));
    // structural paths
    m.paths.forEach(p => {
      const a0 = cById(m, p.from), b0 = cById(m, p.to); if (!a0 || !b0) return;
      const a = circEdge(a0.x, a0.y, b0.x, b0.y), b = circEdge(b0.x, b0.y, a0.x, a0.y, R + 2);
      const isSel = sel.includes('path:' + p.id);
      const r = res && res.paths[p.id];
      const ns = r && r[2] >= 0.05;
      const cls = 'path' + (isSel ? ' sel' : '');
      mk('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cls, 'data-pid': p.id, 'marker-end': `url(#${pre}-${isSel ? 'sel' : 'path'})` }, gL);
      if (o.editable) {
        const hit = mk('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'hit', 'data-path': p.id }, gL);
        hit.addEventListener('pointerdown', e => { e.stopPropagation(); o.onPath && o.onPath(p.id, e); });
      }
      const lt = m.mods.some(md => md.path === p.id) ? 0.3 : 0.5;
      if (r) edgeLabel(gT, a[0] + (b[0] - a[0]) * lt, a[1] + (b[1] - a[1]) * lt, r, ns);
    });
    // moderators
    m.mods.forEach(md => {
      const p = m.paths.find(q => q.id === md.path), mc = cById(m, md.moderator); if (!p || !mc) return;
      const [mx, my] = pathMid(m, p);
      const a = circEdge(mc.x, mc.y, mx, my);
      const dx = mx - a[0], dy = my - a[1], L = Math.hypot(dx, dy) || 1;
      const ex = mx, ey = my; // arrow tip touches the moderated path at its midpoint
      mk('line', { x1: a[0], y1: a[1], x2: ex, y2: ey, class: 'mod', 'marker-end': `url(#${pre}-mod)` }, gL);
      if (o.editable) {
        const hit = mk('line', { x1: a[0], y1: a[1], x2: ex, y2: ey, class: 'hit' }, gL);
        hit.addEventListener('pointerdown', e => { e.stopPropagation(); o.onPath && o.onPath(p.id, e); });
      }
      const r = res && res.paths[md.id];
      if (r) {
        const bx = a[0] + (ex - a[0]) * 0.45, by = a[1] + (ey - a[1]) * 0.45;
        const txt = metricVal(r), w = txt.length * 7.2 + 12;
        const g = mk('g', { class: 'interaction' }, gT);
        mk('rect', { x: bx - w / 2, y: by - 11, width: w, height: 22 }, g);
        mk('text', { x: bx, y: by + 1 }, g).textContent = txt;
      }
    });
    // constructs
    m.constructs.forEach(c => {
      const g = mk('g', { class: 'construct' + (c.hoc ? ' hoc' : '') + (sel.includes(c.id) ? ' sel' : '') + (bad.has(c.id) ? ' bad' : ''), 'data-id': c.id }, gN);
      if (c.hoc) mk('circle', { cx: c.x, cy: c.y, r: R + 5, class: 'ring' }, g);
      mk('circle', { cx: c.x, cy: c.y, r: R, class: 'body' }, g);
      const r2 = res && res.r2[c.id];
      const [nx, ny] = namePos(c);
      const nt = mk('text', { x: nx, y: ny, class: 'name' + (o.editable ? ' movable' : '') }, g); nt.textContent = c.id;
      if (o.editable) nt.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); o.onNameDown ? o.onNameDown(c.id, e, nt) : o.onLabel && setTimeout(() => o.onLabel('construct', c.id, nt), 60); });
      if (r2) mk('text', { x: c.x, y: c.y + 1, class: 'r2' }, g).textContent = f3(r2[0]);
      if (o.editable) g.addEventListener('pointerdown', e => { e.stopPropagation(); o.onNode && o.onNode(c.id, e); });
    });
  }
  function bbox(m) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const add = (x, y, w, h) => { x0 = Math.min(x0, x - w); y0 = Math.min(y0, y - h); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); };
    m.constructs.forEach(c => { add(c.x, c.y, R + 30, R + 30); const np = namePos(c); add(np[0], np[1], 60, 14); indPos(c).forEach(([x, y]) => add(x, y, IW / 2, IH / 2)); });
    if (x0 > x1) return [0, 0, 960, 560];
    const pad = 24; return [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad];
  }
  function metricVal(r) { return app.metric === 'coef' ? `${f3(r[0])} (${f3(r[2])})` : app.metric === 't' ? r[1].toFixed(2) : 'p ' + f3(r[2]); }
  function edgeLabel(g0, x, y, r, ns) {
    const g = mk('g', { class: 'elabel ' + (ns ? 'ns' : 'sig') }, g0);
    const txt = metricVal(r);
    mk('text', { x, y }, g).textContent = txt;
  }

  // ---------------- router ----------------
  const ADMIN = ['admin-models', 'admin-detail', 'admin-stats', 'admin-settings', 'admin-users'];
  function route() {
    const raw = (location.hash || '#home').slice(1);
    const [name, q] = raw.split('?');
    let screen = name || 'home';
    if (ADMIN.includes(screen)) {
      showScreen('admin');
      $$('[data-anav]').forEach(a => a.classList.toggle('on', a.dataset.anav === screen || (screen === 'admin-detail' && a.dataset.anav === 'admin-models')));
      ({ 'admin-models': renderAdminModels, 'admin-detail': () => renderAdminDetail(q), 'admin-stats': renderAdminStats, 'admin-settings': renderAdminSettings, 'admin-users': renderAdminUsers })[screen]();
      $('#topbar-extra').innerHTML = `<span class="badge blue">${t('admin.badge')}</span>`;
      $('#tb-model').classList.add('hidden'); $('#acct').classList.add('hidden');
      return;
    }
    $('#topbar-extra').innerHTML = '';
    $('#acct').classList.toggle('hidden', screen === 'admin-login');
    $('#tb-model').classList.toggle('hidden', !['editor', 'results', 'upload'].includes(screen));
    syncTopName(); drawAcct();
    if (!document.querySelector(`[data-screen="${screen}"]`)) screen = 'home';
    showScreen(screen);
    ({ home: renderHome, upload: renderUpload, editor: renderEditor, results: renderResults, shared: renderShared, 'admin-login': () => { $('#login-error').innerHTML = ''; }, login: renderLogin, 'my-models': renderMyModels, signup: () => renderSignup(q), profile: renderProfile })[screen]();
    if (screen === 'editor' && q === 'save') setTimeout(openSave, 50);
  }
  function showScreen(s) { if (s !== 'home') homeShown = false; $$('.screen').forEach(el => el.classList.toggle('on', el.dataset.screen === s)); window.scrollTo(0, 0); $('#flowmap').classList.add('hidden'); }
  window.addEventListener('hashchange', route);

  // ---------------- M1 Home ----------------
  let homeShown = false;
  function renderHome() {
    renderDiagram($('#hero-svg'), D.model, { results: true });
    renderFooter();
    if (!homeShown) countUpStats();   // only when the home screen is newly shown, not on language switch
    homeShown = true;
  }
  // Site footer: copyright, licence, address, contact (sample values from SITE_INFO; real app: database).
  // Real app: the admin link is shown only to a signed-in user with the admin role; admins otherwise sign in at their own URL (#admin-login here).
  // Prototype: the link stays visible for everyone (marked "prototype only") so the admin screens can be tested.
  function renderFooter() {
    const S = window.SITE_INFO, L = app.lang, v = x => (x && typeof x === 'object') ? (x[L] || x.vi) : x;
    const isAdmin = !!(app.user && app.user.role === 'admin');
    $('#site-foot').innerHTML = `
      <div class="foot-grid">
        <div class="foot-brand"><div class="foot-name">${esc(t('brand.name'))}</div><p>${esc(t('foot.about'))}</p><p class="foot-note">🔒 ${esc(t('home.foot'))}</p></div>
        <div><h4>${esc(t('foot.contact'))}</h4><dl>
          <dt>${esc(t('foot.address'))}</dt><dd>${esc(v(S.address))}</dd>
          <dt>${esc(t('foot.email'))}</dt><dd><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></dd>
          <dt>${esc(t('foot.phone'))}</dt><dd><a href="tel:${esc(S.phone.replace(/[^\d+]/g, ''))}">${esc(S.phone)}</a></dd>
          <dt>${esc(t('foot.hours'))}</dt><dd>${esc(v(S.hours))}</dd></dl></div>
        <div><h4>${esc(t('foot.legal'))}</h4><p>${esc(v(S.owner))}</p><p>${esc(v(S.licence))}</p><p>${esc(v(S.responsible))}</p></div>
        <div><h4>${esc(t('foot.links'))}</h4><ul class="foot-links">
          ${['terms', 'privacy', 'oss', 'guide'].map(k => `<li><a href="#" data-foot="${k}">${esc(t('foot.' + k))}</a></li>`).join('')}
          ${isAdmin ? `<li><a href="#admin-login">${esc(t('home.admin'))}</a></li>` : `<li class="foot-proto"><a href="#admin-login">${esc(t('home.admin'))}</a> <span>${esc(t('foot.adminProto'))}</span></li>`}</ul></div>
      </div>
      <div class="foot-bottom"><span>${esc(t('foot.copy', { y: S.year, o: v(S.owner) }))}</span><span class="foot-sample">${esc(t('foot.sample'))}</span></div>`;
    $$('[data-foot]', $('#site-foot')).forEach(a => a.onclick = e => { e.preventDefault(); toast(t('foot.soon')); });
  }
  // Stat numbers (10 · 5.000 · 0 đ) roll to their value with an ease-out, then settle on the exact i18n text.
  function countUpStats() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    $$('.hero-stats b').forEach((el, i) => {
      const final = el.textContent;
      const m = final.match(/^(\D*)([\d.,]+)(\D*)$/);
      if (!m) return;
      const target = parseInt(m[2].replace(/[.,]/g, ''), 10);
      const sep = /[.,]/.test(m[2]) ? m[2].replace(/\d/g, '')[0] : (app.lang === 'vi' ? '.' : ',');
      const from = target === 0 ? (app.lang === 'vi' ? 1000000 : 1000) : 0;   // "0 đ" counts down from 1.000.000 đ ($1,000 in English) to show it is free
      const fmt = n => m[1] + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep) + m[3];
      const dur = 1600, delay = 250 + i * 160, ease = x => 1 - Math.pow(1 - x, 4);
      const token = (el._countTok = (el._countTok || 0) + 1);
      el.textContent = fmt(from);
      const t0 = performance.now() + delay;
      const step = now => {
        if (el._countTok !== token) return;
        const k = Math.min(1, Math.max(0, (now - t0) / dur));
        el.textContent = k >= 1 ? final : fmt(Math.round(from + (target - from) * ease(k)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  $('#btn-open-file').onclick = () => $('#open-file-input').click();
  $('#open-file-input').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const j = JSON.parse(rd.result);
        if (!j.diagram || !j.format_version) throw 0;
        app.model = j.diagram; app.name = j.name || ''; app.dataLoaded = !!j.data;
        toast(t('toast.opened', { name: f.name })); location.hash = '#editor';
      } catch (err) { toast(t('toast.badFile')); }
    };
    rd.readAsText(f); e.target.value = '';
  };
  $('#btn-open-link').onclick = () => { app.sharedState = 'ok'; location.hash = '#shared'; };

  // ---------------- M2 Upload ----------------
  function renderUpload() {
    $('#upload-priv').innerHTML = '🔒 ' + t(app.user ? 'priv.dataUser' : 'priv.dataAnon');
    $('#upload-result').classList.toggle('hidden', !app.dataLoaded);
    if (app.dataLoaded) showPreview();
  }
  function loadData(fileName, src) {
    $('#upload-error').innerHTML = '';
    app.dataSrc = src || null;
    $('#file-src').classList.toggle('hidden', !src); $('#btn-relink').classList.toggle('hidden', !src);
    if (src) $('#file-src').textContent = t('upload.src', { p: src === 'gs' ? 'Google Sheets' : 'Microsoft Excel' });
    app.dataLoaded = true; $('#file-name').textContent = fileName;
    $('#upload-result').classList.remove('hidden'); showPreview();
    toast(t('toast.loaded'));
  }
  function showPreview() {
    $('#file-rows').textContent = t('upload.rows', { n: 250 });
    $('#file-cols').textContent = t('upload.cols', { n: D.columns.length });
    const imp = {}; D.imputed.forEach(c => { imp[c.row + ':' + c.col] = c.value; });
    let h = '<thead><tr><th>#</th>' + D.columns.map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>';
    D.rows.forEach((r, i) => {
      h += `<tr><td>${i + 1}</td>` + r.map((v, j) => {
        const k = (i + 1) + ':' + D.columns[j];
        return k in imp ? `<td class="imputed" title="${esc(t('upload.cellTip'))}">${imp[k].toFixed(2)}</td>` : `<td>${v}</td>`;
      }).join('') + '</tr>';
    });
    $('#preview-table').innerHTML = h + '</tbody>';
    $('#imputed-list').innerHTML = D.imputed.map(c => `<li>${t('upload.cellLine', { col: c.col, row: c.row, v: c.value.toFixed(2) })}</li>`).join('');
  }
  const dz = $('#dropzone');
  $('#btn-pick').onclick = e => { e.stopPropagation(); $('#data-input').click(); };
  dz.onclick = () => $('#data-input').click();
  $('#btn-sample').onclick = e => { e.stopPropagation(); loadData('mobi.csv'); };
  $('#data-input').onchange = e => { const f = e.target.files[0]; if (f) loadData(f.name); e.target.value = ''; };
  dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
  dz.ondragleave = () => dz.classList.remove('over');
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); const f = e.dataTransfer.files[0]; loadData(f ? f.name : 'mobi.csv'); };
  // ---- Import from a Google Sheets / Excel online link (answers of Google Forms or Microsoft Forms) ----
  function linkKind(u) {
    if (/docs\.google\.com\/spreadsheets\//i.test(u)) return 'gs';
    if (/(1drv\.ms|onedrive\.live\.com|sharepoint\.com|office\.com|live\.com)/i.test(u)) return 'ms';
    return null;
  }
  function linkError(k) { $('#upload-error').innerHTML = `<div class="alert err"><span class="ico">⛔</span><div><b>${t('upload.linkErrT')}</b><br>${t(k)}</div></div>`; }
  function importLink(u, forceErr) {
    const k = linkKind(u);
    if (!u) return linkError('upload.linkEmpty');
    if (!k) return linkError('upload.linkBad');
    if (forceErr) return linkError('upload.linkNoShare');
    const b = $('#btn-link'); b.disabled = true; b.textContent = t('upload.linkLoading');
    setTimeout(() => { b.disabled = false; b.textContent = t('upload.linkGo'); loadData(k === 'gs' ? t('upload.gsName') : t('upload.msName'), k); }, 700);
  }
  $('#btn-link').onclick = () => importLink($('#link-url').value.trim());
  $('#link-url').onkeydown = e => { if (e.key === 'Enter') importLink(e.target.value.trim()); };
  const DEMO_LINKS = { gs: 'https://docs.google.com/spreadsheets/d/1AbC-khao-sat-mobi/edit#gid=0', ms: 'https://1drv.ms/x/s!Khao-sat-mobi', noshare: 'https://docs.google.com/spreadsheets/d/1XyZ-chua-chia-se/edit', bad: 'https://forms.gle/khao-sat-mobi' };
  $$('[data-linkdemo]').forEach(b => b.onclick = () => { const d = b.dataset.linkdemo; $('#link-url').value = DEMO_LINKS[d]; importLink(DEMO_LINKS[d], d === 'noshare'); });
  $('#btn-relink').onclick = () => { toast(t('toast.relinked', { n: 12 })); };
  $('#btn-imputed').onclick = () => $('#imputed-list').classList.toggle('hidden');
  $$('[data-err]').forEach(b => b.onclick = () => {
    const k = b.dataset.err === 'text' ? 'upload.errText' : 'upload.errSize';
    $('#upload-error').innerHTML = `<div class="alert err"><span class="ico">⛔</span><div><b>${t('upload.errTitle')}</b><br>${t(k)}</div></div>`;
  });

  // ---------------- M3 Editor ----------------
  function snapshot() { app.hist.push(JSON.stringify(app.model)); if (app.hist.length > 50) app.hist.shift(); app.future = []; }
  function undo() { if (!app.hist.length) return; app.future.push(JSON.stringify(app.model)); app.model = JSON.parse(app.hist.pop()); app.sel = []; drawEditor(); }
  function redo() { if (!app.future.length) return; app.hist.push(JSON.stringify(app.model)); app.model = JSON.parse(app.future.pop()); app.sel = []; drawEditor(); }
  $('#btn-undo').onclick = undo; $('#btn-redo').onclick = redo;

  function renderEditor() {
    $('#issues').innerHTML = '';
    setMode(null);
    drawEditor();
  }
  // ---- Model name, top-right of the header (editable in place) ----
  function syncTopName() { $('#tb-priv').classList.toggle('hidden', !app.user); const i = $('#tb-name'); i.value = app.name; i.placeholder = t('save.anon', { d: app.anonStamp || (app.anonStamp = nowStamp()) }); }
  $('#tb-name').oninput = e => { app.name = e.target.value; };
  $('#tb-name').onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') e.target.blur(); };
  $('#tb-model').onclick = () => $('#tb-name').focus();
  // ---- Account button (top-right) ----
  function drawAcct() {
    const box = $('#acct');
    if (!app.user) { box.innerHTML = `<a class="btn sm" href="#login">${t('user.signIn')}</a>`; return; }
    const ini = app.user.name.split(' ').pop()[0];
    box.innerHTML = `<button class="btn sm acct-btn" id="acct-btn"><span class="avatar">${esc(ini)}</span>${esc(app.user.name)} ▾</button>
      <div class="menu hidden" id="acct-menu"><div class="small muted" style="padding:6px 10px">${esc(app.user.email)}</div>
        <button data-go="#my-models">🗂 ${t('user.myModels')}</button><button data-go="#profile">👤 ${t('profile.title')}</button><button data-go="#upload">＋ ${t('home.new')}</button><button id="acct-out">↩ ${t('admin.logout')}</button></div>`;
    $('#acct-btn').onclick = e => { e.stopPropagation(); $('#acct-menu').classList.toggle('hidden'); };
    $$('#acct-menu [data-go]').forEach(b => b.onclick = () => { location.hash = b.dataset.go; });
    $('#acct-out').onclick = () => { app.user = null; toast(t('toast.signedOut')); location.hash = '#home'; drawAcct(); };
  }
  document.addEventListener('click', () => { const m = $('#acct-menu'); if (m) m.classList.add('hidden'); });
  $('#btn-ulogin').onclick = () => { app.user = { name: 'Nguyễn Thị Lan', email: 'lan@truong.edu.vn', org: 'Trường Đại học Ngân hàng', via: 'password', linked: ['google'] }; toast(t('toast.signedIn', { n: app.user.name })); location.hash = '#my-models'; };
  // ---- Quick sign-in with Google / Microsoft (Apple left out for now) ----
  const SSO = {
    google: { name: 'Google', ico: '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>' },
    microsoft: { name: 'Microsoft', ico: '<svg width="17" height="17" viewBox="0 0 21 21" aria-hidden="true"><rect x="1" y="1" width="9" height="9" fill="#F25022"/><rect x="11" y="1" width="9" height="9" fill="#7FBA00"/><rect x="1" y="11" width="9" height="9" fill="#00A4EF"/><rect x="11" y="11" width="9" height="9" fill="#FFB900"/></svg>' }
  };
  const ssoButtons = verb => Object.keys(SSO).map(k => `<button class="btn sso-btn" data-sso="${k}">${SSO[k].ico}<span>${t(verb, { p: SSO[k].name })}</span></button>`).join('');
  // the provider gives back a name and an email (prototype values)
  const SSO_PROFILE = { google: { name: 'Trần Minh Khoa', email: 'khoa.tran@gmail.com' }, microsoft: { name: 'Trần Minh Khoa', email: 'khoa.tran@outlook.com' } };
  function ssoSignIn(k) {
    if (app.ssoKnown) { // account already exists: sign straight in
      const pr = SSO_PROFILE[k]; app.user = { name: pr.name, email: pr.email, org: '', via: k, linked: [k] };
      toast(t('toast.signedIn', { n: app.user.name })); location.hash = '#my-models'; return;
    }
    location.hash = '#signup?via=' + k; // first time with this account: finish sign-up
  }
  function bindSso(root) { $$('[data-sso]', root).forEach(b => b.onclick = () => ssoSignIn(b.dataset.sso)); }
  function renderLogin() {
    $('#ulogin-error').innerHTML = '';
    $('#sso-login').innerHTML = ssoButtons('user.continueWith'); bindSso($('#sso-login'));
    $$('[data-ssoknown]').forEach(b => { b.classList.toggle('on', (b.dataset.ssoknown === '1') === app.ssoKnown); b.onclick = () => { app.ssoKnown = b.dataset.ssoknown === '1'; renderLogin(); }; });
  }
  $('#forgot-pw').onclick = e => { e.preventDefault(); toast(t('toast.resetSent')); };
  function renderSignup(q) {
    const via = new URLSearchParams(q || '').get('via'), box = $('#signup-body');
    const pr = via && SSO_PROFILE[via];
    box.innerHTML = `<h2>${t('signup.title')}</h2>
      ${pr ? `<div class="alert info"><span class="ico">${SSO[via].ico}</span><div>${t('signup.viaNote', { p: SSO[via].name, e: esc(pr.email) })}</div></div>`
           : `<div class="sso">${ssoButtons('signup.with')}</div><div class="or-sep"><span>${t('user.or')}</span></div>`}
      <div id="su-err"></div>
      <div class="field"><label>${t('admin.fullName')}</label><input class="input" id="su-name" value="${pr ? esc(pr.name) : ''}"></div>
      <div class="field"><label>Email</label><input class="input" id="su-email" type="email" value="${pr ? esc(pr.email) : ''}" ${pr ? 'readonly' : ''}>${pr ? `<div class="hint">${t('signup.emailFrom', { p: SSO[via].name })}</div>` : ''}</div>
      ${pr ? '' : `<div class="field"><label>${t('admin.password')}</label><input class="input" id="su-pw" type="password"><div class="hint">${t('signup.pwHint')}</div></div>`}
      <div class="field"><label>${t('profile.org')} <span class="muted small">(${t('common.optional')})</span></label><input class="input" id="su-org" placeholder="${esc(t('profile.orgPh'))}"></div>
      <label class="row small" style="align-items:flex-start"><input type="checkbox" id="su-terms" style="margin-top:3px"> <span>${t('signup.terms')}</span></label>
      <button class="btn primary lg" style="width:100%" id="su-go">${t('signup.create')}</button>
      <p class="center small">${t('signup.haveAcc')} <a href="#login">${t('user.signIn')}</a></p>
      <p class="muted small center">🔒 ${t('signup.privacy')}</p>`;
    bindSso(box);
    $('#su-go').onclick = () => {
      const name = $('#su-name').value.trim(), email = $('#su-email').value.trim(), err = m => { $('#su-err').innerHTML = `<div class="alert err"><span class="ico">⛔</span><div>${m}</div></div>`; };
      if (!name || !/^\S+@\S+\.\S+$/.test(email)) return err(t('admin.newErr'));
      if (!pr && ($('#su-pw').value || '').length < 8) return err(t('signup.pwShort'));
      if (!$('#su-terms').checked) return err(t('signup.needTerms'));
      app.user = { name, email, org: $('#su-org').value.trim(), via: via || 'password', linked: via ? [via] : [] };
      app.myModels = []; toast(t('signup.done', { n: name })); location.hash = '#my-models';
    };
  }
  // ---- M10 Profile: personal info, sign-in methods, theme ----
  function renderProfile() {
    const box = $('#profile-body');
    if (!app.user) { box.innerHTML = `<div class="card card-pad" style="text-align:center;padding:60px 20px"><div style="font-size:34px">🔐</div><h2 style="margin-top:10px">${t('user.needLoginT')}</h2><p class="muted" style="margin:8px auto 20px;max-width:460px">${t('profile.needLogin')}</p><a class="btn primary" href="#login">${t('user.signIn')}</a></div>`; return; }
    const u = app.user, ini = u.name.split(' ').pop()[0], pal = getPalette(), light = document.documentElement.classList.contains('light');
    const sw = { jade: ['#03251B', '#007A54', '#5FD6A4'], night: ['#061323', '#1E90FF', '#EFE7D4'], blue: ['#021C26', '#006885', '#5CC6E4'] };
    box.innerHTML = `<div class="row" style="margin-bottom:6px"><h2>${t('profile.title')}</h2></div>
      <div class="priv-note" style="margin-bottom:16px">🔒 ${t('priv.profile')}</div>
      <div class="profile-grid">
        <div class="card card-pad stack">
          <h3>${t('profile.info')}</h3>
          <div class="row"><span class="avatar big">${esc(ini)}</span><div><b>${esc(u.name)}</b><div class="small muted">${esc(u.email)}</div></div></div>
          <div class="field"><label>${t('admin.fullName')}</label><input class="input" id="pf-name" value="${esc(u.name)}"></div>
          <div class="field"><label>Email</label><input class="input" value="${esc(u.email)}" readonly><div class="hint">${t(u.via === 'password' ? 'profile.emailHint' : 'profile.emailSso')}</div></div>
          <div class="field"><label>${t('profile.org')}</label><input class="input" id="pf-org" value="${esc(u.org || '')}" placeholder="${esc(t('profile.orgPh'))}"></div>
          <div class="field"><label>${t('profile.lang')}</label><div class="seg" id="pf-lang"><button data-l="vi" class="${app.lang === 'vi' ? 'on' : ''}">Tiếng Việt</button><button data-l="en" class="${app.lang === 'en' ? 'on' : ''}">English</button></div></div>
          ${u.via === 'password' ? `<button class="btn" id="pf-pw" style="align-self:flex-start">${t('profile.changePw')}</button>` : ''}
          <div class="row"><span class="spacer"></span><button class="btn primary" id="pf-save">${t('profile.save')}</button></div>
        </div>
        <div class="stack">
          ${IS_CREATIVE ? `<div class="card card-pad stack">
            <h3>${t('profile.theme')}</h3>
            <p class="small muted">${t('profile.themeSub')}</p>
            <div class="theme-cards">${PALETTES.map(k => `<button class="theme-card ${k === pal ? 'on' : ''}" data-pal="${k}" aria-pressed="${k === pal}">
              <span class="tc-swatch" style="background:${sw[k][0]}"><i style="background:${sw[k][1]}"></i><i style="background:${sw[k][2]}"></i></span>
              <b>${t('theme.p.' + k)}</b><span class="small muted">${t('theme.pd.' + k)}</span></button>`).join('')}</div>
            <div class="field"><label>${t('profile.mode')}</label><div class="seg" id="pf-mode"><button data-m="dark" class="${light ? '' : 'on'}">☾ ${t('profile.dark')}</button><button data-m="light" class="${light ? 'on' : ''}">☀ ${t('profile.light')}</button></div><div class="hint">${t('profile.modeHint')}</div></div>
          </div>` : ''}
          <div class="card card-pad stack">
            <h3>${t('profile.methods')}</h3>
            ${Object.keys(SSO).map(k => { const on = (u.linked || []).includes(k); return `<div class="row method"><span class="m-ico">${SSO[k].ico}</span><b>${SSO[k].name}</b><span class="spacer"></span>${on ? `<span class="badge green">✓ ${t('profile.linked')}</span>` : `<button class="btn sm" data-link="${k}">${t('profile.link')}</button>`}</div>`; }).join('')}
            <div class="row method"><span class="m-ico">🔑</span><b>${t('profile.pwMethod')}</b><span class="spacer"></span>${u.via === 'password' ? `<span class="badge green">✓ ${t('profile.linked')}</span>` : `<button class="btn sm" id="pf-setpw">${t('profile.setPw')}</button>`}</div>
          </div>
          <div class="card card-pad stack">
            <h3>${t('profile.danger')}</h3>
            <p class="small muted">${t('profile.delD')}</p>
            <button class="btn danger" style="align-self:flex-start" id="pf-del">${t('profile.del')}</button>
          </div>
        </div>
      </div>`;
    $$('#pf-lang [data-l]').forEach(b => b.onclick = () => setLang(b.dataset.l));
    $$('[data-pal]', box).forEach(b => b.onclick = () => { localStorage.setItem('plsweb.palette', b.dataset.pal); applyTheme(); toast(t('toast.themeSet', { n: t('theme.p.' + b.dataset.pal) })); renderProfile(); });
    $$('#pf-mode [data-m]').forEach(b => b.onclick = () => { localStorage.setItem('plsweb.theme', b.dataset.m); applyTheme(); renderProfile(); });
    $$('[data-link]', box).forEach(b => b.onclick = () => { u.linked = (u.linked || []).concat(b.dataset.link); toast(t('toast.linked', { p: SSO[b.dataset.link].name })); renderProfile(); });
    const pw = $('#pf-pw') || $('#pf-setpw'); if (pw) pw.onclick = () => toast(t('toast.resetSent'));
    $('#pf-save').onclick = () => { const n = $('#pf-name').value.trim(); if (n) u.name = n; u.org = $('#pf-org').value.trim(); drawAcct(); toast(t('toast.profileSaved')); renderProfile(); };
    $('#pf-del').onclick = () => {
      openModal(`<div class="modal-head"><h2>${t('profile.del')}</h2></div><div class="modal-body"><p>${t('profile.delBody')}</p></div>
        <div class="modal-foot"><button class="btn" id="pd-c">${t('common.cancel')}</button><button class="btn danger-solid" id="pd-ok">${t('admin.delete')}</button></div>`);
      $('#pd-c').onclick = closeModal; $('#pd-ok').onclick = () => { closeModal(); app.user = null; toast(t('toast.accDeleted')); location.hash = '#home'; };
    };
  }
  $('#btn-ulogin-fail').onclick = () => { $('#ulogin-error').innerHTML = `<div class="alert err"><span class="ico">⛔</span><div>${t('admin.wrong')}</div></div>`; };
  $('#btn-ulogin-locked').onclick = () => { $('#ulogin-error').innerHTML = `<div class="alert err"><span class="ico">🔒</span><div>${t('user.locked')}</div></div>`; };
  // ---- M8 My models ----
  function renderMyModels() {
    const box = $('#my-body');
    if (!app.user) {
      box.innerHTML = `<div class="card card-pad" style="text-align:center;padding:60px 20px"><div style="font-size:34px">🔐</div><h2 style="margin-top:10px">${t('user.needLoginT')}</h2>
        <p class="muted" style="margin:8px auto 20px;max-width:460px">${t('user.needLoginD')}</p><a class="btn primary" href="#login">${t('user.signIn')}</a></div>`; return;
    }
    box.innerHTML = `<div class="row" style="margin-bottom:6px;flex-wrap:wrap"><h2>${t('user.myModels')}</h2><span class="badge">${app.myModels.length}</span><span class="spacer"></span><a class="btn primary" href="#upload">${t('home.new')}</a></div>
      <div class="priv-note" style="margin-bottom:16px">🔒 ${t('user.myNote')}</div>
      <div class="card" style="overflow:hidden"><table class="list"><thead><tr><th>${t('admin.cName')}</th><th>${t('user.cUpdated')}</th><th>${t('admin.cLevel')}</th><th>${t('user.cAccess')}</th><th></th></tr></thead><tbody>
      ${app.myModels.length ? app.myModels.map((m, i) => `<tr><td><b>${esc(m.name)}</b></td><td>${m.created}</td><td>${lvlBadge(m.level)}</td>
        <td>${m.priv ? `<span class="badge pill-priv">🔒 ${t('user.private')}</span>` : `<span class="badge green">🔗 ${t('user.linkShared')}</span>`}</td>
        <td style="text-align:right;white-space:nowrap"><button class="btn sm" data-open="${i}">${t('user.open')}</button> <button class="btn sm" data-share="${i}">${t(m.priv ? 'user.makeLink' : 'user.makePrivate')}</button> <button class="btn sm danger" data-del="${i}">${t('admin.delete')}</button></td></tr>`).join('')
        : `<tr><td colspan="5" class="muted" style="text-align:center;padding:30px">${t('user.empty')}</td></tr>`}</tbody></table></div>`;
    $$('[data-open]', box).forEach(b => b.onclick = () => { const m = app.myModels[b.dataset.open]; app.model = JSON.parse(JSON.stringify(D.model)); app.name = m.name; app.dataLoaded = m.level >= 2; app.hasResults = m.level === 3; location.hash = '#editor'; });
    $$('[data-share]', box).forEach(b => b.onclick = () => { const m = app.myModels[b.dataset.share]; m.priv = !m.priv; toast(t(m.priv ? 'toast.madePrivate' : 'toast.madeLink')); renderMyModels(); });
    $$('[data-del]', box).forEach(b => b.onclick = () => {
      const m = app.myModels[b.dataset.del];
      openModal(`<div class="modal-head"><h2>${t('admin.delTitle')}</h2></div><div class="modal-body"><p>${t('user.delBody', { n: esc(m.name) })}</p></div>
        <div class="modal-foot"><button class="btn" id="dl-c">${t('common.cancel')}</button><button class="btn danger-solid" id="dl-ok">${t('admin.delete')}</button></div>`);
      $('#dl-c').onclick = closeModal; $('#dl-ok').onclick = () => { app.myModels.splice(b.dataset.del, 1); closeModal(); toast(t('toast.deletedModel')); renderMyModels(); };
    });
  }

  function drawEditor(bad) {
    const svg = $('#editor-svg');
    const b = app.fit || [0, 0, 960, 560], z = app.zoom, w = b[2] / z, h = b[3] / z;
    svg.setAttribute('viewBox', `${b[0] + (b[2] - w) / 2 + app.pan[0]} ${b[1] + (b[3] - h) / 2 + app.pan[1]} ${w} ${h}`);
    $('#zoom-val').textContent = Math.round(z * 100) + '%';
    renderDiagram(svg, app.model, { editable: true, sel: app.sel, bad: bad || new Set(), onNode, onPath, onLabel, onInd, onNameDown });
    drawIndList(); drawProps(); updateCode(); drawPanelToggles();
  }
  // R syntax colours (RStudio "Tomorrow Night" style), used by every R code / output panel
  const R_KW = /^(function|if|else|for|while|repeat|in|next|break|return|library|require|TRUE|FALSE|NULL|NA|Inf|NaN)$/;
  function highlightR(src) {
    const re = /(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\b\d+(?:\.\d+)?(?:[eE][-+]?\d+)?\b)|(<-|->|\|>|%[^%\s]*%|[~=+*\/^$@:-]|==|!=|<=|>=)|([A-Za-z.][\w.]*)(\s*\()?/g;
    let out = '', last = 0, m;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index)); last = re.lastIndex;
      const [all, com, str, num, op, id, call] = m;
      if (com) out += `<span class="r-com">${esc(com)}</span>`;
      else if (str) out += `<span class="r-str">${esc(str)}</span>`;
      else if (num) out += `<span class="r-num">${num}</span>`;
      else if (op) out += `<span class="r-op">${esc(op)}</span>`;
      else if (id) {
        const next = src.slice(re.lastIndex).match(/^\s*=(?!=)/);
        if (R_KW.test(id)) out += `<span class="r-kw">${id}</span>${call ? esc(call) : ''}`;
        else if (call) out += `<span class="r-fn">${id}</span>${esc(call)}`;
        else if (next) out += `<span class="r-arg">${id}</span>`;
        else out += esc(id);
      } else out += esc(all);
    }
    return out + esc(src.slice(last));
  }
  // Console output: prompt lines get R colours, numbers and significance stars stand out
  function highlightOut(txt) {
    return txt.split('\n').map(l => {
      const pm = l.match(/^(>|\+) (.*)$/);
      if (pm) return `<span class="r-prompt">${pm[1]}</span> ${highlightR(pm[2])}`;
      return esc(l).replace(/(\*{1,3})(?=\s|$)/g, '<span class="r-sig">$1</span>').replace(/(^|[\s(])(-?\d+\.\d+)(?=[\s)]|$)/g, '$1<span class="r-num">$2</span>');
    }).join('\n');
  }
  function updateCode(flash) {
    const pre = $('#code-pre'); if (!pre) return;
    pre.innerHTML = highlightR(rCode());
    $('#code-stamp').textContent = t('code.updated', { d: nowStamp().slice(11) });
    if (flash) { pre.classList.remove('flash'); void pre.offsetWidth; pre.classList.add('flash'); }
  }
  $('#code-refresh').innerHTML = ICON.refresh; $('#code-copy').innerHTML = ICON.copy;
  $('#code-refresh').onclick = () => { updateCode(true); toast(t('toast.codeRefreshed')); };
  iconCopy($('#code-copy'), () => $('#code-pre').textContent);
  $('#code-zoom').innerHTML = ICON.expand; $('#code-dl').innerHTML = ICON.download;
  $('#code-dl').onclick = () => downloadText('mo-hinh.R', $('#code-pre').textContent);
  $('#code-zoom').onclick = e => openCodeZoom('mo-hinh.R', $('#code-pre').innerHTML, () => $('#code-pre').textContent, e.currentTarget);
  function svgPoint(e) {
    const svg = $('#editor-svg'); const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }
  function renameConstruct(old, nv) {
    nv = (nv || '').trim(); if (!nv || nv === old) return false;
    if (cById(app.model, nv)) { toast(t('toast.nameTaken', { n: nv })); return false; }
    snapshot(); cById(app.model, old).id = nv;
    app.model.paths.forEach(p => { if (p.from === old) p.from = nv; if (p.to === old) p.to = nv; });
    app.model.mods.forEach(m => { if (m.moderator === old) m.moderator = nv; });
    app.model.constructs.forEach(x => { if (x.hoc) x.hoc = x.hoc.map(h => (h === old ? nv : h)); });
    if (D.res.r2[old]) D.res.r2[nv] = D.res.r2[old];
    app.sel = [nv]; return true;
  }
  function renameIndicator(old, nv) {
    nv = (nv || '').trim(); if (!nv || nv === old) return false;
    if (D.columns.includes(nv)) { toast(t('toast.nameTaken', { n: nv })); return false; }
    snapshot(); D.columns[D.columns.indexOf(old)] = nv;
    app.model.constructs.forEach(c => { c.ind = c.ind.map(i => (i === old ? nv : i)); if (c.ipos && c.ipos[old]) { c.ipos[nv] = c.ipos[old]; delete c.ipos[old]; } });
    D.imputed.forEach(c => { if (c.col === old) c.col = nv; });
    if (D.res.loadings[old] != null) { D.res.loadings[nv] = D.res.loadings[old]; delete D.res.loadings[old]; }
    D.model.constructs.forEach(c => { c.ind = c.ind.map(i => (i === old ? nv : i)); });
    toast(t('toast.colRenamed', { o: old, n: nv })); return true;
  }
  function onLabel(kind, name, textEl) {
    if (app.mode) return;
    const wrap = $('#canvas-wrap'), r = textEl.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    const inp = document.createElement('input');
    inp.className = 'inline-edit'; inp.value = name;
    const w = Math.max(90, r.width + 40);
    Object.assign(inp.style, { left: (r.left - wr.left + r.width / 2 - w / 2) + 'px', top: (r.top - wr.top + r.height / 2 - 15) + 'px', width: w + 'px' });
    wrap.appendChild(inp); inp.focus(); inp.select();
    let done = false;
    const finish = ok => {
      if (done) return; done = true;
      const v = inp.value; inp.remove();
      if (ok) (kind === 'construct' ? renameConstruct : renameIndicator)(name, v);
      drawEditor();
    };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
    inp.addEventListener('blur', () => finish(true));
  }
  let drag = null, lastInd = { n: null, t: 0 };
  function onInd(cid, name, x, y, textEl, e) {
    if (app.mode) return;
    const key = `ind:${cid}:${name}`;
    if (e.shiftKey || e.ctrlKey || e.metaKey) { app.sel = app.sel.includes(key) ? app.sel.filter(s => s !== key) : app.sel.filter(s => !s.startsWith('path:')).concat(key); drawEditor(); return; }
    if (app.sel.includes(key) && app.sel.length > 1) { startGroupDrag(e); return; }
    const now = Date.now();
    if (lastInd.n === name && now - lastInd.t < 400) { lastInd = { n: null, t: 0 }; drag = null; setTimeout(() => onLabel('ind', name, textEl), 30); return; }
    lastInd = { n: name, t: now };
    app.sel = [key]; $$('#editor-svg g.indicator.sel, #editor-svg g.construct.sel').forEach(g => g.classList.remove('sel')); (textEl.parentNode || textEl).classList.add('sel'); drawProps();
    const p = svgPoint(e);
    drag = { kind: 'ind', cid, name, dx: x - p.x, dy: y - p.y, moved: false, before: JSON.stringify(app.model) };
  }
  // ---- multi-select helpers: app.sel holds construct ids, 'path:<id>' and 'ind:<construct>:<column>' ----
  const selCons = () => app.sel.filter(x => !x.startsWith('path:') && !x.startsWith('ind:'));
  const splitInd = k => { const r = k.slice(4), i = r.lastIndexOf(':'); return [r.slice(0, i), r.slice(i + 1)]; };
  // Move every selected construct and indicator together by the cursor delta
  function startGroupDrag(e) {
    const p = svgPoint(e), cons = selCons().map(id => cById(app.model, id)).filter(Boolean);
    const inds = app.sel.filter(x => x.startsWith('ind:')).map(splitInd).filter(([cid]) => !cons.some(c => c.id === cid)).map(([cid, name]) => {
      const c = cById(app.model, cid); if (!c) return null; const i = c.ind.indexOf(name); if (i < 0) return null;
      const [x, y] = indPos(c)[i]; return { c, name, ox: x - c.x, oy: y - c.y };
    }).filter(Boolean);
    drag = { kind: 'group', sx: p.x, sy: p.y, cons: cons.map(c => ({ c, x: c.x, y: c.y })), inds, moved: false, before: JSON.stringify(app.model) };
  }
  // Name label: a short click edits it, dragging more than 4 px moves it (offset kept per construct)
  function onNameDown(id, e, textEl) {
    if (app.mode) { onNode(id, e); return; }
    const c = cById(app.model, id), p = svgPoint(e), [nx, ny] = namePos(c);
    drag = { kind: 'name', id, textEl, sx: p.x, sy: p.y, dx: nx - p.x, dy: ny - p.y, moved: false, before: JSON.stringify(app.model) };
  }
  function onNode(id, e) {
    if (app.mode === 'connect') {
      if (!app.pending) { app.pending = id; app.sel = [id]; hint(t('hint.connect2')); drawEditor(); return; }
      if (app.pending !== id && !app.model.paths.some(p => p.from === app.pending && p.to === id)) {
        snapshot(); app.model.paths.push({ id: 'P' + Date.now(), from: app.pending, to: id }); toast(t('toast.pathAdded'));
      }
      if (app.sticky) { app.pending = null; app.sel = []; hint(t('hint.connect1') + ' · ' + t('hint.sticky')); drawEditor(); return; }
      app.pending = null; setMode(null); app.sel = []; drawEditor(); return;
    }
    if (app.mode === 'moderate') { app.pending = id; app.sel = [id]; hint(t('hint.moderate2')); drawEditor(); return; }
    if (e.shiftKey || e.ctrlKey || e.metaKey) { app.sel = app.sel.includes(id) ? app.sel.filter(s => s !== id) : app.sel.filter(s => !s.startsWith('path:')).concat(id); drawEditor(); return; }
    if (app.sel.includes(id) && app.sel.filter(s => !s.startsWith('path:')).length > 1) { startGroupDrag(e); return; }
    app.sel = [id];
    const c = cById(app.model, id), p = svgPoint(e);
    drag = { id, dx: c.x - p.x, dy: c.y - p.y, moved: false, before: JSON.stringify(app.model) };
    drawEditor();
  }
  function onPath(pid) {
    if (app.mode === 'moderate' && app.pending) {
      if (app.model.mods.some(x => x.moderator === app.pending && x.path === pid)) return;
      const pth = app.model.paths.find(x => x.id === pid);
      if (pth.from === app.pending || pth.to === app.pending) { toast(t('toast.modSelf')); return; }
      snapshot(); app.model.mods.push({ id: 'M' + Date.now(), moderator: app.pending, path: pid });
      toast(t('toast.modAdded'));
      if (app.sticky) { app.pending = null; app.sel = []; hint(t('hint.moderate1') + ' · ' + t('hint.sticky')); drawEditor(); return; }
      setMode(null); app.sel = []; drawEditor(); return; // one link per use, unless the button was double-clicked
    }
    app.sel = ['path:' + pid]; drawEditor();
  }
  const esvg = $('#editor-svg');
  // Connect mode: a live arrow follows the cursor from the chosen construct, and snaps to a target circle
  function drawRubber(e) {
    let ln = esvg.querySelector('#rubber');
    if (app.mode === 'moderate' && app.pending) { drawModRubber(e, ln); return; }
    if (app.mode !== 'connect' || !app.pending) { if (ln) ln.remove(); return; }
    const src = cById(app.model, app.pending); if (!src) return;
    const p = svgPoint(e), R = 44;
    const tgt = app.model.constructs.find(c => c.id !== src.id && Math.hypot(c.x - p.x, c.y - p.y) <= R + 6);
    const end = tgt ? [tgt.x, tgt.y] : [p.x, p.y];
    const dx = end[0] - src.x, dy = end[1] - src.y, d = Math.hypot(dx, dy);
    if (d < R + 4) { if (ln) ln.remove(); return; }
    const ux = dx / d, uy = dy / d, back = tgt ? R : 0;
    if (!ln) ln = mk('line', { id: 'rubber', class: 'rubber', 'marker-end': `url(#${esvg.id}-sel)` }, esvg);
    ln.setAttribute('x1', src.x + ux * R); ln.setAttribute('y1', src.y + uy * R);
    ln.setAttribute('x2', end[0] - ux * back); ln.setAttribute('y2', end[1] - uy * back);
    ln.setAttribute('class', 'rubber' + (tgt ? ' snap' : '')); ln.setAttribute('marker-end', `url(#${esvg.id}-sel)`);
  }
  // Moderate mode: dashed black arrow from the moderator follows the cursor; near a path it snaps to that path's midpoint
  function drawModRubber(e, ln) {
    const src = cById(app.model, app.pending); if (!src) { if (ln) ln.remove(); return; }
    const p = svgPoint(e), R = 44;
    const segDist = (px, py, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy || 1; const k = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / L)); return Math.hypot(px - a[0] - k * vx, py - a[1] - k * vy); };
    let best = null, bd = 14;
    app.model.paths.forEach(pt => {
      if (pt.from === src.id || pt.to === src.id) return;
      if (app.model.mods.some(x => x.moderator === src.id && x.path === pt.id)) return;
      const A = cById(app.model, pt.from), B = cById(app.model, pt.to); if (!A || !B) return;
      const d = segDist(p.x, p.y, [A.x, A.y], [B.x, B.y]); if (d < bd) { bd = d; best = pt; }
    });
    const end = best ? pathMid(app.model, best) : [p.x, p.y];
    const dx = end[0] - src.x, dy = end[1] - src.y, d = Math.hypot(dx, dy);
    if (d < R + 4) { if (ln) ln.remove(); return; }
    if (!ln) ln = mk('line', { id: 'rubber' }, esvg);
    ln.setAttribute('class', 'rubber mod-rubber' + (best ? ' snap' : ''));
    ln.setAttribute('marker-end', `url(#${esvg.id}-mod)`);
    ln.setAttribute('x1', src.x + dx / d * R); ln.setAttribute('y1', src.y + dy / d * R);
    ln.setAttribute('x2', end[0]); ln.setAttribute('y2', end[1]);
    esvg.querySelectorAll('line.path.hover').forEach(l => l.classList.remove('hover'));
    if (best) { const pl = esvg.querySelector(`line.path[data-pid="${best.id}"]`); if (pl) pl.classList.add('hover'); }
  }
  esvg.addEventListener('pointerleave', () => { const ln = esvg.querySelector('#rubber'); if (ln) ln.remove(); });
  esvg.addEventListener('pointermove', e => {
    drawRubber(e);
    if (!drag) return;
    const p = svgPoint(e);
    if (drag.kind === 'marquee') { drawMarquee(p); return; }
    if (drag.kind === 'group') {
      const dx = Math.round(p.x - drag.sx), dy = Math.round(p.y - drag.sy);
      if (!drag.moved && Math.hypot(dx, dy) < 3) return;
      drag.cons.forEach(o => { o.c.x = o.x + dx; o.c.y = o.y + dy; });
      drag.inds.forEach(o => { o.c.ipos = o.c.ipos || {}; o.c.ipos[o.name] = [o.ox + dx, o.oy + dy]; });
      drag.moved = true; lastInd = { n: null, t: 0 };
      renderDiagram(esvg, app.model, { editable: true, sel: app.sel, onNode, onPath, onLabel, onInd, onNameDown }); return;
    }
    if (drag.kind === 'name') {
      if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 4) return;
      const c = cById(app.model, drag.id);
      c.npos = [Math.round(p.x + drag.dx - c.x), Math.round(p.y + drag.dy - c.y)]; drag.moved = true;
    } else if (drag.kind === 'ind') {
      const c = cById(app.model, drag.cid); c.ipos = c.ipos || {};
      c.ipos[drag.name] = [Math.round(p.x + drag.dx - c.x), Math.round(p.y + drag.dy - c.y)];
      drag.moved = true; lastInd = { n: null, t: 0 };
    } else {
      const c = cById(app.model, drag.id);
      c.x = Math.round(p.x + drag.dx); c.y = Math.round(p.y + drag.dy); drag.moved = true;
    }
    renderDiagram(esvg, app.model, { editable: true, sel: app.sel, onNode, onPath, onLabel, onInd, onNameDown });
  });
  window.addEventListener('pointerup', () => {
    if (drag && drag.kind === 'marquee') { const d = drag; drag = null; if (!d.moved && !d.add) app.sel = []; drawEditor(); return; }
    if (drag && drag.kind === 'group' && !drag.moved) { drag = null; return; }
    if (drag && drag.kind === 'name' && !drag.moved) { const d = drag; drag = null; setTimeout(() => onLabel('construct', d.id, esvg.querySelector(`g.construct[data-id="${CSS.escape(d.id)}"] text.name`) || d.textEl), 60); return; }
    if (drag && drag.moved) { app.hist.push(drag.before); app.future = []; }
    drag = null;
  });
  // Marquee: drag on empty canvas to box-select constructs and indicators (Ctrl/Shift adds to the current selection)
  esvg.addEventListener('pointerdown', e => {
    if (app.mode || e.button !== 0) return;
    e.preventDefault();
    const p = svgPoint(e), add = e.ctrlKey || e.shiftKey || e.metaKey;
    drag = { kind: 'marquee', x0: p.x, y0: p.y, add, base: add ? app.sel.slice() : [], moved: false };
  });
  function drawMarquee(p) {
    const d = drag, x = Math.min(d.x0, p.x), y = Math.min(d.y0, p.y), w = Math.abs(p.x - d.x0), h = Math.abs(p.y - d.y0);
    if (!d.moved && w + h < 4) return;
    d.moved = true;
    const inBox = (px, py) => px >= x && px <= x + w && py >= y && py <= y + h, hits = [];
    app.model.constructs.forEach(c => {
      if (inBox(c.x, c.y)) hits.push(c.id);
      indPos(c).forEach(([ix, iy], i) => { if (inBox(ix, iy)) hits.push(`ind:${c.id}:${c.ind[i]}`); });
    });
    app.sel = [...new Set(d.base.filter(s => !s.startsWith('path:')).concat(hits))];
    renderDiagram(esvg, app.model, { editable: true, sel: app.sel, onNode, onPath, onLabel, onInd, onNameDown });
    mk('rect', { id: 'marquee', class: 'marquee', x, y, width: w, height: h }, esvg);
    drawProps();
  }
  document.addEventListener('keydown', e => {
    if (!$('[data-screen="editor"]').classList.contains('on')) return;
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { deleteSelected(); e.preventDefault(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.shiftKey ? redo() : undo(); e.preventDefault(); }
    if (e.key === 'Escape') { setMode(null); setHand(false); app.sel = []; drawEditor(); }
  });
  function deleteSelected() {
    if (!app.sel.length) return;
    snapshot();
    app.sel.forEach(s => {
      if (s.startsWith('ind:')) {
        const [cid, name] = splitInd(s), c = cById(app.model, cid); if (!c) return;
        c.ind = c.ind.filter(i => i !== name); if (c.ipos) delete c.ipos[name]; return;
      }
      if (s.startsWith('path:')) {
        const id = s.slice(5);
        app.model.paths = app.model.paths.filter(p => p.id !== id);
        app.model.mods = app.model.mods.filter(m => m.path !== id);
      } else {
        app.model.constructs = app.model.constructs.filter(c => c.id !== s);
        app.model.paths = app.model.paths.filter(p => p.from !== s && p.to !== s);
        app.model.mods = app.model.mods.filter(m => m.moderator !== s && app.model.paths.some(p => p.id === m.path));
        app.model.constructs.forEach(c => { if (c.hoc) c.hoc = c.hoc.filter(x => x !== s); });
      }
    });
    app.sel = []; toast(t('toast.deleted')); drawEditor();
  }
  function hint(msg) { const h = $('#canvas-hint'); h.textContent = msg; h.classList.toggle('hidden', !msg); }
  function setMode(m, sticky) {
    app.mode = m; app.pending = null; app.sticky = !!(m && sticky);
    if (m) setHand(false);
    $('#btn-connect').classList.toggle('primary', m === 'connect');
    $('#btn-moderate').classList.toggle('primary', m === 'moderate');
    $('#btn-connect').classList.toggle('sticky', m === 'connect' && app.sticky);
    $('#btn-moderate').classList.toggle('sticky', m === 'moderate' && app.sticky);
    const base = m === 'connect' ? t('hint.connect1') : m === 'moderate' ? t('hint.moderate1') : '';
    hint(base && app.sticky ? base + ' · ' + t('hint.sticky') : base);
    const r = $('#mod-rubber'); if (r && !m) r.remove();
  }
  // One click: the tool works for one link. Double click: it stays on until Esc or another click on the button.
  $('#btn-connect').onclick = e => { if (e.detail > 1) return; setMode(app.mode === 'connect' ? null : 'connect'); };
  $('#btn-moderate').onclick = e => { if (e.detail > 1) return; setMode(app.mode === 'moderate' ? null : 'moderate'); };
  $('#btn-connect').ondblclick = () => { setMode('connect', true); toast(t('toast.sticky')); };
  $('#btn-moderate').ondblclick = () => { setMode('moderate', true); toast(t('toast.sticky')); };
  function newName() { let i = 1; while (cById(app.model, t('editor.newName') + ' ' + i)) i++; return t('editor.newName') + ' ' + i; }
  $('#btn-empty').onclick = () => {
    snapshot(); const id = newName();
    app.model.constructs.push({ id, x: 640, y: 80, mode: 'reflective', side: 'top', ind: [] });
    app.sel = [id]; drawEditor();
  };
  $('#btn-hoc').onclick = () => {
    const ids = selCons();
    if (ids.length < 2) { toast(t('toast.hocNeed')); return; }
    snapshot();
    const cs = ids.map(i => cById(app.model, i));
    const x = Math.round(cs.reduce((a, c) => a + c.x, 0) / cs.length) - 120, y = Math.round(cs.reduce((a, c) => a + c.y, 0) / cs.length);
    const id = t('editor.hocName');
    app.model.constructs.push({ id: cById(app.model, id) ? id + ' 2' : id, x: Math.max(60, x), y, mode: 'reflective', side: 'left', ind: [], hoc: ids });
    app.sel = []; toast(t('toast.hocAdded')); drawEditor();
  };
  // Collapse / expand the side panels so the canvas can use the full width
  function drawPanelToggles() {
    const ed = $('.editor'), l = ed.classList.contains('hide-left'), r = ed.classList.contains('hide-right');
    $('#tg-left').textContent = l ? '›' : '‹'; $('#tg-right').textContent = r ? '‹' : '›';
    $('#tg-left').title = t(l ? 'editor.showLeft' : 'editor.toggleLeft'); $('#tg-right').title = t(r ? 'editor.showRight' : 'editor.toggleRight');
    $('#tg-both').textContent = (l && r) ? t('editor.exitWide') : t('editor.wide');
  }
  $('#tg-left').onclick = () => { $('.editor').classList.toggle('hide-left'); drawPanelToggles(); };
  $('#tg-right').onclick = () => { $('.editor').classList.toggle('hide-right'); drawPanelToggles(); };
  $('#tg-both').onclick = () => { const ed = $('.editor'), wide = ed.classList.contains('hide-left') && ed.classList.contains('hide-right'); ed.classList.toggle('hide-left', !wide); ed.classList.toggle('hide-right', !wide); drawPanelToggles(); };
  drawPanelToggles();
  const ZMIN = 0.4, ZMAX = 2.5, clampZ = z => Math.max(ZMIN, Math.min(ZMAX, z));
  $('#zoom-in').onclick = () => { app.zoom = clampZ(app.zoom + 0.1); drawEditor(); };
  $('#zoom-out').onclick = () => { app.zoom = clampZ(app.zoom - 0.1); drawEditor(); };
  // Mouse wheel zooms the view around the cursor (the page does not scroll)
  function setViewBox() {
    const b = app.fit || [0, 0, 960, 560], z = app.zoom, w = b[2] / z, h = b[3] / z;
    esvg.setAttribute('viewBox', `${b[0] + (b[2] - w) / 2 + app.pan[0]} ${b[1] + (b[3] - h) / 2 + app.pan[1]} ${w} ${h}`);
    $('#zoom-val').textContent = Math.round(z * 100) + '%';
  }
  $('#canvas-wrap').addEventListener('wheel', e => {
    if (!e.target.closest('#editor-svg')) return;
    e.preventDefault();
    const before = svgPoint(e), nz = clampZ(app.zoom * Math.exp(-e.deltaY * 0.0015));
    if (nz === app.zoom) return;
    app.zoom = nz; setViewBox();
    const after = svgPoint(e);
    app.pan = [app.pan[0] + before.x - after.x, app.pan[1] + before.y - after.y]; setViewBox();
  }, { passive: false });
  // Hand tool: drag anywhere on the canvas to move the view; nothing in the model moves
  function setHand(on) {
    app.hand = on; const b = $('#btn-hand'); if (!b) return;
    b.classList.toggle('primary', on); b.setAttribute('aria-pressed', on);
    $('#canvas-wrap').classList.toggle('hand', on);
    if (on && app.mode) setMode(null);
    if (on) hint(t('hint.hand')); else if (!app.mode) hint('');
  }
  $('#btn-hand').onclick = () => setHand(!app.hand);
  let panDrag = null;
  esvg.addEventListener('pointerdown', e => {
    if (!app.hand && e.button !== 1) return; // middle mouse button pans too
    if (e.pointerType === 'touch' && touches.size > 1) return;
    e.stopImmediatePropagation(); e.preventDefault();
    panDrag = { x: e.clientX, y: e.clientY, pan: app.pan.slice(), k: 1 / esvg.getScreenCTM().a };
    $('#canvas-wrap').classList.add('panning');
  }, true);
  window.addEventListener('pointermove', e => {
    if (!panDrag) return;
    app.pan = [panDrag.pan[0] - (e.clientX - panDrag.x) * panDrag.k, panDrag.pan[1] - (e.clientY - panDrag.y) * panDrag.k]; setViewBox();
  });
  window.addEventListener('pointerup', () => { if (panDrag) { panDrag = null; $('#canvas-wrap').classList.remove('panning'); } });
  // ---- Phones and tablets ----
  const isNarrow = () => window.matchMedia('(max-width: 1024px)').matches;
  if (isNarrow()) $('.editor').classList.add('hide-left', 'hide-right'); // panels start closed, open as drawers
  // tapping the canvas closes an open drawer on small screens
  $('#canvas-wrap').addEventListener('pointerdown', e => { if (isNarrow() && e.target.closest('#editor-svg') && !e.target.closest('g')) { $('.editor').classList.add('hide-left', 'hide-right'); drawPanelToggles(); } }, true);
  // two-finger pinch on the canvas changes the zoom
  const touches = new Map(); let pinch = null;
  const cwz = $('#canvas-wrap');
  cwz.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: app.zoom }; drag = null; } }, true);
  cwz.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && touches.size === 2) { const [a, b] = [...touches.values()]; app.zoom = Math.max(0.4, Math.min(2.5, pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d)); e.stopPropagation(); drawEditor(); }
  }, true);
  const endTouch = e => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; };
  cwz.addEventListener('pointerup', endTouch, true); cwz.addEventListener('pointercancel', endTouch, true);
  $('#zoom-fit').onclick = () => { app.zoom = 1; app.pan = [0, 0]; app.fit = bbox(app.model); drawEditor(); };

  function usedBy() { const u = {}; app.model.constructs.forEach(c => c.ind.forEach(i => { u[i] = c.id; })); return u; }
  app.indSel = []; let indAnchor = null;
  function drawIndList() {
    const q = ($('#ind-search').value || '').toUpperCase(), u = usedBy();
    app.indSel = app.indSel.filter(c => !u[c]);
    const free = D.columns.filter(c => c.includes(q) && !u[c]);
    $('#ind-list').innerHTML = D.columns.filter(c => c.includes(q)).map(c =>
      u[c] ? `<div class="ind-item used">${esc(c)}<span class="where">${esc(u[c])}</span></div>`
        : `<div class="ind-item ${app.indSel.includes(c) ? 'picked' : ''}" draggable="true" data-ind="${esc(c)}">${esc(c)}</div>`).join('');
    $('#ind-picked').textContent = app.indSel.length > 1 ? t('editor.picked', { n: app.indSel.length }) : '';
    const addBtn = $('#ind-add'), one = selCons().length === 1 ? selCons()[0] : null;
    addBtn.classList.toggle('hidden', !app.indSel.length);
    addBtn.textContent = one ? t('editor.addTo', { n: app.indSel.length, c: one }) : t('editor.addNew', { n: app.indSel.length });
    $$('#ind-list [draggable]').forEach(el => {
      el.onclick = e => {
        const c = el.dataset.ind;
        if (e.shiftKey && indAnchor && free.includes(indAnchor)) {
          const i0 = free.indexOf(indAnchor), i1 = free.indexOf(c);
          const range = free.slice(Math.min(i0, i1), Math.max(i0, i1) + 1);
          app.indSel = Array.from(new Set(app.indSel.concat(range)));
        } else if (e.ctrlKey || e.metaKey) {
          app.indSel = app.indSel.includes(c) ? app.indSel.filter(x => x !== c) : app.indSel.concat(c); indAnchor = c;
        } else { app.indSel = app.indSel.length === 1 && app.indSel[0] === c ? [] : [c]; indAnchor = c; }
        drawIndList();
      };
      el.ondragstart = e => {
        const c = el.dataset.ind;
        const list = app.indSel.includes(c) ? D.columns.filter(x => app.indSel.includes(x)) : [c];
        e.dataTransfer.setData('text/plain', list.join(','));
        if (list.length > 1) { const gh = document.createElement('div'); gh.className = 'drag-ghost'; gh.textContent = t('editor.dragN', { n: list.length }); document.body.appendChild(gh); e.dataTransfer.setDragImage(gh, 10, 10); setTimeout(() => gh.remove(), 0); }
      };
    });
  }
  $('#ind-search').oninput = drawIndList;
  // Touch-friendly alternative to drag and drop: tap columns, then press the button
  $('#ind-add').onclick = () => {
    const u = usedBy(), inds = D.columns.filter(c => app.indSel.includes(c) && !u[c]); if (!inds.length) return;
    const one = selCons().length === 1 ? cById(app.model, selCons()[0]) : null;
    snapshot(); app.indSel = [];
    if (one) { inds.forEach(i => { if (!one.ind.includes(i)) one.ind.push(i); }); toast(t('toast.indAdded', { i: inds.join(', '), c: one.id })); }
    else {
      const vb = $('#editor-svg').viewBox.baseVal, id = newName();
      app.model.constructs.push({ id, x: Math.round(vb.x + vb.width / 2), y: Math.round(vb.y + vb.height / 2), mode: 'reflective', side: 'left', ind: inds });
      app.sel = [id];
    }
    if (isNarrow()) $('.editor').classList.add('hide-left');
    drawEditor();
  };
  const cw = $('#canvas-wrap');
  cw.ondragover = e => e.preventDefault();
  cw.ondrop = e => {
    e.preventDefault();
    const u = usedBy();
    const inds = (e.dataTransfer.getData('text/plain') || '').split(',').filter(i => D.columns.includes(i) && !u[i]);
    if (!inds.length) return;
    const p = svgPoint(e);
    const hitC = app.model.constructs.find(c => Math.hypot(c.x - p.x, c.y - p.y) < R + 12);
    snapshot(); app.indSel = [];
    if (hitC) { inds.forEach(i => { if (!hitC.ind.includes(i)) hitC.ind.push(i); }); app.sel = [hitC.id]; toast(t('toast.indAdded', { i: inds.join(', '), c: hitC.id })); }
    else {
      const id = newName();
      app.model.constructs.push({ id, x: Math.round(p.x), y: Math.round(p.y), mode: 'reflective', side: 'left', ind: inds });
      app.sel = [id]; setTimeout(() => { const n = $('#prop-name'); if (n) { n.focus(); n.select(); } }, 30);
    }
    drawEditor();
  };

  $$('#right-tabs .tab').forEach(b => b.onclick = () => {
    $$('#right-tabs .tab').forEach(x => x.classList.toggle('on', x === b));
    $('#rtab-props').classList.toggle('hidden', b.dataset.rtab !== 'props');
    $('#rtab-opts').classList.toggle('hidden', b.dataset.rtab !== 'opts');
    $('#rtab-code').classList.toggle('hidden', b.dataset.rtab !== 'code');
    $('.editor').classList.toggle('code-open', b.dataset.rtab === 'code');
    if (b.dataset.rtab === 'code') updateCode();
  });
  // One indicator selected: show its data column, read-only by default; "Edit" lets the user change values
  app.editedCells = new Set(); app.indEdit = false;
  function drawIndProps(box, key) {
    const [cid, name] = splitInd(key), j = D.columns.indexOf(name);
    if (j < 0) { box.innerHTML = `<h4>${t('props.ind')}</h4><p><b>${esc(name)}</b></p><p class="muted small">${t('props.indNoData')}</p>`; return; }
    const imp = {}; D.imputed.forEach(c => { if (c.col === name) imp[c.row] = true; });
    const vals = D.rows.map(r => Number(r[j])), n = vals.length, mean = vals.reduce((a, v) => a + v, 0) / n;
    const sd = Math.sqrt(vals.reduce((a, v) => a + (v - mean) ** 2, 0) / Math.max(1, n - 1));
    const ed = app.indEdit === key;
    box.innerHTML = `<h4>${t('props.ind')}</h4>
      <p style="font-weight:600;margin-bottom:2px">${esc(name)}</p><p class="muted small">${t('props.indOf', { c: esc(cid) })}</p>
      <div class="ind-stats"><span>n <b>${n}</b></span><span>${t('props.mean')} <b>${mean.toFixed(2)}</b></span><span>${t('props.sd')} <b>${sd.toFixed(2)}</b></span><span>min <b>${Math.min(...vals)}</b></span><span>max <b>${Math.max(...vals)}</b></span></div>
      <div class="row ind-mode"><span class="badge ${ed ? 'amber' : ''}">${ed ? '✎ ' + t('props.modeEdit') : '👁 ' + t('props.modeView')}</span><span class="spacer"></span>
        <button class="btn sm ${ed ? 'primary' : ''}" id="p-indedit">${ed ? t('common.done') : '✎ ' + t('props.editData')}</button></div>
      ${ed ? `<p class="small muted" style="margin:6px 0">${t('props.editHint')}</p>` : ''}
      <div class="ind-data ${ed ? 'editing' : ''}"><table class="data mini"><thead><tr><th>#</th><th>${esc(name)}</th></tr></thead><tbody>
        ${vals.map((v, i) => { const k = (i + 1) + ':' + name, cls = app.editedCells.has(k) ? 'edited' : imp[i + 1] ? 'imputed' : '';
          return `<tr><td>${i + 1}</td><td class="${cls}">${ed ? `<input class="cell-in" inputmode="decimal" data-r="${i}" value="${esc(D.rows[i][j])}" aria-label="${esc(name)} ${i + 1}">` : esc(D.rows[i][j])}</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="small muted ind-legend"><span class="sw imputed"></span>${t('props.legImp')} <span class="sw edited"></span>${t('props.legEd')}</div>
      <button class="btn sm" id="p-fulldata" style="margin-top:10px;width:100%">${t('props.openFull')}</button>`;
    $('#p-indedit').onclick = () => { app.indEdit = ed ? false : key; drawIndProps(box, key); };
    $('#p-fulldata').onclick = () => { const b = $('#btn-editdata'); if (b) b.click(); };
    $$('.cell-in', box).forEach(inp => {
      inp.onchange = () => {
        const v = inp.value.trim().replace(',', '.'), i = +inp.dataset.r;
        if (v === '' || isNaN(Number(v))) { inp.classList.add('bad'); toast(t('props.numOnly')); return; }
        inp.classList.remove('bad');
        if (Number(v) === Number(D.rows[i][j])) return;
        D.rows[i][j] = Number(v); app.editedCells.add((i + 1) + ':' + name);
        D.imputed = D.imputed.filter(c => !(c.col === name && c.row === i + 1));
        inp.parentNode.className = 'edited';
        if (app.hasResults) { app.resultsStale = true; toast(t('props.rerun')); } else toast(t('props.cellSaved', { c: name, r: i + 1 }));
      };
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); const nx = $(`.cell-in[data-r="${+inp.dataset.r + 1}"]`, box); if (nx) nx.focus(); } };
    });
  }
  function drawProps() {
    const box = $('#rtab-props'), s = app.sel;
    if (!s.length) { box.innerHTML = `<p class="muted">${t('props.none')}</p><div class="note">${t('props.tips')}</div>`; return; }
    const nInd = s.filter(x => x.startsWith('ind:')).length, nCon = selCons().length;
    if (nInd === 1 && s.length === 1) { drawIndProps(box, s[0]); return; }
    if (nInd && s.length > 1 || nInd && !nCon && s.length === 1) {
      box.innerHTML = `<p><b>${t('props.multiMix', { c: nCon, i: nInd })}</b></p><p class="muted small" style="margin:8px 0 12px">${t('props.groupHint')}</p>
        ${nCon >= 2 ? `<button class="btn primary sm" id="p-hoc">${t('editor.hoc')}</button>` : ''}`;
      const h = $('#p-hoc'); if (h) h.onclick = () => $('#btn-hoc').click(); return;
    }
    if (s.length > 1) {
      box.innerHTML = `<p><b>${t('props.multi', { n: s.length })}</b></p><p class="muted small" style="margin:8px 0 12px">${t('props.groupHint')} ${t('props.multiHint')}</p>
        <button class="btn primary sm" id="p-hoc">${t('editor.hoc')}</button>`;
      $('#p-hoc').onclick = () => $('#btn-hoc').click(); return;
    }
    if (s[0].startsWith('path:')) {
      const p = app.model.paths.find(x => x.id === s[0].slice(5)); if (!p) { box.innerHTML = ''; return; }
      const md = app.model.mods.filter(m => m.path === p.id);
      box.innerHTML = `<h4>${t('props.path')}</h4><p style="font-weight:600">${esc(p.from)} → ${esc(p.to)}</p>
        ${md.map(m => `<div class="alert info" style="margin-top:12px"><span class="ico">⇢</span><div>${t('props.moderatedBy', { m: esc(m.moderator) })} <button class="linklike" data-rmmod="${m.id}">${t('props.removeMod')}</button></div></div>`).join('')}
        <button class="btn danger sm" id="p-del" style="margin-top:16px">${t('props.deletePath')}</button>`;
      $('#p-del').onclick = deleteSelected;
      $$('[data-rmmod]', box).forEach(b => b.onclick = () => { snapshot(); app.model.mods = app.model.mods.filter(x => x.id !== b.dataset.rmmod); drawEditor(); });
      return;
    }
    const c = cById(app.model, s[0]); if (!c) { box.innerHTML = ''; return; }
    box.innerHTML = `
      <div class="field"><label>${t('props.name')}</label><input class="input" id="prop-name" value="${esc(c.id)}"></div>
      ${c.hoc ? `<div class="alert info" style="margin-top:12px"><span class="ico">◎</span><div>${t('props.hocOf', { list: c.hoc.map(esc).join(', ') })}</div></div>` : `
      <div class="field" style="margin-top:14px"><label>${t('props.mode')}</label>
        <div class="seg" id="prop-mode"><button data-m="reflective">${t('props.reflective')}</button><button data-m="formative">${t('props.formative')}</button></div>
        <div class="hint">${t(c.mode === 'formative' ? 'props.formHint' : 'props.reflHint')}</div></div>
      <div class="field" style="margin-top:14px"><label>${t('props.indicators', { n: c.ind.length })}</label>
        ${c.ind.length ? `<ul class="prop-list">${c.ind.map(i => `<li>${i}<button data-rm="${i}" title="${esc(t('props.remove'))}">✕</button></li>`).join('')}</ul>` : `<div class="alert err"><span class="ico">⛔</span><div>${t('val.noInd', { c: esc(c.id) })}</div></div>`}
      </div>
      <div class="field" style="margin-top:14px"><label>${t('props.side')}</label>
        <div class="seg" id="prop-side">${['left', 'top', 'right', 'bottom'].map(x => `<button data-s="${x}">${t('side.' + x)}</button>`).join('')}</div></div>`}
      <button class="btn danger sm" id="p-delc" style="margin-top:18px">${t('props.deleteC')}</button>`;
    $$('#prop-mode button').forEach(b => { b.classList.toggle('on', b.dataset.m === c.mode); b.onclick = () => { snapshot(); c.mode = b.dataset.m; drawEditor(); }; });
    $$('#prop-side button').forEach(b => { b.classList.toggle('on', b.dataset.s === c.side); b.onclick = () => { snapshot(); c.side = b.dataset.s; delete c.ipos; drawEditor(); }; });
    $$('[data-rm]').forEach(b => b.onclick = () => { snapshot(); c.ind = c.ind.filter(i => i !== b.dataset.rm); drawEditor(); });
    $('#p-delc').onclick = deleteSelected;
    $('#prop-name').onchange = e => { if (renameConstruct(c.id, e.target.value)) drawEditor(); };
  }

  function validate() {
    const m = app.model, issues = [], bad = new Set();
    m.constructs.forEach(c => {
      if (!c.hoc && !c.ind.length) { issues.push([c.id, t('val.noInd', { c: esc(c.id) })]); bad.add(c.id); }
      const linked = m.paths.some(p => p.from === c.id || p.to === c.id) || m.mods.some(x => x.moderator === c.id) || c.hoc || m.constructs.some(x => x.hoc && x.hoc.includes(c.id));
      if (!linked) { issues.push([c.id, t('val.isolated', { c: esc(c.id) })]); bad.add(c.id); }
    });
    // cycle check
    const adj = {}; m.paths.forEach(p => (adj[p.from] = adj[p.from] || []).push(p.to));
    const st = {}; let cyc = null;
    const dfs = (u, stack) => { st[u] = 1; for (const v of adj[u] || []) { if (st[v] === 1) { cyc = stack.concat(u, v); return; } if (!st[v]) dfs(v, stack.concat(u)); if (cyc) return; } st[u] = 2; };
    m.constructs.forEach(c => { if (!st[c.id] && !cyc) dfs(c.id, []); });
    if (cyc) { const i = cyc.indexOf(cyc[cyc.length - 1]); const loop = cyc.slice(i); loop.forEach(x => bad.add(x)); issues.push([loop[0], t('val.cycle', { list: loop.map(esc).join(' → ') })]); }
    return { issues, bad };
  }
  function showIssues(v) {
    const box = $('#issues');
    if (!v.issues.length) { box.innerHTML = `<div class="alert ok"><span class="ico">✓</span><div>${t('val.ok')}</div></div>`; setTimeout(() => { box.innerHTML = ''; }, 2500); drawEditor(); return; }
    box.innerHTML = `<div class="alert err"><span class="ico">⛔</span><div><b>${t('val.title', { n: v.issues.length })}</b>
      <ul class="imputed-list">${v.issues.map(([id, msg]) => `<li class="issue" data-go="${esc(id)}">${msg}</li>`).join('')}</ul></div></div>`;
    $$('[data-go]', box).forEach(li => li.onclick = () => { app.sel = [li.dataset.go]; drawEditor(v.bad); });
    drawEditor(v.bad);
  }
  $('#btn-check').onclick = () => showIssues(validate());
  $('#btn-run').onclick = () => {
    if (!app.dataLoaded) { toast(t('toast.needData')); }
    const v = validate(); if (v.issues.length) { showIssues(v); return; }
    $('#issues').innerHTML = ''; runModal();
  };
  function runModal() {
    const md = openModal(`<div class="modal-head"><h2>${t('run.title')}</h2></div>
      <div class="modal-body stack"><div class="row"><div class="spinner"></div><b id="run-phase">${t('run.waking')}</b></div>
      <p class="muted small" id="run-sub">${t('run.wakingSub')}</p>
      <div class="progress"><div id="run-bar"></div></div><p class="small mono" id="run-count"></p></div>
      <div class="modal-foot"><button class="btn" id="run-cancel">${t('common.cancel')}</button></div>`);
    $('.overlay').dataset.locked = '1';
    let timer, n = 0; const N = Number($('#opt-boot').value) || 5000;
    $('#run-cancel').onclick = () => { clearTimeout(timer); clearInterval(timer); closeModal(); toast(t('toast.cancelled')); };
    timer = setTimeout(() => {
      $('#run-phase').textContent = t('run.pls'); $('#run-sub').textContent = t('run.plsSub');
      timer = setInterval(() => {
        n = Math.min(N, n + Math.ceil(N / 18));
        $('#run-bar').style.width = (n / N * 100) + '%';
        $('#run-count').textContent = t('run.boot', { n: n.toLocaleString(), N: N.toLocaleString() });
        if (n >= N) { clearInterval(timer); setTimeout(() => { closeModal(); app.hasResults = true; location.hash = '#results'; }, 300); }
      }, 110);
    }, 1400);
  }
  // ---- Edit-data dialog (opened from the editor toolbar) ----
  $('#btn-editdata').onclick = openDataEditor;
  $('#btn-editdata2').onclick = openDataEditor;
  function openDataEditor() {
    if (!app.dataLoaded) { toast(t('toast.needDataEdit')); location.hash = '#upload'; return; }
    if (!app.origRows) { app.origRows = JSON.parse(JSON.stringify(D.rows)); app.origCols = D.columns.slice(); }
    let cols = D.columns.slice(), csel = new Set(), hidden = new Set(app.hiddenCols || []);
    const impKey = {}; D.imputed.forEach(c => { impKey[c.row + ':' + c.col] = c.value; });
    // working copy: each row keeps its original index (null for added rows)
    let rows = D.rows.map((r, i) => ({ o: i, v: r.slice(), imp: cols.map(c => ((i + 1) + ':' + c) in impKey), ed: cols.map(() => false) }));
    rows.forEach(r => r.v = r.v.map((x, j) => (r.imp[j] ? impKey[(r.o + 1) + ':' + cols[j]] : x)));
    let hist = [], sel = new Set(), stats = { e: 0, d: 0, a: 0, c: 0 };
    const snap = () => { hist.push(JSON.stringify({ rows, stats, cols })); if (hist.length > 50) hist.shift(); };
    const colMean = j => { const xs = rows.map(r => r.v[j]).filter(x => typeof x === 'number'); return xs.reduce((p, q) => p + q, 0) / (xs.length || 1); };
    const md = openModal(`<div class="modal-head"><h2>${t('edit.title')}</h2><span class="spacer"></span><button class="btn icon ghost" id="ed-x">✕</button></div>
      <div class="modal-body stack">
        <p class="muted small">${t('edit.sub', { n: 250 })}</p>
        <div class="row" style="flex-wrap:wrap">
          <button class="btn sm" id="ed-add">${t('edit.add')}</button>
          <button class="btn sm danger" id="ed-del">${t('edit.del')}</button>
          <button class="btn sm danger" id="ed-delcol">${t('edit.delCol')}</button>
          <button class="btn sm" id="ed-hidecol">${t('edit.hideCol')}</button>
          <select class="input" id="ed-hidden" style="width:auto;height:30px;font-size:13px"></select>
          <button class="btn sm" id="ed-undo">${t('edit.undo')}</button>
          <button class="btn sm" id="ed-reset">${t('edit.reset')}</button>
          <span class="spacer"></span>
          <button class="btn sm" id="ed-csv">${t('edit.csv')}</button>
        </div>
        <div id="ed-colwarn"></div>
        <div class="table-wrap data-edit" style="max-height:48vh"><table class="data" id="ed-table"></table></div>
        <div class="row small"><span class="badge blue" id="ed-count"></span><span id="ed-err" class="badge red hidden">${t('edit.bad')}</span>
          <span class="spacer"></span><span class="muted">${t('edit.legend')}</span></div>
        ${app.hasResults ? `<div class="alert warn"><span class="ico">⚠</span><div>${t('edit.rerun')}</div></div>` : ''}
      </div>
      <div class="modal-foot"><button class="btn" id="ed-c">${t('common.cancel')}</button><button class="btn primary" id="ed-ok">${t('edit.save')}</button></div>`, 'wide');
    md.style.width = '1100px';
    const draw = () => {
      const u = usedBy();
      let h = '<thead><tr><th></th><th>#</th>' + cols.map((c, j) => hidden.has(c) ? '' : `<th class="${csel.has(j) ? 'col-picked' : ''}"><label class="colpick"><input type="checkbox" data-csel="${j}" ${csel.has(j) ? 'checked' : ''}> ${esc(c)}</label></th>`).join('') + '</tr></thead><tbody>';
      rows.forEach((r, i) => {
        h += `<tr><td><input type="checkbox" data-sel="${i}" ${sel.has(i) ? 'checked' : ''}></td><td>${r.o == null ? '＋' : r.o + 1}</td>` + r.v.map((v, j) => {
          const bad = typeof v !== 'number';
          const cls = bad ? 'flag-red' : r.ed[j] ? 'edited' : r.imp[j] ? 'imputed' : '';
          return `<td contenteditable="true" data-r="${i}" data-c="${j}" class="${cls}">${bad ? esc(v) : (Number.isInteger(v) ? v : v.toFixed(2))}</td>`;
        }).filter((_, j) => !hidden.has(cols[j])).join('') + '</tr>';
      });
      $('#ed-table', md).innerHTML = h + '</tbody>';
      const hid = cols.filter(c => hidden.has(c));
      $('#ed-hidden').innerHTML = `<option value="">${esc(t('edit.hiddenN', { n: hid.length }))}</option>` + hid.map(c => `<option value="${esc(c)}">${esc(t('edit.showCol', { c }))}</option>`).join('') + (hid.length ? `<option value="*">${esc(t('edit.showAll'))}</option>` : '');
      $('#ed-hidden').disabled = !hid.length; $('#ed-hidecol').disabled = !csel.size;
      $('#ed-count').textContent = t('edit.summary', stats);
      const bad = rows.some(r => r.v.some(v => typeof v !== 'number'));
      $('#ed-err').classList.toggle('hidden', !bad); $('#ed-ok').disabled = bad;
      $('#ed-undo').disabled = !hist.length; $('#ed-del').disabled = !sel.size; $('#ed-delcol').disabled = !csel.size;
      const usedPicked = [...csel].map(j => cols[j]).filter(c => u[c]);
      $('#ed-colwarn').innerHTML = usedPicked.length ? `<div class="alert warn"><span class="ico">⚠</span><div>${t('edit.colUsed', { list: usedPicked.map(c => esc(c) + ' (' + esc(u[c]) + ')').join(', ') })}</div></div>` : '';
      $$('[data-csel]', md).forEach(cb => cb.onchange = () => { cb.checked ? csel.add(+cb.dataset.csel) : csel.delete(+cb.dataset.csel); draw(); });
      $$('[data-sel]', md).forEach(cb => cb.onchange = () => { cb.checked ? sel.add(+cb.dataset.sel) : sel.delete(+cb.dataset.sel); $('#ed-del').disabled = !sel.size; });
      $$('td[contenteditable]', md).forEach(td => {
        td.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); td.blur(); } });
        td.addEventListener('blur', () => {
          const r = rows[td.dataset.r], j = +td.dataset.c, raw = td.textContent.trim().replace(',', '.');
          const v = raw !== '' && !isNaN(Number(raw)) ? Number(raw) : raw;
          if (v === r.v[j]) return;
          snap(); r.v[j] = v; if (!r.ed[j]) stats.e++; r.ed[j] = true; r.imp[j] = false; draw();
        });
      });
    };
    $('#ed-add').onclick = () => { snap(); rows.push({ o: null, v: cols.map((_, j) => Math.round(colMean(j) * 100) / 100), imp: cols.map(() => true), ed: cols.map(() => false) }); stats.a++; draw(); $('.data-edit', md).scrollTop = 1e6; };
    $('#ed-hidecol').onclick = () => { [...csel].forEach(j => hidden.add(cols[j])); csel.clear(); app.hiddenCols = [...hidden]; draw(); };
    $('#ed-hidden').onchange = e => { const v = e.target.value; if (!v) return; if (v === '*') hidden.clear(); else hidden.delete(v); app.hiddenCols = [...hidden]; draw(); };
    $('#ed-delcol').onclick = () => {
      if (!csel.size) return; snap();
      const keep = cols.map((_, j) => !csel.has(j));
      cols = cols.filter((_, j) => keep[j]);
      rows.forEach(r => { r.v = r.v.filter((_, j) => keep[j]); r.imp = r.imp.filter((_, j) => keep[j]); r.ed = r.ed.filter((_, j) => keep[j]); });
      stats.c += csel.size; csel.clear(); draw();
    };
    $('#ed-del').onclick = () => { snap(); stats.d += sel.size; rows = rows.filter((_, i) => !sel.has(i)); sel.clear(); draw(); };
    $('#ed-undo').onclick = () => { if (!hist.length) return; const s = JSON.parse(hist.pop()); rows = s.rows; stats = s.stats; cols = s.cols; sel.clear(); csel.clear(); draw(); };
    $('#ed-reset').onclick = () => { snap(); cols = app.origCols.slice(); rows = app.origRows.map((r, i) => ({ o: i, v: r.slice(), imp: cols.map(() => false), ed: cols.map(() => false) })); stats = { e: 0, d: 0, a: 0, c: 0 }; sel.clear(); csel.clear(); draw(); toast(t('toast.dataReset')); };
    $('#ed-csv').onclick = () => {
      const csv = [cols.join(',')].concat(rows.map(r => r.v.join(','))).join('\n');
      const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); l.download = 'du-lieu-da-sua.csv'; l.click(); toast(t('toast.downloaded'));
    };
    $('#ed-x').onclick = $('#ed-c').onclick = closeModal;
    $('#ed-ok').onclick = () => {
      const removed = D.columns.filter(c => !cols.includes(c));
      if (removed.length) {
        app.model.constructs.forEach(c => { c.ind = c.ind.filter(i => !removed.includes(i)); if (c.ipos) removed.forEach(x => delete c.ipos[x]); });
        D.columns.splice(0, D.columns.length, ...cols);
        toast(t('toast.colsDeleted', { n: removed.length }));
      }
      D.rows = rows.map(r => r.v);
      D.imputed = []; rows.forEach((r, i) => r.imp.forEach((f, j) => { if (f) D.imputed.push({ row: i + 1, col: cols[j], value: r.v[j] }); }));
      closeModal(); toast(t('toast.dataSaved', { n: stats.e }));
      if ($('[data-screen="editor"]').classList.contains('on')) drawEditor();
      if ($('[data-screen="upload"]').classList.contains('on')) showPreview();
    };
    draw();
  }
  $('#btn-download').onclick = () => downloadPlsweb(app.dataLoaded ? 2 : 1);
  function downloadPlsweb(level) {
    const payload = { format_version: 1, name: app.name || t('save.anon', { d: nowStamp() }), save_level: level, diagram: app.model, run_settings: { bootstrap: 5000, alpha: 0.05, seed: 123 } };
    if (level >= 2) payload.data = { file: 'mobi.csv', note: 'prototype' };
    if (level >= 3) payload.results = { note: 'prototype' };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    a.download = (app.name || 'mo-hinh').toLowerCase().replace(/\s+/g, '-').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd') + '.plsweb';
    a.click(); toast(t('toast.downloaded'));
  }

  // ---------------- M5 Save dialog ----------------
  $$('[data-open-save]').forEach(b => b.onclick = openSave);
  function openSave() {
    let level = app.hasResults ? 3 : 1;
    const md = openModal(`<div class="modal-head"><h2>${t('save.title')}</h2><span class="spacer"></span><button class="btn icon ghost" id="sv-x">✕</button></div>
      <div class="modal-body stack" id="sv-body">
        <div class="field"><label>${t('save.name')}</label><input class="input" id="sv-name" value="${esc(app.name)}" placeholder="${esc(t('save.anon', { d: nowStamp() }))}"><div class="hint">${t('save.nameHint')}</div></div>
        <div><label style="font-weight:550;font-size:13px">${t('save.level')}</label>
          ${[1, 2, 3].map(l => `<label class="level" data-l="${l}"><input type="radio" name="lvl" value="${l}"><div><b>${t('save.l' + l)}</b><div class="muted small">${t('save.l' + l + 'd')}</div>
            ${l === 3 && !app.hasResults ? `<div class="small" style="color:var(--warning)">${t('save.l3need')}</div>` : ''}${l >= 2 && !app.dataLoaded ? `<div class="small" style="color:var(--warning)">${t('save.needData')}</div>` : ''}</div></label>`).join('')}
        </div>
        ${app.user ? `<div><label style="font-weight:550;font-size:13px">${t('save.who')}</label>
          <label class="level" data-v="priv"><input type="radio" name="vis" value="priv"><div><b>🔒 ${t('save.vPriv')}</b><div class="muted small">${t('save.vPrivD')}</div></div></label>
          <label class="level" data-v="link"><input type="radio" name="vis" value="link"><div><b>🔗 ${t('save.vLink')}</b><div class="muted small">${t('save.vLinkD')}</div></div></label></div>`
        : `<div class="alert info"><span class="ico">👤</span><div>${t('save.anonNote')} <a href="#login" id="sv-login">${t('user.signIn')}</a></div></div>`}
        <div class="alert warn" id="sv-warn"></div>
      </div>
      <div class="modal-foot"><button class="btn" id="sv-dl">${t('save.download')}</button><span class="spacer"></span><button class="btn" id="sv-cancel">${t('common.cancel')}</button><button class="btn primary" id="sv-ok">${t('save.upload')}</button></div>`);
    let vis = 'priv';
    const sync = () => {
      $$('.level[data-v]', md).forEach(el => { el.classList.toggle('on', el.dataset.v === vis); $('input', el).checked = el.dataset.v === vis; });
      $('#sv-warn').classList.toggle('hidden', !!app.user && vis === 'priv');
      $$('.level[data-l]', md).forEach(el => {
        const l = +el.dataset.l, dis = (l === 3 && !app.hasResults) || (l >= 2 && !app.dataLoaded);
        el.classList.toggle('on', l === level); el.style.opacity = dis ? .5 : 1; $('input', el).disabled = dis; $('input', el).checked = l === level;
      });
      $('#sv-warn').innerHTML = `<span class="ico">⚠</span><div><b>${t('save.warn')}</b>${level >= 2 ? '<br>' + t('save.warnData') : ''}</div>`;
    };
    if (level === 1 && app.dataLoaded) level = 2;
    $$('.level[data-l] input', md).forEach(i => i.onchange = () => { level = +i.value; sync(); });
    $$('.level[data-v] input', md).forEach(i => i.onchange = () => { vis = i.value; sync(); });
    const lg = $('#sv-login'); if (lg) lg.onclick = closeModal;
    if (app.user) $('#sv-ok').textContent = t('save.toAccount');
    sync();
    $('#sv-x').onclick = $('#sv-cancel').onclick = closeModal;
    $('#sv-dl').onclick = () => downloadPlsweb(level);
    $('#sv-ok').onclick = () => {
      const nm = $('#sv-name').value.trim() || $('#sv-name').placeholder; app.name = $('#sv-name').value.trim();
      $('#sv-ok').disabled = true; $('#sv-ok').innerHTML = `<span class="spinner" style="width:14px;height:14px"></span> ${t('save.saving')}`;
      setTimeout(() => {
        if (app.user) {
          const ex = app.myModels.find(m => m.name === nm);
          if (ex) Object.assign(ex, { level, priv: vis === 'priv', created: nowStamp() });
          else { const nmod = { id: Math.random().toString(36).slice(2, 18), name: nm, created: nowStamp(), level, priv: vis === 'priv', owner: app.user.email, on: true, size: level === 1 ? '6 KB' : level === 2 ? '1,1 MB' : '1,4 MB' }; app.myModels.unshift(nmod); D.adminModels.unshift(nmod); }
        }
        if (app.user && vis === 'priv') {
          $('#sv-body').innerHTML = `<div class="alert ok"><span class="ico">✓</span><div>${t('save.doneAcct', { name: esc(nm) })}</div></div><p class="muted small">${t('save.doneAcctD')}</p>`;
          $('.modal-foot', md).innerHTML = `<span class="spacer"></span><a class="btn" href="#my-models" id="sv-my">${t('user.myModels')}</a><button class="btn primary" id="sv-close">${t('common.done')}</button>`;
          $('#sv-my').onclick = closeModal; $('#sv-close').onclick = closeModal; return;
        }
        const code = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
        const url = `https://ten-app.vercel.app/m/${code}`;
        $('#sv-body').innerHTML = `<div class="alert ok"><span class="ico">✓</span><div>${t('save.done', { name: esc(nm), l: t('save.l' + level) })}</div></div>
          <div class="field"><label>${t('save.link')}</label><div class="copybox"><input class="input" readonly value="${url}"><button class="btn primary" id="sv-copy">${t('common.copy')}</button></div>
          <div class="hint">${t('save.linkHint')}</div></div>`;
        $('.modal-foot', md).innerHTML = `<button class="btn" id="sv-dl2">${t('save.download')}</button><span class="spacer"></span><a class="btn" href="#shared" id="sv-open">${t('save.openLink')}</a><button class="btn primary" id="sv-close">${t('common.done')}</button>`;
        $('#sv-copy').onclick = () => copyText(url);
        $('#sv-dl2').onclick = () => downloadPlsweb(level);
        $('#sv-open').onclick = () => { app.sharedState = level === 3 ? 'data' : 'ok'; closeModal(); };
        $('#sv-close').onclick = closeModal;
      }, 900);
    };
  }

  // ---------------- M4 Results ----------------
  const TABS = ['basic', 'rel', 'disc', 'vif', 'boot', 'med', 'mod', 'hoc', 'pred', 'mga'];
  function renderResults() {
    $$('#metric-seg button').forEach(b => { b.classList.toggle('on', b.dataset.metric === app.metric); b.onclick = () => { app.metric = b.dataset.metric; renderResults(); }; });
    renderDiagram($('#results-svg'), app.hasResults ? app.model : D.model, { results: true });
    wireDiagramCopy();
    $('#result-tabs').innerHTML = TABS.map((k, i) => `<button class="tab ${k === app.resultTab ? 'on' : ''}" data-rt="${k}"><span class="n">${i + 1}</span>${t('tab.' + k)}</button>`).join('');
    $$('#result-tabs .tab').forEach(b => b.onclick = () => { app.resultTab = b.dataset.rt; renderResults(); });
    const [html, rout] = TAB_RENDER[app.resultTab]();
    $('#result-body').innerHTML = html + (rout ? routBlock(rout) : '');
    wireRout(); wireTab(); wireTableCopy($('#result-body'));
  }
  // Copy the results diagram as a PNG image to the clipboard (paste straight into Word / PowerPoint / chat)
  function svgToPngBlob(svg, scale = 2) {
    const vb = svg.viewBox.baseVal, w = vb.width, h = vb.height;
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', w * scale); clone.setAttribute('height', h * scale);
    // Inline the computed look of every element, so the image matches the screen without needing the stylesheet
    const PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-opacity', 'stroke-linejoin', 'paint-order', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'display', 'visibility'];
    const src = [svg, ...svg.querySelectorAll('*')], dst = [clone, ...clone.querySelectorAll('*')];
    src.forEach((el, i) => { const cs = getComputedStyle(el); dst[i].setAttribute('style', PROPS.map(p => `${p}:${cs.getPropertyValue(p)}`).join(';')); });
    const st = clone.firstChild;
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('x', vb.x); bg.setAttribute('y', vb.y); bg.setAttribute('width', w); bg.setAttribute('height', h); bg.setAttribute('fill', '#fff');
    clone.insertBefore(bg, st.nextSibling);
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    return new Promise((ok, fail) => {
      const img = new Image();
      img.onload = () => { const cv = document.createElement('canvas'); cv.width = w * scale; cv.height = h * scale; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); cv.toBlob(b => b ? ok(b) : fail(new Error('png')), 'image/png'); };
      img.onerror = fail; img.src = url;
    });
  }
  function wireDiagramCopy() {
    const btn = $('#diag-copy'); if (!btn || btn.dataset.wired) return;
    btn.dataset.wired = '1'; btn.innerHTML = ICON.copy; btn.setAttribute('aria-label', t('results.copyImg')); btn.title = t('results.copyImg');
    btn.onclick = async () => {
      const note = $('#diag-copy-note');
      try {
        const blob = await svgToPngBlob($('#results-svg'));
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        btn.classList.add('done'); btn.innerHTML = ICON.ok + `<span>${t('results.copiedImg')}</span>`; note.textContent = '';
      } catch (err) {
        note.textContent = t('results.copyImgFail');
      }
      setTimeout(() => { btn.classList.remove('done'); btn.innerHTML = ICON.copy; note.textContent = ''; }, 2200);
    };
  }
  function routBlock(txt) {
    return `<div class="rout" id="rout"><div class="rout-head"><span>▸ ${t('rout.title')}</span><span class="spacer"></span>${zoomBtn('rout-zoom', true)}<button id="rout-toggle">${t('rout.collapse')}</button><button id="rout-copy" class="icon-btn dark" title="${esc(t('common.copy'))}" aria-label="${esc(t('common.copy'))}">${ICON.copy}</button></div><pre>${highlightOut(txt)}</pre></div>`;
  }
  function wireRout() {
    const r = $('#rout'); if (!r) return;
    iconCopy($('#rout-copy'), () => $('pre', r).textContent);
    $('#rout-zoom').onclick = e => openCodeZoom(t('rout.title'), $('pre', r).innerHTML, () => $('pre', r).textContent, e.currentTarget);
    $('#rout-toggle').onclick = () => { r.classList.toggle('collapsed'); $('#rout-toggle').textContent = t(r.classList.contains('collapsed') ? 'rout.expand' : 'rout.collapse'); };
  }
  function tbl(head, rows, cls) {
    const isTxt = v => typeof v === 'string' && v !== '' && isNaN(parseFloat(v.replace(',', '.')));
    const txtCol = head.map((_, j) => rows.length && isTxt(rows[0][j]));
    return `<div class="xl-wrap"><button class="tcopy icon-btn" title="${esc(t('table.copy'))}" aria-label="${esc(t('table.copy'))}">${ICON.copy}</button><div class="table-wrap" style="max-height:none"><table class="data xl"><thead><tr>${head.map((h, j) => `<th class="${txtCol[j] ? 'txt' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr>${r.map((v, j) => `<td class="${txtCol[j] ? 'txt ' : ''}${cls ? cls(v, i, j) || '' : ''}">${typeof v === 'number' ? f3(v) : v == null ? '' : v}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  }
  const h3 = k => `<h3 style="margin:18px 0 8px">${t(k)}</h3>`;
  const pad = (s, n) => String(s).padStart(n);
  const padR = (s, n) => String(s).padEnd(n);
  function rMatrix(rowNames, colNames, getter, w = 13) {
    const rw = Math.max(...rowNames.map(r => r.length)) + 1;
    let out = padR('', rw) + colNames.map(c => pad(c, w)).join('') + '\n';
    rowNames.forEach((r, i) => { out += padR(r, rw) + colNames.map((c, j) => pad(getter(i, j), w)).join('') + '\n'; });
    return out;
  }
  const S = () => D.res;
  function ownerOf(k) { const c = D.model.constructs.find(x => x.ind.includes(k)); return c ? c.id : null; }
  const endo = ['Expectation', 'Value', 'Satisfaction', 'Loyalty'];
  const exo = ['Image', 'Expectation', 'Value', 'Satisfaction', 'Complaints'];
  let wireTab = () => {};
  const TAB_RENDER = {
    basic() {
      wireTab = () => {};
      const rows = [];
      D.model.paths.forEach(p => rows.push([`${p.from} → ${p.to}`, D.res.paths[p.id][0]]));
      D.model.mods.forEach(md => { const p = D.model.paths.find(x => x.id === md.path); rows.push([`${md.moderator} × ${p.from} → ${p.to}`, D.res.paths[md.id][0]]); });
      const ld = Object.entries(D.res.loadings).filter(([k]) => ownerOf(k)).map(([k, v]) => [k, ownerOf(k), v]);
      const r2 = Object.entries(D.res.r2).map(([k, v]) => [k, v[0], v[1]]);
      const html = h3('basic.paths') + tbl([t('col.path'), t('col.coef')], rows)
        + `<div style="display:grid;grid-template-columns:1.3fr 1fr;gap:20px"><div>${h3('basic.loadings')}${tbl([t('col.indicator'), t('col.construct'), t('col.loading')], ld, (v, i, j) => j === 2 ? (v < 0.4 ? 'flag-red' : v < 0.708 ? 'flag-amber' : '') : '')}</div>
          <div>${h3('basic.r2')}${tbl([t('col.construct'), 'R²', t('col.r2adj')], r2)}<div class="note">${t('basic.ldNote')}</div></div></div>`;
      const rout = 'Results from  package seminr\n\nPath Coefficients:\n' +
        rMatrix(['R^2', 'AdjR^2', ...exo, 'Complaints*Satisfaction'], endo, (i, j) => {
          const to = endo[j];
          if (i === 0) return D.res.r2[to] ? f3(D.res.r2[to][0]) : '.';
          if (i === 1) return D.res.r2[to] ? f3(D.res.r2[to][1]) : '.';
          if (i === exo.length + 2) return to === 'Loyalty' ? f3(D.res.paths.M1[0]) : '.';
          const p = D.model.paths.find(x => x.from === exo[i - 2] && x.to === to); return p ? f3(D.res.paths[p.id][0]) : '.';
        }) + '\nReliability:\n' +
        rMatrix(D.res.reliability.map(r => r[0]), ['alpha', 'rhoC', 'AVE', 'rhoA'], (i, j) => { const r = D.res.reliability[i]; return f3([r[1], r[3], r[4], r[2]][j]); }, 9) +
        '\nAlpha, rhoC, and rhoA should exceed 0.7 while AVE should exceed 0.5\n';
      return [html, rout];
    },
    rel() {
      wireTab = () => {};
      const html = h3('rel.title') + tbl(['', "Cronbach's α", 'rho_A', 'CR (rho_C)', 'AVE'], D.res.reliability, (v, i, j) =>
        j === 0 ? '' : j === 4 ? (v < 0.5 ? 'flag-red' : 'flag-green') : (v < 0.7 ? 'flag-amber' : v > 0.95 && v < 1 ? 'flag-amber' : 'flag-green'))
        + `<div class="legend"><span><span class="sw" style="background:#FDEBEB"></span>${t('rel.lRed')}</span><span><span class="sw" style="background:#FFF1D6"></span>${t('rel.lAmber')}</span></div>`;
      const rout = '> summary_pls$reliability\n' + rMatrix(D.res.reliability.map(r => r[0]), ['alpha', 'rhoC', 'AVE', 'rhoA'], (i, j) => { const r = D.res.reliability[i]; return f3([r[1], r[3], r[4], r[2]][j]); }, 9)
        + '\nAlpha, rhoC, and rhoA should exceed 0.7 while AVE should exceed 0.5\n';
      return [html, rout];
    },
    disc() {
      const N = D.res.htmtNames;
      const sub = `<div class="seg" id="disc-seg" style="margin-bottom:8px">${['fl', 'htmt', 'cross'].map(k => `<button data-d="${k}" class="${app.discView === k ? 'on' : ''}">${t('disc.' + k)}</button>`).join('')}</div>`;
      let html = sub, rout = '';
      if (app.discView === 'fl') {
        html += tbl(['', ...N], N.map((n, i) => [n, ...N.map((_, j) => (j <= i ? D.res.fl[i][j] : ''))]), (v, i, j) => (j - 1 === i ? 'diag' : ''))
          + `<div class="note">${t('disc.flNote')}</div>`;
        rout = '> summary_pls$validity$fl_criteria\n' + rMatrix(N, N, (i, j) => (j <= i ? f3(D.res.fl[i][j]) : '.'), 13) + '\nFL Criteria table reports square root of AVE on the diagonal and construct correlations on the lower triangle.\n';
      } else if (app.discView === 'htmt') {
        html += tbl(['', ...N], N.map((n, i) => [n, ...N.map((_, j) => (j < i ? D.res.htmt[i][j] : j === i ? '' : ''))]), (v, i, j) => (typeof v === 'number' ? (v > 0.9 ? 'flag-red' : v > 0.85 ? 'flag-amber' : '') : 'dim'))
          + `<div class="legend"><span><span class="sw" style="background:#FDEBEB"></span>HTMT &gt; 0.90</span><span><span class="sw" style="background:#FFF1D6"></span>HTMT &gt; 0.85</span></div>`;
        rout = '> summary_pls$validity$htmt\n' + rMatrix(N, N, (i, j) => (j < i ? f3(D.res.htmt[i][j]) : '.'), 13);
      } else {
        const inds = Object.keys(D.res.loadings).filter(k => ownerOf(k) && N.includes(ownerOf(k)));
        const own = ownerOf;
        const corr = (a, b) => { const ia = N.indexOf(a), ib = N.indexOf(b); return ia === ib ? 1 : D.res.fl[Math.max(ia, ib)][Math.min(ia, ib)]; };
        const rows = inds.map(k => [k, ...N.map(n => D.res.loadings[k] * corr(own(k), n))]);
        html += tbl(['', ...N], rows, (v, i, j) => (j > 0 && N[j - 1] === own(inds[i]) ? 'diag' : ''));
        rout = '> summary_pls$validity$cross_loadings\n' + rMatrix(inds, N, (i, j) => f3(rows[i][j + 1]), 13);
      }
      wireTab = () => $$('#disc-seg button').forEach(b => b.onclick = () => { app.discView = b.dataset.d; renderResults(); });
      return [html, rout];
    },
    vif() {
      wireTab = () => {};
      const cls = (v, i, j) => (j === 1 ? (v > 5 ? 'flag-red' : v > 3 ? 'flag-amber' : 'flag-green') : '');
      const html = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px"><div>${h3('vif.inner')}${tbl([t('col.path'), 'VIF'], D.res.vifInner, cls)}</div><div>${h3('vif.outer')}${tbl([t('col.indicator'), 'VIF'], D.res.vifOuter, cls)}</div></div>
        <div class="legend"><span><span class="sw" style="background:#FDEBEB"></span>VIF &gt; 5</span><span><span class="sw" style="background:#FFF1D6"></span>3 &lt; VIF ≤ 5</span></div>`;
      const rout = '> summary_pls$vif_antecedents\nSatisfaction :\n      Image Expectation       Value\n      1.690       1.620       1.350\n\nLoyalty :\nSatisfaction   Complaints\n       1.360        1.360\n';
      return [html, rout];
    },
    boot() {
      wireTab = () => {};
      const rows = D.model.paths.map(p => { const [c, tv, pv] = D.res.paths[p.id]; const sd = Math.abs(c / tv); return [`${p.from} → ${p.to}`, c, c + 0.002, sd, tv.toFixed(2), pv, c - 1.96 * sd, c + 1.96 * sd]; });
      const html = `<div class="row" style="margin-bottom:8px"><span class="badge">${t('boot.meta', { n: '5.000', s: 123 })}</span></div>`
        + tbl([t('col.path'), t('col.orig'), t('col.mean'), t('col.sd'), 't', 'p', '2,5% CI', '97,5% CI'], rows, (v, i, j) => (j === 5 ? (v < 0.05 ? 'flag-green' : 'flag-amber') : ''))
        + `<div class="note">${t('boot.note')}</div>`;
      let rout = '> summary_boot$bootstrapped_paths\n' + padR('', 30) + ['Original Est.', 'Bootstrap Mean', 'Bootstrap SD', 'T Stat.', '2.5% CI', '97.5% CI'].map(c => pad(c, 15)).join('') + '\n';
      rows.forEach(r => { rout += padR(r[0].replace('→', ' ->'), 30) + [f3(r[1]), f3(r[2]), f3(r[3]), r[4], f3(r[6]), f3(r[7])].map(c => pad(c, 15)).join('') + '\n'; });
      return [html, rout];
    },
    med() {
      wireTab = () => {};
      const html = h3('med.indirect') + tbl([t('col.route'), t('col.orig'), t('col.mean'), '2,5% CI', '97,5% CI', 'p'], D.res.indirect, (v, i, j) => (j === 5 ? (v < 0.05 ? 'flag-green' : 'flag-amber') : ''))
        + `<div class="note">${t('med.note')}</div>`;
      const rout = '> specific_effect_significance(boot_model, from = "Value", through = "Satisfaction", to = "Loyalty", alpha = 0.05)\n Original Est. Bootstrap Mean   Bootstrap SD        T Stat.        2.5% CI       97.5% CI\n         0.273          0.274          0.045          6.067          0.188          0.362\n';
      return [html, rout];
    },
    mod() {
      wireTab = () => {};
      const [c, tv, pv] = D.res.paths.M1;
      const lines = [[t('mod.low'), 0.576, '#2457C5'], [t('mod.mean'), 0.489, '#3A4656'], [t('mod.high'), 0.402, '#7A4FD0']];
      const X = x => 50 + (x + 2) / 4 * 340, Y = y => 200 - (y + 1.5) / 3 * 170;
      const chart = `<svg viewBox="0 0 440 240" style="width:100%;max-width:520px;background:#fff;border:1px solid var(--border);border-radius:8px">
        <line x1="50" y1="200" x2="400" y2="200" stroke="#B9C2CE"/><line x1="50" y1="20" x2="50" y2="200" stroke="#B9C2CE"/>
        ${lines.map(([n, s, col], i) => `<line x1="${X(-2)}" y1="${Y(-2 * s - (i - 1) * 0.15)}" x2="${X(2)}" y2="${Y(2 * s - (i - 1) * 0.15)}" stroke="${col}" stroke-width="2.2"/>
          <text x="${X(2) + 4}" y="${Y(2 * s - (i - 1) * 0.15) + 4}" font-size="11" fill="${col}" font-family="Inter">${esc(n)}</text>`).join('')}
        <text x="225" y="228" font-size="11" text-anchor="middle" fill="#556070" font-family="Inter">Satisfaction</text>
        <text x="16" y="110" font-size="11" text-anchor="middle" fill="#556070" transform="rotate(-90 16 110)" font-family="Inter">Loyalty</text></svg>`;
      const mrows = D.model.mods.map(md => { const p = D.model.paths.find(x => x.id === md.path), r = D.res.paths[md.id]; return [`${md.moderator} × ${p.from} → ${p.to}`, r[0], r[1].toFixed(2), r[2]]; });
      const html = h3('mod.title') + tbl([t('col.term'), t('col.coef'), 't', 'p'], mrows, (v, i, j) => (j === 3 ? (v < 0.05 ? 'flag-green' : 'flag-amber') : ''))
        + h3('mod.slope') + chart + `<div class="note">${t('mod.note')}</div>`;
      const rout = '> slope_analysis(moderated_model = pls_model, dv = "Loyalty", moderator = "Complaints", iv = "Satisfaction", leg_place = "bottomright")\n# (simple slope plot is drawn in the Plots pane)\n\n> summary_boot$bootstrapped_paths["Complaints*Satisfaction  ->  Loyalty", ]\n Original Est. Bootstrap Mean   Bootstrap SD        T Stat.        2.5% CI       97.5% CI\n        -0.087         -0.085          0.044         -1.980         -0.173         -0.001\n';
      return [html, rout];
    },
    hoc() {
      const hocs = app.model.constructs.filter(c => c.hoc);
      wireTab = () => { const b = $('#hoc-go'); if (b) b.onclick = () => { location.hash = '#editor'; }; };
      if (!hocs.length) return [`<div style="text-align:center;padding:40px 0"><div style="font-size:30px">◎</div><h3>${t('hoc.emptyT')}</h3><p class="muted" style="margin:6px 0 14px">${t('hoc.emptyD')}</p><button class="btn" id="hoc-go">${t('hoc.go')}</button></div>`, ''];
      const rows = []; hocs.forEach(h => h.hoc.forEach(c => rows.push([`${h.id} → ${c}`, 0.81 + (c.length % 5) * 0.03])));
      return [h3('hoc.title') + tbl([t('col.path'), t('col.loading')], rows) + `<div class="note">${t('hoc.note')}</div>`, '> summary(pls_model)$weights\n# Higher-order construct estimated with two-stage approach\n'];
    },
    pred() {
      wireTab = () => {};
      const sz = v => (v >= 0.35 ? `<span class="badge blue">${t('f2.large')}</span>` : v >= 0.15 ? `<span class="badge blue">${t('f2.medium')}</span>` : v >= 0.02 ? `<span class="badge">${t('f2.small')}</span>` : `<span class="badge">${t('f2.none')}</span>`);
      const html = `<div style="display:grid;grid-template-columns:1fr 1.4fr;gap:20px"><div>${h3('pred.f2')}${tbl([t('col.path'), 'f²', t('col.size')], D.res.f2.map(r => [r[0], r[1], sz(r[1])]))}</div>
        <div>${h3('pred.q2')}${tbl([t('col.indicator'), 'Q²predict', 'RMSE (PLS)', 'RMSE (LM)', 'MAE (PLS)', 'MAE (LM)'], D.res.predict, (v, i, j) => (j === 2 && v < D.res.predict[i][3]) || (j === 4 && v < D.res.predict[i][5]) ? 'flag-green' : '')}</div></div>
        <div class="alert info" style="margin-top:14px"><span class="ico">ℹ</span><div>${t('pred.q2note')}</div></div>`;
      const rout = '> predict_pls(model = pls_model, technique = predict_DA, noFolds = 10, reps = 10)\n> summary(pls_predict)\n\nPLS in-sample metrics:\n       CUSL1  CUSL2  CUSL3\nRMSE   1.854  2.544  1.690\nMAE    1.362  2.049  1.266\n\nPLS out-of-sample metrics:\n       CUSL1  CUSL2  CUSL3\nRMSE   1.912  2.611  1.733\nMAE    1.401  2.104  1.298\n\nLM out-of-sample metrics:\n       CUSL1  CUSL2  CUSL3\nRMSE   1.954  2.598  1.781\nMAE    1.432  2.091  1.344\n';
      return [html, rout];
    },
    mga() {
      wireTab = () => { $('#mga-run').onclick = () => toast(t('toast.mgaRun')); };
      const html = `<div class="row" style="gap:12px;flex-wrap:wrap;margin-bottom:10px"><div class="field" style="width:240px"><label>${t('mga.col')}</label><select class="input"><option>${t('mga.opt1')}</option><option>${t('mga.opt2')}</option></select></div>
        <button class="btn primary" id="mga-run" style="margin-top:22px">${t('mga.run')}</button><span class="badge" style="margin-top:22px">${t('mga.groups', { a: 127, b: 123 })}</span></div>`
        + tbl([t('col.path'), t('mga.g1'), t('mga.g2'), t('mga.diff'), 'p'], D.res.mga, (v, i, j) => (j === 4 ? (v < 0.05 ? 'flag-green' : '') : ''))
        + `<div class="note">${t('mga.note')}</div>`;
      const rout = '> # MGA: not built into seminr; custom group-comparison function (permutation test)\n> mga_result\n' + D.res.mga.map(r => padR(r[0].replace('→', '->'), 28) + [f3(r[1]), f3(r[2]), f3(r[3]), f3(r[4])].map(x => pad(x, 9)).join('')).join('\n') + '\n';
      return [html, rout];
    }
  };

  // Export menu
  $('#btn-export').onclick = e => { e.stopPropagation(); $('#export-menu').classList.toggle('hidden'); };
  document.addEventListener('click', () => $('#export-menu').classList.add('hidden'));
  $$('[data-export]').forEach(b => b.onclick = () => {
    const k = b.dataset.export;
    if (k === 'r') return openRCode();
    if (k === 'png') return openImage();
    toast(t('toast.export', { f: t('exp.' + k) }));
  });
  function openImage() {
    const md = openModal(`<div class="modal-head"><h2>${t('exp.png')}</h2></div><div class="modal-body stack">
      <div class="field"><label>${t('img.format')}</label><div class="seg"><button class="on">PNG</button><button>SVG</button></div></div>
      <div class="field"><label>${t('img.scale')}</label><div class="seg"><button>1×</button><button class="on">2×</button><button>3×</button></div></div>
      <label class="row small"><input type="checkbox" checked> ${t('img.withNums')}</label></div>
      <div class="modal-foot"><button class="btn" id="im-c">${t('common.cancel')}</button><button class="btn primary" id="im-ok">${t('common.download')}</button></div>`);
    $$('.seg', md).forEach(sg => $$('button', sg).forEach(b => b.onclick = () => $$('button', sg).forEach(x => x.classList.toggle('on', x === b))));
    $('#im-c').onclick = closeModal; $('#im-ok').onclick = () => { closeModal(); toast(t('toast.export', { f: t('exp.png') })); };
  }
  function rCode() {
    const m = app.model;
    const cons = m.constructs.filter(c => !c.hoc).map(c => {
      const nm = c.ind.map(i => i.replace(/\d+$/, '')), base = nm[0];
      const nums = c.ind.map(i => i.match(/\d+$/) ? i.match(/\d+$/)[0] : '');
      const items = nm.every(x => x === base) && c.ind.length > 1 ? `multi_items("${base}", c(${nums.join(', ')}))` : c.ind.length === 1 ? `single_item("${c.ind[0]}")` : `c(${c.ind.map(i => `"${i}"`).join(', ')})`;
      return `  composite("${c.id}", ${items}${c.mode === 'formative' ? ', weights = mode_B' : ''})`;
    });
    m.mods.forEach(md => { const p = m.paths.find(x => x.id === md.path); if (p) cons.push(`  interaction_term(iv = "${p.from}", moderator = "${md.moderator}", method = two_stage)`); });
    const byTo = {}; m.paths.forEach(p => (byTo[p.to] = byTo[p.to] || []).push(p.from));
    const rels = Object.entries(byTo).map(([to, fr]) => `  paths(from = c(${fr.map(f => `"${f}"`).join(', ')}), to = "${to}")`);
    m.mods.forEach(md => { const p = m.paths.find(x => x.id === md.path); if (p) rels.push(`  paths(from = "${p.from}*${md.moderator}", to = "${p.to}")`); });
    return `# ${t('rcode.c1')}\n# install.packages(c("seminr", "DiagrammeRsvg"))\nlibrary(seminr)\n\n# ${t('rcode.c2')}\ndata <- read.csv("mobi.csv")\n\n# ${t('rcode.c3')}\nmm <- constructs(\n${cons.join(',\n')}\n)\n\n# ${t('rcode.c4')}\nsm <- relationships(\n${rels.join(',\n')}\n)\n\n# ${t('rcode.c5')}\npls_model <- estimate_pls(data = data, measurement_model = mm, structural_model = sm)\nsummary_pls <- summary(pls_model)\nsummary_pls\n\n# ${t('rcode.c6')}\nboot_model <- bootstrap_model(seminr_model = pls_model, nboot = 5000, seed = 123)\nsummary_boot <- summary(boot_model, alpha = 0.05)\nsummary_boot\n\n# ${t('rcode.c7')}\nplot(boot_model, title = "PLS-SEM")\nsave_plot("mo-hinh.png")\nsave_plot("mo-hinh.svg")\n`;
  }
  function openRCode() {
    const code = rCode();
    openModal(`<div class="modal-head"><h2>${t('exp.r')}</h2><span class="spacer"></span><button class="btn icon ghost" id="rc-x">✕</button></div>
      <div class="modal-body"><p class="muted small" style="margin-bottom:10px">${t('rcode.sub')}</p><div class="rout"><div class="rout-head"><span>mo-hinh.R</span><span class="spacer"></span>${dlBtn('rc-dl2', true)}${zoomBtn('rc-zoom', true)}<button id="rc-copy">${t('common.copy')}</button></div><pre>${highlightR(code)}</pre></div></div>
      <div class="modal-foot"><button class="btn" id="rc-c">${t('common.close')}</button><button class="btn primary" id="rc-dl">${t('rcode.dl')}</button></div>`, 'wide');
    $('#rc-x').onclick = $('#rc-c').onclick = closeModal;
    $('#rc-copy').onclick = () => copyText(code);
    $('#rc-dl2').onclick = () => downloadText('mo-hinh.R', code);
    $('#rc-zoom').onclick = e => openCodeZoom('mo-hinh.R', highlightR(code), () => code, e.currentTarget);
    $('#rc-dl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' })); a.download = 'mo-hinh.R'; a.click(); toast(t('toast.downloaded')); };
  }

  // ---------------- M6 Shared ----------------
  $$('[data-shared]').forEach(b => b.onclick = () => { app.sharedState = b.dataset.shared; renderShared(); });
  function renderShared() {
    $$('[data-shared]').forEach(b => b.classList.toggle('on', b.dataset.shared === app.sharedState));
    const box = $('#shared-body'), st = app.sharedState;
    if (st === 'missing' || st === 'off') {
      box.innerHTML = `<div class="card card-pad" style="text-align:center;padding:60px 20px"><div style="font-size:36px">${st === 'off' ? '🔒' : '🔍'}</div>
        <h2 style="margin-top:10px">${t(st === 'off' ? 'shared.offT' : 'shared.missT')}</h2><p class="muted" style="margin:8px auto 20px;max-width:440px">${t(st === 'off' ? 'shared.offD' : 'shared.missD')}</p>
        <a class="btn primary" href="#home">${t('shared.home')}</a></div>`;
      return;
    }
    const lvl = st === 'data' ? 3 : 1;
    box.innerHTML = `<div class="row" style="flex-wrap:wrap"><div><span class="badge blue">${t('shared.badge')}</span><h2 style="margin-top:6px">Mô hình mobi</h2>
        <p class="muted small">${t('shared.meta', { d: '15-12-2026 20:16', l: t('save.l' + lvl) })}</p></div><span class="spacer"></span>
        <a class="btn" href="#editor" id="sh-edit">${t('shared.edit')}</a>
        ${lvl === 3 ? `<a class="btn primary" href="#results" id="sh-res">${t('shared.results')}</a>` : ''}</div>
      ${lvl === 1 ? `<div class="alert info"><span class="ico">ℹ</span><div><b>${t('shared.needDataT')}</b><br>${t('shared.needDataD')} <a href="#upload">${t('shared.upload')}</a></div></div>`
        : `<div class="alert ok"><span class="ico">✓</span><div>${t('shared.hasAll')}</div></div>`}
      <div class="card" style="height:440px"><svg id="shared-svg" viewBox="0 0 960 560" style="width:100%;height:100%"></svg></div>
      <p class="muted small">${t('shared.copyNote')}</p>`;
    renderDiagram($('#shared-svg'), D.model, { results: lvl === 3 });
    $('#sh-edit').onclick = () => { app.model = JSON.parse(JSON.stringify(D.model)); app.name = 'Mô hình mobi (bản sao)'; app.dataLoaded = lvl === 3; };
    const r = $('#sh-res'); if (r) r.onclick = () => { app.hasResults = true; app.dataLoaded = true; };
  }

  // ---------------- Admin ----------------
  $('#btn-login').onclick = () => { location.hash = '#admin-models'; };
  $('#btn-login-fail').onclick = () => { $('#login-error').innerHTML = `<div class="alert err"><span class="ico">⛔</span><div>${t('admin.wrong')}</div></div>`; };
  const lvlBadge = l => `<span class="badge ${l === 3 ? 'blue' : l === 2 ? 'amber' : ''}">${t('admin.lvl' + l)}</span>`;
  function ownerCell(m) {
    if (!m.owner) return `<span class="badge">${t('admin.anon')}</span>`;
    const u = D.users.find(x => x.email === m.owner);
    return `<b>${esc(u ? u.name : m.owner)}</b><div class="muted small">${esc(m.owner)}</div>`;
  }
  const linkBadge = (on, priv) => priv ? `<span class="badge pill-priv">🔒 ${t('user.private')}</span>` : `<span class="badge ${on ? 'green' : 'red'}">${t(on ? 'admin.linkOn' : 'admin.linkOff')}</span>`;
  function renderAdminModels() {
    const main = $('#admin-main');
    main.innerHTML = `<div class="row" style="margin-bottom:18px"><h2>${t('admin.models')}</h2><span class="badge">${app.admin.length}</span></div>
      <div class="row" style="margin-bottom:14px;flex-wrap:wrap"><input class="input" id="am-q" placeholder="${esc(t('admin.searchPh'))}" style="max-width:300px">
        <select class="input" id="am-l" style="width:180px"><option value="">${t('admin.allLevels')}</option><option value="1">${t('admin.lvl1')}</option><option value="2">${t('admin.lvl2')}</option><option value="3">${t('admin.lvl3')}</option></select>
        <select class="input" id="am-s" style="width:170px"><option value="">${t('admin.allLinks')}</option><option value="on">${t('admin.linkOn')}</option><option value="off">${t('admin.linkOff')}</option></select>
        <select class="input" id="am-o" style="width:220px"><option value="">${t('admin.allOwners')}</option><option value="-">${t('admin.anon')}</option>${D.users.filter(u => u.role === 'user').map(u => `<option value="${esc(u.email)}">${esc(u.name)}</option>`).join('')}</select></div>
      <div class="card" style="overflow:hidden"><table class="list"><thead><tr><th>${t('admin.cName')}</th><th>${t('admin.cOwner')}</th><th>${t('admin.cCreated')}</th><th>${t('admin.cLevel')}</th><th>${t('admin.cSize')}</th><th>${t('admin.cLink')}</th></tr></thead><tbody id="am-body"></tbody></table></div>
      <p class="muted small" style="margin-top:10px">${t('admin.autoDelete', { m: 6 })}</p>`;
    const draw = () => {
      const q = $('#am-q').value.toLowerCase(), l = $('#am-l').value, s = $('#am-s').value, o = $('#am-o').value;
      const rows = app.admin.filter(m => m.name.toLowerCase().includes(q) && (!l || m.level === +l) && (!s || (s === 'on') === m.on) && (!o || (o === '-' ? !m.owner : m.owner === o)));
      $('#am-body').innerHTML = rows.length ? rows.map(m => `<tr data-id="${m.id}"><td><b>${esc(m.name)}</b><div class="muted small mono">/m/${m.id}</div></td><td>${ownerCell(m)}</td><td>${m.created}</td><td>${lvlBadge(m.level)}</td><td>${m.size}</td><td>${linkBadge(m.on, m.priv)}</td></tr>`).join('')
        : `<tr><td colspan="6" class="muted" style="text-align:center;padding:30px">${t('admin.noMatch')}</td></tr>`;
      $$('#am-body tr[data-id]').forEach(tr => tr.onclick = () => { location.hash = '#admin-detail?' + tr.dataset.id; });
    };
    ['#am-q', '#am-l', '#am-s', '#am-o'].forEach(s => $(s).oninput = draw); draw();
  }
  function renderAdminDetail(id) {
    const m = app.admin.find(x => x.id === id) || app.admin[0];
    if (!m) { location.hash = '#admin-models'; return; }
    const main = $('#admin-main');
    const tabs = ['diagram', 'data', 'results'].filter(k => k === 'diagram' || (k === 'data' && m.level >= 2) || (k === 'results' && m.level === 3));
    if (!tabs.includes(app.adminTab)) app.adminTab = 'diagram';
    main.innerHTML = `<a href="#admin-models" class="btn ghost sm" style="margin-bottom:10px">${t('common.back')}</a>
      <div class="row" style="flex-wrap:wrap"><div><h2>${esc(m.name)}</h2><p class="muted small" style="margin-top:4px">${m.created} · ${m.size} · <span class="mono">/m/${m.id}</span> · ${t('admin.cOwner')}: ${m.owner ? esc(m.owner) : t('admin.anon')}</p>
        <div class="row" style="margin-top:8px">${lvlBadge(m.level)}${linkBadge(m.on, m.priv)}</div></div><span class="spacer"></span>
        <button class="btn" id="ad-toggle">${t(m.on ? 'admin.turnOff' : 'admin.turnOn')}</button><button class="btn danger" id="ad-del">${t('admin.delete')}</button></div>
      <div class="card" style="margin-top:18px"><div class="tabs" style="padding:0 10px">${tabs.map(k => `<button class="tab ${k === app.adminTab ? 'on' : ''}" data-at="${k}">${t('admin.t' + k)}</button>`).join('')}</div>
      <div class="card-pad" id="ad-body"></div></div>`;
    const body = $('#ad-body');
    if (app.adminTab === 'diagram') { body.innerHTML = `<svg id="admin-svg" viewBox="0 0 960 560" style="width:100%;height:420px"></svg>`; renderDiagram($('#admin-svg'), D.model, { results: m.level === 3 }); }
    if (app.adminTab === 'data') body.innerHTML = `<p class="muted small" style="margin-bottom:8px">mobi.csv · ${t('upload.rows', { n: 250 })} · ${t('upload.cols', { n: 24 })} · ${t('admin.imputedN', { n: 5 })}</p><div class="table-wrap"><table class="data">${'<thead><tr><th>#</th>' + D.columns.slice(0, 12).map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>' + D.rows.slice(0, 12).map((r, i) => `<tr><td>${i + 1}</td>${r.slice(0, 12).map(v => `<td>${v}</td>`).join('')}</tr>`).join('') + '</tbody>'}</table></div>`;
    if (app.adminTab === 'results') { body.innerHTML = tbl(['', "Cronbach's α", 'rho_A', 'CR', 'AVE'], D.res.reliability); wireTableCopy(body); }
    $$('[data-at]').forEach(b => b.onclick = () => { app.adminTab = b.dataset.at; renderAdminDetail(m.id); });
    $('#ad-toggle').onclick = () => { m.on = !m.on; toast(t(m.on ? 'toast.linkOn' : 'toast.linkOff')); renderAdminDetail(m.id); };
    $('#ad-del').onclick = () => {
      openModal(`<div class="modal-head"><h2>${t('admin.delTitle')}</h2></div><div class="modal-body"><p>${t('admin.delBody', { n: esc(m.name) })}</p></div>
        <div class="modal-foot"><button class="btn" id="dl-c">${t('common.cancel')}</button><button class="btn danger-solid" id="dl-ok">${t('admin.delete')}</button></div>`);
      $('#dl-c').onclick = closeModal;
      $('#dl-ok').onclick = () => { app.admin = app.admin.filter(x => x !== m); closeModal(); toast(t('toast.deletedModel')); location.hash = '#admin-models'; };
    };
  }
  function renderAdminStats() {
    const days = D.runsPerDay, max = Math.max(...days);
    const bars = days.map((v, i) => { const h = v / max * 150; return `<rect x="${40 + i * 44}" y="${180 - h}" width="28" height="${h}" rx="3" fill="#2457C5"><title>${v}</title></rect><text x="${54 + i * 44}" y="198" font-size="10" text-anchor="middle" fill="#556070" font-family="Inter">${i + 2}/12</text><text x="${54 + i * 44}" y="${174 - h}" font-size="10" text-anchor="middle" fill="#18202B" font-family="JetBrains Mono">${v}</text>`; }).join('');
    $('#admin-main').innerHTML = `<h2 style="margin-bottom:18px">${t('admin.stats')}</h2>
      <div class="kpis">${[['admin.kRuns', '41'], ['admin.kAvg', '6,8 s'], ['admin.kSize', '310 KB'], ['admin.kErr', '3,2%']].map(([k, v]) => `<div class="card kpi"><div class="muted small">${t(k)}</div><div class="v">${v}</div></div>`).join('')}</div>
      <div class="card card-pad" style="margin-top:16px"><h3>${t('admin.chart')}</h3><svg viewBox="0 0 660 210" style="width:100%;margin-top:10px"><line x1="30" y1="180" x2="650" y2="180" stroke="#DCE1E8"/>${bars}</svg></div>
      <div style="display:grid;grid-template-columns:1fr 1.6fr;gap:16px;margin-top:16px">
        <div class="card card-pad"><h3 style="margin-bottom:10px">${t('admin.byType')}</h3>${tbl([t('admin.cType'), t('admin.cRuns'), t('admin.cTime')], [['PLS', '212', '1,9 s'], ['Bootstrap', '138', '14,2 s'], ['PLSpredict', '41', '8,7 s'], ['MGA', '12', '22,5 s']])}</div>
        <div class="card card-pad"><h3 style="margin-bottom:10px">${t('admin.errors')}</h3>${tbl([t('admin.cTimeAt'), t('admin.cType'), t('admin.cMsg')], D.errors)}</div></div>`;
    wireTableCopy($('#admin-main'));
  }
  function renderAdminUsers() {
    const main = $('#admin-main');
    const count = e => app.admin.filter(m => m.owner === e).length;
    main.innerHTML = `<div class="row" style="margin-bottom:6px;flex-wrap:wrap"><h2>${t('admin.users')}</h2><span class="badge">${D.users.length}</span><span class="spacer"></span><button class="btn primary" id="au-new">${t('admin.newUser')}</button></div>
      <p class="muted" style="margin-bottom:16px">${t('admin.usersNote')}</p>
      <div class="row" style="margin-bottom:14px"><input class="input" id="au-q" placeholder="${esc(t('admin.userSearch'))}" style="max-width:320px"></div>
      <div class="card" style="overflow:hidden"><table class="list"><thead><tr><th>${t('admin.cName')}</th><th>Email</th><th>${t('admin.cRole')}</th><th>${t('admin.cModels')}</th><th>${t('admin.cCreated')}</th><th>${t('admin.cStatus')}</th><th></th></tr></thead><tbody id="au-body"></tbody></table></div>`;
    const draw = () => {
      const q = $('#au-q').value.toLowerCase();
      $('#au-body').innerHTML = D.users.filter(u => (u.name + u.email).toLowerCase().includes(q)).map(u => `<tr style="cursor:default"><td><b>${esc(u.name)}</b></td><td class="mono small">${esc(u.email)}</td>
        <td><span class="badge ${u.role === 'admin' ? 'blue' : ''}">${t(u.role === 'admin' ? 'admin.roleAdmin' : 'admin.roleUser')}</span></td><td>${count(u.email)}</td><td>${u.created}</td>
        <td><span class="badge ${u.active ? 'green' : 'red'}">${t(u.active ? 'admin.active' : 'admin.lockedS')}</span></td>
        <td style="text-align:right;white-space:nowrap">${u.role === 'admin' ? '' : `<button class="btn sm" data-reset="${esc(u.email)}">${t('admin.resetPw')}</button> <button class="btn sm" data-lock="${esc(u.email)}">${t(u.active ? 'admin.lock' : 'admin.unlock')}</button> <button class="btn sm danger" data-udel="${esc(u.email)}">${t('admin.delete')}</button>`}</td></tr>`).join('');
      $$('[data-reset]').forEach(b => b.onclick = () => toast(t('toast.resetSent', { e: b.dataset.reset })));
      $$('[data-lock]').forEach(b => b.onclick = () => { const u = D.users.find(x => x.email === b.dataset.lock); u.active = !u.active; toast(t(u.active ? 'toast.unlocked' : 'toast.locked', { n: u.name })); draw(); });
      $$('[data-udel]').forEach(b => b.onclick = () => {
        const u = D.users.find(x => x.email === b.dataset.udel), n = count(u.email);
        openModal(`<div class="modal-head"><h2>${t('admin.delUserT')}</h2></div><div class="modal-body stack"><p>${t('admin.delUserB', { n: esc(u.name) })}</p>
          <label class="level"><input type="radio" name="udm" value="keep" checked><div><b>${t('admin.keepModels', { n })}</b><div class="muted small">${t('admin.keepModelsD')}</div></div></label>
          <label class="level"><input type="radio" name="udm" value="del"><div><b>${t('admin.delModels', { n })}</b></div></label></div>
          <div class="modal-foot"><button class="btn" id="dl-c">${t('common.cancel')}</button><button class="btn danger-solid" id="dl-ok">${t('admin.delete')}</button></div>`);
        $('#dl-c').onclick = closeModal;
        $('#dl-ok').onclick = () => {
          if ($('input[name=udm]:checked').value === 'del') app.admin = app.admin.filter(m => m.owner !== u.email);
          else app.admin.forEach(m => { if (m.owner === u.email) m.owner = 'admin@example.com'; });
          D.users.splice(D.users.indexOf(u), 1); closeModal(); toast(t('toast.userDeleted')); draw();
        };
      });
    };
    $('#au-q').oninput = draw; draw();
    $('#au-new').onclick = () => {
      let how = 'invite';
      const md = openModal(`<div class="modal-head"><h2>${t('admin.newUser')}</h2><span class="spacer"></span><button class="btn icon ghost" id="nu-x">✕</button></div>
        <div class="modal-body stack" id="nu-body">
          <div class="field"><label>${t('admin.fullName')}</label><input class="input" id="nu-name" placeholder="Phạm Thu Hà"></div>
          <div class="field"><label>Email</label><input class="input" id="nu-email" type="email" placeholder="ha.pham@truong.edu.vn"></div>
          <div class="field"><label>${t('admin.cRole')}</label><select class="input" id="nu-role"><option value="user">${t('admin.roleUser')}</option><option value="admin">${t('admin.roleAdmin')}</option></select><div class="hint">${t('admin.roleHint')}</div></div>
          <div><label style="font-weight:550;font-size:13px">${t('admin.howPw')}</label>
            <label class="level on" data-h="invite"><input type="radio" name="how" value="invite" checked><div><b>✉ ${t('admin.invite')}</b><div class="muted small">${t('admin.inviteD')}</div></div></label>
            <label class="level" data-h="temp"><input type="radio" name="how" value="temp"><div><b>🔑 ${t('admin.tempPw')}</b><div class="muted small">${t('admin.tempPwD')}</div></div></label></div>
          <div id="nu-err"></div>
        </div>
        <div class="modal-foot"><button class="btn" id="nu-c">${t('common.cancel')}</button><button class="btn primary" id="nu-ok">${t('admin.create')}</button></div>`);
      $$('input[name=how]', md).forEach(i => i.onchange = () => { how = i.value; $$('[data-h]', md).forEach(l => l.classList.toggle('on', l.dataset.h === how)); });
      $('#nu-x').onclick = $('#nu-c').onclick = closeModal;
      $('#nu-ok').onclick = () => {
        const name = $('#nu-name').value.trim(), email = $('#nu-email').value.trim(), role = $('#nu-role').value;
        if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('#nu-err').innerHTML = `<div class="alert err"><span class="ico">⛔</span><div>${t('admin.newErr')}</div></div>`; return; }
        if (D.users.some(u => u.email === email)) { $('#nu-err').innerHTML = `<div class="alert err"><span class="ico">⛔</span><div>${t('admin.emailTaken')}</div></div>`; return; }
        D.users.push({ name, email, role, created: nowStamp().slice(0, 10), active: true });
        const pw = Array.from({ length: 12 }, () => 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 55)]).join('');
        $('#nu-body').innerHTML = `<div class="alert ok"><span class="ico">✓</span><div>${t('admin.created', { n: esc(name) })}</div></div>` + (how === 'invite'
          ? `<p>${t('admin.invited', { e: esc(email) })}</p>`
          : `<div class="field"><label>${t('admin.tempPw')}</label><div class="copybox"><input class="input" readonly value="${pw}"><button class="btn primary" id="nu-copy">${t('common.copy')}</button></div><div class="hint">${t('admin.tempPwHint')}</div></div>`);
        $('.modal-foot', md).innerHTML = `<span class="spacer"></span><button class="btn primary" id="nu-done">${t('common.done')}</button>`;
        const cp = $('#nu-copy'); if (cp) cp.onclick = () => copyText(pw);
        $('#nu-done').onclick = () => { closeModal(); draw(); };
      };
    };
  }
  function renderAdminSettings() {
    const f = (k, v, unit) => `<div class="field"><label>${t(k)}</label><div class="row"><input class="input" type="number" value="${v}" style="max-width:160px"><span class="muted">${t(unit)}</span></div><div class="hint">${t(k + 'H')}</div></div>`;
    $('#admin-main').innerHTML = `<h2 style="margin-bottom:18px">${t('admin.settings')}</h2>
      <div class="card card-pad stack" style="max-width:560px">${f('set.size', 10, 'unit.mb')}${f('set.rate', 5, 'unit.perMin')}${f('set.boot', 10000, 'unit.times')}${f('set.ttl', 6, 'unit.months')}
      <div class="row"><span class="spacer"></span><button class="btn primary" id="set-save">${t('set.save')}</button></div></div>`;
    $('#set-save').onclick = () => toast(t('toast.settings'));
  }

  // ---------------- flow map ----------------
  $('#flowmap-btn').onclick = e => { e.stopPropagation(); $('#flowmap').classList.toggle('hidden'); };
  $$('#flowmap a').forEach(a => a.addEventListener('click', () => {
    const h = a.getAttribute('href');
    if (h.startsWith('#results')) { app.hasResults = true; app.dataLoaded = true; }
    if (h.startsWith('#shared')) app.sharedState = 'ok';
  }));

  applyI18n(); route();
})();
