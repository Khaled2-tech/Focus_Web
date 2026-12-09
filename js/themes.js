/* ============================================================
   Focus — Themes Manager
   - Library shows lightweight thumbnails (themes/thumbs/*.webp)
   - Full image/video downloads ONLY when the user picks a theme
   - Picked themes are stored in the browser Cache for offline use
   - Only the most recent MAX_SAVED themes are kept (older ones are removed)
   ============================================================ */

const MAX_SAVED = 6;
// Where theme files live. On the GitHub Pages preview this is the same folder.
// On http://Focus.Local (phone server) the files aren't inside the app, so when the
// local copy is missing the tablet downloads from the Focus_Web repo (needs internet once).
const REMOTE_THEMES = 'https://khaled2-tech.github.io/Focus_Web/themes/';

/* Small IndexedDB store: works on https AND on http://Focus.Local (Cache API doesn't). */
const ThemeStore = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('no indexedDB'));
      const req = indexedDB.open('focus-themes', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('media');
      req.onsuccess = () => { this.db = req.result; resolve(this.db); };
      req.onerror = () => reject(req.error);
    });
  },
  async run(mode, fn) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('media', mode);
      const r = fn(tx.objectStore('media'));
      tx.oncomplete = () => resolve(r && r.result);
      tx.onerror = () => reject(tx.error);
    });
  },
  get(id) { return this.run('readonly', (s) => s.get(id)); },
  put(id, blob) { return this.run('readwrite', (s) => s.put(blob, id)); },
  del(id) { return this.run('readwrite', (s) => s.delete(id)); },
  keys() { return this.run('readonly', (s) => s.getAllKeys()); }
};

class FocusThemes {
  constructor() {
    this.themes = [];
    // The user's latest pick wins, even if its download was interrupted by a refresh
    // The theme that is actually on screen (fully downloaded). A theme still downloading is kept in pending_theme_id.
    this.currentThemeId = localStorage.getItem('active_theme_id') || localStorage.getItem('pending_theme_id') || 'loficlouds';
    this.currentCategory = localStorage.getItem('theme_category') || 'all';
    this.recent = this.readRecent();
    this.saved = this.readSaved();
    this.objectUrl = null;
    this.loadToken = 0;
    this.job = null; // the ONE download running now: { id, controller, promise, progress }

    this.gridEl = document.getElementById('themes-grid');
    this.filterChips = document.querySelectorAll('.filter-chip');
    this.bgImage = document.getElementById('bg-image');
    this.bgVideo = document.getElementById('bg-video');

    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    this.init();
  }

  async init() {
    // Resume an interrupted download when the user comes back to the tab / gets online
    const resume = () => {
      const pending = localStorage.getItem('pending_theme_id');
      if (document.visibilityState === 'visible' && pending && !this.job) this.applyThemeById(pending);
    };
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', resume);
    if ('caches' in window) caches.delete('focus-themes-cache').catch(() => {}); // old storage
    this.setupFilters();
    await this.loadThemesManifest();
    await this.syncSavedWithCache();
    this.renderGrid();
    this.applyCurrentTheme();
  }

  /* ---------- helpers ---------- */
  fullUrl(t) { return `themes/${encodeURIComponent(t.filename)}`; }
  thumbUrl(t) { return `themes/thumbs/${encodeURIComponent(t.filename.replace(/\.[^.]+$/, ''))}.webp`; }
  readSaved() {
    try { return JSON.parse(localStorage.getItem('saved_theme_ids') || '[]'); } catch (e) { return []; }
  }
  readRecent() {
    let list = [];
    try { list = JSON.parse(localStorage.getItem('theme_recent_ids') || '[]'); } catch (e) {}
    if (!Array.isArray(list) || !list.length) {
      list = [this.currentThemeId, ...this.readSaved()];
    }
    return [...new Set(list.filter(Boolean))];
  }
  markRecent(id) {
    const changed = this.recent[0] !== id;
    this.recent = [id, ...this.recent.filter((x) => x !== id)];
    localStorage.setItem('theme_recent_ids', JSON.stringify(this.recent));
    return changed;
  }
  writeSaved() { localStorage.setItem('saved_theme_ids', JSON.stringify(this.saved)); }

  async syncSavedWithCache() {
    try {
      const keys = await ThemeStore.keys();
      const full = keys.filter((k) => !String(k).startsWith('partial:'));
      this.saved = this.saved.filter((id) => full.includes(id));
      for (const k of full) if (!this.saved.includes(k)) this.saved.push(k);
      this.writeSaved();
    } catch (e) {}
  }

  setupFilters() {
    this.filterChips.forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.category === this.currentCategory);
      chip.addEventListener('click', () => {
        localStorage.setItem('theme_category', chip.dataset.category);
        this.filterChips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        this.currentCategory = chip.dataset.category;
        this.renderGrid();
      });
    });
  }

  async loadThemesManifest() {
    try {
      const resp = await fetch('themes/themes.json');
      if (!resp.ok) throw new Error('Manifest not found');
      this.themes = await resp.json();
    } catch (e) {
      console.warn('Could not load themes.json, using fallback list');
      this.themes = this.getFallbackManifest();
    }
  }

  /* ---------- library grid (thumbnails only) ---------- */
  renderGrid() {
    if (!this.gridEl) return;
    this.gridEl.innerHTML = '';

    const filtered = this.themes.filter((t) => {
      if (this.currentCategory === 'all') return true;
      if (this.currentCategory === 'animated') return t.type === 'video';
      return t.category === this.currentCategory;
    });
    if (this.currentCategory === 'all') {
      const rank = (id) => { const i = this.recent.indexOf(id); return i === -1 ? Infinity : i; };
      filtered.sort((a, b) => {
        const ra = rank(a.id), rb = rank(b.id);
        if (ra === rb) return this.themes.indexOf(a) - this.themes.indexOf(b);
        return ra - rb;
      });
    }

    filtered.forEach((t) => {
      const card = document.createElement('div');
      card.className = 'theme-card';
      card.classList.toggle('active', t.id === this.currentThemeId);
      card.classList.toggle('saved', this.saved.includes(t.id));
      card.classList.toggle('loading', !!(this.job && this.job.id === t.id));
      card.dataset.id = t.id;

      const badge = t.type === 'video'
        ? `<div class="theme-badge-animated">
             <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
             متحرك
           </div>` : '';

      card.innerHTML = `
        <div class="theme-preview-box">
          ${badge}
          <img class="theme-preview-img" src="${this.thumbUrl(t)}" alt="${t.name}" loading="lazy" decoding="async" onerror="if(!this.dataset.r){this.dataset.r=1;this.src='${REMOTE_THEMES}thumbs/'+this.src.split('/thumbs/')[1]}">
          <div class="theme-loading"><span class="theme-spinner"></span><span class="theme-progress" dir="ltr"></span></div>
        </div>
        <div class="theme-info-box">
          <div class="theme-name">${t.name}</div>
        </div>
      `;
      card.addEventListener('click', () => this.applyTheme(t));
      this.gridEl.appendChild(card);
      if (this.job && this.job.id === t.id) this.showProgress(t.id, this.job.progress);
    });
  }

  translateCategory(cat) {
    const map = { scenic: 'مناظر خلابة', interior: 'مساحات داخلية', nature: 'طبيعة', urban: 'مدن وشوارع', animated: 'سِمة حية' };
    return map[cat] || cat;
  }

  cardFor(id) { return this.gridEl ? this.gridEl.querySelector(`.theme-card[data-id="${CSS.escape(id)}"]`) : null; }

  /* ---------- download on demand + browser storage ---------- */
  // Only ONE theme downloads at a time. Picking another theme stops the current download;
  // the part already downloaded is kept in IndexedDB ("partial:<id>") and resumed later
  // with an HTTP Range request when the server supports it.
  mimeFor(theme) {
    const ext = (theme.filename.split('.').pop() || '').toLowerCase();
    return { mp4: 'video/mp4', webm: 'video/webm', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }[ext] || '';
  }

  showProgress(id, pct) {
    const card = this.cardFor(id);
    const el = card && card.querySelector('.theme-progress');
    if (el) el.textContent = pct > 0 ? Math.min(99, Math.floor(pct)) + '%' : '';
  }

  async openStream(theme, partial, signal) {
    const localUrl = this.fullUrl(theme);
    const remoteUrl = REMOTE_THEMES + encodeURIComponent(theme.filename);
    const isHtml = (r) => (r.headers.get('content-type') || '').includes('text/html');
    const have = partial && partial.blob ? partial.blob.size : 0;

    // Resume from the same address the first part came from
    if (have && partial.url) {
      try {
        const r = await fetch(partial.url, { headers: { Range: `bytes=${have}-` }, signal, cache: 'no-store' });
        const etag = r.headers.get('etag') || '';
        const sameFile = !partial.etag || !etag || etag === partial.etag;
        if (r.status === 206 && sameFile && !isHtml(r)) return { r, url: partial.url, prev: partial.blob };
        if (r.ok && r.status === 200 && !isHtml(r)) return { r, url: partial.url, prev: null }; // server ignored Range: start over
        if (r.body) r.body.cancel().catch(() => {});
      } catch (e) { if (signal.aborted) throw e; }
    }
    try {
      const r = await fetch(localUrl, { signal });
      if (r.ok && !isHtml(r)) return { r, url: localUrl, prev: null };
      if (r.body) r.body.cancel().catch(() => {});
    } catch (e) { if (signal.aborted) throw e; }
    const r = await fetch(remoteUrl, { signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return { r, url: remoteUrl, prev: null };
  }

  async downloadTheme(theme, job) {
    const key = 'partial:' + theme.id;
    let partial = null;
    try { partial = await ThemeStore.get(key); } catch (e) {}
    const { r, url, prev } = await this.openStream(theme, partial, job.controller.signal);
    const etag = r.headers.get('etag') || '';
    const type = (r.headers.get('content-type') || '').split(';')[0] || this.mimeFor(theme);
    const base = prev ? prev.size : 0;
    let total = 0;
    const cr = r.headers.get('content-range');
    if (cr && /\/(\d+)$/.test(cr)) total = parseInt(cr.match(/\/(\d+)$/)[1], 10);
    else total = base + (parseInt(r.headers.get('content-length') || '0', 10) || 0);

    const chunks = prev ? [prev] : [];
    let got = base, sinceSave = 0;
    const savePartial = async () => {
      if (got <= 0) return;
      try { await ThemeStore.put(key, { blob: new Blob(chunks, { type }), url, etag, total }); } catch (e) {}
    };
    const update = () => { job.progress = total ? got / total * 100 : 0; this.showProgress(theme.id, job.progress); };
    update();

    if (!r.body || !r.body.getReader) {
      const b = await r.blob();
      chunks.push(b); got += b.size;
    } else {
      const reader = r.body.getReader();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value); got += value.length; sinceSave += value.length;
          update();
          // Checkpoint every ~4MB so a closed tab doesn't lose everything
          if (sinceSave > 4 * 1024 * 1024) { sinceSave = 0; await savePartial(); }
        }
      } catch (e) {
        await savePartial();          // keep what was downloaded (stopped or connection lost)
        throw e;
      }
    }
    try { await ThemeStore.del(key); } catch (e) {}
    return new Blob(chunks, { type });
  }

  // Resolves with an object URL of the complete file.
  getMedia(theme) {
    if (this.job && this.job.id === theme.id) return this.job.promise;
    if (this.job) { this.job.controller.abort(); this.job = null; }   // stop the previous theme's download

    const job = { id: theme.id, controller: new AbortController(), progress: 0 };
    job.promise = (async () => {
      let blob = null;
      try { blob = await ThemeStore.get(theme.id); } catch (e) {}
      if (blob && blob.size) {
        this.rememberSaved(theme.id);
      } else {
        localStorage.setItem('pending_theme_id', theme.id);
        blob = await this.downloadTheme(theme, job);
        try { await ThemeStore.put(theme.id, blob); await this.rememberSaved(theme.id); } catch (e) { console.warn('Could not store theme', e); }
      }
      if (localStorage.getItem('pending_theme_id') === theme.id) localStorage.removeItem('pending_theme_id');
      return URL.createObjectURL(blob);
    })();
    this.job = job;
    job.promise.then(() => {}, () => {}).finally(() => { if (this.job === job) this.job = null; });
    return job.promise;
  }

  async rememberSaved(id) {
    this.saved = [id, ...this.saved.filter((x) => x !== id)];
    const extra = this.saved.slice(MAX_SAVED);
    this.saved = this.saved.slice(0, MAX_SAVED);
    this.writeSaved();
    for (const oldId of extra) {
      if (oldId === this.currentThemeId) continue;
      try { await ThemeStore.del(oldId); } catch (e) {}
    }
  }

  // Wait until the file is fully decoded so it appears at full quality in one go
  async ready(theme, src) {
    if (theme.type === 'video') {
      await new Promise((res) => {
        const v = document.createElement('video');
        v.muted = true; v.preload = 'auto';
        const done = () => { v.removeAttribute('src'); res(); };
        v.onloadeddata = done; v.onerror = done;
        setTimeout(done, 4000);
        v.src = src;
      });
    } else {
      const img = new Image();
      img.src = src;
      try { await img.decode(); } catch (e) {}
    }
  }

  async applyTheme(theme) {
    // Already on screen: nothing to do (and stop any other download the user started)
    if (theme.id === this.currentThemeId && this.objectUrl && !(this.job && this.job.id === theme.id)) {
      if (this.job) { this.job.controller.abort(); this.job = null; }
      localStorage.removeItem('pending_theme_id');
      document.querySelectorAll('.theme-card.loading').forEach((c) => c.classList.remove('loading'));
      return;
    }
    const token = ++this.loadToken;
    document.querySelectorAll('.theme-card.loading').forEach((c) => { if (c.dataset.id !== theme.id) c.classList.remove('loading'); });
    const card = this.cardFor(theme.id);
    if (card) card.classList.add('loading');

    let src;
    try {
      src = await this.getMedia(theme);
      await this.ready(theme, src);
    } catch (e) {
      const c = this.cardFor(theme.id);
      if (e && e.name === 'AbortError') { if (c) c.classList.remove('loading'); return; } // user picked another theme
      if (c) { c.classList.remove('loading'); c.classList.add('failed'); setTimeout(() => c.classList.remove('failed'), 2500); }
      console.warn('Theme download failed (offline?)', e);
      return;
    }
    const doneCard = this.cardFor(theme.id);
    if (doneCard) doneCard.classList.remove('loading');
    if (token !== this.loadToken) { URL.revokeObjectURL(src); return; }

    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = src;

    this.currentThemeId = theme.id;
    localStorage.setItem('active_theme_id', theme.id);
    document.querySelectorAll('.theme-card').forEach((c) => c.classList.toggle('active', c.dataset.id === theme.id));
    if (this.markRecent(theme.id) && this.currentCategory === 'all' && !this.job) this.renderGrid();

    this.setBackground(theme, src);
    this.updatePreview(theme, src);

    if (window.focusWS) window.focusWS.send('THEME_CHANGED', { themeId: theme.id, name: theme.name });
  }

  setBackground(theme, src) {
    if (theme.type === 'video') {
      if (this.bgImage) this.bgImage.style.display = 'none';
      if (this.bgVideo) {
        this.bgVideo.style.display = 'block';
        this.bgVideo.src = src;
        this.bgVideo.play().catch(() => {});
      }
    } else {
      if (this.bgVideo) { this.bgVideo.pause(); this.bgVideo.removeAttribute('src'); this.bgVideo.style.display = 'none'; }
      if (this.bgImage) { this.bgImage.style.display = 'block'; this.bgImage.src = src; }
    }
  }

  updatePreview(theme, src) {
    const img = document.getElementById('theme-preview-img');
    const name = document.getElementById('theme-preview-name');
    const box = document.getElementById('theme-preview');
    if (name) name.textContent = theme.name;
    if (!box) return;
    let vid = box.querySelector('video');
    if (theme.type === 'video') {
      if (img) img.style.display = 'none';
      if (!vid) {
        vid = document.createElement('video');
        vid.muted = true; vid.loop = true; vid.playsInline = true; vid.autoplay = true;
        vid.style.cssText = 'width:100%;height:100%;object-fit:cover;';
        box.insertBefore(vid, box.firstChild);
      }
      vid.src = src;
      vid.play().catch(() => {});
    } else {
      if (vid) vid.remove();
      if (img) { img.style.display = 'block'; img.src = src; }
    }
  }

  applyThemeById(id) {
    const found = this.themes.find((t) => t.id === id);
    if (found) this.applyTheme(found);
  }

  async applyCurrentTheme() {
    if (!this.themes.length) return;
    const find = (id) => this.themes.find((t) => t.id === id);
    const active = find(localStorage.getItem('active_theme_id')) || find(this.currentThemeId) || this.themes[0];
    const pending = find(localStorage.getItem('pending_theme_id'));
    this.currentThemeId = null;              // force the first apply
    await this.applyTheme(active);
    if (pending && pending.id !== active.id) this.applyTheme(pending);
  }

  getFallbackManifest() {
    return [
      { id: 'loficlouds', name: 'Lofi Clouds', filename: 'Lofi Clouds.jpg', category: 'scenic', type: 'image' },
      { id: 'loficafe-animated', name: 'Rainy Lofi Cafe', filename: 'Rainy Lofi Cafe.mp4', category: 'animated', type: 'video' },
      { id: 'Fireplace-animated', name: 'Flickering Fireplace', filename: 'Flickering Fireplace.mp4', category: 'animated', type: 'video' },
      { id: 'winter-animated', name: 'Snowy Winter Cabin', filename: 'Snowy Winter Cabin.mp4', category: 'animated', type: 'video' },
      { id: 'CountrysideMorning', name: 'Countryside Morning', filename: 'Countryside Morning.jpg', category: 'nature', type: 'image' }
    ];
  }
}

window.FocusThemes = FocusThemes;
