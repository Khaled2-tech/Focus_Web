/* ============================================================
   Focus — الخط الزمني (Timeline from a start date to an end date)
   • the user picks a name, a start and an end date
   • view the line in days, months or years
   • a glowing marker shows where "now" sits on the whole line
   Saved in localStorage so it survives refresh / closing.
   ============================================================ */

class FocusRoadmap {
  constructor() {
    this.key = 'focus_roadmap';
    this.data = this.load();
    this.$ = (id) => document.getElementById(id);
    this.months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    this.bind();
    this.render();
    setInterval(() => this.render(), 60000);
    window.addEventListener('resize', () => this.render());
  }

  load() {
    try {
      const d = JSON.parse(localStorage.getItem(this.key));
      if (d && d.start && d.end) return d;
    } catch (e) {}
    const y = new Date().getFullYear();
    return { name: 'العام الدراسي', start: `${y}-01-01`, end: `${y}-12-31`, unit: 'months' };
  }

  save() { localStorage.setItem(this.key, JSON.stringify(this.data)); }

  parse(str) { const [y, m, d] = str.split('-').map(Number); return new Date(y, m - 1, d); }

  bind() {
    const name = this.$('rm-input-name'), start = this.$('rm-input-start'), end = this.$('rm-input-end');
    if (!name) return;
    name.value = this.data.name || '';
    start.value = this.data.start;
    end.value = this.data.end;
    name.addEventListener('input', () => { this.data.name = name.value.trim(); this.save(); this.render(); });
    const onDate = () => {
      if (!start.value || !end.value) return;
      if (this.parse(end.value) <= this.parse(start.value)) { end.setCustomValidity('x'); end.classList.add('rm-bad'); return; }
      end.classList.remove('rm-bad');
      this.data.start = start.value; this.data.end = end.value; this.save(); this.render();
    };
    start.addEventListener('change', onDate);
    end.addEventListener('change', onDate);
    document.querySelectorAll('#rm-unit button').forEach((b) => b.addEventListener('click', () => {
      this.data.unit = b.dataset.unit; this.save(); this.render();
    }));
  }

  // fractional months between two dates
  monthsBetween(a, b) {
    let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
    let anchor = new Date(a.getFullYear(), a.getMonth() + m, a.getDate());
    if (anchor > b) { m -= 1; anchor = new Date(a.getFullYear(), a.getMonth() + m, a.getDate()); }
    const next = new Date(a.getFullYear(), a.getMonth() + m + 1, a.getDate());
    return m + (b - anchor) / (next - anchor);
  }

  fmtNum(n) {
    return (Math.round(n * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 });
  }

  amount(a, b, unit) {
    if (b <= a) return unit === 'days' ? '0 يوم' : unit === 'months' ? '0 شهر' : '0 سنة';
    if (unit === 'days') {
      const d = Math.round((b - a) / 86400000);
      return `${d} ${d === 1 ? 'يوم' : (d === 2 ? 'يومين' : (d >= 3 && d <= 10 ? 'أيام' : 'يوم'))}`;
    }
    const m = this.monthsBetween(a, b);
    if (unit === 'months') return `${this.fmtNum(m)} شهر`;
    return `${this.fmtNum(m / 12)} سنة`;
  }

  fmtDate(d) { return `${d.getDate()} ${this.months[d.getMonth()]} ${d.getFullYear()}`; }

  ticks(start, end, unit, maxTicks = 12) {
    const out = [];
    const span = end - start;
    if (unit === 'days') {
      const days = Math.round(span / 86400000);
      const step = Math.max(1, Math.ceil(days / maxTicks));
      for (let i = 0; i <= days; i += step) {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        out.push({ t: d, label: `${d.getDate()} ${this.months[d.getMonth()].slice(0, 3)}` });
      }
    } else if (unit === 'months') {
      const total = Math.ceil(this.monthsBetween(start, end));
      const step = Math.max(1, Math.ceil(total / maxTicks));
      for (let i = 1; i <= total; i++) {
        const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
        if (d >= end) break;
        if (i % step === 0) out.push({ t: d, label: d.getMonth() === 0 ? String(d.getFullYear()) : this.months[d.getMonth()] });
      }
    } else {
      const ys = end.getFullYear() - start.getFullYear();
      const step = Math.max(1, Math.ceil(ys / maxTicks));
      for (let y = start.getFullYear() + 1; y <= end.getFullYear(); y += step) {
        const d = new Date(y, 0, 1);
        if (d > start && d < end) out.push({ t: d, label: String(y) });
      }
      if (!out.length) { // short range in years view: show half points
        const mid = new Date(start.getTime() + span / 2);
        out.push({ t: mid, label: this.months[mid.getMonth()] });
      }
    }
    return out.map((k) => ({ ...k, p: (k.t - start) / span })).filter((k) => k.p > 0.02 && k.p < 0.98);
  }

  render() {
    const fill = this.$('rm-fill');
    if (!fill) return;
    const start = this.parse(this.data.start);
    const end = this.parse(this.data.end);
    end.setHours(23, 59, 59, 999); // the end day counts in full
    const now = new Date();
    const unit = this.data.unit || 'months';
    const span = end - start;
    const p = Math.min(1, Math.max(0, (now - start) / span));
    const pct = p * 100;

    document.querySelectorAll('#rm-unit button').forEach((b) => b.classList.toggle('active', b.dataset.unit === unit));
    this.$('rm-name').textContent = this.data.name || 'الخط الزمني';
    this.$('rm-percent').textContent = `${(Math.floor(pct * 10) / 10)}%`;
    fill.style.width = `${pct}%`;
    const nowEl = this.$('rm-now');
    nowEl.style.right = `${pct}%`;
    nowEl.classList.toggle('edge-start', pct < 8);
    nowEl.classList.toggle('edge-end', pct > 92);

    let status, label;
    if (now < start) { status = `يبدأ بعد ${this.amount(now, start, unit)}`; label = 'لم يبدأ بعد'; }
    else if (now > end) { status = 'انتهى الخط الزمني 🎉'; label = 'انتهى'; }
    else { status = `اليوم ${this.fmtDate(now)}`; label = 'أنت هنا'; }
    this.$('rm-status').textContent = status;
    this.$('rm-now-label').textContent = label;

    this.$('rm-start-label').textContent = this.fmtDate(start);
    this.$('rm-end-label').textContent = this.fmtDate(this.parse(this.data.end));
    this.$('rm-elapsed').textContent = this.amount(start, now < start ? start : (now > end ? end : now), unit);
    this.$('rm-remaining').textContent = this.amount(now < start ? start : (now > end ? end : now), end, unit);
    this.$('rm-total').textContent = this.amount(start, end, unit);

    const ticksEl = this.$('rm-ticks');
    ticksEl.innerHTML = '';
    const w = ticksEl.getBoundingClientRect().width || 600;
    this.ticks(start, end, unit, Math.max(3, Math.min(12, Math.floor(w / 62)))).forEach((k) => {
      const t = document.createElement('div');
      t.className = 'rm-tick' + (k.t <= now ? ' past' : '');
      t.style.right = `${k.p * 100}%`;
      t.innerHTML = `<span></span><em>${k.label}</em>`;
      ticksEl.appendChild(t);
    });
  }
}

document.addEventListener('DOMContentLoaded', () => { window.focusRoadmap = new FocusRoadmap(); });
