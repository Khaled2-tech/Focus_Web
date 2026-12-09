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
    this.currentThemeId = localStorage.getItem('pending_theme_id') || localStorage.getItem('active_theme_id') || 'loficlouds';
    this.currentCategory = localStorage.getItem('theme_category') || 'all';
    this.recent = this.readRecent();
    this.saved = this.readSaved();
    this.objectUrl = null;
    this.loadToken = 0;
    this.downloads = {}; // id -> Promise (keeps running when the tab is hidden)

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
      if (document.visibilityState === 'visible' && pending && !this.downloads[pending]) this.applyThemeById(pending);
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
      this.saved = this.saved.filter((id) => keys.includes(id));
      for (const k of keys) if (!this.saved.includes(k)) this.saved.push(k);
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
          <div class="theme-saved-badge" title="الخلفية الحالية">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
          </div>
          <div class="theme-loading"><span class="theme-spinner"></span></div>
        </div>
        <div class="theme-info-box">
          <div class="theme-name">${t.name}</div>
        </div>
      `;
      card.addEventListener('click', () => this.applyTheme(t));
      this.gridEl.appendChild(card);
    });
  }

  translateCategory(cat) {
    const map = { scenic: 'مناظر خلابة', interior: 'مساحات داخلية', nature: 'طبيعة', urban: 'مدن وشوارع', animated: 'سِمة حية' };
    return map[cat] || cat;
  }

  cardFor(id) { return this.gridEl ? this.gridEl.querySelector(`.theme-card[data-id="${CSS.escape(id)}"]`) : null; }

  /* ---------- download on demand + browser storage ---------- */
  async fetchFile(theme) {
    const local = this.fullUrl(theme);
    try {
      const r = await fetch(local);
      if (r.ok && !(r.headers.get('content-type') || '').includes('text/html')) return await r.blob();
    } catch (e) {}
    const r = await fetch(REMOTE_THEMES + encodeURIComponent(theme.filename));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.blob();
  }

  // Returns an object URL. One download per theme at a time; it keeps going in the
  // background if the user switches tab/app, and is saved as soon as it finishes.
  getMedia(theme) {
    if (this.downloads[theme.id]) return this.downloads[theme.id];
    const job = (async () => {
      let blob = null;
      try { blob = await ThemeStore.get(theme.id); } catch (e) {}
      if (!blob) {
        localStorage.setItem('pending_theme_id', theme.id);
        blob = await this.fetchFile(theme);
        try { await ThemeStore.put(theme.id, blob); await this.rememberSaved(theme.id); } catch (e) { console.warn('Could not store theme', e); }
      } else {
        this.rememberSaved(theme.id);
      }
      if (localStorage.getItem('pending_theme_id') === theme.id) localStorage.removeItem('pending_theme_id');
      return URL.createObjectURL(blob);
    })();
    this.downloads[theme.id] = job;
    job.finally(() => { delete this.downloads[theme.id]; });
    return job;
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

  async applyTheme(theme) {
    const token = ++this.loadToken;
    const card = this.cardFor(theme.id);

    // Show the thumbnail instantly while the full file loads
    this.updatePreview(theme, this.thumbUrl(theme), true);
    if (card) card.classList.add('loading');

    let src;
    try {
      src = await this.getMedia(theme);
    } catch (e) {
      if (card) { card.classList.remove('loading'); card.classList.add('failed'); setTimeout(() => card.classList.remove('failed'), 2500); }
      if (token === this.loadToken) {
        const prev = this.themes.find((t) => t.id === this.currentThemeId);
        if (prev) this.updatePreview(prev, this.thumbUrl(prev), true);
      }
      console.warn('Theme download failed (offline?)', e);
      return;
    }
    if (card) card.classList.remove('loading');
    if (token !== this.loadToken) { URL.revokeObjectURL(src); return; }

    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = src;

    this.currentThemeId = theme.id;
    localStorage.setItem('active_theme_id', theme.id);
    localStorage.setItem('active_theme_thumb', this.thumbUrl(theme));
    document.querySelectorAll('.theme-card').forEach((c) => c.classList.toggle('active', c.dataset.id === theme.id));
    if (this.markRecent(theme.id) && this.currentCategory === 'all' && !Object.keys(this.downloads).length) this.renderGrid();

    this.setBackground(theme, src);
    this.updatePreview(theme, src, false);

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

  updatePreview(theme, src, isThumb) {
    const img = document.getElementById('theme-preview-img');
    const name = document.getElementById('theme-preview-name');
    const box = document.getElementById('theme-preview');
    if (name) name.textContent = theme.name;
    if (!box) return;
    let vid = box.querySelector('video');
    if (theme.type === 'video' && !isThumb) {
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

  applyCurrentTheme() {
    if (!this.themes.length) return;
    const current = this.themes.find((t) => t.id === this.currentThemeId) || this.themes[0];
    // Instant blurred placeholder from the thumbnail, then the full file
    if (this.bgImage) { this.bgImage.style.display = 'block'; this.bgImage.src = this.thumbUrl(current); }
    this.applyTheme(current);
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
