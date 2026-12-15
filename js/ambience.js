/* ============================================================
   Focus — Ambient sounds
   - The 13 real recordings from the Android app (res/raw), same files
   - Emoji icons are the exact ones Flocus uses for each sound
   - Seamless looping (Web Audio buffers) for the whole study session
   - Starts with the study session, stops on pause / break, and is
     silenced right BEFORE the end-of-session alert sound
   - Selection + volumes are remembered after refresh / reopen
   ============================================================ */

const AMBIENT_SOUNDS = [
  { id: 'airplane_cabin',      name: 'Airplane Cabin',      emoji: '🛩️' },
  { id: 'birds_in_the_woods',  name: 'Birds in the Woods',  emoji: '🐦' },
  { id: 'campfire',            name: 'Campfire',            emoji: '🪵' },
  { id: 'countryside_morning', name: 'Countryside Morning', emoji: '🧺' },
  { id: 'deep_sea',            name: 'Deep Sea',            emoji: '🐡' },
  { id: 'exam_hall',           name: 'Exam Hall',           emoji: '🙇' },
  { id: 'fireplace',           name: 'Fireplace',           emoji: '🔥' },
  { id: 'heavy_rain',          name: 'Heavy Rain',          emoji: '🌧️' },
  { id: 'home_kitchen',        name: 'Home Kitchen',        emoji: '🍴' },
  { id: 'japanese_library',    name: 'Japanese Library',    emoji: '📚' },
  { id: 'light_rain',          name: 'Light Rain',          emoji: '☔️' },
  { id: 'light_rain_on_tent',  name: 'Light Rain on Tent',  emoji: '⛺️' },
  { id: 'nyc_morning',         name: 'NYC Morning',         emoji: '🚕' },
  { id: 'ocean',               name: 'Ocean',               emoji: '🌊' },
  { id: 'office',              name: 'Office',              emoji: '🏢' },
  { id: 'outer_space_rumble',  name: 'Outer Space Rumble',  emoji: '🪐' },
  { id: 'rain',                name: 'Rain',                emoji: '☔️' },
  { id: 'street_cafe',         name: 'Street Café',         emoji: '☕️' },
  { id: 'summer_night',        name: 'Summer Night',        emoji: '🏕️' },
  { id: 'thunderstorm',        name: 'Thunderstorm',        emoji: '⛈️' },
  { id: 'underwater',          name: 'Underwater',          emoji: '🤿' },
  { id: 'waterfall',           name: 'Waterfall',           emoji: '🌊' },
  { id: 'whales',              name: 'Whales',              emoji: '🐋' },
  { id: 'wind',                name: 'Wind',                emoji: '🌬️' }
];
// Sounds that also exist inside the phone app (shared selection / volume / on-off)
const PHONE_SOUNDS = ['rain','light_rain','heavy_rain','light_rain_on_tent','thunderstorm','ocean','waterfall','campfire','fireplace','wind','birds_in_the_woods','summer_night','exam_hall'];
const REMOTE_SOUNDS = 'https://khaled2-tech.github.io/Focus_Web/sounds/';
const RESET_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 40"><path fill="currentColor" d="M30.32 20.03v.54c0 3.3-1.19 6.09-3.59 8.4-2.4 2.31-5.3 3.46-8.73 3.46s-6.33-1.15-8.73-3.46c-2.4-2.31-3.59-5.1-3.59-8.4 0-3.31 1.16-6.1 3.49-8.41 2.24-2.22 4.98-3.37 8.25-3.45l-2.56 2.47 2.54 2.51 7.1-6.84L17.4 0l-2.55 2.46 2.79 2.69c-2.08.04-4.04.44-5.88 1.2-1.94.8-3.63 1.9-5.09 3.3-1.45 1.4-2.59 3.04-3.42 4.91C2.41 16.42 2 18.43 2 20.57c0 2.14.41 4.15 1.25 6.03.83 1.87 1.97 3.51 3.42 4.91 1.45 1.4 3.15 2.5 5.09 3.3C13.7 35.6 15.79 36 18 36s4.3-.4 6.24-1.2c1.94-.8 3.63-1.9 5.09-3.3 1.45-1.4 2.6-3.04 3.42-4.91.83-1.88 1.25-3.89 1.25-6.03v-.54h-3.68z" style="fill-rule:evenodd;clip-rule:evenodd;"></path></svg>';

class FocusAmbience {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.buffers = {};      // id -> AudioBuffer
    this.loading = {};      // id -> Promise
    this.nodes = {};        // id -> { src, gain }
    this.volumes = this.readJSON('amb_volumes', {});
    this.selected = this.readJSON('amb_selected', []).filter((id) => AMBIENT_SOUNDS.some((s) => s.id === id));
    this.playing = false;   // is the soundscape audible right now
    this.enabled = localStorage.getItem('amb_enabled') !== 'false';   // user's on / off (shared with the phone)
    this.holdUntil = 0;     // short silence while the alert sound plays

    this.render();
    this.bindTimer();
    this.syncUI();
    // Browsers only allow audio after a tap: resume as soon as the user touches the page
    const unlock = () => { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); if (this.playing) this.applyPlayback(); };
    ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, unlock, { passive: true }));
  }

  readJSON(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; } }
  save(fromPhone = false) {
    localStorage.setItem('amb_selected', JSON.stringify(this.selected));
    localStorage.setItem('amb_volumes', JSON.stringify(this.volumes));
    localStorage.setItem('amb_enabled', String(this.enabled));
    if (!fromPhone) {
      // Time of this change in the phone's clock: the newest change (page or phone) wins
      const off = (window.focusWS && window.focusWS.clockOffset) || 0;
      localStorage.setItem('amb_changed_at', String(Date.now() + off));
      this.sendToPhone();
    }
  }

  /** The phone's ambience (its sounds, levels and on / off) — applied only if newer than the page's last change. */
  fromPhone(o) {
    if (!o) return;
    const mine = parseInt(localStorage.getItem('amb_changed_at') || '0', 10);
    const at = o.changedAt || 0;
    if (at < mine) { this.sendToPhone(); return; }
    const keys = o.keys || PHONE_SOUNDS;
    const phoneSel = (o.selected || []).filter((id) => AMBIENT_SOUNDS.some((s) => s.id === id));
    const siteOnly = this.selected.filter((id) => !keys.includes(id));   // website-only sounds stay as they are
    this.selected = siteOnly.concat(phoneSel);
    Object.keys(o.volumes || {}).forEach((id) => { if (typeof o.volumes[id] === 'number') this.volumes[id] = o.volumes[id]; });
    if (typeof o.enabled === 'boolean' && !(phoneSel.length === 0 && siteOnly.length)) this.enabled = o.enabled;
    if (at) localStorage.setItem('amb_changed_at', String(at));
    this.save(true);
    const t = window.focusTimer;
    const studyRunning = t && t.state === 'running' && (t.mode === 'focus' || t.mode === 'free');
    // Pressing play / stop on the phone does the same here
    if (studyRunning || this.playing || (typeof o.enabled === 'boolean' && !o.enabled)) this.playing = this.enabled && this.selected.length > 0;
    Object.keys(this.nodes).forEach((id) => {
      const n = this.nodes[id];
      if (n && this.ctx) n.gain.gain.setTargetAtTime(this.vol(id), this.ctx.currentTime, 0.05);
    });
    this.applyPlayback();
    this.syncUI();
  }

  /* The phone applies the same choice + volumes, for the sounds it also has (it ignores the rest) */
  sendToPhone() {
    clearTimeout(this.phoneT);
    this.phoneT = setTimeout(() => {
      const ws = window.focusWS;
      if (!ws || !ws.isConnected) return;
      const volumes = {};
      AMBIENT_SOUNDS.forEach((s) => { volumes[s.id] = this.vol(s.id); });
      ws.send('AMBIENT_SETTINGS', {
        selected: this.selected.slice(), volumes, enabled: this.enabled,
        changedAt: parseInt(localStorage.getItem('amb_changed_at') || '0', 10) || Date.now()
      });
    }, 200);
  }
  vol(id) { return typeof this.volumes[id] === 'number' ? this.volumes[id] : 0.5; }
  isSelected(id) { return this.selected.includes(id); }

  /* ---------- UI (Flocus soundscape tiles) ---------- */
  render() {
    document.querySelectorAll('[data-sound-grid]').forEach((grid) => {
      grid.innerHTML = '';
      AMBIENT_SOUNDS.forEach((s) => {
        const tile = document.createElement('div');
        tile.className = 'sound';
        tile.dataset.sound = s.id;
        tile.dataset.active = 'false';
        tile.innerHTML = `
          <button type="button" tabindex="0"><span class="emoji">${s.emoji}</span><span class="name">${s.name}</span></button>
          <input type="range" min="0" max="1" step="0.05" value="${this.vol(s.id)}" aria-label="${s.name} volume">`;
        tile.querySelector('button').addEventListener('click', () => this.toggle(s.id));
        tile.querySelector('input').addEventListener('input', (e) => this.setVolume(s.id, parseFloat(e.target.value)));
        grid.appendChild(tile);
      });
    });
    document.querySelectorAll('[data-amb-play]').forEach((b) => b.addEventListener('click', () => this.togglePlay()));
    document.querySelectorAll('[data-amb-reset]').forEach((b) => { b.innerHTML = RESET_SVG; b.addEventListener('click', () => this.clearAll()); });
  }

  syncUI() {
    document.querySelectorAll('.sound[data-sound]').forEach((t) => {
      const id = t.dataset.sound;
      t.dataset.active = String(this.isSelected(id));
      const r = t.querySelector('input');
      if (r && document.activeElement !== r) r.value = this.vol(id);
    });
    const has = this.selected.length > 0;
    document.querySelectorAll('[data-amb-play]').forEach((b) => {
      b.classList.toggle('paused', this.playing && has); // Flocus: "paused" class = shows the pause bars
      b.setAttribute('aria-pressed', String(this.playing && has));
      b.setAttribute('aria-label', this.playing && has ? 'Pause sounds' : 'Play sounds');
    });
    document.querySelectorAll('.soundscape').forEach((p) => p.classList.toggle('show-controls', has));
    const musicBtn = document.getElementById('btn-music');
    if (musicBtn) musicBtn.classList.toggle('playing-sound', this.playing && has);
  }

  /* ---------- user actions ---------- */
  toggle(id) {
    if (this.isSelected(id)) this.selected = this.selected.filter((x) => x !== id);
    else this.selected.push(id);
    // Picking a sound plays it right away (like Flocus); removing the last one stops everything
    this.playing = this.selected.length > 0 ? true : false;
    this.enabled = this.playing;
    this.save();
    this.applyPlayback();
    this.syncUI();
  }

  togglePlay() {
    if (!this.selected.length) return;
    this.playing = !this.playing;
    this.enabled = this.playing;
    this.save();
    this.applyPlayback();
    this.syncUI();
  }

  clearAll() {
    this.selected = [];
    this.playing = false;
    this.enabled = false;
    this.save();
    this.applyPlayback();
    this.syncUI();
  }

  setVolume(id, v) {
    this.volumes[id] = v;
    this.save();
    // Same slider in the settings card and in the music-note panel: keep both in step
    document.querySelectorAll(`.sound[data-sound="${id}"] input`).forEach((r) => { if (parseFloat(r.value) !== v) r.value = v; });
    const n = this.nodes[id];
    if (n && this.ctx) n.gain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  /* ---------- study-session behaviour ---------- */
  bindTimer() {
    const t = window.focusTimer;
    let last = { mode: t ? t.mode : null, state: t ? t.state : null };
    // Page reopened in the middle of a study session: continue the sounds
    if (t && t.state === 'running' && (t.mode === 'focus' || t.mode === 'free') && this.selected.length && this.enabled) {
      this.playing = true;
      setTimeout(() => this.applyPlayback(), 0);
    }
    window.addEventListener('focus:timer', (e) => {
      const { mode, state } = e.detail || {};
      const study = mode === 'focus' || mode === 'free';
      if (state !== last.state || mode !== last.mode) {
        if (study && state === 'running') this.playing = this.enabled && this.selected.length > 0;   // session started / resumed
        else if (last.state === 'running') this.playing = false;                     // paused, reset, break
        this.applyPlayback();
        this.syncUI();
      }
      last = { mode, state };
    });
    // Fired by the timer just before the alert sound: cut the soundscape first
    window.addEventListener('focus:session-ending', () => {
      this.playing = false;
      this.holdUntil = Date.now() + 1500;
      this.applyPlayback(0.03);
      this.syncUI();
    });
  }

  /* ---------- audio engine ---------- */
  ensureContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  async fetchSound(id) {
    const tryUrl = async (url) => {
      const r = await fetch(url);
      const type = r.headers.get('content-type') || '';
      if (!r.ok || type.includes('text/html')) throw new Error('missing ' + url);
      return r.arrayBuffer();
    };
    try { return await tryUrl(`sounds/${id}.mp3`); }
    catch (e) {
      // Sounds that only exist on the website (not inside the phone app) are
      // downloaded once and kept in the browser cache, so they work offline after.
      const remote = REMOTE_SOUNDS + id + '.mp3';
      let cache = null;
      try { cache = await caches.open('focus-sounds-cache'); } catch (err) {}
      if (cache) {
        const hit = await cache.match(remote);
        if (hit) return hit.arrayBuffer();
      }
      const r = await fetch(remote);
      if (!r.ok) throw new Error('missing ' + remote);
      if (cache) { try { await cache.put(remote, r.clone()); } catch (err) {} }
      return r.arrayBuffer();
    }
  }

  loadBuffer(id) {
    if (this.buffers[id]) return Promise.resolve(this.buffers[id]);
    if (!this.loading[id]) {
      this.loading[id] = this.fetchSound(id)
        .then((data) => new Promise((res, rej) => this.ensureContext().decodeAudioData(data, res, rej)))
        .then((buf) => { this.buffers[id] = buf; return buf; })
        .finally(() => { delete this.loading[id]; });
    }
    return this.loading[id];
  }

  applyPlayback(fade = 0.25) {
    const wanted = this.playing ? this.selected : [];
    // stop what is no longer wanted
    Object.keys(this.nodes).forEach((id) => { if (!wanted.includes(id)) this.stopNode(id, fade); });
    if (!wanted.length) return;
    const ctx = this.ensureContext();
    wanted.forEach(async (id) => {
      if (this.nodes[id]) return;
      let buf;
      try { buf = await this.loadBuffer(id); } catch (e) { console.warn('Ambient sound failed to load', id, e); return; }
      if (!this.playing || !this.selected.includes(id) || this.nodes[id]) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;                       // gap-free loop for the whole session
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(this.vol(id), ctx.currentTime, 0.3);
      src.connect(gain); gain.connect(this.master);
      src.start(0, Math.random() * Math.max(0, buf.duration - 1)); // start at a random point, like a live ambience
      this.nodes[id] = { src, gain };
    });
  }

  stopNode(id, fade = 0.25) {
    const n = this.nodes[id];
    if (!n) return;
    delete this.nodes[id];
    const t = this.ctx.currentTime;
    n.gain.gain.cancelScheduledValues(t);
    n.gain.gain.setTargetAtTime(0, t, fade);
    setTimeout(() => { try { n.src.stop(); } catch (e) {} }, Math.max(150, fade * 6000));
  }
}

window.FocusAmbience = FocusAmbience;
