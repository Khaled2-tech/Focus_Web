/* ---------- Study reminder (daily, at a chosen time) ---------- */
(function () {
  const ALARM_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/><path d="M6.38 18.7 4 21"/><path d="M17.64 18.67 20 21"/></svg>';
  const RING_MS = 3 * 60 * 1000;   // stops by itself after 3 minutes
  const K = { on: 'reminder_enabled', time: 'reminder_time', sound: 'reminder_sound', fired: 'reminder_fired' };
  let audio = null, stopT = null;

  const pad = (n) => String(n).padStart(2, '0');
  const getTime = () => { const t = localStorage.getItem(K.time) || '20:00'; return /^\d{2}:\d{2}$/.test(t) ? t : '20:00'; };
  const getSound = () => {
    const ok = ['sparkle', 'train_arrival', 'commuter_jingle', 'game_show', 'chime', 'piano', 'success'];
    const s = localStorage.getItem(K.sound); return ok.includes(s) ? s : 'chime';
  };
  const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

  function stopSound() {
    clearTimeout(stopT); stopT = null;
    if (audio) { try { audio.pause(); audio.currentTime = 0; } catch (e) {} }
    const b = document.getElementById('reminder-stop');
    if (b) b.disabled = true;
  }

  function playSound(id, loop) {
    stopSound();
    const vol = parseInt(localStorage.getItem('alert_volume') || '75', 10) / 100;
    audio = new Audio('sounds/' + id + '.mp3');
    audio.loop = !!loop;
    audio.volume = Math.max(0, Math.min(1, vol));
    const p = audio.play(); if (p && p.catch) p.catch(() => {});
    if (loop) stopT = setTimeout(stopSound, RING_MS);
  }

  function closeDialog() {
    const d = document.getElementById('reminder-alert');
    if (!d) return;
    d.classList.remove('show');
    setTimeout(() => { d.hidden = true; }, 250);
  }

  function ring() {
    localStorage.setItem(K.fired, todayKey());
    const d = document.getElementById('reminder-alert');
    if (d) {
      d.hidden = false;
      const b = document.getElementById('reminder-stop'); if (b) b.disabled = false;
      requestAnimationFrame(() => d.classList.add('show'));
    }
    playSound(getSound(), true);
  }

  function startStudy() {
    stopSound(); closeDialog();
    const t = window.focusTimer;
    if (window.toggleSettings) window.toggleSettings(false);
    const btn = document.querySelector('.mode-btn[data-view="focus"]'); if (btn) btn.click();
    if (!t || t.state === 'running') return;
    if (!t.isFreeMode && t.mode !== 'focus') {
      t.setMode('focus');
      if (window.focusWS) window.focusWS.send('SET_PHASE', { phase: t.phonePhase('focus') });
    }
    t.start();
  }

  // Checks every 15 s; a tab that was asleep still rings within 5 minutes of the time
  function check() {
    if (localStorage.getItem(K.on) !== '1') return;
    if (localStorage.getItem(K.fired) === todayKey()) return;
    if (window.FocusRest && window.FocusRest.isRestDay(new Date())) return;   // no reminder on a rest day
    const [h, m] = getTime().split(':').map(Number);
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0).getTime();
    const diff = now.getTime() - target;
    if (diff >= 0 && diff < 5 * 60 * 1000) ring();
  }

  function fillTime() {
    const [h24, m] = getTime().split(':').map(Number);
    const hs = document.getElementById('reminder-hour'), ms = document.getElementById('reminder-minute'), ap = document.getElementById('reminder-ampm');
    if (!hs) return;
    hs.value = String(((h24 + 11) % 12) + 1);
    ms.value = pad(m);
    ap.value = h24 < 12 ? 'am' : 'pm';
  }

  function saveTime() {
    const h12 = parseInt(document.getElementById('reminder-hour').value, 10) || 12;
    const m = parseInt(document.getElementById('reminder-minute').value, 10) || 0;
    const pm = document.getElementById('reminder-ampm').value === 'pm';
    const h24 = (h12 % 12) + (pm ? 12 : 0);
    const t = pad(h24) + ':' + pad(m);
    localStorage.setItem(K.time, t);
    // A new time that is still ahead today should ring today
    const now = new Date();
    if (h24 * 60 + m > now.getHours() * 60 + now.getMinutes()) localStorage.removeItem(K.fired);
  }

  function syncEnabled() {
    const on = localStorage.getItem(K.on) === '1';
    const sw = document.getElementById('reminder-enabled');
    if (sw) sw.checked = on;
    const card = document.getElementById('reminder-card');
    if (card) card.classList.toggle('off', !on);
  }

  function init() {
    const hs = document.getElementById('reminder-hour'), ms = document.getElementById('reminder-minute');
    if (!hs) return;
    for (let i = 1; i <= 12; i++) hs.insertAdjacentHTML('beforeend', `<option value="${i}">${i}</option>`);
    for (let i = 0; i < 60; i++) ms.insertAdjacentHTML('beforeend', `<option value="${pad(i)}">${pad(i)}</option>`);
    document.querySelectorAll('[data-alarm-icon]').forEach((el) => { el.innerHTML = ALARM_SVG; });
    fillTime(); syncEnabled();

    const sw = document.getElementById('reminder-enabled');
    sw.addEventListener('change', () => {
      localStorage.setItem(K.on, sw.checked ? '1' : '0');
      if (sw.checked) saveTime();
      syncEnabled();
    });
    ['reminder-hour', 'reminder-minute', 'reminder-ampm'].forEach((id) => document.getElementById(id).addEventListener('change', saveTime));

    const snd = document.getElementById('reminder-sound');
    snd.value = getSound();
    snd.addEventListener('change', () => { localStorage.setItem(K.sound, snd.value); playSound(snd.value, false); });

    document.getElementById('reminder-stop').addEventListener('click', stopSound);
    document.getElementById('reminder-start').addEventListener('click', startStudy);
    document.getElementById('reminder-close').addEventListener('click', () => { stopSound(); closeDialog(); });

    check();
    setInterval(check, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
