/* ============================================================
   Focus — Overview (Flocus "Stats" style)
   One history for study sessions and breaks coming from the
   phone app (via Focus.Local) and from this website.
   Entry: { id, type: focus|free|short_break|long_break,
            seconds, end (ms), src: app|web }
   ============================================================ */

const OV_ICONS = {
  streak: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"14\" height=\"17\" fill=\"none\"><path fill=\"#f7f7f7\" fill-opacity=\".3\" fill-rule=\"evenodd\" d=\"M4.61 15.524C1.331 14.191.62 11.22 1.165 8.776c.353-1.335 1.374-2.348 2.4-3.365C4.834 4.154 6.11 2.89 6.136 1c.876.542 1.633 1.826 1.834 2.5q.185.119.401.248c1.246.758 3.127 1.901 3.764 5.528.706 4.016-1.981 5.807-3.442 6.212.006-1.42-.745-3.798-2.209-4.467-.014.983-.506 1.505-.99 2.017-.566.6-1.12 1.186-.879 2.486z\" clip-rule=\"evenodd\"/><path stroke=\"#f7f7f7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\" d=\"M4.604 15.527c-.28-2.75 1.803-2.097 1.875-4.501 1.581.85 2.239 2.987 2.2 4.465M8.68 15.49c3.9-1.515 4.725-5.832 1.964-9.85\"/><path stroke=\"#f7f7f7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\" d=\"M8.176 6.647s.696-3.766-2.044-5.62c-.364 4.375-5.109 4.53-5.109 9.237 0 2.117 1.096 4.402 3.582 5.263\"/></svg>",
  focus: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"14\" height=\"17\" fill=\"none\"><path stroke=\"#f7f7f7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\" d=\"M12.751 6.492H7.5L7.81 1.23a.216.216 0 0 0-.388-.142L1.05 9.592a.25.25 0 0 0 .2.4h5.252l-.312 5.263a.216.216 0 0 0 .388.143l6.373-8.506a.25.25 0 0 0-.2-.4\"/></svg>",
  score: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 18 18\" fill=\"none\"><path opacity=\"0.3\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M7.97311 4.35788C11.0451 3.71388 13.7501 6.04088 13.7501 8.99988C13.7501 10.8669 12.6696 12.4749 11.1029 13.2499H6.89731C5.11121 12.3669 3.95711 10.3989 4.31511 8.20188C4.62311 6.31488 6.10111 4.74988 7.97311 4.35788Z\" fill=\"#F7F7F7\"/><path d=\"M9 0.75V1.75\" stroke=\"#F7F7F7\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M14.834 3.16602L14.127 3.87302\" stroke=\"#F7F7F7\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M17.25 9H16.25\" stroke=\"#F7F7F7\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M3.16602 3.16602L3.87302 3.87302\" stroke=\"#F7F7F7\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M0.75 9H1.75\" stroke=\"#F7F7F7\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M13.7501 8.9999C13.7501 6.0406 11.0446 3.71339 7.97212 4.35809C6.09992 4.75099 4.62112 6.3166 4.31462 8.2048C3.93522 10.5426 5.26692 12.6192 7.25012 13.4069V15.2499C7.25012 16.0783 7.92172 16.7499 8.75012 16.7499H9.25012C10.0785 16.7499 10.7501 16.0783 10.7501 15.2499V13.4069C12.5051 12.7099 13.7501 11.0039 13.7501 8.9999Z\" stroke=\"#F7F7F7\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M6.89648 13.25H11.1025\" stroke=\"#F7F7F7\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>",
  pomos: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"15\" height=\"17\" fill=\"none\"><path fill=\"#f7f7f7\" fill-opacity=\".3\" d=\"M7 16A6.25 6.25 0 1 0 7 3.5 6.25 6.25 0 0 0 7 16\"/><path stroke=\"#f7f7f7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\" d=\"M4.75 1h4.5M7 1v2.5M7 16A6.25 6.25 0 1 0 7 3.5 6.25 6.25 0 0 0 7 16M4.701 7.452 7 9.75M12.25 2.5l2 2\"/></svg>",
  break: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"17\" height=\"17\" fill=\"none\"><path fill=\"#f7f7f7\" fill-opacity=\".3\" d=\"M2 7h10.5v3.5c0 2.76-2.24 5-5 5H7c-2.76 0-5-2.24-5-5z\"/><path stroke=\"#f7f7f7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\" d=\"M7 1c-.022.631-.166 1.383-.672 2-.347.424-.636.504-.969.922a2.5 2.5 0 0 0-.338.564M9.75 3c-.015.379-.11.83-.448 1.2-.127.14-.242.217-.357.3M2 7h10.5v3.5c0 2.76-2.24 5-5 5H7c-2.76 0-5-2.24-5-5zM13.5 15.5H1M12.5 7h1c1.105 0 2 .891 2 2s-.895 2-2 2h-1\"/></svg>",
  delta: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"12\" height=\"7\" fill=\"none\"><path fill=\"#fff\" d=\"M.84 7 0 6.183l4.44-4.345 2.4 2.333 3.12-3.004H8.4V0H12v3.5h-1.2V1.983l-3.96 3.85L4.44 3.5z\"/></svg>"
};

const OV_RANGES = {
  day:  { days: 1,   vs: 'عن أمس' },
  week: { days: 7,   vs: 'عن الأسبوع السابق' },
  month:{ days: 30,  vs: 'عن الشهر السابق' },
  '3m': { days: 90,  vs: 'عن الأشهر الثلاثة السابقة' },
  '6m': { days: 180, vs: 'عن الأشهر الستة السابقة' },
  '1y': { days: 365, vs: 'عن العام السابق' },
  all:  { days: null, vs: '' },
  custom: { days: 1, vs: 'عن اليوم السابق' },
  lastweek: { days: 7, vs: 'عن الأسبوع الذي قبله' }   // opened from the weekly report (Saturday → Friday)
};

const OV_TYPE = {
  focus: 'جلسة مذاكرة', free: 'تركيز حر', short_break: 'استراحة قصيرة', long_break: 'استراحة طويلة'
};

/* Permanent session history on this device (IndexedDB: no fixed limit, survives refresh/close) */
const FocusHistoryDB = {
  _p: null,
  open() {
    if (this._p) return this._p;
    this._p = new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('no indexedDB'));
      const r = indexedDB.open('focus-history', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('sessions')) d.createObjectStore('sessions', { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    this._p.catch(() => { this._p = null; });
    return this._p;
  },
  async all() {
    const d = await this.open();
    return new Promise((res, rej) => {
      const q = d.transaction('sessions', 'readonly').objectStore('sessions').getAll();
      q.onsuccess = () => res(q.result || []);
      q.onerror = () => rej(q.error);
    });
  },
  async put(list) {
    if (!list || !list.length) return;
    const d = await this.open();
    return new Promise((res, rej) => {
      const tx = d.transaction('sessions', 'readwrite');
      const st = tx.objectStore('sessions');
      list.forEach((x) => st.put(x));
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  }
};

class FocusStats {
  constructor() {
    this.storageKey = 'focus_sessions_v2';
    this.sessions = this.load();
    this.useLocalOnly = false;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    this.ready = this.loadDb();
    this.range = localStorage.getItem('overview_range') || 'day';
    if (!OV_RANGES[this.range] || this.range === 'lastweek') this.range = 'day';
    this.canvas = document.getElementById('stats-trend-canvas');
    this.curveCanvas = document.getElementById('stats-curve-canvas');
    this.curveTip = document.getElementById('ov-curve-tip');
    this.curvePts = [];
    if (this.curveCanvas) {
      const hover = (e) => this.curveHover(e);
      this.curveCanvas.addEventListener('mousemove', hover);
      this.curveCanvas.addEventListener('click', hover);
      this.curveCanvas.addEventListener('touchstart', (e) => hover(e.touches[0]), { passive: true });
      this.curveCanvas.addEventListener('mouseleave', () => { if (this.curveTip) this.curveTip.hidden = true; });
    }
    document.querySelectorAll('#overview-root [data-ov-icon]').forEach((el) => { el.innerHTML = OV_ICONS[el.dataset.ovIcon] || ''; });
    this.lastPhoneSync = parseInt(localStorage.getItem('overview_phone_sync') || '0', 10) || 0;

    this.customDay = localStorage.getItem('overview_custom_day') || '';
    if (this.range === 'custom' && !this.customDay) this.range = 'day';
    this.dateInput = document.getElementById('overview-custom-date');
    if (this.dateInput) {
      this.dateInput.addEventListener('click', (e) => e.stopPropagation());
      this.dateInput.addEventListener('change', () => {
        const v = this.dateInput.value;
        if (!v) return;
        this.customDay = v;
        localStorage.setItem('overview_custom_day', v);
        this.range = 'custom';
        localStorage.setItem('overview_range', 'custom');
        this.render(true);
      });
    }
    document.querySelectorAll('#overview-ranges .ov-range').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.dataset.range === 'custom') { this.openDayPicker(); return; }
        this.range = b.dataset.range;
        localStorage.setItem('overview_range', this.range);
        this.render(true);
      });
    });
    window.addEventListener('resize', () => { this.drawChart(); this.drawCurve(); });
    setInterval(() => this.render(false), 60000);   // "today" rolls over at midnight
    // Ask the phone for its sessions regularly while connected (it also pushes new ones right away)
    setInterval(() => { if (window.focusWS && window.focusWS.isConnected) window.focusWS.send('REQUEST_HISTORY', {}); }, 5 * 60000);
    this.render(true);
  }

  /* ---------- storage ---------- */
  load() {
    let list = [];
    try { list = JSON.parse(localStorage.getItem(this.storageKey) || '[]'); } catch (e) {}
    if (!Array.isArray(list)) list = [];
    // One-time import of the old local log (real entries only, demo rows had ids 1-4)
    if (!localStorage.getItem('focus_sessions_migrated')) {
      try {
        const old = JSON.parse(localStorage.getItem('focus_timeline_entries') || '[]');
        (Array.isArray(old) ? old : []).forEach((o) => {
          if (!o || !(o.id > 100000) || !(o.duration > 0)) return;
          list.push({ id: 'w-' + o.id, type: OV_TYPE[o.mode] ? o.mode : 'short_break', seconds: o.duration * 60, end: o.timestamp, src: 'web' });
        });
      } catch (e) {}
      localStorage.removeItem('focus_timeline_entries');
      localStorage.removeItem('focus_stats_data');
      localStorage.setItem('focus_sessions_migrated', '1');
      try { localStorage.setItem(this.storageKey, JSON.stringify(list)); } catch (e) {}
    }
    return list.filter((s) => s && s.id && OV_TYPE[s.type] && s.seconds > 0 && s.end > 0).sort((a, b) => a.end - b.end);
  }

  // Loads the permanent history and moves the old localStorage copy into it (once)
  async loadDb() {
    try {
      const stored = await FocusHistoryDB.all();
      const legacy = this.sessions.slice();
      this.merge(stored);
      if (legacy.length) {
        await FocusHistoryDB.put(legacy);
        localStorage.removeItem(this.storageKey);
      }
      this.render(false);
      return true;
    } catch (e) {
      this.useLocalOnly = true;      // no IndexedDB: keep using localStorage
      return false;
    }
  }

  // Saves entries for good. Resolves true when they are safely stored on this device.
  async store(entries) {
    if (!entries || !entries.length) return true;
    if (!this.useLocalOnly) {
      try { await FocusHistoryDB.put(entries); return true; } catch (e) { this.useLocalOnly = true; }
    }
    try { localStorage.setItem(this.storageKey, JSON.stringify(this.sessions)); return true; } catch (e) { return false; }
  }

  merge(list) {
    if (!Array.isArray(list)) return [];
    const ids = new Set(this.sessions.map((s) => s.id));
    const added = [];
    list.forEach((s) => {
      if (!s || !s.id || ids.has(s.id) || !OV_TYPE[s.type] || !(s.seconds > 0) || !(s.end > 0)) return;
      const e = { id: String(s.id), type: s.type, seconds: Math.round(s.seconds), end: s.end, src: s.src === 'app' ? 'app' : 'web' };
      if (s.partial) e.partial = true;
      this.sessions.push(e);
      ids.add(s.id);
      added.push(e);
    });
    if (added.length) this.sessions.sort((a, b) => a.end - b.end);
    return added;
  }

  /* ---------- phone sync ---------- */
  // The phone keeps the full history; when connected it is the one recording sessions
  static phoneOwnsTimer() {
    const loc = window.location || {};
    return !!(window.focusWS && window.focusWS.isConnected) || (loc.protocol === 'http:' && loc.port === '8080');
  }

  // Sessions from the phone are kept here for good; sessions made on this website stay here only.
  onPhoneHistory(list) { this.keepPhoneSessions(list); }
  onPhoneSessions(list) { this.keepPhoneSessions(list); }

  async keepPhoneSessions(list) {
    const added = this.merge(list);
    this.lastPhoneSync = Date.now();
    localStorage.setItem('overview_phone_sync', String(this.lastPhoneSync));
    this.render(false);
    await this.ready;
    const ok = await this.store(added);
    // Tell the phone which sessions are now saved here, so it may clear them when its log gets full
    if (ok) this.ackPhone(list);
  }

  ackPhone(list) {
    if (!window.focusWS || !window.focusWS.isConnected || !Array.isArray(list)) return;
    const ids = list.filter((s) => s && s.id).map((s) => String(s.id));
    for (let i = 0; i < ids.length; i += 500) window.focusWS.send('ACK_SESSIONS', { ids: ids.slice(i, i + 500) });
  }

  // Called by the timer when a session/break finishes on this website
  // partial = study time saved when the timer is reset mid-session (adds to focus time, not to the session count)
  recordSession(mode, seconds, partial) {
    if (!OV_TYPE[mode] || !(seconds >= 60)) return;
    if (FocusStats.phoneOwnsTimer()) return;      // the phone records it and sends it back
    const now = Date.now();
    const entry = { id: 'w-' + now + '-' + Math.floor(Math.random() * 1e5), type: mode, seconds: Math.round(seconds), end: now, src: 'web' };
    if (partial) entry.partial = true;
    this.sessions.push(entry);
    this.store([entry]);          // kept on this tablet only, not sent to the phone
    this.render(false);
  }

  /* ---------- helpers ---------- */
  static dayKey(d) {
    const x = new Date(d);
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  static startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  static addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  static isFocus(s) { return s.type === 'focus' || s.type === 'free'; }
  static num(n) { return Number(n).toLocaleString('ar-EG'); }

  static dur(seconds) {
    const m = Math.round(seconds / 60);
    if (m < 60) return FocusStats.num(m) + ' د';
    const h = Math.floor(m / 60), r = m % 60;
    return r ? `${FocusStats.num(h)} س ${FocusStats.num(r)} د` : `${FocusStats.num(h)} س`;
  }
  static shortDur(seconds) {
    const m = Math.round(seconds / 60);
    if (m < 60) return FocusStats.num(m) + ' د';
    const h = m / 60;
    return FocusStats.num(h >= 10 ? Math.round(h) : Math.round(h * 10) / 10) + ' س';
  }

  sum(from, to) {
    const r = { focus: 0, breaks: 0, sessions: 0, days: new Set() };
    this.sessions.forEach((s) => {
      if (s.end < from || s.end >= to) return;
      if (FocusStats.isFocus(s)) { r.focus += s.seconds; if (!s.partial) r.sessions++; r.days.add(FocusStats.dayKey(s.end)); }
      else r.breaks += s.seconds;
    });
    return r;
  }

  openDayPicker() {
    const inp = this.dateInput;
    if (!inp) return;
    inp.max = FocusStats.dayKey(Date.now());
    inp.value = this.customDay || inp.max;
    try { if (inp.showPicker) { inp.showPicker(); return; } } catch (e) {}
    inp.focus(); inp.click();
  }

  customStart() {
    return this.customDay ? new Date(this.customDay + 'T00:00:00') : FocusStats.startOfDay(Date.now());
  }

  // Weeks start on Saturday
  static weekStart(t) {
    const d = FocusStats.startOfDay(t);
    return FocusStats.addDays(d, -((d.getDay() + 1) % 7));
  }

  // Show the full previous week (used by the weekly report prompt)
  showLastWeek() {
    this.range = 'lastweek';
    this.render(true);
  }

  bounds(range) {
    if (range === 'lastweek') {
      const to = FocusStats.weekStart(Date.now());
      const from = FocusStats.addDays(to, -7);
      return { from: from.getTime(), to: to.getTime(), prevFrom: FocusStats.addDays(from, -7).getTime() };
    }
    if (range === 'custom') {
      const from = this.customStart();
      return { from: from.getTime(), to: FocusStats.addDays(from, 1).getTime(), prevFrom: FocusStats.addDays(from, -1).getTime() };
    }
    const tomorrow = FocusStats.addDays(FocusStats.startOfDay(Date.now()), 1).getTime();
    const cfg = OV_RANGES[range];
    if (!cfg.days) {
      const first = this.sessions.length ? Math.min(...this.sessions.map((s) => s.end)) : Date.now();
      return { from: FocusStats.startOfDay(first).getTime(), to: tomorrow, prevFrom: null };
    }
    const from = FocusStats.addDays(new Date(tomorrow), -cfg.days).getTime();
    const prevFrom = FocusStats.addDays(new Date(from), -cfg.days).getTime();
    return { from, to: tomorrow, prevFrom };
  }

  focusDays() {
    const set = new Set();
    this.sessions.forEach((s) => { if (FocusStats.isFocus(s)) set.add(FocusStats.dayKey(s.end)); });
    return set;
  }

  // Days with any session (study or break)
  activeDays() {
    const set = new Set();
    this.sessions.forEach((s) => set.add(FocusStats.dayKey(s.end)));
    return set;
  }

  // A rest day with no session is left out: it neither counts nor breaks the streak
  static isRest(d) { return !!(window.FocusRest && window.FocusRest.isRestDay(d)); }

  streaks() {
    const days = this.focusDays();
    const active = this.activeDays();
    const skip = (d) => FocusStats.isRest(d) && !active.has(FocusStats.dayKey(d));
    let d = FocusStats.startOfDay(Date.now());
    if (!days.has(FocusStats.dayKey(d))) d = FocusStats.addDays(d, -1);   // today not started yet
    let current = 0;
    for (let i = 0; i < 3660; i++) {
      if (days.has(FocusStats.dayKey(d))) current++;
      else if (!skip(d)) break;
      d = FocusStats.addDays(d, -1);
    }
    let best = 0, run = 0;
    const sorted = [...days].sort();
    if (sorted.length) {
      let t = new Date(sorted[0] + 'T00:00:00');
      const end = FocusStats.startOfDay(Date.now());
      for (let i = 0; i < 36600 && t <= end; i++) {
        if (days.has(FocusStats.dayKey(t))) { run++; best = Math.max(best, run); }
        else if (!skip(t)) run = 0;
        t = FocusStats.addDays(t, 1);
      }
    }
    return { current, best };
  }

  // Days in a range that count for the averages (rest days with no session are left out)
  countedDays(from, to) {
    const active = this.activeDays();
    let n = 0;
    for (let t = new Date(from); t.getTime() < to; t = FocusStats.addDays(t, 1)) {
      if (!(FocusStats.isRest(t) && !active.has(FocusStats.dayKey(t)))) n++;
    }
    return Math.max(1, n);
  }

  // Flocus-like score: sessions, daily goal, breaks balance and streak (no tasks in Focus)
  score(sum, dayCount, streak) {
    if (!sum.sessions) return 0;
    const perDay = sum.sessions / dayCount;
    let pts = Math.min(perDay * 10, 40) + (perDay > 3 ? 10 : 0) + (streak > 2 ? 5 : 0);
    const ratio = sum.focus ? sum.breaks / sum.focus : 0;
    if (ratio >= 0.1 && ratio <= 0.4) pts += 10; else if (ratio > 0) pts += 5;
    let s = pts / 65 * 100;
    if (streak > 179) s *= 1.2; else if (streak > 89) s *= 1.15; else if (streak > 29) s *= 1.1; else if (streak > 6) s *= 1.05;
    return Math.min(Math.round(s), 100);
  }

  delta(prev, cur) {
    if (prev === null || prev === undefined) return null;
    if (!prev && !cur) return { sign: 'null', text: '0%' };
    if (!prev) return { sign: 'plus', text: '+100%' };
    const p = Math.round((cur - prev) / prev * 100);
    return { sign: p < 0 ? 'minus' : 'plus', text: (p > 0 ? '+' : '') + FocusStats.num(p) + '%' };
  }

  /* ---------- rendering ---------- */
  render(animate) {
    const root = document.getElementById('overview-root');
    if (!root) return;
    document.querySelectorAll('#overview-ranges .ov-range').forEach((b) => b.classList.toggle('active', b.dataset.range === this.range));
    const cl = document.querySelector('#overview-ranges .ov-custom-label');
    if (cl) cl.textContent = this.range === 'custom' && this.customDay
      ? this.customStart().toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' })
      : 'وقت محدد';
    const lw = document.querySelector('#overview-ranges .ov-range-lastweek');
    if (lw) {
      lw.hidden = this.range !== 'lastweek';
      if (this.range === 'lastweek') {
        const to = FocusStats.weekStart(Date.now());
        const f = (d) => d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
        lw.textContent = `الأسبوع الماضي · ${f(FocusStats.addDays(to, -7))} – ${f(FocusStats.addDays(to, -1))}`;
      }
    }

    const cfg = OV_RANGES[this.range];
    const b = this.bounds(this.range);
    const cur = this.sum(b.from, b.to);
    const prev = b.prevFrom !== null ? this.sum(b.prevFrom, b.from) : null;
    const st = this.streaks();
    const dayCount = (b.to - b.from) <= 400 * 86400000 ? this.countedDays(b.from, b.to) : Math.max(1, Math.round((b.to - b.from) / 86400000));
    const curScore = this.score(cur, dayCount, st.current);
    const prevScore = prev ? this.score(prev, dayCount, Math.max(0, st.current - dayCount)) : null;

    const set = (key, value, delta, descriptor) => {
      const card = root.querySelector(`.ov-stat.${key}`);
      if (!card) return;
      const v = card.querySelector('.ov-value');
      const wrap = card.querySelector('.ov-delta-wrap');
      const desc = card.querySelector('.ov-desc');
      const apply = () => {
        v.textContent = value;
        if (wrap) {
          wrap.hidden = !delta;
          if (delta) { const d = wrap.querySelector('.ov-delta'); d.textContent = delta.text; d.dataset.sign = delta.sign; }
        }
        if (desc) desc.textContent = descriptor !== undefined ? descriptor : (delta ? cfg.vs : '');
        card.classList.remove('fading');
      };
      if (animate) { card.classList.add('fading'); setTimeout(apply, 150); } else apply();
    };

    set('streak', `${FocusStats.num(st.current)} ${st.current === 1 ? 'يوم' : 'أيام'}`, null, `أطول سلسلة: ${FocusStats.num(st.best)}`);
    set('focus', FocusStats.dur(cur.focus), prev ? this.delta(prev.focus, cur.focus) : null, undefined);
    set('score', FocusStats.num(curScore), prev ? this.delta(prevScore, curScore) : null);
    set('pomos', FocusStats.num(cur.sessions), prev ? this.delta(prev.sessions, cur.sessions) : null);
    set('break', FocusStats.dur(cur.breaks), prev ? this.delta(prev.breaks, cur.breaks) : null);

    this.renderCalendar();
    this.renderLog(b);
    this.renderSource();
    this.drawChart();
    this.drawCurve();
  }

  renderSource() {
    const el = document.getElementById('overview-source');
    if (!el) return;
    const app = this.sessions.filter((s) => s.src === 'app').length;
    const web = this.sessions.length - app;
    let sync = 'لم يتصل بالهاتف بعد';
    if (window.focusWS && window.focusWS.isConnected) sync = 'متصل بالهاتف الآن';
    else if (this.lastPhoneSync) sync = 'آخر مزامنة مع الهاتف: ' + new Date(this.lastPhoneSync).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    el.textContent = `من التطبيق: ${FocusStats.num(app)} · من الموقع: ${FocusStats.num(web)} · ${sync}`;
  }

  /* Focus Calendar — the last 12 months, one square per day */
  renderCalendar() {
    const grid = document.getElementById('overview-calendar');
    const months = document.getElementById('overview-cal-months');
    if (!grid) return;
    const perDay = {};
    this.sessions.forEach((s) => { if (FocusStats.isFocus(s)) { const k = FocusStats.dayKey(s.end); perDay[k] = (perDay[k] || 0) + s.seconds; } });
    const today = FocusStats.startOfDay(Date.now());
    // weeks start on Saturday
    const end = FocusStats.addDays(today, (5 - today.getDay() + 7) % 7);       // Friday of this week
    const start = FocusStats.addDays(end, -7 * 53 + 1);                         // Saturday 53 weeks back
    const max = Math.max(3600, ...Object.values(perDay));
    let html = '';
    let monthHtml = '';
    let lastMonth = -1;
    for (let w = 0; w < 53; w++) {
      const weekStart = FocusStats.addDays(start, w * 7);
      if (weekStart.getMonth() !== lastMonth) {
        lastMonth = weekStart.getMonth();
        if (w < 51) monthHtml += `<span style="grid-column:${w + 1}">${weekStart.toLocaleDateString('ar-EG', { month: 'short' })}</span>`;
      }
      for (let d = 0; d < 7; d++) {
        const day = FocusStats.addDays(weekStart, d);
        const k = FocusStats.dayKey(day);
        const secs = perDay[k] || 0;
        const future = day > today;
        const lvl = future ? -1 : secs <= 0 ? 0 : Math.min(4, Math.ceil((secs / max) * 4));
        const label = `${day.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}: ${secs ? FocusStats.dur(secs) : 'لا تركيز'}`;
        html += `<i class="ov-day l${lvl}${k === FocusStats.dayKey(today) ? ' today' : ''}" style="grid-column:${w + 1};grid-row:${d + 1}" title="${label}"></i>`;
      }
    }
    grid.innerHTML = html;
    if (months) months.innerHTML = monthHtml;
  }

  renderLog(b) {
    const list = document.getElementById('timeline-list');
    if (!list) return;
    const items = this.sessions.filter((s) => s.end >= b.from && s.end < b.to).slice(-60).reverse();
    if (!items.length) {
      list.innerHTML = '<div class="ov-empty">لا توجد جلسات في هذه الفترة بعد</div>';
      return;
    }
    list.innerHTML = items.map((s) => {
      const d = new Date(s.end);
      const isF = FocusStats.isFocus(s);
      return `<div class="timeline-card${isF ? '' : ' break'}">
        <div class="timeline-right">
          <div class="timeline-icon-box">${isF ? OV_ICONS.pomos : OV_ICONS.break}</div>
          <div class="timeline-info"><h4>${OV_TYPE[s.type]}${s.partial ? ' (غير مكتملة)' : ''}</h4>
            <span>${d.toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' })} • ${d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })} • ${s.src === 'app' ? 'من الهاتف' : 'من الموقع'}</span></div>
        </div>
        <div class="timeline-duration">${FocusStats.dur(s.seconds)}</div>
      </div>`;
    }).join('');
  }

  /* Focus Trend buckets for the selected range */
  buckets() {
    const r = this.range;
    const today = r === 'custom' ? this.customStart()
      : r === 'lastweek' ? FocusStats.addDays(FocusStats.weekStart(Date.now()), -1)
      : FocusStats.startOfDay(Date.now());
    const out = [];
    const add = (from, to, label) => out.push({ from: from.getTime(), to: to.getTime(), label, secs: 0 });
    if (r === 'day' || r === 'custom') {
      for (let h = 0; h < 24; h++) {
        const f = new Date(today); f.setHours(h);
        const t = new Date(today); t.setHours(h + 1);
        add(f, t, h % 3 === 0 ? FocusStats.num(h) : '');
      }
    } else if (r === 'week' || r === 'lastweek' || r === 'month') {
      const n = r === 'month' ? 30 : 7;
      for (let i = n - 1; i >= 0; i--) {
        const f = FocusStats.addDays(today, -i);
        add(f, FocusStats.addDays(f, 1), r !== 'month' ? f.toLocaleDateString('ar-EG', { weekday: 'short' }) : FocusStats.num(f.getDate()));
      }
    } else if (r === '3m' || r === '6m') {
      const weeks = r === '3m' ? 13 : 26;
      for (let i = weeks - 1; i >= 0; i--) {
        const t = FocusStats.addDays(today, 1 - i * 7);
        const f = FocusStats.addDays(t, -7);
        add(f, t, FocusStats.addDays(t, -1).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }));
      }
    } else {
      let monthsBack = 11;
      if (r === 'all' && this.sessions.length) {
        const first = new Date(Math.min(...this.sessions.map((s) => s.end)));
        monthsBack = Math.max(5, (today.getFullYear() - first.getFullYear()) * 12 + today.getMonth() - first.getMonth());
      }
      for (let i = monthsBack; i >= 0; i--) {
        const f = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const t = new Date(today.getFullYear(), today.getMonth() - i + 1, 1);
        add(f, t, f.toLocaleDateString('ar-EG', { month: 'short' }));
      }
    }
    this.sessions.forEach((s) => {
      if (!FocusStats.isFocus(s)) return;
      // For "today" spread the session over the hours it covered
      if (r === 'day' || r === 'custom') {
        const start = s.end - s.seconds * 1000;
        out.forEach((bk) => { const ov = Math.min(bk.to, s.end) - Math.max(bk.from, start); if (ov > 0) bk.secs += ov / 1000; });
      } else {
        const bk = out.find((x) => s.end >= x.from && s.end < x.to);
        if (bk) bk.secs += s.seconds;
      }
    });
    return out;
  }

  drawChart() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const ctx = this.canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width, h = rect.height;
    ctx.clearRect(0, 0, w, h);
    ctx.direction = 'rtl';

    const data = this.buckets();
    const n = data.length;
    const max = Math.max(...data.map((d) => d.secs), 1800);
    const top = 22, bottom = 26;
    const chartH = h - top - bottom;
    const col = w / n;
    const barW = Math.max(3, Math.min(34, col * 0.62));
    const showLabel = (i) => i === n - 1 || n <= 8 || i % Math.ceil(n / 8) === 0;

    // guide lines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    [0, 0.5, 1].forEach((p) => { const y = top + chartH * (1 - p); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); });

    data.forEach((d, i) => {
      // RTL: oldest on the right, newest on the left
      const cx = w - (i + 0.5) * col;
      const x = cx - barW / 2;
      const bh = d.secs > 0 ? Math.max(3, (d.secs / max) * chartH) : 0;
      const y = top + chartH - bh;
      if (bh) {
        const g = ctx.createLinearGradient(0, y, 0, y + bh);
        g.addColorStop(0, '#7c71f5');
        g.addColorStop(1, '#5146D8');
        ctx.fillStyle = g;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, barW, bh, Math.min(6, barW / 2)); else ctx.rect(x, y, barW, bh);
        ctx.fill();
        if (d.secs >= 60 && showLabel(i)) {
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.font = '600 11px Tajawal, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(FocusStats.shortDur(d.secs), cx, y - 6);
        }
      }
      if (d.label) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = '11px Tajawal, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.label, cx, h - 8);
      }
    });
  }

  /* Focus curve — same look as the Flocus "Focus Trend" line chart:
     smooth line (tension .3), purple #7432FF, gradient fill, dots, value labels */
  drawCurve() {
    const cv = this.curveCanvas;
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    if (this.curveTip) this.curveTip.hidden = true;
    const ctx = cv.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    cv.width = rect.width * dpr;
    cv.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width, h = rect.height;
    ctx.clearRect(0, 0, w, h);

    const data = this.buckets();
    const n = data.length;
    const narrow = w < 520;
    const padTop = 28, padSide = narrow ? 22 : 40;
    const tickSize = narrow ? 13 : 20;
    const padBottom = tickSize + 16;
    const chartH = h - padTop - padBottom;
    const chartW = w - padSide * 2;
    const max = Math.max(...data.map((d) => d.secs), 60);
    // RTL: oldest on the right, newest on the left (same as the bar chart)
    const pts = data.map((d, i) => ({
      x: n === 1 ? w / 2 : w - padSide - (i / (n - 1)) * chartW,
      y: padTop + chartH - (d.secs / max) * chartH,
      d
    }));
    // Chart.js splineCurve control points (tension 0.3), clamped to the chart area
    const t = 0.3;
    pts.forEach((p, i) => {
      const prev = pts[i - 1] || p, next = pts[i + 1] || p;
      const d01 = Math.hypot(p.x - prev.x, p.y - prev.y);
      const d12 = Math.hypot(next.x - p.x, next.y - p.y);
      let s01 = d01 / (d01 + d12 || 1), s12 = d12 / (d01 + d12 || 1);
      s01 = isNaN(s01) ? 0 : s01; s12 = isNaN(s12) ? 0 : s12;
      const fa = t * s01, fb = t * s12;
      const bottomY = padTop + chartH;
      const clamp = (y) => Math.min(bottomY, Math.max(padTop, y));
      p.cp1x = p.x - fa * (next.x - prev.x); p.cp1y = clamp(p.y - fa * (next.y - prev.y));
      p.cp2x = p.x + fb * (next.x - prev.x); p.cp2y = clamp(p.y + fb * (next.y - prev.y));
    });
    const tracePath = () => {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < n; i++) ctx.bezierCurveTo(pts[i - 1].cp2x, pts[i - 1].cp2y, pts[i].cp1x, pts[i].cp1y, pts[i].x, pts[i].y);
    };

    // gradient fill (Flocus: rgba(108,55,237,.5) → transparent)
    const g = ctx.createLinearGradient(0, 25, 0, 300);
    g.addColorStop(0, 'rgba(108, 55, 237, 0.5)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.beginPath();
    tracePath();
    ctx.lineTo(pts[n - 1].x, padTop + chartH);
    ctx.lineTo(pts[0].x, padTop + chartH);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();

    // line
    ctx.beginPath();
    tracePath();
    ctx.strokeStyle = 'rgba(116, 50, 255, 1)';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // dots
    ctx.fillStyle = 'rgba(116, 50, 255, 1)';
    pts.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill(); });

    // value labels (Flocus rule: last point, all when ≤ 8, otherwise every ceil(n/8))
    const step = Math.ceil(n / 8);
    ctx.fillStyle = '#B1B1B1';
    ctx.font = `bold ${narrow ? 11 : 13}px Inter, "Helvetica Neue", Helvetica, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    pts.forEach((p, i) => {
      if (!(i === n - 1 || n <= 8 || i % step === 0)) return;
      ctx.fillText(FocusStats.shortDur(p.d.secs), p.x, p.y - 6);
    });

    // x ticks (Flocus: #4F4F4F, heavy) — skip labels that would overlap
    ctx.fillStyle = '#4F4F4F';
    ctx.font = `900 ${tickSize}px Inter, "Helvetica Neue", Helvetica, Arial, sans-serif`;
    ctx.textBaseline = 'alphabetic';
    let lastX = null;
    pts.forEach((p) => {
      if (!p.d.label) return;
      const tw = ctx.measureText(p.d.label).width;
      if (lastX !== null && Math.abs(lastX - p.x) < tw + 8) return;
      ctx.fillText(p.d.label, p.x, h - 8);
      lastX = p.x;
    });
    this.curvePts = pts;
  }

  curveHover(e) {
    const tip = this.curveTip;
    if (!tip || !this.curvePts.length || !e) return;
    const r = this.curveCanvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    let best = null;
    this.curvePts.forEach((p) => { if (!best || Math.abs(p.x - x) < Math.abs(best.x - x)) best = p; });
    if (!best) return;
    const label = (this.range === 'day' || this.range === 'custom')
      ? new Date(best.d.from).toLocaleTimeString('ar-EG', { hour: 'numeric' })
      : (this.range === '3m' || this.range === '6m' || this.range === 'week' || this.range === 'lastweek' || this.range === 'month')
        ? new Date(best.d.from).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })
        : new Date(best.d.from).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
    tip.innerHTML = `<b>${label}</b>${best.d.secs >= 60 ? FocusStats.dur(best.d.secs) : 'لا تركيز'}`;
    tip.style.left = best.x + 'px';
    tip.style.top = best.y + 'px';
    tip.hidden = false;
  }
}

window.FocusStats = FocusStats;


/* ============================================================
   تصدير البيانات / استيراد البيانات
   One readable JSON file shared by the website and the phone app:
   { app: "Focus", format: "focus-sessions", version: 1, ..., sessions: [...] }
   Only files with this header are accepted on import.
   ============================================================ */
const FocusDataFile = {
  pad(n) { return String(n).padStart(2, '0'); },
  date(ms) { const d = new Date(ms); return d.getFullYear() + '-' + this.pad(d.getMonth() + 1) + '-' + this.pad(d.getDate()); },
  time(ms) { const d = new Date(ms); return this.pad(d.getHours()) + ':' + this.pad(d.getMinutes()); },

  counts(list) {
    const c = { focus: 0, free: 0, short_break: 0, long_break: 0, studySeconds: 0 };
    list.forEach((s) => { if (c[s.type] !== undefined && !s.partial) c[s.type]++; if (FocusStats.isFocus(s)) c.studySeconds += s.seconds; });
    return c;
  },

  build(list, from) {
    const sorted = list.slice().sort((a, b) => a.end - b.end);
    const c = this.counts(sorted);
    return {
      app: 'Focus',
      format: 'focus-sessions',
      version: 1,
      exported_from: from,
      exported_at: this.date(Date.now()) + ' ' + this.time(Date.now()),
      summary: {
        study_sessions: c.focus,
        free_focus: c.free,
        short_breaks: c.short_break,
        long_breaks: c.long_break,
        study_minutes: Math.round(c.studySeconds / 60),
        total_entries: sorted.length
      },
      sessions: sorted.map((s) => {
        const o = {
          type: s.type,
          name: OV_TYPE[s.type],
          date: this.date(s.end),
          start: this.time(s.end - s.seconds * 1000),
          end: this.time(s.end),
          minutes: Math.round(s.seconds / 60),
          seconds: Math.round(s.seconds),
          end_ms: s.end,
          id: String(s.id),
          source: s.src === 'app' ? 'app' : 'web'
        };
        if (s.partial) o.partial = true;
        return o;
      })
    };
  },

  // Returns the sessions of a valid Focus file, or null when the file is not one
  parse(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { return null; }
    if (!o || o.app !== 'Focus' || o.format !== 'focus-sessions' || !Array.isArray(o.sessions)) return null;
    return o.sessions.map((x) => x && ({
      id: x.id, type: x.type, seconds: Number(x.seconds), end: Number(x.end_ms),
      src: x.source === 'app' ? 'app' : 'web', partial: x.partial === true
    })).filter((x) => x && x.id && OV_TYPE[x.type] && x.seconds > 0 && x.end > 0);
  }
};

(function setupDataCard() {
  const init = () => {
    const exp = document.getElementById('data-export');
    const imp = document.getElementById('data-import');
    const file = document.getElementById('data-import-file');
    const summary = document.getElementById('data-summary');
    if (!exp || !imp || !file) return;
    let toast = document.querySelector('.save-toast');
    if (!toast) { toast = document.createElement('div'); toast.className = 'save-toast'; document.body.appendChild(toast); }
    const say = (t, ms) => {
      toast.textContent = t; toast.classList.add('show');
      clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove('show'), ms || 3200);
    };
    const n = (x) => FocusStats.num(x);
    const refresh = () => {
      const st = window.focusStats;
      if (!summary || !st) return;
      const c = FocusDataFile.counts(st.sessions);
      summary.textContent = `${n(c.focus)} جلسة مذاكرة • ${n(c.free)} تركيز حر • ${n(c.short_break)} استراحة قصيرة • ${n(c.long_break)} استراحة طويلة`;
    };
    refresh();
    document.querySelectorAll('.settings-nav-item[data-section="prefs"]').forEach((b) => b.addEventListener('click', () => setTimeout(refresh, 50)));
    setInterval(refresh, 30000);

    exp.addEventListener('click', async () => {
      const st = window.focusStats;
      if (!st) return;
      try { await st.ready; } catch (e) {}
      if (!st.sessions.length) { say('لا توجد جلسات محفوظة لتصديرها بعد'); return; }
      const data = FocusDataFile.build(st.sessions, 'website');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'focus-data-' + FocusDataFile.date(Date.now()) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      say(`تم تصدير ${n(data.sessions.length)} عنصرًا إلى ملف ${a.download}`);
    });

    imp.addEventListener('click', () => { file.value = ''; file.click(); });
    file.addEventListener('change', async () => {
      const f = file.files && file.files[0];
      if (!f) return;
      const st = window.focusStats;
      if (!st) return;
      if (!/\.json$/i.test(f.name)) { say('اختر ملف بيانات Focus (بصيغة ‎.json‎) فقط'); return; }
      let text = '';
      try { text = await f.text(); } catch (e) { say('تعذرت قراءة الملف'); return; }
      const list = FocusDataFile.parse(text);
      if (!list) { say('هذا الملف ليس ملف بيانات صدّره موقع Focus أو تطبيق Focus'); return; }
      try { await st.ready; } catch (e) {}
      const added = st.merge(list);
      const ok = await st.store(added);
      if (added.length) { st.range = 'all'; localStorage.setItem('overview_range', 'all'); }
      st.render(true);
      refresh();
      if (!added.length) { say('كل الجلسات في هذا الملف موجودة بالفعل'); return; }
      const c = FocusDataFile.counts(added);
      say(`${ok ? 'تم استيراد' : 'تم عرض'} ${n(added.length)} عنصرًا جديدًا: ${n(c.focus + c.free)} مذاكرة • ${n(c.short_break)} قصيرة • ${n(c.long_break)} طويلة`, 4500);
      // Show them in "نظرة عامة"
      const nav = document.querySelector('.settings-nav-item[data-section="timeline"]');
      if (nav) setTimeout(() => nav.click(), 900);
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0));
  else setTimeout(init, 0);
})();

(function setupLogToggle() {
  const init = () => {
    const btn = document.getElementById('log-toggle');
    const list = document.getElementById('timeline-list');
    if (!btn || !list) return;
    const apply = (show) => {
      list.classList.toggle('is-collapsed', !show);
      btn.textContent = show ? 'إخفاء' : 'عرض';
      btn.setAttribute('aria-expanded', show ? 'true' : 'false');
    };
    let show = true;
    try { show = localStorage.getItem('focus_log_visible') !== '0'; } catch (e) {}
    apply(show);
    btn.addEventListener('click', () => {
      show = !show;
      apply(show);
      try { localStorage.setItem('focus_log_visible', show ? '1' : '0'); } catch (e) {}
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
