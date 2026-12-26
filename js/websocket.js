/* ============================================================
   Focus — WebSocket Client
   Provides real-time bidirectional communication between
   the tablet web companion and the Android phone TimerService.
   ============================================================ */

class FocusWebSocket {
  constructor() {
    this.ws = null;
    const loc = window.location || {};
    // When served by the phone (http://Focus.Local:8080) connect back to the same host;
    // otherwise (preview link / local file) fall back to the phone's local address.
    const servedByPhone = loc.protocol === 'http:' && loc.port === '8080';
    const defaultUrl = servedByPhone ? `ws://${loc.hostname}:8080/ws` : 'ws://Focus.Local:8080/ws';
    this.url = localStorage.getItem('ws_server_url') || defaultUrl;
    // HTTPS pages (e.g. the GitHub Pages preview) are not allowed to open ws:// connections.
    this.standalone = loc.protocol === 'https:';
    this.reconnectTimer = null;
    this.isConnected = false;
    this.clockOffset = 0;      // phone clock - tablet clock (ms)
    this.lastSeen = 0;         // last message from the phone
    this.heartbeat = null;
    this.retryDelay = 1000;

    // Elements
    this.statusDot = document.getElementById('sidebar-status-dot');
    this.statusText = document.getElementById('sidebar-status-text');
    this.headerConnText = document.getElementById('header-conn-text');
    this.phoneDot = document.getElementById('settings-phone-dot');
    this.phoneText = document.getElementById('settings-phone-text');

    this.connect();
    // Coming back to the tab / Wi-Fi back: reconnect at once instead of waiting
    const wake = () => {
      if (this.standalone) return;
      if (!this.ws || this.ws.readyState > WebSocket.OPEN) { this.retryDelay = 1000; this.connect(); }
      else if (this.ws.readyState === WebSocket.OPEN) this.send('REQUEST_SYNC', {});
    };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
    window.addEventListener('online', wake);
  }

  connect(newUrl = null) {
    if (newUrl) {
      this.url = newUrl;
      localStorage.setItem('ws_server_url', newUrl);
    }

    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.onopen = old.onmessage = old.onclose = old.onerror = null;   // an old socket must not change the status
      try { old.close(); } catch (e) {}
    }

    if (this.standalone) {
      this.isConnected = false;
      this.updateStatus(false, 'وضع المعاينة (بدون هاتف)');
      return;
    }

    // While re-connecting quietly, keep showing "متصل" (no flicker); only a real loss shows "غير متصل"
    if (!this.isConnected) this.updateStatus(false, 'جارٍ الاتصال...');

    try {
      const ws = new WebSocket(this.url);
      this.ws = ws;
      const openTimeout = setTimeout(() => { if (ws.readyState !== WebSocket.OPEN) { try { ws.close(); } catch (e) {} } }, 5000);

      ws.onopen = () => {
        clearTimeout(openTimeout);
        this.isConnected = true;
        this.lastSeen = Date.now();
        this.retryDelay = 1000;
        clearTimeout(this.lostTimer);
        this.updateStatus(true, 'متصل بالهاتف');
        clearTimeout(this.reconnectTimer);
        this.send('REQUEST_SYNC', {});
        this.startHeartbeat();
      };

      ws.onmessage = (event) => {
        this.lastSeen = Date.now();
        try {
          const msg = JSON.parse(event.data);
          if (typeof msg.serverNow === 'number') {
            // Smoothed phone-clock offset (used to compare which change is newer)
            const off = msg.serverNow - Date.now();
            this.clockOffset = this.clockOffset ? Math.round(this.clockOffset * 0.8 + off * 0.2) : off;
          }
          this.handleMessage(msg);
        } catch (e) {
          console.error('Invalid WS message:', event.data);
        }
      };

      ws.onclose = () => {
        clearTimeout(openTimeout);
        if (this.ws !== ws) return;
        this.ws = null;
        this.stopHeartbeat();
        this.onLinkLost();
        this.scheduleReconnect();
      };

      ws.onerror = () => {};   // onclose follows and handles it
    } catch (err) {
      this.isConnected = false;
      this.updateStatus(false, 'وضع مستقل');
      this.scheduleReconnect();
    }
  }

  /** Link dropped: give it 4 s to come back before the page says "غير متصل" and counts by itself. */
  onLinkLost() {
    if (!this.isConnected) return;
    clearTimeout(this.lostTimer);
    this.lostTimer = setTimeout(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) return;
      this.isConnected = false;
      this.updateStatus(false, 'غير متصل (يعمل محلياً)');
      if (window.focusStats) window.focusStats.renderSource();
    }, 4000);
  }

  startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeat = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      this.send('PING', {});
      // Nothing heard from the phone for 12 s: the socket is dead, open a fresh one
      if (Date.now() - this.lastSeen > 12000) { try { this.ws.close(); } catch (e) {} }
    }, 3000);
  }

  stopHeartbeat() { clearInterval(this.heartbeat); this.heartbeat = null; }

  scheduleReconnect() {
    clearTimeout(this.reconnectTimer);
    const wait = this.retryDelay;
    this.retryDelay = Math.min(5000, Math.round(this.retryDelay * 1.6));
    this.reconnectTimer = setTimeout(() => this.connect(), wait);
  }

  send(type, payload = {}) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const data = JSON.stringify({ type, payload, timestamp: Date.now() });
      this.ws.send(data);
    }
  }

  handleMessage(msg) {
    switch (msg.type) {
      case 'SYNC_STATE':
        if (window.focusTimer && msg.payload) {
          window.focusTimer.syncFromRemote(msg.payload);
        }
        break;
      case 'THEME_CHANGED':
        if (window.focusThemes && msg.payload && msg.payload.themeId) {
          window.focusThemes.applyThemeById(msg.payload.themeId);
        }
        break;
      case 'HISTORY':
        if (window.focusStats && msg.payload) window.focusStats.onPhoneHistory(msg.payload.sessions || []);
        break;
      case 'SESSIONS_ADDED':
        if (window.focusStats && msg.payload) window.focusStats.onPhoneSessions(msg.payload.sessions || []);
        break;
      case 'PONG':
      case 'PING':
        break;
      case 'AMBIENT_STATE':
        if (window.focusAmbience) window.focusAmbience.fromPhone(msg.payload);
        break;
      case 'ALERT_STATE':
        if (window.FocusAlert) window.FocusAlert.fromPhone(msg.payload);
        break;
      case 'REST_STATE':
        if (window.FocusRest) window.FocusRest.fromPhone(msg.payload);
        break;
      default:
        console.log('WS received:', msg);
    }
  }

  updateStatus(connected, text) {
    if (this.statusDot) {
      if (connected) {
        this.statusDot.classList.add('connected');
      } else {
        this.statusDot.classList.remove('connected');
      }
    }
    if (this.statusText) {
      this.statusText.textContent = text;
    }
    if (this.headerConnText) {
      this.headerConnText.textContent = text;
    }
    if (this.phoneDot) this.phoneDot.classList.toggle('connected', !!connected);
    if (this.phoneText) this.phoneText.textContent = connected ? 'متصل' : 'غير متصل';
  }
}

window.FocusWebSocket = FocusWebSocket;
