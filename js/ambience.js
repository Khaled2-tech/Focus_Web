/* ============================================================
   Focus — Ambient sounds (Web Audio, 100% offline)
   Rendered as Flocus-style emoji tiles in the music popover
   and in Settings → الأجواء. Both grids share one engine.
   ============================================================ */

const AMBIENT_SOUNDS = [
  { id: 'rain',   name: 'مطر',          emoji: '☔', noise: 'pink',  filter: 'lowpass',  freq: 900,  q: 0.7 },
  { id: 'heavy',  name: 'مطر غزير',     emoji: '🌧️', noise: 'white', filter: 'lowpass',  freq: 2200, q: 0.5, gain: 0.6 },
  { id: 'ocean',  name: 'محيط',         emoji: '🌊', noise: 'pink',  filter: 'lowpass',  freq: 500,  q: 0.7, lfo: { rate: 0.11, depth: 320 } },
  { id: 'fire',   name: 'مدفأة',        emoji: '🔥', noise: 'brown', filter: 'bandpass', freq: 450,  q: 1.6, crackle: true },
  { id: 'wind',   name: 'رياح',         emoji: '🌬️', noise: 'pink',  filter: 'bandpass', freq: 600,  q: 2.5, lfo: { rate: 0.07, depth: 380 } },
  { id: 'stream', name: 'جدول ماء',     emoji: '💧', noise: 'white', filter: 'bandpass', freq: 2400, q: 0.9, gain: 0.45, lfo: { rate: 0.9, depth: 500 } },
  { id: 'white',  name: 'ضوضاء بيضاء',  emoji: '🤍', noise: 'white', gain: 0.35 },
  { id: 'pink',   name: 'ضوضاء وردية',  emoji: '🩷', noise: 'pink',  gain: 0.6 },
  { id: 'brown',  name: 'ضوضاء بنية',   emoji: '🤎', noise: 'brown', gain: 0.8 }
];

class FocusAmbience {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.buffers = {};
    this.active = {};
    this.volumes = JSON.parse(localStorage.getItem('amb_volumes') || '{}');
    this.focusOnly = localStorage.getItem('amb_focus_only') === 'true';
    this.timerRunningFocus = false;

    this.render();
    this.bindSettings();
    window.addEventListener('focus:timer', (e) => {
      const { mode, state } = e.detail || {};
      this.timerRunningFocus = state === 'running' && (mode === 'focus' || mode === 'free');
      this.applyGate();
    });
  }

  vol(id) { return typeof this.volumes[id] === 'number' ? this.volumes[id] : 0.5; }

  render() {
    document.querySelectorAll('[data-sound-grid]').forEach((grid) => {
      grid.innerHTML = '';
      AMBIENT_SOUNDS.forEach((s) => {
        const tile = document.createElement('div');
        tile.className = 'sound-tile';
        tile.dataset.sound = s.id;
        tile.innerHTML = `
          <div class="sound-emoji">${s.emoji}</div>
          <div class="sound-name">${s.name}</div>
          <input class="sound-vol" type="range" min="0" max="100" value="${Math.round(this.vol(s.id) * 100)}" aria-label="مستوى الصوت">`;
        tile.addEventListener('click', (e) => {
          if (e.target.classList.contains('sound-vol')) return;
          this.toggle(s.id);
        });
        const slider = tile.querySelector('.sound-vol');
        slider.addEventListener('click', (e) => e.stopPropagation());
        slider.addEventListener('input', (e) => this.setVolume(s.id, e.target.value / 100));
        grid.appendChild(tile);
      });
    });
    document.querySelectorAll('[data-amb-action="stopall"]').forEach((b) => b.addEventListener('click', () => this.stopAll()));
  }

  bindSettings() {
    const sw = document.getElementById('setting-amb-focus-only');
    if (!sw) return;
    sw.checked = this.focusOnly;
    sw.addEventListener('change', () => {
      this.focusOnly = sw.checked;
      localStorage.setItem('amb_focus_only', String(this.focusOnly));
      this.applyGate();
    });
  }

  syncTiles(id) {
    document.querySelectorAll(`.sound-tile[data-sound="${id}"]`).forEach((t) => {
      t.classList.toggle('playing', !!this.active[id]);
      const sl = t.querySelector('.sound-vol');
      if (sl) sl.value = Math.round(this.vol(id) * 100);
    });
    const anyOn = Object.keys(this.active).length > 0;
    const musicBtn = document.getElementById('btn-music');
    if (musicBtn) musicBtn.classList.toggle('playing-sound', anyOn);
  }

  ensureContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.applyGate();
  }

  applyGate() {
    if (!this.master) return;
    const target = this.focusOnly && !this.timerRunningFocus ? 0 : 0.9;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  toggle(id) {
    this.ensureContext();
    if (this.active[id]) this.stop(id); else this.start(id);
    this.syncTiles(id);
  }

  setVolume(id, v) {
    this.volumes[id] = v;
    localStorage.setItem('amb_volumes', JSON.stringify(this.volumes));
    const node = this.active[id];
    if (node) node.gain.gain.setTargetAtTime(v * (node.base || 1), this.ctx.currentTime, 0.05);
    this.syncTiles(id);
  }

  stopAll() {
    Object.keys(this.active).forEach((id) => { this.stop(id); this.syncTiles(id); });
  }

  noiseBuffer(type) {
    if (this.buffers[type]) return this.buffers[type];
    const len = 4 * this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') {
        last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5;
      } else if (type === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;   b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;   b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      } else {
        d[i] = w * 0.25;
      }
    }
    this.buffers[type] = buf;
    return buf;
  }

  start(id) {
    const s = AMBIENT_SOUNDS.find((x) => x.id === id);
    if (!s) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(s.noise);
    src.loop = true;
    const gain = ctx.createGain();
    const base = s.gain || 1;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(this.vol(id) * base, ctx.currentTime, 0.3);
    const extras = [];

    let chainEnd = src;
    if (s.filter) {
      const f = ctx.createBiquadFilter();
      f.type = s.filter; f.frequency.value = s.freq; f.Q.value = s.q || 1;
      src.connect(f); chainEnd = f;
      if (s.lfo) {
        const osc = ctx.createOscillator(); const og = ctx.createGain();
        osc.frequency.value = s.lfo.rate; og.gain.value = s.lfo.depth;
        osc.connect(og); og.connect(f.frequency); osc.start(); extras.push(osc);
      }
    }
    chainEnd.connect(gain);
    gain.connect(this.master);
    src.start();

    let crackleTimer = null;
    if (s.crackle) {
      const pop = () => {
        if (!this.active[id]) return;
        const o = ctx.createBufferSource(); o.buffer = this.noiseBuffer('white');
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
        const g = ctx.createGain(); const t = ctx.currentTime;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5 * this.vol(id) + 0.0001, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04 + Math.random() * 0.05);
        o.connect(hp); hp.connect(g); g.connect(this.master);
        o.start(t, Math.random() * 3); o.stop(t + 0.12);
        crackleTimer = setTimeout(pop, 80 + Math.random() * 420);
        this.active[id] && (this.active[id].crackleTimer = crackleTimer);
      };
      setTimeout(pop, 200);
    }

    this.active[id] = { src, gain, base, extras, crackleTimer };
  }

  stop(id) {
    const n = this.active[id];
    if (!n) return;
    delete this.active[id];
    clearTimeout(n.crackleTimer);
    const t = this.ctx.currentTime;
    n.gain.gain.setTargetAtTime(0, t, 0.15);
    setTimeout(() => {
      try { n.src.stop(); } catch (e) {}
      n.extras.forEach((o) => { try { o.stop(); } catch (e) {} });
    }, 700);
  }
}

window.FocusAmbience = FocusAmbience;
