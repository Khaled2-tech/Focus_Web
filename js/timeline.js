/* ============================================================
   Focus — Timeline Manager
   Maintains chronological logs of completed focus sessions
   and breaks with time stamps and visual tags.
   ============================================================ */

class FocusTimeline {
  constructor() {
    this.storageKey = 'focus_timeline_entries';
    this.entries = this.loadEntries();
    this.listEl = document.getElementById('timeline-list');
    this.init();
  }

  loadEntries() {
    const raw = localStorage.getItem(this.storageKey);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch (e) {}
    }
    // Default demo timeline entries
    const now = Date.now();
    return [
      { id: 1, mode: 'focus', title: 'جلسة مذاكرة مكتملة', duration: 25, timestamp: now - 3600000 * 2.5 },
      { id: 2, mode: 'short_break', title: 'استراحة قصيرة', duration: 5, timestamp: now - 3600000 * 2.0 },
      { id: 3, mode: 'focus', title: 'جلسة مذاكرة مكتملة', duration: 25, timestamp: now - 3600000 * 1.5 },
      { id: 4, mode: 'free', title: 'تركيز حر عميق', duration: 40, timestamp: now - 3600000 * 0.5 }
    ];
  }

  saveEntries() {
    localStorage.setItem(this.storageKey, JSON.stringify(this.entries));
    this.render();
  }

  addEntry(mode, duration) {
    const title = mode === 'focus' ? 'جلسة مذاكرة مكتملة' : (mode === 'free' ? 'جلسة تركيز حر' : 'استراحة');
    const entry = {
      id: Date.now(),
      mode,
      title,
      duration,
      timestamp: Date.now()
    };
    this.entries.unshift(entry);
    if (this.entries.length > 50) this.entries.pop();
    this.saveEntries();
  }

  init() {
    this.render();
  }

  render() {
    if (!this.listEl) return;
    this.listEl.innerHTML = '';

    if (this.entries.length === 0) {
      this.listEl.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 40px;">لا توجد جلسات مسجلة بعد</div>';
      return;
    }

    this.entries.forEach((item) => {
      const card = document.createElement('div');
      card.className = (item.mode === 'focus' || item.mode === 'free') ? 'timeline-card' : 'timeline-card break';

      const dateObj = new Date(item.timestamp);
      const timeStr = dateObj.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
      const dateStr = dateObj.toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });

      let iconSvg = '';
      if (item.mode === 'focus' || item.mode === 'free') {
        iconSvg = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`;
      } else {
        iconSvg = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path><line x1="6" y1="1" x2="6" y2="4"></line><line x1="10" y1="1" x2="10" y2="4"></line><line x1="14" y1="1" x2="14" y2="4"></line></svg>`;
      }

      card.innerHTML = `
        <div class="timeline-right">
          <div class="timeline-icon-box">${iconSvg}</div>
          <div class="timeline-info">
            <h4>${item.title}</h4>
            <span>${dateStr} • ${timeStr}</span>
          </div>
        </div>
        <div class="timeline-duration">${item.duration} دقيقة</div>
      `;

      this.listEl.appendChild(card);
    });
  }
}

window.FocusTimeline = FocusTimeline;
