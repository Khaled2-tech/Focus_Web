/* ============================================================
   Focus — Themes Manager
   - Library shows lightweight thumbnails (themes/thumbs/*.webp)
   - Full image/video downloads ONLY when the user picks a theme
   - Picked themes are stored in the browser Cache for offline use
   - Only the most recent MAX_SAVED themes are kept (older ones are removed)
   ============================================================ */

const THEMES_CACHE = 'focus-themes-cache';
const MAX_SAVED = 6;

class FocusThemes {
  constructor() {
    this.themes = [];
    this.currentThemeId = localStorage.getItem('active_theme_id') || 'loficlouds';
    this.currentCategory = 'all';
    this.saved = this.readSaved();
    this.objectUrl = null;
    this.loadToken = 0;

    this.gridEl = document.getElementById('themes-grid');
    this.filterChips = document.querySelectorAll('.filter-chip');
    this.bgImage = document.getElementById('bg-image');
    this.bgVideo = document.getElementById('bg-video');

    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    this.init();
  }

  async init() {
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
  writeSaved() { localStorage.setItem('saved_theme_ids', JSON.stringify(this.saved)); }

  async syncSavedWithCache() {
    if (!('caches' in window)) return;
    try {
      const cache = await caches.open(THEMES_CACHE);
      const keep = [];
      for (const id of this.saved) {
        const t = this.themes.find((x) => x.id === id);
        if (t && await cache.match(this.fullUrl(t))) keep.push(id);
      }
      this.saved = keep;
      this.writeSaved();
      // Remove anything in the cache the user didn't pick (e.g. files auto-saved by older versions)
      const allowed = new Set(keep.map((id) => new URL(this.fullUrl(this.themes.find((x) => x.id === id)), location.href).href));
      for (const req of await cache.keys()) {
        if (!allowed.has(req.url)) await cache.delete(req);
      }
    } catch (e) {}
  }

  setupFilters() {
    this.filterChips.forEach((chip) => {
      chip.addEventListener('click', () => {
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
          <img class="theme-preview-img" src="${this.thumbUrl(t)}" alt="${t.name}" loading="lazy" decoding="async">
          <div class="theme-saved-badge" title="محفوظة للعمل دون إنترنت">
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

  /* ---------- download on demand + browser cache ---------- */
  async getMedia(theme) {
    const url = this.fullUrl(theme);
    if (!('caches' in window)) return url; // no Cache API: use the network URL directly
    const cache = await caches.open(THEMES_CACHE);
    let res = await cache.match(url);
    if (!res) {
      const net = await fetch(url);
      if (!net.ok) throw new Error('HTTP ' + net.status);
      await cache.put(url, net.clone());
      res = net;
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  }

  async rememberSaved(id) {
    this.saved = [id, ...this.saved.filter((x) => x !== id)];
    const extra = this.saved.slice(MAX_SAVED);
    this.saved = this.saved.slice(0, MAX_SAVED);
    this.writeSaved();
    if (extra.length && 'caches' in window) {
      const cache = await caches.open(THEMES_CACHE);
      for (const oldId of extra) {
        const t = this.themes.find((x) => x.id === oldId);
        if (t) await cache.delete(this.fullUrl(t));
        const c = this.cardFor(oldId);
        if (c) c.classList.remove('saved');
      }
    }
    const card = this.cardFor(id);
    if (card) card.classList.add('saved');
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
    if (token !== this.loadToken) { if (src.startsWith('blob:')) URL.revokeObjectURL(src); return; }

    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = src.startsWith('blob:') ? src : null;

    this.currentThemeId = theme.id;
    localStorage.setItem('active_theme_id', theme.id);
    document.querySelectorAll('.theme-card').forEach((c) => c.classList.toggle('active', c.dataset.id === theme.id));

    this.setBackground(theme, src);
    this.updatePreview(theme, src, false);
    if ('caches' in window) this.rememberSaved(theme.id);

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
    if (current.type !== 'video' && this.bgImage) this.bgImage.src = this.thumbUrl(current);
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
