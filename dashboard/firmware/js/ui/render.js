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

const SPAN = 30 * 60000;
export function renderChart(history) {
  const svg = $('chart'), end = Date.now();
  const pts = history.filter(h => end - h.receivedAt <= SPAN);
  renderTimeline(pts, end);
  const rated = pts.filter(p => p.rate_ppm !== null);
  const W = svg.clientWidth || 600, H = 240, L = 30;
  const max = Math.ceil(Math.max(10, ...rated.map(p => p.rate_ppm)) * 1.2 / 4) * 4;
  const x = t => L + (1 - (end - t) / SPAN) * (W - L - 4), y = v => H - 22 - v / max * (H - 32);
  const el = (tag, attrs, text) => {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const nodes = [0, 1, 2, 3, 4].flatMap(i => {
    const v = max * i / 4;
    return [el('line', { x1: L, x2: W, y1: y(v), y2: y(v), class: 'grid' }), el('text', { x: 0, y: y(v) + 4 }, v)];
  });
  [30, 20, 10, 0].forEach(m => nodes.push(el('text', { x: x(end - m * 60000), y: H - 4,
    'text-anchor': m === 30 ? 'start' : m ? 'middle' : 'end' }, m ? `${m} min ago` : 'now')));
  if (rated.length) {
    const path = rated.map(p => `${x(p.receivedAt)},${y(p.rate_ppm)}`).join(' ');
    nodes.push(el('polygon', { points: `${x(rated[0].receivedAt)},${y(0)} ${path} ${x(rated.at(-1).receivedAt)},${y(0)}`, class: 'area' }),
      el('polyline', { points: path, class: 'trace' }));
    for (const p of rated) {
      const c = el('circle', { cx: x(p.receivedAt), cy: y(p.rate_ppm), r: 4 });
      c.append(el('title', {}, `${clock(p.receivedAt)}: ${p.rate_ppm.toFixed(1)} pcs/min`));
      nodes.push(c);
    }
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.replaceChildren(...nodes);
}

// One block per run of the same state; gaps over 15 s stay empty.
function renderTimeline(pts, end) {
  const runs = [];
  for (const p of pts) {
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
