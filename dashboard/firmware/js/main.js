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
let adapter, chartSeen, eventSeen, eventTotal = 0;
store.subscribe(s => {
  render(s);
  if (s.latest !== chartSeen) renderChart(s.history), chartSeen = s.latest;
  const key = `${eventTotal}:${s.events.length}`;
  if (key !== eventSeen) renderEvents(s.events), eventSeen = key;
});

let toastTimer;
function toast(msg) {
  $('toast').textContent = msg; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000);
}

function start() {
  adapter?.disconnect();
  store.reset();
  let live = true; // ignore callbacks from a replaced adapter
  const on = f => (...a) => { if (live) f(...a); };
  const frame = (parse, apply) => on((raw, at) => { const v = parse(raw, at); v ? apply(v) : store.addBadFrame(); });
  const cb = {
    onConnection: on(c => store.setConnection(c)),
    onStatus: frame(parseStatus, v => store.setStatus(v)),
    onTelemetry: frame(parseTelemetry, v => store.addTelemetry(v)),
    onEvent: frame(parseEvent, v => { eventTotal++; store.addEvent(v); if (v.event === 'TARGET_REACHED' && Date.now() - v.receivedAt < 5000) toast('Daily target reached'); }),
    onError: on(toast)
  };
  const inner = config.mode === 'mqtt' ? createMqtt(cb, config) : createSimulator(cb);
  adapter = { ...inner, disconnect() { live = false; inner.disconnect(); } };
  $('mode').textContent = config.mode === 'mqtt' ? 'Live MQTT' : 'Demo simulator';
  adapter.connect();
}

let sending = false;
async function send(dialog, cmd, done) {
  if (sending) return;
  if (availability(store.get()) === 'OFFLINE') return toast('Not sent: device is offline');
  sending = true;
  const button = dialog.querySelector('.primary'), label = button.textContent;
  button.disabled = true; button.textContent = 'Sending...';
  try {
    await adapter.publish({ ...cmd, req_id: `cmd-${Date.now()}` });
    dialog.close(); toast(done);
  } catch (e) { toast(`Not sent: ${e.message}`); }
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

const theme = t => { document.documentElement.dataset.theme = t; $('theme').textContent = t === 'dark' ? 'Light mode' : 'Dark mode'; };
theme(read('spc.theme') === 'light' ? 'light' : 'dark');
$('theme').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; theme(t); write('spc.theme', t); };

addEventListener('resize', () => renderChart(store.get().history));
setInterval(() => render(store.get()), 1000);
start();
