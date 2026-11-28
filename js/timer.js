/* ============================================================
   Focus — Timer Engine
   Handles Pomodoro & Free Focus modes, SVG circular progress,
   and bidirectional synchronization.
   ============================================================ */

class FocusTimer {
  constructor() {
    this.mode = 'focus'; // 'focus', 'short_break', 'long_break', 'free'
    this.state = 'idle'; // 'idle', 'running', 'paused'
    this.totalSeconds = 25 * 60;
    this.remainingSeconds = 25 * 60;
    this.freeSeconds = 0;
    this.cycleCount = 0; // 0 to 4
    this.intervalId = null;

    // Elements
    this.digitsEl = document.getElementById('timer-digits');
    this.modeLabelEl = document.getElementById('timer-mode-label');
    this.progressCircle = document.getElementById('timer-progress-circle');
    this.sessionBadgeText = document.getElementById('session-badge-text');
    this.sessionBadgeDot = document.getElementById('session-badge-dot');
    this.playPauseIcon = document.getElementById('play-pause-icon');
    this.cycleDots = document.querySelectorAll('.cycle-dot');

    this.circumference = 2 * Math.PI * 120; // r = 120
    if (this.progressCircle) {
      this.progressCircle.style.strokeDasharray = `${this.circumference} ${this.circumference}`;
      this.progressCircle.style.strokeDashoffset = '0';
    }

    this.initControls();
    this.loadSettings();
    this.render();
  }

  loadSettings() {
    this.focusDuration = parseInt(localStorage.getItem('focus_duration') || '25', 10);
    this.shortBreakDuration = parseInt(localStorage.getItem('short_break_duration') || '5', 10);
    this.longBreakDuration = parseInt(localStorage.getItem('long_break_duration') || '15', 10);
    this.isFreeMode = localStorage.getItem('focus_mode') === 'free';

    if (this.isFreeMode) {
      this.setMode('free');
    } else {
      this.setMode('focus');
    }
  }

  initControls() {
    const playPauseBtn = document.getElementById('btn-play-pause');
    const resetBtn = document.getElementById('btn-reset');
    const skipBtn = document.getElementById('btn-skip');
    const add5Btn = document.getElementById('btn-add-5');

    if (playPauseBtn) playPauseBtn.addEventListener('click', () => this.togglePlayPause());
    if (resetBtn) resetBtn.addEventListener('click', () => this.reset());
    if (skipBtn) skipBtn.addEventListener('click', () => this.skip());
    if (add5Btn) add5Btn.addEventListener('click', () => this.addTime(5 * 60));
  }

  setMode(mode) {
    this.mode = mode;
    this.state = 'idle';
    clearInterval(this.intervalId);

    if (mode === 'focus') {
      this.totalSeconds = this.focusDuration * 60;
      this.remainingSeconds = this.totalSeconds;
    } else if (mode === 'short_break') {
      this.totalSeconds = this.shortBreakDuration * 60;
      this.remainingSeconds = this.totalSeconds;
    } else if (mode === 'long_break') {
      this.totalSeconds = this.longBreakDuration * 60;
      this.remainingSeconds = this.totalSeconds;
    } else if (mode === 'free') {
      this.freeSeconds = 0;
      this.totalSeconds = 0;
    }

    this.updateColors();
    this.render();
  }

  updateColors() {
    let color = 'var(--primary)';
    let label = 'جلسة مذاكرة';

    if (this.mode === 'short_break') {
      color = 'var(--color-short-break)';
      label = 'استراحة قصيرة';
    } else if (this.mode === 'long_break') {
      color = 'var(--color-long-break)';
      label = 'استراحة طويلة';
    } else if (this.mode === 'free') {
      color = 'var(--color-free)';
      label = 'وضع التركيز الحر';
    }

    if (this.progressCircle) this.progressCircle.style.stroke = color;
    if (this.modeLabelEl) this.modeLabelEl.textContent = label;
    if (this.sessionBadgeText) this.sessionBadgeText.textContent = label;
    if (this.sessionBadgeDot) this.sessionBadgeDot.style.backgroundColor = color;
  }

  togglePlayPause() {
    if (this.state === 'running') {
      this.pause();
    } else {
      this.start();
    }
  }

  start() {
    if (this.state === 'running') return;
    this.state = 'running';
    this.updatePlayPauseIcon(true);

    if (window.focusWS) {
      window.focusWS.send('ACTION_START', { mode: this.mode });
    }

    this.intervalId = setInterval(() => {
      this.tick();
    }, 1000);
  }

  pause() {
    if (this.state !== 'running') return;
    this.state = 'paused';
    clearInterval(this.intervalId);
    this.updatePlayPauseIcon(false);

    if (window.focusWS) {
      window.focusWS.send('ACTION_PAUSE', { mode: this.mode });
    }
  }

  reset() {
    clearInterval(this.intervalId);
    this.state = 'idle';
    if (this.mode === 'free') {
      this.freeSeconds = 0;
    } else {
      this.remainingSeconds = this.totalSeconds;
    }
    this.updatePlayPauseIcon(false);
    this.render();

    if (window.focusWS) {
      window.focusWS.send('ACTION_RESET', { mode: this.mode });
    }
  }

  skip() {
    this.completeSession(true);
  }

  addTime(seconds) {
    if (this.mode !== 'free') {
      this.remainingSeconds += seconds;
      this.totalSeconds += seconds;
      this.render();
      if (window.focusWS) {
        window.focusWS.send('ACTION_ADD_TIME', { seconds });
      }
    }
  }

  tick() {
    if (this.mode === 'free') {
      this.freeSeconds++;
      this.render();
    } else {
      if (this.remainingSeconds > 0) {
        this.remainingSeconds--;
        this.render();
      } else {
        this.completeSession(false);
      }
    }
  }

  completeSession(isSkip = false) {
    clearInterval(this.intervalId);
    this.state = 'idle';
    this.updatePlayPauseIcon(false);

    if (!isSkip) {
      this.playChime();
      if (window.focusStats) {
        const durationMin = this.mode === 'free' ? Math.round(this.freeSeconds / 60) : Math.round(this.totalSeconds / 60);
        window.focusStats.recordSession(this.mode, durationMin);
      }
      if (window.focusTimeline) {
        const durationMin = this.mode === 'free' ? Math.round(this.freeSeconds / 60) : Math.round(this.totalSeconds / 60);
        window.focusTimeline.addEntry(this.mode, durationMin);
      }
    }

    if (this.mode === 'focus') {
      this.cycleCount = (this.cycleCount + 1) % 4;
      this.updateCycleDots();
      if (this.cycleCount === 0) {
        this.setMode('long_break');
      } else {
        this.setMode('short_break');
      }
    } else if (this.mode === 'short_break' || this.mode === 'long_break') {
      this.setMode('focus');
    }

    if (window.focusWS) {
      window.focusWS.send('SESSION_COMPLETE', { mode: this.mode });
    }
  }

  updateCycleDots() {
    this.cycleDots.forEach((dot, index) => {
      if (index < this.cycleCount) {
        dot.classList.add('completed');
      } else {
        dot.classList.remove('completed');
      }
    });
  }

  render() {
    if (this.mode === 'free') {
      const hrs = Math.floor(this.freeSeconds / 3600);
      const mins = Math.floor((this.freeSeconds % 3600) / 60);
      const secs = this.freeSeconds % 60;
      if (hrs > 0) {
        this.digitsEl.textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      } else {
        this.digitsEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      }
      if (this.progressCircle) {
        this.progressCircle.style.strokeDashoffset = '0';
      }
    } else {
      const mins = Math.floor(this.remainingSeconds / 60);
      const secs = this.remainingSeconds % 60;
      this.digitsEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

      if (this.progressCircle && this.totalSeconds > 0) {
        const fraction = this.remainingSeconds / this.totalSeconds;
        const offset = this.circumference * (1 - fraction);
        this.progressCircle.style.strokeDashoffset = offset;
      }
    }
  }

  updatePlayPauseIcon(isPlaying) {
    if (!this.playPauseIcon) return;
    if (isPlaying) {
      this.playPauseIcon.innerHTML = `
        <rect x="6" y="4" width="4" height="16" fill="white"></rect>
        <rect x="14" y="4" width="4" height="16" fill="white"></rect>
      `;
    } else {
      this.playPauseIcon.innerHTML = `
        <polygon points="5 3 19 12 5 21 5 3" fill="white"></polygon>
      `;
    }
  }

  // Pure Web Audio API synthesized notification bell
  playChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 chord
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);
        gain.gain.setValueAtTime(0.18, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.08 + 1.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 1.3);
      });
    } catch (e) {
      console.warn('Audio chime error:', e);
    }
  }

  // Update from external WebSocket message (from Android phone)
  syncFromRemote(data) {
    if (data.mode && data.mode !== this.mode) {
      this.setMode(data.mode);
    }
    if (typeof data.remainingSeconds === 'number') {
      this.remainingSeconds = data.remainingSeconds;
    }
    if (typeof data.totalSeconds === 'number') {
      this.totalSeconds = data.totalSeconds;
    }
    if (data.state) {
      this.state = data.state;
      this.updatePlayPauseIcon(this.state === 'running');
      if (this.state === 'running' && !this.intervalId) {
        this.intervalId = setInterval(() => this.tick(), 1000);
      } else if (this.state !== 'running' && this.intervalId) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }
    }
    this.render();
  }
}

window.FocusTimer = FocusTimer;
