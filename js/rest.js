/* ---------- أيام الراحة (rest days) ----------
   Days of the week that are a day off from studying. Shared with the phone (the newest change wins).
   On a rest day: no study reminder, and the day does not count in the stats unless it has a session. */
window.FocusRest = (function () {
  const KEY = 'rest_days_state';
  const ORDER = [6, 0, 1, 2, 3, 4, 5];               // Saturday → Friday (Date.getDay numbers)
  const LETTERS = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
  const NAMES = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  const CAL_SVG = '<svg width="20" height="20" viewBox="0 0 260 260" fill="none" stroke="currentColor" aria-hidden="true"><g transform="translate(10 0)"><path stroke-width="14" stroke-linejoin="round" d="M50 34h140a24 24 0 0 1 24 24v158a24 24 0 0 1-24 24H50a24 24 0 0 1-24-24V58a24 24 0 0 1 24-24Z"/><path fill="currentColor" stroke="none" d="M26 56a22 22 0 0 1 22-22h144a22 22 0 0 1 22 22v40H26Z"/><path stroke-width="22" stroke-linecap="round" d="M69 23v24M120 23v24M171 23v24"/><path stroke-width="10" stroke-linecap="round" stroke-linejoin="round" d="M55 158v-35h16a10 9.5 0 0 1 0 19H55m13 0 12 16m34-35H95v35h19m-19-18h16m38-12c-3-6-19-7-20 2-1 9 22 9 21 20-1 9-18 10-22 3m35-30h26m-13 0v35"/><path stroke-width="9" d="M52.5 185h11a6.5 6.5 0 0 1 6.5 6.5v14a6.5 6.5 0 0 1-6.5 6.5h-11a6.5 6.5 0 0 1-6.5-6.5v-14a6.5 6.5 0 0 1 6.5-6.5Zm41 0h11a6.5 6.5 0 0 1 6.5 6.5v14a6.5 6.5 0 0 1-6.5 6.5h-11a6.5 6.5 0 0 1-6.5-6.5v-14a6.5 6.5 0 0 1 6.5-6.5Zm42 0h11a6.5 6.5 0 0 1 6.5 6.5v14a6.5 6.5 0 0 1-6.5 6.5h-11a6.5 6.5 0 0 1-6.5-6.5v-14a6.5 6.5 0 0 1 6.5-6.5Zm41 0h11a6.5 6.5 0 0 1 6.5 6.5v14a6.5 6.5 0 0 1-6.5 6.5h-11a6.5 6.5 0 0 1-6.5-6.5v-14a6.5 6.5 0 0 1 6.5-6.5Z"/></g></svg>';

  let state = load();
  let sendT = null;

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && Array.isArray(s.days)) return { enabled: !!s.enabled, days: clean(s.days), changedAt: s.changedAt || 0 };
    } catch (e) {}
    return { enabled: false, days: [], changedAt: 0 };
  }
  function clean(days) { return ORDER.filter((d) => days.includes(d)); }
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
  const stamp = () => Date.now() + ((window.focusWS && window.focusWS.clockOffset) || 0);

  function isRestDay(t) {
    if (!state.enabled) return false;
    const d = t instanceof Date ? t : new Date(t);
    return state.days.includes(d.getDay());
  }

  function send() {
    clearTimeout(sendT);
    sendT = setTimeout(() => {
      if (window.focusWS) window.focusWS.send('REST_SETTINGS', { enabled: state.enabled, days: state.days, changedAt: state.changedAt });
    }, 150);
  }

  function changed() {
    render();
    if (window.focusStats) { try { window.focusStats.render(false); } catch (e) {} }
  }

  function set(enabled, days) {
    state = { enabled: !!enabled, days: clean(days), changedAt: stamp() };
    save(); send(); changed();
  }

  // From the phone: the newest change wins
  function fromPhone(o) {
    if (!o) return;
    const at = o.changedAt || 0;
    if (at < state.changedAt) { send(); return; }
    state = { enabled: !!o.enabled, days: clean(Array.isArray(o.days) ? o.days : []), changedAt: at };
    save(); changed();
  }

  let toastT = null;
  function toast(text) {
    const el = document.getElementById('rest-toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('show'), 1600);
  }

  function render() {
    const card = document.getElementById('rest-card');
    if (!card) return;
    card.classList.toggle('off', !state.enabled);
    const sw = document.getElementById('rest-enabled');
    if (sw) sw.checked = state.enabled;
    card.querySelectorAll('.rest-day').forEach((b) => {
      const on = state.days.includes(Number(b.dataset.day));
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const names = ORDER.map((d, i) => (state.days.includes(d) ? NAMES[i] : null)).filter(Boolean).join('، ');
    const sum = document.getElementById('rest-summary');
    if (sum) sum.textContent = names ? (state.enabled ? 'أيام الراحة: ' : 'أيام الراحة (متوقفة): ') + names : 'لم تختر أي يوم بعد';
    const note = document.getElementById('reminder-rest-note');
    if (note) { note.hidden = !(state.enabled && names); note.textContent = 'لن يعمل في أيام الراحة: ' + names; }
  }

  function init() {
    document.querySelectorAll('[data-rest-icon]').forEach((el) => { el.innerHTML = CAL_SVG; });
    const row = document.getElementById('rest-days');
    if (row) {
      row.innerHTML = '';
      ORDER.forEach((d, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rest-day';
        b.dataset.day = String(d);
        b.textContent = LETTERS[i];
        b.title = NAMES[i];
        b.setAttribute('aria-label', NAMES[i]);
        let pressT = null, long = false;
        const startPress = () => { long = false; pressT = setTimeout(() => { long = true; toast(NAMES[i] + (state.days.includes(d) ? ' — يوم راحة' : '')); }, 500); };
        const endPress = () => clearTimeout(pressT);
        b.addEventListener('pointerdown', startPress);
        b.addEventListener('pointerup', endPress);
        b.addEventListener('pointerleave', endPress);
        b.addEventListener('pointercancel', endPress);
        b.addEventListener('contextmenu', (e) => e.preventDefault());
        b.addEventListener('click', () => {
          if (long) { long = false; return; }
          const days = state.days.includes(d) ? state.days.filter((x) => x !== d) : state.days.concat(d);
          set(state.enabled, days);
        });
        row.appendChild(b);
      });
    }
    const sw = document.getElementById('rest-enabled');
    if (sw) sw.addEventListener('change', () => set(sw.checked, state.days));
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  return { isRestDay, fromPhone, send, get: () => state, NAMES, ORDER };
})();
