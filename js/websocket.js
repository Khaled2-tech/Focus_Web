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

    // Elements
    this.statusDot = document.getElementById('sidebar-status-dot');
    this.statusText = document.getElementById('sidebar-status-text');
    this.headerConnText = document.getElementById('header-conn-text');
    this.phoneDot = document.getElementById('settings-phone-dot');
    this.phoneText = document.getElementById('settings-phone-text');

    this.connect();
  }

  connect(newUrl = null) {
    if (newUrl) {
      this.url = newUrl;
      localStorage.setItem('ws_server_url', newUrl);
    }

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    if (this.standalone) {
      this.isConnected = false;
      this.updateStatus(false, 'وضع المعاينة (بدون هاتف)');
      return;
    }

    this.updateStatus(false, 'جارٍ الاتصال...');

    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.updateStatus(true, 'متصل بالهاتف');
        clearTimeout(this.reconnectTimer);
        this.send('REQUEST_SYNC', {});
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.handleMessage(msg);
        } catch (e) {
          console.error('Invalid WS message:', event.data);
        }
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.updateStatus(false, 'غير متصل (يعمل محلياً)');
        if (window.focusStats) window.focusStats.renderSource();
        this.scheduleReconnect();
      };

      this.ws.onerror = () => {
        this.isConnected = false;
        this.updateStatus(false, 'تعذر الاتصال بالهاتف');
      };
    } catch (err) {
      this.isConnected = false;
      this.updateStatus(false, 'وضع مستقل');
      this.scheduleReconnect();
    }
  }

  scheduleReconnect() {
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, 6000);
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
