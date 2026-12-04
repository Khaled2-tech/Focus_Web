/* ============================================================
   Focus — Themes Manager
   Loads all 56 Flocus themes (53 static + 3 animated videos),
   handles filtering, background switching, and offline Cache API.
   ============================================================ */

class FocusThemes {
  constructor() {
    this.themes = [];
    this.currentThemeId = localStorage.getItem('active_theme_id') || 'loficlouds';
    this.currentCategory = 'all';

    // Elements
    this.gridEl = document.getElementById('themes-grid');
    this.filterChips = document.querySelectorAll('.filter-chip');
    this.bgImage = document.getElementById('bg-image');
    this.bgVideo = document.getElementById('bg-video');

    this.init();
  }

  async init() {
    this.setupFilters();
    await this.loadThemesManifest();
    this.applyCurrentTheme();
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
      if (resp.ok) {
        this.themes = await resp.json();
      } else {
        throw new Error('Manifest not found');
      }
    } catch (e) {
      console.warn('Could not load themes.json directly, fallback to embedded themes list');
      this.themes = this.getFallbackManifest();
    }
    this.renderGrid();
  }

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
      card.className = `theme-card ${t.id === this.currentThemeId ? 'active' : ''}`;
      card.dataset.id = t.id;

      const isVideo = t.type === 'video';
      const fileUrl = `themes/${encodeURIComponent(t.filename)}`;
      const previewTag = isVideo
        ? `<div class="theme-badge-animated">
             <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
             متحرك
           </div>
           <video class="theme-preview-img" muted loop playsinline preload="metadata" onmouseover="this.play()" onmouseout="this.pause()">
             <source src="${fileUrl}#t=1" type="video/mp4">
           </video>`
        : `<img class="theme-preview-img" src="${fileUrl}" alt="${t.name}" loading="lazy">`;

      card.innerHTML = `
        <div class="theme-preview-box">
          ${previewTag}
        </div>
        <div class="theme-info-box">
          <div class="theme-name">${t.name}</div>
          <div class="theme-category">${this.translateCategory(t.category)}</div>
        </div>
      `;

      card.addEventListener('click', () => {
        this.applyTheme(t);
      });

      this.gridEl.appendChild(card);
    });
  }

  translateCategory(cat) {
    const map = {
      scenic: 'مناظر خلابة',
      interior: 'مساحات داخلية',
      nature: 'طبيعة',
      urban: 'مدن وشوارع',
      animated: 'سِمة حية'
    };
    return map[cat] || cat;
  }

  applyTheme(theme) {
    this.currentThemeId = theme.id;
    localStorage.setItem('active_theme_id', theme.id);

    // Update active UI cards
    document.querySelectorAll('.theme-card').forEach((c) => {
      c.classList.toggle('active', c.dataset.id === theme.id);
    });

    const fileUrl = `themes/${encodeURIComponent(theme.filename)}`;
    this.updatePreview(theme, fileUrl);

    if (theme.type === 'video') {
      if (this.bgImage) this.bgImage.style.display = 'none';
      if (this.bgVideo) {
        this.bgVideo.style.display = 'block';
        this.bgVideo.src = fileUrl;
        this.bgVideo.play().catch(() => {});
      }
    } else {
      if (this.bgVideo) {
        this.bgVideo.pause();
        this.bgVideo.style.display = 'none';
      }
      if (this.bgImage) {
        this.bgImage.style.display = 'block';
        this.bgImage.src = fileUrl;
      }
    }

    // Cache theme for offline use
    if ('caches' in window) {
      caches.open('focus-themes-cache').then((cache) => {
        cache.add(fileUrl).catch(() => {});
      });
    }

    // Broadcast change
    if (window.focusWS) {
      window.focusWS.send('THEME_CHANGED', { themeId: theme.id, name: theme.name });
    }
  }

  updatePreview(theme, fileUrl) {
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
      vid.src = fileUrl;
      vid.play().catch(() => {});
    } else {
      if (vid) vid.remove();
      if (img) { img.style.display = 'block'; img.src = fileUrl; }
    }
  }

  applyThemeById(id) {
    const found = this.themes.find((t) => t.id === id);
    if (found) {
      this.applyTheme(found);
    }
  }

  applyCurrentTheme() {
    if (this.themes.length > 0) {
      const current = this.themes.find((t) => t.id === this.currentThemeId) || this.themes[0];
      this.applyTheme(current);
    }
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
