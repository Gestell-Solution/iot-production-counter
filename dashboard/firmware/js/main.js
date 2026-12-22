import { parseTelemetry, parseEvent, parseStatus, validateTarget, formatCount } from './domain/domain.js';
import { createStore, availability } from './state/store.js';
import { createSimulator } from './adapters/simulatorAdapter.js';
import { createMqtt } from './adapters/mqttAdapter.js';
import { $, render, renderEvents, renderChart } from './ui/render.js';

const DEFAULTS = { mode: 'sim', url: 'ws://localhost:9001', username: '', password: '', topic: 'factory/line-a' };
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };
let config = { ...DEFAULTS };
try { config = { ...DEFAULTS, ...JSON.parse(read('spc.config')) }; } catch { /* keep defaults */ }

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
  const headerBottom = document.querySelector('header').getBoundingClientRect().bottom;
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

function start() {
  adapter?.disconnect();
  store.reset();
  previousConnection = null;
  previousDeviceStatus = null;
  hasConnected = false;
  staleNotified = false;
  let live = true; // ignore callbacks from a replaced adapter
  const on = f => (...a) => { if (live) f(...a); };
  const frame = (parse, apply) => on((raw, at) => { const v = parse(raw, at); v ? apply(v) : store.addBadFrame(); });
  const cb = {
    onConnection: on(c => {
      if (hasConnected && previousConnection === 'connected' && c !== 'connected') notify('Broker connection lost', 'warning');
      else if (hasConnected && c === 'connected' && previousConnection !== 'connected') notify('Broker connection restored', 'success');
      previousConnection = c;
      if (c === 'connected') hasConnected = true;
      store.setConnection(c);
      checkAvailabilityNotifications();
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
      checkAvailabilityNotifications();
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
  $('mode').textContent = config.mode === 'mqtt' ? 'Live MQTT' : 'Demo simulator';
  adapter.connect();
}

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
const fill = c => { for (const k in DEFAULTS) form.elements[k].value = c[k]; };
$('settings').onclick = () => { fill(config); $('settingsDialog').showModal(); };
$('defaults').onclick = () => fill(DEFAULTS);
form.onsubmit = e => {
  e.preventDefault();
  const next = Object.fromEntries(new FormData(form));
  if (next.mode === 'mqtt' && (!/^wss?:\/\/.+/.test(next.url) || !next.topic.trim() || /[+#]/.test(next.topic))) {
    $('settingsError').textContent = 'Use a ws:// or wss:// URL and a single-line topic without + or #.'; return;
  }
  $('settingsError').textContent = '';
  config = next; write('spc.config', JSON.stringify(config));
  $('settingsDialog').close(); start();
};
document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
$('dismissToast').onclick = dismissToast;
$('notifications').onclick = () => $('notificationsDialog').showModal();
$('markAllRead').onclick = () => store.markAllNotificationsRead();
$('clearReadNotifications').onclick = () => store.clearReadNotifications();

const theme = t => { document.documentElement.dataset.theme = t; $('theme').textContent = t === 'dark' ? 'Light mode' : 'Dark mode'; };
theme(read('spc.theme') === 'light' ? 'light' : 'dark');
$('theme').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; theme(t); write('spc.theme', t); };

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
addEventListener('resize', () => renderChart(store.get().production, chartPeriod, store.get().history));
setInterval(() => { render(store.get()); checkAvailabilityNotifications(); }, 1000);
start();
