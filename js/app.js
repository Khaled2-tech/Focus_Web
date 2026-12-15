/* ============================================================
   Focus — App controller (Flocus-style shell)
   Modes (Home / Focus / Ambient), music popover, settings
   drawer, fullscreen, clock and preferences.
   ============================================================ */


const MODE_CAPTIONS = { home: 'Home', focus: 'Focus', ambient: 'Ambient' };

document.addEventListener('DOMContentLoaded', () => {
  const safeInit = (name, factory) => {
    try { window[name] = factory(); }
    catch (err) { console.error(`Failed to start ${name}:`, err); }
  };
  safeInit('focusTimer', () => new FocusTimer());
  safeInit('focusWS', () => new FocusWebSocket());
  safeInit('focusThemes', () => new FocusThemes());
  safeInit('focusAmbience', () => new FocusAmbience());
  safeInit('focusStats', () => new FocusStats());
  if (window.focusTimer && window.focusTimer._pendingRecord && window.focusStats) {
    const pr = window.focusTimer._pendingRecord;
    window.focusTimer._pendingRecord = null;
    window.focusStats.recordSession(pr.mode, pr.secs);
  }
  safeInit('focusQuotes', () => new FocusQuotes());

  initModes();
  initClock();
  initMusicPanel();
  initSettingsDrawer();
  initFullscreen();
  initSettings();
  initAlertSounds();
  initKeyboard();
  initWeeklyReport();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
});

/* ---------- Home / Focus / Ambient ---------- */
function setView(view) {
  if (!MODE_CAPTIONS[view]) view = 'home';
  document.body.dataset.view = view;
  document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  const cap = document.getElementById('mode-caption');
  if (cap) cap.textContent = MODE_CAPTIONS[view];
  localStorage.setItem('view_mode', view);
}

function initModes() {
  document.querySelectorAll('.mode-btn').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  setView(localStorage.getItem('view_mode') || 'home');
}

/* ---------- Clock & greeting ---------- */
function initClock() {
  const clock = document.getElementById('home-clock');
  const update = () => {
    const d = new Date();
    let h = d.getHours() % 12; if (h === 0) h = 12;
    const text = `${h}:${String(d.getMinutes()).padStart(2, '0')}`;
    if (clock) clock.textContent = text;
    document.querySelectorAll('[data-preview-clock]').forEach((el) => { el.textContent = text; });
  };
  update();
  setInterval(update, 1000);
}

/* ---------- Music popover ---------- */
function initMusicPanel() {
  const btn = document.getElementById('btn-music');
  const panel = document.getElementById('music-panel');
  if (!btn || !panel) return;
  const set = (open) => {
    panel.classList.toggle('open', open);
    panel.setAttribute('aria-hidden', String(!open));
    btn.classList.toggle('active', open);
  };
  btn.addEventListener('click', (e) => { e.stopPropagation(); set(!panel.classList.contains('open')); });
  panel.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', () => set(false));
  window.closeMusicPanel = () => set(false);
}

/* ---------- Settings drawer ---------- */
function initSettingsDrawer() {
  const drawer = document.getElementById('settings-drawer');
  const backdrop = document.getElementById('settings-backdrop');
  const openBtn = document.getElementById('btn-settings');
  const closeBtn = document.getElementById('btn-close-settings');
  if (!drawer) return;

  const set = (open) => {
    drawer.classList.toggle('open', open);
    backdrop.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    if (openBtn) openBtn.classList.toggle('active', open);
    if (open) {
      if (window.closeMusicPanel) window.closeMusicPanel();
      const current = drawer.querySelector('.settings-nav-item.active');
      if (current && current.dataset.section === 'timeline' && window.focusStats) setTimeout(() => window.focusStats.render(false), 350);
    }
  };
  window.toggleSettings = (open) => set(open === undefined ? !drawer.classList.contains('open') : open);

  if (openBtn) openBtn.addEventListener('click', (e) => { e.stopPropagation(); window.toggleSettings(); });
  if (closeBtn) closeBtn.addEventListener('click', () => set(false));

  // Flocus-style arrow under the X: shows / hides the section menu
  const navToggle = document.getElementById('btn-toggle-settings-nav');
  const wide = () => window.matchMedia('(min-width: 768px) and (orientation: landscape)').matches;
  const setNav = (openNav, save) => {
    drawer.classList.toggle('nav-collapsed', !openNav);
    if (navToggle) {
      navToggle.classList.toggle('collapsed', !openNav);
      navToggle.setAttribute('aria-expanded', String(openNav));
    }
    if (save) localStorage.setItem('settings_nav_open', openNav ? '1' : '0');
  };
  const savedNav = localStorage.getItem('settings_nav_open');
  setNav(savedNav === null ? wide() : savedNav === '1', false);
  if (navToggle) navToggle.addEventListener('click', () => setNav(drawer.classList.contains('nav-collapsed'), true));
  if (backdrop) backdrop.addEventListener('click', () => set(false));

  const items = drawer.querySelectorAll('.settings-nav-item');
  const sections = drawer.querySelectorAll('.settings-section');
  const show = (name) => {
    items.forEach((i) => i.classList.toggle('active', i.dataset.section === name));
    sections.forEach((s) => s.classList.toggle('active', s.dataset.section === name));
    localStorage.setItem('settings_section', name);
    const content = drawer.querySelector('.settings-content');
    if (content) content.scrollTop = 0;
    if (name === 'stats' && window.focusRoadmap) window.focusRoadmap.render();
    if (name === 'timeline' && window.focusStats) setTimeout(() => window.focusStats.render(false), 60);
  };
  window.showSettingsSection = show;
  // The section menu stays open after choosing a section; only the arrow button hides/shows it
  items.forEach((i) => i.addEventListener('click', () => show(i.dataset.section)));
  const saved = localStorage.getItem('settings_section');
  show(saved && drawer.querySelector(`.settings-section[data-section="${saved}"]`) ? saved : 'themes');
}

/* ---------- Weekly report (first visit of each week, weeks start on Saturday) ---------- */
function initWeeklyReport() {
  const box = document.getElementById('weekly-report');
  if (!box || !window.FocusStats) return;
  const start = FocusStats.weekStart(Date.now());
  const key = FocusStats.dayKey(start);
  const seen = localStorage.getItem('weekly_report_seen');
  localStorage.setItem('weekly_report_seen', key);
  if (!seen || seen === key) return;          // very first visit, or already shown this week

  const f = (d) => d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
  const range = document.getElementById('weekly-report-range');
  if (range) range.textContent = `من السبت ${f(FocusStats.addDays(start, -7))} إلى الجمعة ${f(FocusStats.addDays(start, -1))}`;

  const close = () => { box.classList.remove('show'); setTimeout(() => { box.hidden = true; }, 250); };
  box.hidden = false;
  requestAnimationFrame(() => box.classList.add('show'));
  document.getElementById('weekly-report-cancel').addEventListener('click', close);
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  document.getElementById('weekly-report-view').addEventListener('click', () => {
    close();
    if (window.focusStats) window.focusStats.showLastWeek();
    if (window.showSettingsSection) window.showSettingsSection('timeline');
    if (window.toggleSettings) window.toggleSettings(true);
  });
}

/* ---------- Fullscreen ---------- */
function initFullscreen() {
  const btn = document.getElementById('btn-fullscreen');
  const icon = null; // Flocus keeps the same fullscreen icon in both states
  if (!btn) return;
  const EXPAND = '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>';
  const SHRINK = '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/>';
  btn.addEventListener('click', () => {
    const el = document.documentElement;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      (el.requestFullscreen || el.webkitRequestFullscreen).call(el).catch?.(() => {});
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    }
  });
  const sync = () => {
    const fs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (icon) icon.innerHTML = fs ? SHRINK : EXPAND;
    btn.title = fs ? 'الخروج من ملء الشاشة' : 'ملء الشاشة';
  };
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
}

/* ---------- Keyboard ---------- */
function initKeyboard() {
  document.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape') {
      if (window.toggleSettings) window.toggleSettings(false);
      if (window.closeMusicPanel) window.closeMusicPanel();
    } else if (e.code === 'Space' && document.body.dataset.view !== 'home' && window.focusTimer) {
      e.preventDefault();
      window.focusTimer.togglePlayPause();
    }
  });
}

/* ---------- Alert sounds ---------- */
// Shared with the phone: picking a sound / volume on either device changes it on the other (the newest change wins)
window.FocusAlert = {
  stamp() { return Date.now() + ((window.focusWS && window.focusWS.clockOffset) || 0); },
  send() {
    const at = this.stamp();
    localStorage.setItem('alert_changed_at', String(at));
    clearTimeout(this._t);
    this._t = setTimeout(() => {
      if (window.focusWS) window.focusWS.send('ALERT_SETTINGS', {
        key: localStorage.getItem('alert_sound') || 'sparkle',
        volume: parseInt(localStorage.getItem('alert_volume') || '75', 10),
        changedAt: at
      });
    }, 200);
  },
  fromPhone(o) {
    if (!o) return;
    const mine = parseInt(localStorage.getItem('alert_changed_at') || '0', 10);
    const at = o.changedAt || 0;
    if (at < mine) { this.send(); return; }        // the page changed it later: the phone takes the page's choice
    const note = document.getElementById('alert-phone-note');
    if (o.key === 'device') {
      // A tone from the phone's own sounds cannot play in the browser: the page keeps its sound
      if (note) { note.textContent = '📱 الهاتف يستخدم نغمة من أصوات الهاتف'; note.hidden = false; }
    } else {
      if (note) note.hidden = true;
      const id = (window.FocusTimer || { alertId: (x) => x }).alertId(o.key);
      localStorage.setItem('alert_sound', id);
      document.querySelectorAll('.alert-option').forEach((x) => x.classList.toggle('active', x.dataset.alert === id));
    }
    if (typeof o.volume === 'number') {
      localStorage.setItem('alert_volume', String(o.volume));
      const vol = document.getElementById('alert-volume');
      if (vol) vol.value = String(o.volume);
    }
    if (at) localStorage.setItem('alert_changed_at', String(at));
  }
};

function initAlertSounds() {
  const opts = document.querySelectorAll('.alert-option');
  const vol = document.getElementById('alert-volume');
  const test = document.getElementById('btn-test-alert');
  const current = (window.FocusTimer || { alertId: (x) => x || 'sparkle' }).alertId(localStorage.getItem('alert_sound'));
  localStorage.setItem('alert_sound', current);
  const box = document.getElementById('alert-options');
  if (box && !document.getElementById('alert-phone-note')) {
    const note = document.createElement('p');
    note.id = 'alert-phone-note';
    note.className = 'alert-phone-note';
    note.hidden = true;
    box.insertAdjacentElement('afterend', note);
  }
  opts.forEach((o) => {
    o.classList.toggle('active', o.dataset.alert === current);
    o.addEventListener('click', () => {
      localStorage.setItem('alert_sound', o.dataset.alert);
      opts.forEach((x) => x.classList.toggle('active', x === o));
      const note = document.getElementById('alert-phone-note');
      if (note) note.hidden = true;
      if (window.focusTimer) window.focusTimer.playChime(o.dataset.alert);
      window.FocusAlert.send();
    });
  });
  if (vol) {
    vol.value = localStorage.getItem('alert_volume') || '75';
    vol.addEventListener('input', () => { localStorage.setItem('alert_volume', vol.value); window.FocusAlert.send(); });
  }
  if (test) test.addEventListener('click', () => window.focusTimer && window.focusTimer.playChime());
  if (window.focusTimer) window.focusTimer.preloadChime();
}

/* ---------- Timer & connection settings ---------- */
function initSettings() {
  initSessionSettings();

  // Timer mode: two switches (Pomodoro / Free focus) — exactly one is on.
  const pomo = document.getElementById('setting-pomodoro-mode');
  const free = document.getElementById('setting-free-mode');
  if (pomo && free) {
    const syncModeSwitches = () => {
      const isFree = localStorage.getItem('focus_mode') === 'free';
      free.checked = isFree;
      pomo.checked = !isFree;
    };
    const applyMode = (mode) => {
      if ((localStorage.getItem('focus_mode') === 'free' ? 'free' : 'pomodoro') !== mode) {
        localStorage.setItem('focus_mode', mode);
        if (window.focusTimer) window.focusTimer.loadSettings();
        if (window.focusWS && window.focusWS.isConnected) window.focusWS.send('SET_MODE', { mode });
      }
      syncModeSwitches();
    };
    syncModeSwitches();
    pomo.addEventListener('change', () => applyMode(pomo.checked ? 'pomodoro' : 'free'));
    free.addEventListener('change', () => applyMode(free.checked ? 'free' : 'pomodoro'));
    window.addEventListener('storage', (e) => { if (e.key === 'focus_mode') syncModeSwitches(); });
    window.syncModeSwitches = syncModeSwitches;
  }

  const ws = document.getElementById('setting-ws-url');
  const reconnect = document.getElementById('btn-reconnect-ws');
  if (ws && window.focusWS) ws.value = window.focusWS.url;
  if (reconnect && ws) {
    reconnect.addEventListener('click', () => {
      if (window.focusWS) window.focusWS.connect(ws.value.trim());
    });
  }
}

/* ---------- Session lengths + auto-advance (saved with the Save button, shared with the phone) ---------- */
const FOCUS_SETTING_FIELDS = [
  { id: 'setting-focus-duration', key: 'focus_duration', def: 25, min: 1, max: 600, phone: 'study' },
  { id: 'setting-short-break', key: 'short_break_duration', def: 5, min: 1, max: 600, phone: 'short' },
  { id: 'setting-long-break', key: 'long_break_duration', def: 15, min: 1, max: 600, phone: 'long' },
  { id: 'setting-long-after', key: 'long_after', def: 4, min: 1, max: 12, phone: 'longAfter' }
];
const FOCUS_SETTING_SWITCHES = [
  { id: 'setting-auto-short', key: 'auto_short', phone: 'autoShort' },
  { id: 'setting-auto-study', key: 'auto_study', phone: 'autoStudy' },
  { id: 'setting-auto-long', key: 'auto_long', phone: 'autoLong' }
];

window.FocusSettings = {
  read() {
    const o = {};
    FOCUS_SETTING_FIELDS.forEach((f) => { o[f.phone] = parseInt(localStorage.getItem(f.key) || String(f.def), 10) || f.def; });
    FOCUS_SETTING_SWITCHES.forEach((f) => { o[f.phone] = localStorage.getItem(f.key) !== '0'; });   // phone default: on
    return o;
  },
  write(o) {
    FOCUS_SETTING_FIELDS.forEach((f) => { if (o[f.phone] !== undefined) localStorage.setItem(f.key, String(o[f.phone])); });
    FOCUS_SETTING_SWITCHES.forEach((f) => { if (o[f.phone] !== undefined) localStorage.setItem(f.key, o[f.phone] ? '1' : '0'); });
  },
  same(a, b) {
    return [...FOCUS_SETTING_FIELDS, ...FOCUS_SETTING_SWITCHES].every((f) => String(a[f.phone]) === String(b[f.phone]));
  },
  dirty: false,
  fill() {
    const o = this.read();
    FOCUS_SETTING_FIELDS.forEach((f) => { const el = document.getElementById(f.id); if (el) el.value = o[f.phone]; });
    FOCUS_SETTING_SWITCHES.forEach((f) => { const el = document.getElementById(f.id); if (el) el.checked = o[f.phone]; });
    this.setDirty(false);
  },
  setDirty(v) {
    this.dirty = v;
    const btn = document.getElementById('btn-save-settings');
    if (btn) btn.classList.toggle('dirty', v);
  },
  // Settings that arrive from the phone (SYNC_STATE.settings)
  fromPhone(ps) {
    if (!ps) return;
    const mine = this.read();
    if (localStorage.getItem('settings_pending') === '1') {
      if (this.same(mine, ps)) localStorage.removeItem('settings_pending');
      else { if (window.focusWS) window.focusWS.send('SAVE_SETTINGS', mine); return; }
    }
    if (this.same(mine, ps)) return;
    this.write(ps);
    if (window.focusTimer) window.focusTimer.applyDurations(false);
    if (!this.dirty) this.fill();
  }
};

function initSessionSettings() {
  const S = window.FocusSettings;
  S.fill();
  [...FOCUS_SETTING_FIELDS, ...FOCUS_SETTING_SWITCHES].forEach((f) => {
    const el = document.getElementById(f.id);
    if (el) { el.addEventListener('input', () => S.setDirty(true)); el.addEventListener('change', () => S.setDirty(true)); }
  });
  const btn = document.getElementById('btn-save-settings');
  if (!btn) return;
  let toast = document.querySelector('.save-toast');
  if (!toast) { toast = document.createElement('div'); toast.className = 'save-toast'; document.body.appendChild(toast); }
  const showToast = (text) => {
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(showToast.t);
    showToast.t = setTimeout(() => toast.classList.remove('show'), 2400);
  };
  btn.addEventListener('click', () => {
    const o = {};
    let bad = false;
    FOCUS_SETTING_FIELDS.forEach((f) => {
      const el = document.getElementById(f.id);
      const v = parseInt(el && el.value, 10);
      if (!(v >= f.min && v <= f.max)) bad = true;
      o[f.phone] = Math.min(f.max, Math.max(f.min, v || f.def));
    });
    FOCUS_SETTING_SWITCHES.forEach((f) => { const el = document.getElementById(f.id); o[f.phone] = !!(el && el.checked); });
    if (bad) { showToast('أدخل مددًا من 1 إلى 600 دقيقة، وعدد جلسات من 1 إلى 12'); return; }
    S.write(o);
    if (window.focusTimer) window.focusTimer.applyDurations(true);
    const ws = window.focusWS;
    if (ws && ws.isConnected) { ws.send('SAVE_SETTINGS', o); localStorage.setItem('settings_pending', '1'); showToast('تم الحفظ وتطبيقه على الموقع والهاتف'); }
    else { localStorage.setItem('settings_pending', '1'); showToast('تم الحفظ على الموقع، وسيُطبق على الهاتف عند الاتصال'); }
    S.fill();
    btn.classList.add('saved');
    btn.querySelector('span').textContent = 'تم الحفظ';
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.classList.remove('saved'); btn.querySelector('span').textContent = 'حفظ'; }, 1800);
  });
}
