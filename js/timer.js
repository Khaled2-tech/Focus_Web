/* ============================================================
   Focus — Timer Engine
   Pomodoro & Free Focus modes, shared by the Focus screen and
   the Ambient mini card, with phone synchronization.
   ============================================================ */

const PLAY_SVG = '<polygon points="6 3 20 12 6 21 6 3"/>';
const PAUSE_SVG = '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>';

class FocusTimer {
  constructor() {
    this.mode = 'focus'; // 'focus' | 'short_break' | 'long_break' | 'free'
    this.state = 'idle'; // 'idle' | 'running' | 'paused'
    this.totalSeconds = 25 * 60;
    this.remainingSeconds = 25 * 60;
    this.freeSeconds = 0;
    this.cycleCount = 0;
    this.intervalId = null;

    this.initControls();
    this.restoring = true;   // don't overwrite the saved timer while starting up
    this.loadSettings();
    this.restoring = false;
    this.restoreState();
    window.addEventListener('pagehide', () => this.saveState());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.saveState(); });
  }

  /* ---------- remember the timer across refresh / reopen ---------- */
  saveState() {
    try {
      localStorage.setItem('timer_state', JSON.stringify({
        mode: this.mode, state: this.state, cycleCount: this.cycleCount,
        remaining: this.remainingSeconds, total: this.totalSeconds, free: this.freeSeconds,
        savedAt: Date.now(), freeMode: this.isFreeMode
      }));
    } catch (e) {}
  }

  restoreState() {
    let st = null;
    try { st = JSON.parse(localStorage.getItem('timer_state') || 'null'); } catch (e) {}
    if (!st || st.freeMode !== this.isFreeMode) return;
    if (st.mode === 'free' && !this.isFreeMode) return;
    if (st.mode !== 'free' && this.isFreeMode) return;
    this.restoring = true;
    if (st.mode !== this.mode) this.setMode(st.mode);
    this.cycleCount = (st.cycleCount || 0) % (this.longAfter || 4);
    const passed = st.state === 'running' ? Math.floor((Date.now() - st.savedAt) / 1000) : 0;
    if (st.mode === 'free') {
      this.freeSeconds = (st.free || 0) + passed;
    } else {
      this.totalSeconds = st.total || this.totalSeconds;
      this.remainingSeconds = Math.max(0, (st.remaining || 0) - passed);
    }
    this.updateCycleDots();
    this.render();
    if (st.state === 'running') {
      if (st.mode !== 'free' && this.remainingSeconds === 0) { this.restoring = false; this.completeSession(false); return; }
      this.state = 'running';
      this.updatePlayPauseIcon(true);
      this.intervalId = setInterval(() => this.tick(), 1000);
    } else if (st.state === 'paused') {
      this.state = 'paused';
    }
    this.restoring = false;
    this.emitState();
  }

  /* ---------- settings ---------- */
  readDurations() {
    this.focusDuration = parseInt(localStorage.getItem('focus_duration') || '25', 10) || 25;
    this.shortBreakDuration = parseInt(localStorage.getItem('short_break_duration') || '5', 10) || 5;
    this.longBreakDuration = parseInt(localStorage.getItem('long_break_duration') || '15', 10) || 15;
    this.longAfter = Math.max(1, Math.min(12, parseInt(localStorage.getItem('long_after') || '4', 10) || 4));
    if (this.cycleCount >= this.longAfter) this.cycleCount = this.cycleCount % this.longAfter;
    this.buildCycleDots();
  }

  autoAdvance(fromMode) {
    const key = fromMode === 'focus' ? 'auto_short' : fromMode === 'short_break' ? 'auto_study' : fromMode === 'long_break' ? 'auto_long' : null;
    return !!key && localStorage.getItem(key) !== '0';
  }

  // Apply new lengths to the current period, keeping the time already spent (same as the phone)
  applyDurations(local) {
    this.readDurations();
    if (this.mode === 'free') { this.updateCycleDots(); return; }
    const mins = this.mode === 'focus' ? this.focusDuration : this.mode === 'short_break' ? this.shortBreakDuration : this.longBreakDuration;
    const elapsed = Math.max(0, this.totalSeconds - this.remainingSeconds);
    this.totalSeconds = mins * 60;
    this.remainingSeconds = Math.max(local && this.state === 'running' ? 1 : 0, this.totalSeconds - elapsed);
    if (this.state === 'idle' && elapsed === 0) this.remainingSeconds = this.totalSeconds;
    this.updateCycleDots();
    this.render();
    this.saveState();
  }

  buildCycleDots() {
    const wrap = document.getElementById('cycle-dots');
    if (!wrap || wrap.children.length === this.longAfter) return;
    wrap.innerHTML = '<span class="cycle-dot"></span>'.repeat(this.longAfter);
  }

  loadSettings() {
    this.readDurations();
    this.isFreeMode = localStorage.getItem('focus_mode') === 'free';
    document.body.classList.toggle('free-mode', this.isFreeMode);
    this.setMode(this.isFreeMode ? 'free' : 'focus');
  }

  initControls() {
    document.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = btn.dataset.action;
        if (a === 'toggle') this.togglePlayPause();
        else if (a === 'reset') this.openResetDialog();
        else if (a === 'skip') this.skip();
        else if (a === 'add5') this.addTime(5 * 60);
      });
    });
    document.querySelectorAll('.session-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        if (this.isFreeMode) return;
        this.setMode(tab.dataset.mode);
        if (window.focusWS) window.focusWS.send('SET_PHASE', { phase: this.phonePhase(tab.dataset.mode) });
      });
    });
  }

  setMode(mode) {
    this.mode = mode;
    this.state = 'idle';
    clearInterval(this.intervalId);
    this.intervalId = null;

    if (mode === 'focus') this.totalSeconds = this.focusDuration * 60;
    else if (mode === 'short_break') this.totalSeconds = this.shortBreakDuration * 60;
    else if (mode === 'long_break') this.totalSeconds = this.longBreakDuration * 60;
    if (mode === 'free') { this.freeSeconds = 0; this.totalSeconds = 0; }
    else this.remainingSeconds = this.totalSeconds;

    this.updatePlayPauseIcon(false);
    this.updateLabels();
    this.updateCycleDots();
    this.render();
    this.emitState();
  }

  modeLabel() {
    return {
      focus: 'تركيز',
      short_break: 'استراحة قصيرة',
      long_break: 'استراحة طويلة',
      free: 'تركيز حر'
    }[this.mode] || 'تركيز';
  }

  updateLabels() {
    document.querySelectorAll('.session-tab').forEach((t) => t.classList.toggle('active', t.dataset.mode === this.mode));
    document.querySelectorAll('[data-timer-label]').forEach((el) => { el.textContent = this.modeLabel(); });
  }

  /* ---------- phone link ---------- */
  // While the phone is connected it runs the session (notification, alert, history); the page mirrors it.
  linked() { return !!(window.focusWS && window.focusWS.isConnected); }
  /** The phone is counting and its state arrived less than 2.5 s ago: show the phone's numbers only. */
  phoneDriving() { return this.linked() && Date.now() - (this.lastRemoteAt || 0) < 2500; }

  /** With the phone connected the page does not count by itself; it only counts if the phone goes quiet. */
  followPhone() {
    if (this.intervalId) { clearInterval(this.intervalId); this.intervalId = null; }
    clearTimeout(this.remoteWatchdog);
    this.remoteWatchdog = setTimeout(() => {
      if (this.state === 'running' && !this.intervalId) this.intervalId = setInterval(() => this.tick(), 1000);
    }, 2500);
  }
  phonePhase(mode) { return mode === 'short_break' ? 'short_break' : mode === 'long_break' ? 'long_break' : 'study'; }

  /* ---------- controls ---------- */
  togglePlayPause() { this.state === 'running' ? this.pause() : this.start(); }

  start() {
    if (this.state === 'running') return;
    this.state = 'running';
    this.updatePlayPauseIcon(true);
    if (window.focusWS) window.focusWS.send('ACTION_START', {
      mode: this.mode,
      phase: this.mode === 'free' ? 'free' : this.phonePhase(this.mode),
      timerMode: this.mode === 'free' ? 'free' : 'pomodoro'
    });
    if (this.linked()) { this.lastRemoteAt = Date.now(); this.followPhone(); }
    else this.intervalId = setInterval(() => this.tick(), 1000);
    this.emitState();
  }

  pause() {
    if (this.state !== 'running') return;
    this.state = 'paused';
    clearInterval(this.intervalId);
    this.intervalId = null;
    this.updatePlayPauseIcon(false);
    if (window.focusWS) window.focusWS.send('ACTION_PAUSE', { mode: this.mode });
    this.emitState();
  }

  /** "إعادة ضبط المؤقت؟" — two choices: this session only, or the whole cycle. Same dialog in free focus. */
  openResetDialog() {
    const d = document.getElementById('reset-dialog');
    if (!d) { this.reset('cycle'); return; }
    if (!d.dataset.wired) {
      d.dataset.wired = '1';
      const close = () => { d.classList.remove('show'); setTimeout(() => { d.hidden = true; }, 250); };
      d.querySelector('#reset-close').addEventListener('click', close);
      d.addEventListener('click', (e) => { if (e.target === d) close(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !d.hidden) close(); });
      d.querySelectorAll('[data-reset-scope]').forEach((btn) => btn.addEventListener('click', () => {
        this.reset(btn.dataset.resetScope);
        close();
      }));
    }
    d.hidden = false;
    requestAnimationFrame(() => d.classList.add('show'));
  }

  /**
   * scope 'session': the current session goes back to its start.
   * scope 'cycle': back to the first study session and the dots cleared.
   * Time already spent is kept in the log; nothing starts until the user presses start.
   */
  reset(scope = 'cycle') {
    const whole = scope !== 'session';
    clearInterval(this.intervalId);
    this.intervalId = null;
    this.state = 'idle';
    if (this.mode === 'free') {
      if (this.freeSeconds >= 60 && window.focusStats) window.focusStats.recordSession('free', this.freeSeconds);
      this.freeSeconds = 0;
    } else {
      const spent = Math.max(0, this.totalSeconds - this.remainingSeconds);
      if (spent >= 60 && window.focusStats) window.focusStats.recordSession(this.mode, spent, true);
    }
    if (whole) this.cycleCount = 0;
    if (this.mode !== 'free') {
      if (whole && this.mode !== 'focus') {
        this.setMode('focus');
      } else {
        const mins = this.mode === 'focus' ? this.focusDuration : (this.mode === 'short_break' ? this.shortBreakDuration : this.longBreakDuration);
        this.totalSeconds = mins * 60;
        this.remainingSeconds = this.totalSeconds;
      }
    }
    this.updateCycleDots();
    this.updatePlayPauseIcon(false);
    this.render();
    this.saveState();
    if (window.focusWS) window.focusWS.send('ACTION_RESET', { mode: this.mode, scope: whole ? 'cycle' : 'session' });
    this.emitState();
  }

  skip() {
    // With the phone connected, the phone moves to the next session and sends it back
    if (this.linked()) { if (this.mode !== 'free') window.focusWS.send('ACTION_SKIP', {}); return; }
    this.completeSession(true);
  }

  addTime(seconds) {
    if (this.mode === 'free') return;
    this.remainingSeconds += seconds;
    this.totalSeconds += seconds;
    this.render();
    this.saveState();
    if (window.focusWS) window.focusWS.send('ACTION_ADD_TIME', { seconds });
  }

  tick() {
    if (this.phoneDriving()) { this.followPhone(); return; }
    if ((this.freeSeconds + this.remainingSeconds) % 5 === 0) this.saveState();
    if (this.mode === 'free') {
      this.freeSeconds++;
      this.render();
    } else if (this.remainingSeconds > 0) {
      this.remainingSeconds--;
      this.render();
      // When the phone runs the session it ends it (alert + next session) and sends the new state
      if (this.remainingSeconds === 0 && !this.linked()) this.completeSession(false);
    } else if (!this.linked()) {
      this.completeSession(false);
    }
  }

  completeSession(isSkip = false) {
    clearInterval(this.intervalId);
    this.intervalId = null;
    this.state = 'idle';
    this.updatePlayPauseIcon(false);

    if (!isSkip) {
      // Silence the ambient sounds first, then play the alert right after
      window.dispatchEvent(new CustomEvent('focus:session-ending', { detail: { mode: this.mode } }));
      setTimeout(() => this.playChime(), 180);
      const secs = this.mode === 'free' ? this.freeSeconds : this.totalSeconds;
      if (window.focusStats) window.focusStats.recordSession(this.mode, secs);
      else this._pendingRecord = { mode: this.mode, secs };   // stats not started yet (page restore)
    }

    const finished = this.mode;
    if (this.mode === 'focus' && isSkip) {
      // Skipping only moves to the break: the completed-session dots stay as they are
      this.setMode('short_break');
    } else if (this.mode === 'focus') {
      this.cycleCount = (this.cycleCount + 1) % (this.longAfter || 4);
      this.setMode(this.cycleCount === 0 ? 'long_break' : 'short_break');
    } else if (this.mode === 'short_break' || this.mode === 'long_break') {
      this.setMode('focus');
    } else {
      this.setMode('free');
    }

    if (window.focusWS) window.focusWS.send('SESSION_COMPLETE', { mode: finished });
    // Auto-advance (same switches as the phone). When the phone runs the timer it advances by itself.
    const phoneOwns = window.FocusStats && window.FocusStats.phoneOwnsTimer();
    if (!isSkip && !phoneOwns && finished !== 'free' && this.autoAdvance(finished)) setTimeout(() => this.start(), 400);
  }

  updateCycleDots() {
    document.querySelectorAll('.cycle-dot').forEach((dot, i) => {
      dot.classList.toggle('completed', i < this.cycleCount);
      dot.classList.toggle('current', i === this.cycleCount && this.mode === 'focus');
    });
  }

  /* ---------- rendering ---------- */
  format() {
    if (this.mode === 'free') {
      const h = Math.floor(this.freeSeconds / 3600);
      const m = Math.floor((this.freeSeconds % 3600) / 60);
      const s = this.freeSeconds % 60;
      return h > 0
        ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
        : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    const m = Math.floor(this.remainingSeconds / 60);
    const s = this.remainingSeconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  render() {
    const text = this.format();
    document.querySelectorAll('[data-timer-digits]').forEach((el) => { el.textContent = text; });
    // Tab title like Flocus: ⚡ for study / free focus, ☕️ short break, 🛏️ long break
    this.updateTabTitle();
  }

  // Icon only while a session is actually running; paused/idle shows plain "Focus"
  updateTabTitle() {
    const tabIcon = { focus: '⚡', free: '⚡', short_break: '☕️', long_break: '🛏️' }[this.mode] || '⚡';
    const t = this.state === 'running' ? `${tabIcon} Focus` : 'Focus';
    if (document.title !== t) document.title = t;
  }

  updatePlayPauseIcon(isPlaying) {
    document.querySelectorAll('[data-play-icon]').forEach((svg) => {
      svg.innerHTML = isPlaying ? PAUSE_SVG : PLAY_SVG;
      svg.setAttribute('fill', isPlaying ? 'currentColor' : 'none');
    });
  }

  emitState() {
    if (!this.restoring) this.saveState();
    this.updateTabTitle();
    window.dispatchEvent(new CustomEvent('focus:timer', { detail: { mode: this.mode, state: this.state } }));
  }

  /* ---------- alert sound ---------- */
  // Alert sounds come from the app's res/raw folder (same files), Flocus names & emoji
  static alertId(id) {
    const ok = ['sparkle', 'train_arrival', 'commuter_jingle', 'game_show', 'chime', 'piano', 'success', 'none'];
    return ok.includes(id) ? id : 'sparkle';   // Flocus default is Sparkle
  }

  alertAudio(id) {
    if (!this._alertAudio) this._alertAudio = {};
    if (!this._alertAudio[id]) {
      const a = new Audio('sounds/' + id + '.mp3');
      a.preload = 'auto';
      this._alertAudio[id] = a;
    }
    return this._alertAudio[id];
  }

  // Load the chosen alert early so it plays instantly (and gets cached for offline use)
  preloadChime() {
    const id = FocusTimer.alertId(localStorage.getItem('alert_sound'));
    if (id !== 'none') { try { this.alertAudio(id).load(); } catch (e) {} }
  }

  playChime(force) {
    const id = FocusTimer.alertId(force || localStorage.getItem('alert_sound'));
    if (id === 'none') return;
    const vol = parseInt(localStorage.getItem('alert_volume') || '75', 10) / 100;
    try {
      Object.values(this._alertAudio || {}).forEach((x) => { x.pause(); });
      const a = this.alertAudio(id);
      a.volume = Math.max(0, Math.min(1, vol));
      a.currentTime = 0;
      const pr = a.play();
      if (pr && pr.catch) pr.catch((e) => console.warn('Alert sound blocked:', e));
    } catch (e) {
      console.warn('Alert sound error:', e);
    }
  }

  /* ---------- phone sync ---------- */
  syncFromRemote(data) {
    const prevMode = this.mode, prevState = this.state;
    if (data.settings && window.FocusSettings) window.FocusSettings.fromPhone(data.settings);
    // The phone sends mode "pomodoro"/"free" and phase "study"/"short_break"/"long_break"
    if (data.mode === 'pomodoro' || data.mode === 'free') {
      // Follow the phone's Pomodoro / Free focus choice
      const phoneFree = data.mode === 'free';
      if (phoneFree !== this.isFreeMode) {
        localStorage.setItem('focus_mode', phoneFree ? 'free' : 'pomodoro');
        this.isFreeMode = phoneFree;
        document.body.classList.toggle('free-mode', phoneFree);
        if (window.syncModeSwitches) window.syncModeSwitches();
      }
      data = Object.assign({}, data);
      if (data.mode === 'free') { data.elapsedSeconds = data.remainingSeconds; delete data.remainingSeconds; }
      else data.mode = data.phase === 'short_break' ? 'short_break' : data.phase === 'long_break' ? 'long_break' : 'focus';
    }
    if (data.mode && data.mode !== this.mode) {
      // The running session just reached its end on the phone: play the alert here too
      const ended = this.state === 'running' && this.mode !== 'free' && this.remainingSeconds <= 3;
      const finished = this.mode;
      this.setMode(data.mode);
      if (ended) {
        window.dispatchEvent(new CustomEvent('focus:session-ending', { detail: { mode: finished } }));
        setTimeout(() => this.playChime(), 180);
      }
    }
    if (typeof data.completed === 'number') {
      this.cycleCount = data.completed % (this.longAfter || 4);
      this.updateCycleDots();
    }
    if (typeof data.remainingSeconds === 'number') this.remainingSeconds = data.remainingSeconds;
    if (typeof data.totalSeconds === 'number') this.totalSeconds = data.totalSeconds;
    if (typeof data.elapsedSeconds === 'number' && this.mode === 'free') this.freeSeconds = data.elapsedSeconds;
    this.lastRemoteAt = Date.now();
    if (data.state) {
      const changed = data.state !== this.state;
      this.state = data.state;
      this.updatePlayPauseIcon(this.state === 'running');
      if (this.state === 'running') {
        // The phone is the clock: its time is shown second by second, no local counting
        this.followPhone();
      } else {
        clearTimeout(this.remoteWatchdog);
        if (this.intervalId) { clearInterval(this.intervalId); this.intervalId = null; }
      }
      if (changed) this.emitState();
    }
    if (this.mode !== prevMode && this.state === prevState) this.emitState();
    this.render();
  }
}

window.FocusTimer = FocusTimer;
