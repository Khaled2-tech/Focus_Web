/* ============================================================
   Focus — App controller (Flocus-style shell)
   Modes (Home / Focus / Ambient), music popover, settings
   drawer, fullscreen, clock, quotes and preferences.
   ============================================================ */

const FOCUS_QUOTES = [
  '«ساعة تركيز واحدة تهزم يومًا من التشتت»',
  '«ابدأ صغيرًا، لكن ابدأ الآن»',
  '«الهدوء وقودُ الإنجاز»',
  '«اليوم صفحة جديدة»',
  '«خطوة اليوم تصنع فرق الغد»',
  '«ركّز على التقدّم لا على الكمال»',
  '«الانضباط جسرٌ بين الأهداف والإنجاز»'
];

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
  safeInit('focusTimeline', () => new FocusTimeline());

  initModes();
  initClock();
  initQuote();
  initMusicPanel();
  initSettingsDrawer();
  initFullscreen();
  initSettings();
  initAlertSounds();
  initKeyboard();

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

function initQuote() {
  const el = document.getElementById('quote');
  if (el) el.textContent = FOCUS_QUOTES[Math.floor(Math.random() * FOCUS_QUOTES.length)];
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
      if (current && current.dataset.section === 'stats' && window.focusStats) setTimeout(() => window.focusStats.drawChart(), 350);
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
    if (name === 'stats' && window.focusStats) setTimeout(() => window.focusStats.drawChart(), 60);
  };
  items.forEach((i) => i.addEventListener('click', () => {
    show(i.dataset.section);
    if (window.innerWidth < 768) setNav(false, false);   // like Flocus on small screens
  }));
  show(localStorage.getItem('settings_section') || 'timeline');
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
function initAlertSounds() {
  const opts = document.querySelectorAll('.alert-option');
  const vol = document.getElementById('alert-volume');
  const test = document.getElementById('btn-test-alert');
  const current = (window.FocusTimer || { alertId: (x) => x || 'sparkle' }).alertId(localStorage.getItem('alert_sound'));
  localStorage.setItem('alert_sound', current);
  opts.forEach((o) => {
    o.classList.toggle('active', o.dataset.alert === current);
    o.addEventListener('click', () => {
      localStorage.setItem('alert_sound', o.dataset.alert);
      opts.forEach((x) => x.classList.toggle('active', x === o));
      if (window.focusTimer) window.focusTimer.playChime(o.dataset.alert);
    });
  });
  if (vol) {
    vol.value = localStorage.getItem('alert_volume') || '75';
    vol.addEventListener('input', () => localStorage.setItem('alert_volume', vol.value));
  }
  if (test) test.addEventListener('click', () => window.focusTimer && window.focusTimer.playChime());
  if (window.focusTimer) window.focusTimer.preloadChime();
}

/* ---------- Timer & connection settings ---------- */
function initSettings() {
  const bindNumber = (id, key, fallback, modes) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = localStorage.getItem(key) || fallback;
    el.addEventListener('change', () => {
      const v = Math.max(1, parseInt(el.value, 10) || parseInt(fallback, 10));
      el.value = v;
      localStorage.setItem(key, String(v));
      const t = window.focusTimer;
      if (t && modes.includes(t.mode) && t.state !== 'running') t.loadSettings();
      else if (t) {
        t.focusDuration = parseInt(localStorage.getItem('focus_duration') || '25', 10);
        t.shortBreakDuration = parseInt(localStorage.getItem('short_break_duration') || '5', 10);
        t.longBreakDuration = parseInt(localStorage.getItem('long_break_duration') || '15', 10);
      }
    });
  };
  bindNumber('setting-focus-duration', 'focus_duration', '25', ['focus']);
  bindNumber('setting-short-break', 'short_break_duration', '5', ['short_break']);
  bindNumber('setting-long-break', 'long_break_duration', '15', ['long_break']);

  const free = document.getElementById('setting-free-mode');
  if (free) {
    free.checked = localStorage.getItem('focus_mode') === 'free';
    free.addEventListener('change', () => {
      localStorage.setItem('focus_mode', free.checked ? 'free' : 'pomodoro');
      if (window.focusTimer) window.focusTimer.loadSettings();
    });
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
