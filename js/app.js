/* ============================================================
   Focus — Main Application Controller
   Coordinates navigation, sidebar toggling, settings persistence,
   and Service Worker lifecycle.
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  // Navigation elements
  const navItems = document.querySelectorAll('.nav-item');
  const views = document.querySelectorAll('.view-container');
  const sidebar = document.getElementById('sidebar');
  const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn');
  const mobileToggleBtn = document.getElementById('mobile-sidebar-toggle');
  const closeSidebarMobileBtn = document.getElementById('close-sidebar-mobile-btn');
  const sidebarOverlay = document.getElementById('sidebar-overlay');
  const fullscreenBtn = document.getElementById('btn-fullscreen');

  function openMobileSidebar() {
    if (sidebar) sidebar.classList.add('mobile-open');
    if (sidebarOverlay) sidebarOverlay.classList.add('active');
  }

  function closeMobileSidebar() {
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (sidebarOverlay) sidebarOverlay.classList.remove('active');
  }

  if (mobileToggleBtn) {
    mobileToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (sidebar && sidebar.classList.contains('mobile-open')) {
        closeMobileSidebar();
      } else {
        openMobileSidebar();
      }
    });
  }

  if (closeSidebarMobileBtn) {
    closeSidebarMobileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeMobileSidebar();
    });
  }

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', closeMobileSidebar);
  }

  // Initialize Core Engines
  // Each engine starts independently so one failure never blocks navigation
  const safeInit = (name, factory) => {
    try { window[name] = factory(); }
    catch (err) { console.error(`Failed to start ${name}:`, err); }
  };
  safeInit('focusTimer', () => new FocusTimer());
  safeInit('focusWS', () => new FocusWebSocket());
  safeInit('focusThemes', () => new FocusThemes());
  safeInit('focusAmbience', () => new FocusAmbience());
  safeInit('focusStats', () => new FocusStats());
  safeInit('focusTimeline', () => new FocusTimeline());

  // View Navigation
  navItems.forEach((item) => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = item.dataset.view;

      navItems.forEach((n) => n.classList.remove('active'));
      item.classList.add('active');

      views.forEach((v) => {
        if (v.id === `view-${targetView}`) {
          v.classList.add('active');
        } else {
          v.classList.remove('active');
        }
      });

      // Redraw stats chart if switching to stats view
      if (targetView === 'stats' && window.focusStats) {
        setTimeout(() => window.focusStats.drawChart(), 100);
      }

      // Close mobile/portrait drawer when navigating
      if (window.innerWidth <= 900 || window.matchMedia('(orientation: portrait)').matches) {
        closeMobileSidebar();
      }
    });
  });

  // Sidebar Collapse Toggle
  if (toggleSidebarBtn && sidebar) {
    toggleSidebarBtn.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      localStorage.setItem('sidebar_collapsed', sidebar.classList.contains('collapsed') ? 'true' : 'false');
    });

    if (localStorage.getItem('sidebar_collapsed') === 'true') {
      sidebar.classList.add('collapsed');
    }
  }

  // Fullscreen Toggle
  if (fullscreenBtn) {
    fullscreenBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        if (document.exitFullscreen) document.exitFullscreen();
      }
    });
  }

  // Settings Management
  initSettings();

  // Register Service Worker for Offline PWA
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        console.log('Service Worker registered successfully:', reg.scope);
      }).catch((err) => {
        console.log('Service Worker registration skipped:', err);
      });
    });
  }
});

function initSettings() {
  const inputFocus = document.getElementById('setting-focus-duration');
  const inputShort = document.getElementById('setting-short-break');
  const inputLong = document.getElementById('setting-long-break');
  const switchFreeMode = document.getElementById('setting-free-mode');
  const inputWsUrl = document.getElementById('setting-ws-url');
  const btnReconnectWs = document.getElementById('btn-reconnect-ws');

  // Populate stored values
  if (inputFocus) inputFocus.value = localStorage.getItem('focus_duration') || '25';
  if (inputShort) inputShort.value = localStorage.getItem('short_break_duration') || '5';
  if (inputLong) inputLong.value = localStorage.getItem('long_break_duration') || '15';
  if (switchFreeMode) switchFreeMode.checked = localStorage.getItem('focus_mode') === 'free';
  if (inputWsUrl) inputWsUrl.value = localStorage.getItem('ws_server_url') || 'ws://Focus.Local:8080';

  // Listeners
  if (inputFocus) {
    inputFocus.addEventListener('change', (e) => {
      localStorage.setItem('focus_duration', e.target.value);
      if (window.focusTimer && window.focusTimer.mode === 'focus') window.focusTimer.loadSettings();
    });
  }

  if (inputShort) {
    inputShort.addEventListener('change', (e) => {
      localStorage.setItem('short_break_duration', e.target.value);
      if (window.focusTimer && window.focusTimer.mode === 'short_break') window.focusTimer.loadSettings();
    });
  }

  if (inputLong) {
    inputLong.addEventListener('change', (e) => {
      localStorage.setItem('long_break_duration', e.target.value);
      if (window.focusTimer && window.focusTimer.mode === 'long_break') window.focusTimer.loadSettings();
    });
  }

  if (switchFreeMode) {
    switchFreeMode.addEventListener('change', (e) => {
      const mode = e.target.checked ? 'free' : 'pomodoro';
      localStorage.setItem('focus_mode', mode);
      if (window.focusTimer) window.focusTimer.loadSettings();
    });
  }

  if (btnReconnectWs && inputWsUrl) {
    btnReconnectWs.addEventListener('click', () => {
      const newUrl = inputWsUrl.value.trim();
      if (window.focusWS) {
        window.focusWS.connect(newUrl);
      }
    });
  }
}
