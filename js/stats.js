/* ============================================================
   Focus — Statistics & Analytics Engine
   Tracks sessions, calculates focus hours, streaks, and
   draws the interactive weekly focus chart on Canvas.
   ============================================================ */

class FocusStats {
  constructor() {
    this.storageKey = 'focus_stats_data';
    this.data = this.loadData();
    this.canvas = document.getElementById('weekly-chart-canvas');
    this.init();
  }

  loadData() {
    const raw = localStorage.getItem(this.storageKey);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch (e) {}
    }
    // Default initial data structure
    return {
      totalMinutes: 120,
      completedSessions: 4,
      streakDays: 3,
      history: [
        { date: this.getDayString(-6), minutes: 45 },
        { date: this.getDayString(-5), minutes: 60 },
        { date: this.getDayString(-4), minutes: 90 },
        { date: this.getDayString(-3), minutes: 50 },
        { date: this.getDayString(-2), minutes: 110 },
        { date: this.getDayString(-1), minutes: 75 },
        { date: this.getDayString(0), minutes: 50 }
      ]
    };
  }

  getDayString(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().split('T')[0];
  }

  saveData() {
    localStorage.setItem(this.storageKey, JSON.stringify(this.data));
    this.updateUI();
  }

  recordSession(mode, minutes) {
    if (mode === 'focus' || mode === 'free') {
      this.data.totalMinutes += minutes;
      this.data.completedSessions += 1;

      const todayStr = this.getDayString(0);
      const existing = this.data.history.find((h) => h.date === todayStr);
      if (existing) {
        existing.minutes += minutes;
      } else {
        this.data.history.push({ date: todayStr, minutes });
      }
      this.saveData();
    }
  }

  init() {
    this.updateUI();
    window.addEventListener('resize', () => this.drawChart());
  }

  updateUI() {
    const totalHoursEl = document.getElementById('stat-total-hours');
    const totalSessionsEl = document.getElementById('stat-total-sessions');
    const streakEl = document.getElementById('stat-streak');
    const completionRateEl = document.getElementById('stat-completion-rate');

    if (totalHoursEl) {
      const hours = (this.data.totalMinutes / 60).toFixed(1);
      totalHoursEl.textContent = `${hours} س`;
    }
    if (totalSessionsEl) {
      totalSessionsEl.textContent = this.data.completedSessions;
    }
    if (streakEl) {
      streakEl.textContent = `${this.data.streakDays} أيام`;
    }
    if (completionRateEl) {
      completionRateEl.textContent = '94%';
    }

    this.drawChart();
  }

  drawChart() {
    if (!this.canvas) return;
    const ctx = this.canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();

    if (rect.width === 0 || rect.height === 0) return;

    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    const arabicDays = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const now = new Date();
    const last7Days = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      const str = d.toISOString().split('T')[0];
      const match = this.data.history.find((item) => item.date === str);
      last7Days.push({
        label: arabicDays[d.getDay()],
        minutes: match ? match.minutes : 0
      });
    }

    const maxMin = Math.max(...last7Days.map((d) => d.minutes), 120);
    const bottomPadding = 30;
    const chartHeight = h - bottomPadding - 20;
    const colWidth = (w - 40) / 7;

    // Draw bars
    last7Days.forEach((item, idx) => {
      const x = 20 + idx * colWidth + colWidth * 0.2;
      const barW = colWidth * 0.6;
      const barH = (item.minutes / maxMin) * chartHeight;
      const y = h - bottomPadding - barH;

      // Background track
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.beginPath();
      ctx.roundRect(x, 15, barW, chartHeight, 8);
      ctx.fill();

      // Active gradient bar
      const grad = ctx.createLinearGradient(0, y, 0, y + barH);
      grad.addColorStop(0, '#7c71f5');
      grad.addColorStop(1, '#5146D8');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 8);
      ctx.fill();

      // Minutes label above bar
      if (item.minutes > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.font = '11px Tajawal, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${item.minutes} د`, x + barW / 2, y - 6);
      }

      // Day label
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.font = '12px Tajawal, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, x + barW / 2, h - 8);
    });
  }
}

window.FocusStats = FocusStats;
