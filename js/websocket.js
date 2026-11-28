/* ============================================================
   Focus — WebSocket Client
   Provides real-time bidirectional communication between
   the tablet web companion and the Android phone TimerService.
   ============================================================ */

class FocusWebSocket {
  constructor() {
    this.ws = null;
    const defaultHost = (typeof window !== 'undefined' && window.location && window.location.hostname) ? window.location.hostname : 'Focus.Local';
    const defaultPort = (typeof window !== 'undefined' && window.location && window.location.port) ? window.location.port : '8080';
    this.url = localStorage.getItem('ws_server_url') || ;
    this.reconnectTimer = null;
    this.isConnected = false;

    // Elements
    this.statusDot = document.getElementById('sidebar-status-dot');
    this.statusText = document.getElementById('sidebar-status-text');
    this.headerConnText = document.getElementById('header-conn-text');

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
  }
}

window.FocusWebSocket = FocusWebSocket;
