import { formatCount as num, formatDuration as dur, computeRemaining, targetProgress } from '../domain/domain.js';
import { availability } from '../state/store.js';
export const $ = id => document.getElementById(id);
const set = (id, v) => { $(id).textContent = v; };
const clock = ms => new Date(ms).toLocaleTimeString('en-GB');
const LOOK = { MACHINE_RUNNING: ['●', 'Machine running', 'ok'], MACHINE_STOPPED: ['■', 'Machine stopped', 'bad'],
  TARGET_REACHED: ['★', 'Target reached', 'gold'], SHIFT_RESET: ['↻', 'New shift started', 'info'] };
const NAMES = { RUNNING: 'Running', WAITING: 'Waiting', STOPPED: 'Stopped', UNKNOWN: 'Unknown' };

export function render(s) {
  const t = s.latest ?? {}, av = availability(s), now = Date.now();
  const age = s.latest ? Math.round((now - t.receivedAt) / 1000) : null;
  document.body.dataset.state = av === 'OFFLINE' ? 'OFFLINE' : t.state ?? 'UNKNOWN';
  document.body.classList.toggle('dim', av !== 'ONLINE');
  set('state', av === 'OFFLINE' ? 'Offline' : NAMES[t.state] ?? 'Unknown');
  set('line', `${t.line ?? '--'} (${t.device ?? '--'})`);
  $('age').dataset.av = av;
  set('broker', s.connection); set('device', av);
  set('age', age === null ? 'No data yet' : `Updated ${age}s ago`);
  const banner = s.connection !== 'connected' ? `Broker ${s.connection}. Values are not live.`
    : av === 'OFFLINE' ? 'Device is offline. Values are the last received.'
    : av === 'STALE' ? (age === null ? 'Waiting for telemetry.' : `Stale: no update for ${age}s.`) : '';
  set('banner', banner); $('banner').hidden = !banner;
  for (const k of ['shift_count', 'today_count', 'total_count', 'last_hour', 'stops']) set(k, num(t[k]));
  set('rate', t.rate_ppm == null ? '--' : t.rate_ppm.toFixed(1));
  set('runtime', dur(t.runtime_s)); set('downtime', dur(t.downtime_s));
  $('downtime').classList.toggle('warn', t.downtime_s > 0);
  const run = t.runtime_s + t.downtime_s;
  set('active', t.runtime_s != null && run > 0 ? `${Math.round(t.runtime_s / run * 100)}% of shift active` : '--');
  const p = targetProgress(t.target, t.today_count, t.target_pct);
  set('ratio', `${num(t.today_count)} / ${t.target > 0 ? num(t.target) : 'Not set'}`);
  set('pct', p.done ? `✓ ${p.label}` : p.label);
  $('ring').style.setProperty('--p', p.bar);
  $('targetCard').classList.toggle('done', p.done);
  set('remaining', num(computeRemaining(t.target, t.today_count) ?? undefined));
  for (const b of [$('newShift'), $('setTarget')]) {
    b.disabled = av === 'OFFLINE';
    b.title = b.disabled ? 'Unavailable while the device or broker is offline' : '';
  }
  set('bad', s.badFrames ? `${s.badFrames} unreadable message(s) ignored` : '');
}

export function renderEvents(events) {
  $('events').replaceChildren(...[...events].reverse().map(e => {
    const [icon, label, tone] = LOOK[e.event], li = document.createElement('li');
    li.className = tone;
    for (const [tag, text] of [['i', icon], ['span', label], ['time', clock(e.receivedAt)]])
      li.append(Object.assign(document.createElement(tag), { textContent: text }));
    if (e.shift_count !== null) li.title = `Shift count: ${num(e.shift_count)}`;
    return li;
  }));
}

const CHART_PERIODS = [
  { title: 'Production per hour', unit: 60 * 60 * 1000, count: 24, label: 'hourly production over the last 24 hours' },
  { title: 'Production per day', unit: 24 * 60 * 60 * 1000, count: 7, label: 'daily production over the last 7 days' },
  { title: 'Production per week', unit: 7 * 24 * 60 * 60 * 1000, count: 4, label: 'weekly production over the last 4 weeks' }
];
const SPAN = 30 * 60000;
export function renderChart(history, period = 0, telemetry = []) {
  const svg = $('chart'), config = CHART_PERIODS[period], now = Date.now();
  renderTimeline(telemetry, now);
  const end = Math.floor(now / config.unit) * config.unit;
  const first = end - (config.count - 1) * config.unit;
  const totals = Array(config.count).fill(null);
  for (const bucket of history) {
    const index = Math.floor((bucket.start - first) / config.unit);
    if (index >= 0 && index < config.count) totals[index] = (totals[index] ?? 0) + bucket.count;
  }
  set('chartTitle', config.title);
  svg.setAttribute('aria-label', config.label);
  document.querySelectorAll('.chart-period').forEach(button => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.period) === period));
  });
  const W = svg.clientWidth || 600, H = 240, L = 42, R = 10, T = 12, B = 38;
  const maxValue = Math.max(1, ...totals.filter(Number.isFinite));
  const max = Math.ceil(maxValue / 4) * 4 || 1;
  const y = v => H - B - v / max * (H - T - B);
  const slot = (W - L - R) / config.count;
  const nodes = [];
  const el = (tag, attrs, text) => {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  for (let i = 0; i <= 4; i++) {
    const value = max * i / 4;
    nodes.push(el('line', { x1: L, x2: W - R, y1: y(value), y2: y(value), class: 'grid' }),
      el('text', { x: L - 8, y: y(value) + 4, 'text-anchor': 'end' }, Math.round(value).toLocaleString('en-US')));
  }
  for (let i = 0; i < config.count; i++) {
    const total = totals[i], x = L + i * slot;
    if (total !== null) {
      const bar = el('rect', { x: x + slot * .15, y: y(total), width: Math.max(1, slot * .7),
        height: Math.max(1, H - B - y(total)), rx: 3, class: 'production-bar' });
      bar.append(el('title', {}, `${total.toLocaleString('en-US')} pieces`));
      nodes.push(bar);
    }
    const timestamp = first + i * config.unit;
    const date = new Date(timestamp);
    const label = period === 0
      ? date.toLocaleTimeString('en-GB', { hour: '2-digit' })
      : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const showLabel = config.count <= 7 || i % (config.count === 24 ? 3 : 1) === 0;
    if (showLabel) nodes.push(el('text', { x: x + slot / 2, y: H - 12, 'text-anchor': 'middle' }, label));
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.replaceChildren(...nodes);
}

function renderTimeline(pts, end) {
  const runs = [];
  for (const p of pts.filter(h => end - h.receivedAt <= SPAN)) {
    const last = runs.at(-1), joined = last && p.receivedAt - last.to <= 15000;
    if (joined) last.to = p.receivedAt;
    if (!joined || last.state !== p.state) runs.push({ state: p.state, from: p.receivedAt, to: p.receivedAt });
  }
  $('timeline').replaceChildren(...runs.map(r => {
    const b = document.createElement('i');
    b.className = r.state;
    b.style.left = `${(1 - (end - r.from) / SPAN) * 100}%`;
    b.style.width = `${Math.max(.3, (r.to - r.from) / SPAN * 100)}%`;
    b.title = `${NAMES[r.state]}, ${clock(r.from)} to ${clock(r.to)}`;
    return b;
  }));
}

