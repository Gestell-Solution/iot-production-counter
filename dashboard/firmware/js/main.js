import {
  parseTelemetry, parseEvent, parseStatus, validateTarget, formatCount,
  validateBrokerUrl, validateTopicPrefix
} from './domain/domain.js';
import { DEPLOY_CONFIG } from './config.js';
import { createStore, availability } from './state/store.js';
import { createSimulator } from './adapters/simulatorAdapter.js';
import { createMqtt } from './adapters/mqttAdapter.js';
import { $, render, renderEvents, renderChart } from './ui/render.js';

const PREFS_KEY = 'spc.prefs';
const SESSION_KEY = 'spc.session';
const THEME_KEY = 'spc.theme';

const DEFAULTS = {
  mode: 'mqtt',
  url: DEPLOY_CONFIG.brokerUrl,
  username: '',
  password: '',
  topic: DEPLOY_CONFIG.baseTopic
};

const readStorage = (storage, key) => { try { return storage.getItem(key); } catch { return null; } };
const writeStorage = (storage, key, val) => { try { storage.setItem(key, val); } catch { /* storage blocked */ } };
const removeStorage = (storage, key) => { try { storage.removeItem(key); } catch { /* storage blocked */ } };

function loadPrefs() {
  try {
    const parsed = JSON.parse(readStorage(localStorage, PREFS_KEY));
    return {
      url: parsed?.url || DEPLOY_CONFIG.brokerUrl,
      topic: parsed?.topic || DEPLOY_CONFIG.baseTopic
    };
  } catch {
    return { url: DEPLOY_CONFIG.brokerUrl, topic: DEPLOY_CONFIG.baseTopic };
  }
}

function savePrefs(url, topic) {
  writeStorage(localStorage, PREFS_KEY, JSON.stringify({ url, topic }));
}

function loadSavedSession() {
  for (const storage of [sessionStorage, localStorage]) {
    const raw = readStorage(storage, SESSION_KEY);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && (parsed.mode === 'sim' || (parsed.mode === 'mqtt' && parsed.username))) {
        return { ...DEFAULTS, ...parsed, remember: storage === localStorage };
      }
    } catch { /* ignore corrupted session */ }
  }
  return null;
}

function saveSession(session, remember) {
  clearSession();
  const target = remember ? localStorage : sessionStorage;
  const { remember: _omit, ...payload } = session;
  writeStorage(target, SESSION_KEY, JSON.stringify(payload));
}

function clearSession() {
  removeStorage(sessionStorage, SESSION_KEY);
  removeStorage(localStorage, SESSION_KEY);
}

let prefs = loadPrefs();
let config = { ...DEFAULTS, ...prefs };
let rememberSession = false;

const store = createStore();
let adapter, chartSeen, eventSeen, eventTotal = 0, chartPeriod = 0;
let previousConnection = null, previousDeviceStatus = null, hasConnected = false, staleNotified = false;

store.subscribe(s => {
  render(s);
  renderNotifications(s.notifications);
  if (s.latest !== chartSeen) renderChart(s.production, chartPeriod, s.history), chartSeen = s.latest;
  const key = `${eventTotal}:${s.events.length}`;
  if (key !== eventSeen) renderEvents(s.events), eventSeen = key;
});

let toastTimer, visibleToast, toastQueue = [];
function showNextToast() {
  if (visibleToast || !toastQueue.length) return;
  visibleToast = toastQueue.shift();
  const el = $('toast');
  el.dataset.tone = visibleToast.tone;
  const headerBottom = $('appShell').hidden ? 0 : document.querySelector('header').getBoundingClientRect().bottom;
  el.style.top = `${Math.max(12, headerBottom + 12)}px`;
  $('toastIcon').textContent = ({ success: '✓', warning: '!', danger: '×', info: 'i' })[visibleToast.tone] ?? 'i';
  $('toastTitle').textContent = ({ success: 'Success', warning: 'Attention', danger: 'Critical', info: 'Notification' })[visibleToast.tone] ?? 'Notification';
  $('toastMessage').textContent = visibleToast.message;
  $('toastLive').textContent = `${$('toastTitle').textContent}: ${visibleToast.message}`;
  el.hidden = false;
  toastTimer = setTimeout(() => {
    el.hidden = true;
    visibleToast = null;
    showNextToast();
  }, 6000);
}
function dismissToast() {
  clearTimeout(toastTimer);
  $('toast').hidden = true;
  visibleToast = null;
  showNextToast();
}
function toast(message, tone = 'info') {
  if (visibleToast?.message === message || toastQueue.some(item => item.message === message)) return false;
  toastQueue.push({ message, tone });
  if (toastQueue.length > 10) toastQueue.shift();
  showNextToast();
  return true;
}
function notify(message, tone = 'info') {
  store.addNotification({ message, tone, receivedAt: Date.now() });
  toast(message, tone);
}

function renderNotifications(notifications) {
  const unread = notifications.filter(n => !n.read).length;
  const count = $('notificationCount');
  count.textContent = unread > 99 ? '99+' : String(unread);
  count.hidden = unread === 0;
  $('inboxSummary').textContent = `${notifications.length} notification${notifications.length === 1 ? '' : 's'} · ${unread} unread`;
  $('notificationsEmpty').hidden = notifications.length > 0;
  $('markAllRead').disabled = unread === 0;
  $('clearReadNotifications').disabled = unread === notifications.length;
  $('notificationList').replaceChildren(...[...notifications].reverse().map(n => {
    const li = document.createElement('li');
    li.className = 'notification-item';
    li.dataset.tone = n.tone;
    li.classList.toggle('unread', !n.read);
    const content = document.createElement('div');
    content.className = 'notification-content';
    const message = document.createElement('strong');
    message.textContent = n.message;
    const time = document.createElement('time');
    time.dateTime = new Date(n.receivedAt).toISOString();
    time.textContent = new Date(n.receivedAt).toLocaleString();
    content.append(message, time);
    li.append(content);
    if (!n.read) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Mark read';
      button.setAttribute('aria-label', `Mark "${n.message}" as read`);
      button.onclick = () => store.markNotificationRead(n.id);
      li.append(button);
    }
    return li;
  }));
}

function checkAvailabilityNotifications() {
  if ($('appShell').hidden) return;
  const s = store.get();
  if (!s.latest) return;
  const current = availability(s);
  if (current === 'STALE' && !staleNotified) {
    notify('No recent device updates', 'warning');
    staleNotified = true;
  } else if (current === 'ONLINE' && staleNotified) {
    notify('Telemetry restored', 'success');
    staleNotified = false;
  }
}

function showLoginScreen(errorMessage = '') {
  adapter?.disconnect();
  adapter = null;
  store.reset();
  dismissToast();
  $('appShell').hidden = true;
  $('loginView').hidden = false;
  $('loginUrl').value = prefs.url;
  $('loginTopic').value = prefs.topic;
  $('loginPass').value = '';
  $('loginError').textContent = errorMessage;
  setLoginBusy(false);
  $('loginUser').focus();
}

function showDashboardShell() {
  $('loginView').hidden = true;
  $('appShell').hidden = false;
  $('mode').textContent = config.mode === 'mqtt' ? 'Live MQTT' : 'Demo simulator';
  $('currentUser').textContent = config.mode === 'mqtt' ? config.username : 'Demo';
  renderChart(store.get().production, chartPeriod, store.get().history);
}

function setLoginBusy(busy) {
  $('loginSubmit').disabled = busy;
  $('loginDemo').disabled = busy;
  $('loginSubmit').textContent = busy ? 'Signing in...' : 'Sign in';
}

function startSession(nextConfig, { fromLogin = false, remember = rememberSession } = {}) {
  adapter?.disconnect();
  store.reset();
  chartSeen = undefined;
  eventSeen = undefined;
  eventTotal = 0;
  previousConnection = null;
  previousDeviceStatus = null;
  hasConnected = false;
  staleNotified = false;
  config = { ...DEFAULTS, ...nextConfig };
  rememberSession = remember;

  let live = true;
  let entered = config.mode === 'sim';
  const on = f => (...a) => { if (live) f(...a); };
  const frame = (parse, apply) => on((raw, at) => { const v = parse(raw, at); v ? apply(v) : store.addBadFrame(); });

  if (entered) {
    saveSession(config, rememberSession);
    showDashboardShell();
  }

  const cb = {
    onConnection: on(c => {
      if (config.mode === 'mqtt' && c === 'connected' && !entered) {
        entered = true;
        savePrefs(config.url, config.topic);
        saveSession(config, rememberSession);
        setLoginBusy(false);
        $('loginError').textContent = '';
        showDashboardShell();
      }
      if (hasConnected && previousConnection === 'connected' && c !== 'connected') notify('Broker connection lost', 'warning');
      else if (hasConnected && c === 'connected' && previousConnection !== 'connected') notify('Broker connection restored', 'success');
      previousConnection = c;
      if (c === 'connected') hasConnected = true;
      store.setConnection(c);
      checkAvailabilityNotifications();
    }),
    onAuthError: on(msg => {
      live = false;
      clearSession();
      if (fromLogin || !entered) {
        setLoginBusy(false);
        $('appShell').hidden = true;
        $('loginView').hidden = false;
        $('loginError').textContent = msg;
        if (/username or password/i.test(msg)) $('loginPass').focus();
      } else {
        showLoginScreen(msg);
      }
    }),
    onStatus: frame(parseStatus, v => {
      if (previousDeviceStatus !== null && previousDeviceStatus !== v) {
        notify(v === 'offline' ? 'Device offline' : 'Device online', v === 'offline' ? 'warning' : 'success');
      }
      previousDeviceStatus = v;
      store.setStatus(v);
      checkAvailabilityNotifications();
    }),
    onTelemetry: frame(parseTelemetry, v => {
      store.addTelemetry(v);
      if (Date.now() - v.receivedAt <= 15000) checkAvailabilityNotifications();
    }),
    onEvent: frame(parseEvent, v => {
      eventTotal++;
      store.addEvent(v);
      if (Date.now() - v.receivedAt < 5000) {
        const notices = {
          MACHINE_STOPPED: ['Machine stopped', 'warning'],
          MACHINE_RUNNING: ['Production resumed', 'success'],
          TARGET_REACHED: ['Daily target achieved', 'success'],
          SHIFT_RESET: ['New shift started', 'info']
        };
        const notice = notices[v.event];
        if (notice) notify(...notice);
      }
    }),
    onError: on(msg => toast(msg, 'warning'))
  };

  const inner = config.mode === 'mqtt' ? createMqtt(cb, config) : createSimulator(cb);
  adapter = { ...inner, disconnect() { live = false; inner.disconnect(); } };
  adapter.connect();
}

// Login form & controls
if (!DEPLOY_CONFIG.allowDemoMode) $('loginDemo').hidden = true;

$('togglePass').onclick = () => {
  const input = $('loginPass');
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  $('togglePass').textContent = show ? 'Hide' : 'Show';
  $('togglePass').setAttribute('aria-pressed', String(show));
  $('togglePass').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
};

$('loginForm').onsubmit = e => {
  e.preventDefault();
  const username = $('loginUser').value.trim();
  const password = $('loginPass').value;
  const url = $('loginUrl').value.trim();
  const topic = $('loginTopic').value.trim();
  const remember = $('loginRemember').checked;

  if (!username) { $('loginError').textContent = 'Enter your username.'; $('loginUser').focus(); return; }
  if (!password) { $('loginError').textContent = 'Enter your password.'; $('loginPass').focus(); return; }

  const urlErr = validateBrokerUrl(url, location.protocol);
  if (urlErr) { $('loginAdvanced').open = true; $('loginError').textContent = urlErr; $('loginUrl').focus(); return; }

  const topicErr = validateTopicPrefix(topic);
  if (topicErr) { $('loginAdvanced').open = true; $('loginError').textContent = topicErr; $('loginTopic').focus(); return; }

  $('loginError').textContent = '';
  setLoginBusy(true);
  startSession({ mode: 'mqtt', url, username, password, topic }, { fromLogin: true, remember });
};

$('loginDemo').onclick = () => {
  $('loginError').textContent = '';
  startSession({ mode: 'sim', url: prefs.url, username: '', password: '', topic: prefs.topic }, {
    fromLogin: true,
    remember: $('loginRemember').checked
  });
};

$('logout').onclick = () => {
  clearSession();
  showLoginScreen('');
};

let sending = false;
async function send(dialog, cmd, done) {
  if (sending) return;
  if (availability(store.get()) === 'OFFLINE') return notify('Not sent: device is offline', 'warning');
  sending = true;
  const button = dialog.querySelector('.primary'), label = button.textContent;
  button.disabled = true; button.textContent = 'Sending...';
  try {
    await adapter.publish({ ...cmd, req_id: `cmd-${Date.now()}` });
    dialog.close(); notify(done);
  } catch (e) { notify(`Not sent: ${e.message}`, 'warning'); }
  setTimeout(() => { sending = false; button.disabled = false; button.textContent = label; }, 1000);
}

const staleNote = () => availability(store.get()) === 'STALE' ? 'Warning: telemetry is stale, so these values may be outdated.' : '';
$('newShift').onclick = () => {
  const t = store.get().latest;
  $('shiftText').textContent = `Start a new shift on ${t?.line ?? 'this line'}? Shift count (${formatCount(t?.shift_count)}), runtime, downtime and stops will reset to zero.`;
  $('shiftWarn').textContent = staleNote();
  $('shiftDialog').showModal();
};
$('confirmShift').onclick = () => send($('shiftDialog'), { cmd: 'new_shift' }, 'New shift command sent');
$('setTarget').onclick = () => {
  $('targetInput').value = store.get().latest?.target ?? '';
  $('targetError').textContent = staleNote();
  $('targetDialog').showModal();
};
$('targetForm').onsubmit = e => {
  e.preventDefault();
  const value = validateTarget($('targetInput').value);
  if (value === null) { $('targetError').textContent = 'Enter a whole number from 1 to 10,000,000.'; return; }
  send($('targetDialog'), { cmd: 'set_target', value }, 'Target command sent');
};

const form = $('settingsForm');
const syncSettingsMode = () => {
  $('settingsMqttFields').hidden = form.elements.mode.value !== 'mqtt';
};
const fillSettings = c => {
  for (const k in DEFAULTS) form.elements[k].value = c[k] ?? '';
  syncSettingsMode();
};
form.elements.mode.onchange = syncSettingsMode;
if (!DEPLOY_CONFIG.allowDemoMode) {
  const simOpt = form.elements.mode.querySelector('option[value="sim"]');
  if (simOpt) simOpt.remove();
}
$('settings').onclick = () => {
  $('settingsError').textContent = '';
  fillSettings(config);
  $('settingsDialog').showModal();
};
$('defaults').onclick = () => fillSettings({ ...DEFAULTS, username: config.username, password: config.password });
form.onsubmit = e => {
  e.preventDefault();
  const next = Object.fromEntries(new FormData(form));
  if (next.mode === 'mqtt') {
    if (!next.username.trim()) { $('settingsError').textContent = 'Enter your MQTT username.'; return; }
    if (!next.password) { $('settingsError').textContent = 'Enter your MQTT password.'; return; }
    const urlErr = validateBrokerUrl(next.url, location.protocol);
    if (urlErr) { $('settingsError').textContent = urlErr; return; }
    const topicErr = validateTopicPrefix(next.topic);
    if (topicErr) { $('settingsError').textContent = topicErr; return; }
    next.url = next.url.trim();
    next.topic = next.topic.trim().replace(/\/+$/, '');
    next.username = next.username.trim();
    savePrefs(next.url, next.topic);
    prefs = loadPrefs();
  }
  $('settingsError').textContent = '';
  $('settingsDialog').close();
  startSession(next, { fromLogin: false, remember: rememberSession });
};

document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
$('dismissToast').onclick = dismissToast;
$('notifications').onclick = () => $('notificationsDialog').showModal();
$('markAllRead').onclick = () => store.markAllNotificationsRead();
$('clearReadNotifications').onclick = () => store.clearReadNotifications();

const applyTheme = t => {
  document.documentElement.dataset.theme = t;
  const label = t === 'dark' ? 'Light mode' : 'Dark mode';
  $('theme').textContent = label;
  $('loginTheme').textContent = label;
};
applyTheme(readStorage(localStorage, THEME_KEY) === 'light' ? 'light' : 'dark');
const toggleTheme = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  writeStorage(localStorage, THEME_KEY, next);
};
$('theme').onclick = toggleTheme;
$('loginTheme').onclick = toggleTheme;

const selectChartPeriod = period => {
  chartPeriod = (period + 3) % 3;
  renderChart(store.get().production, chartPeriod, store.get().history);
};
$('chartPrev').onclick = () => selectChartPeriod(chartPeriod - 1);
$('chartNext').onclick = () => selectChartPeriod(chartPeriod + 1);
document.querySelectorAll('.chart-period').forEach(button => {
  button.onclick = () => selectChartPeriod(Number(button.dataset.period));
});
let swipeStart;
$('chart').addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' || e.pointerType === 'pen') swipeStart = e.clientX;
});
$('chart').addEventListener('pointerup', e => {
  if (swipeStart === undefined) return;
  const delta = e.clientX - swipeStart;
  swipeStart = undefined;
  if (Math.abs(delta) > 45) selectChartPeriod(chartPeriod + (delta < 0 ? 1 : -1));
});
$('chart').addEventListener('pointercancel', () => { swipeStart = undefined; });
addEventListener('resize', () => {
  if (!$('appShell').hidden) renderChart(store.get().production, chartPeriod, store.get().history);
});
setInterval(() => {
  if ($('appShell').hidden) return;
  render(store.get());
  checkAvailabilityNotifications();
}, 1000);

// Initial boot: resume saved session or show Login screen
const saved = loadSavedSession();
if (saved) {
  rememberSession = saved.remember;
  if (saved.mode === 'mqtt') {
    $('loginUser').value = saved.username;
    $('loginUrl').value = saved.url;
    $('loginTopic').value = saved.topic;
    $('loginRemember').checked = saved.remember;
    setLoginBusy(true);
  }
  startSession(saved, { fromLogin: true, remember: saved.remember });
} else {
  showLoginScreen('');
}
