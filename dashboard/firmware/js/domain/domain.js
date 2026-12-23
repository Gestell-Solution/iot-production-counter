export const STATES = ['WAITING', 'RUNNING', 'STOPPED'];
export const EVENTS = ['MACHINE_RUNNING', 'MACHINE_STOPPED', 'TARGET_REACHED', 'SHIFT_RESET'];
const NUMS = ['total_count','shift_count','today_count','rate_ppm','last_hour','runtime_s','downtime_s','stops','target','target_pct'];
const valid = v => Number.isFinite(v) && v >= 0;
const json = s => { try { return JSON.parse(s); } catch { return null; } };

/** Returns null for unreadable frames; bad or missing fields become null (shown as "--"). */
export function parseTelemetry(raw, receivedAt = Date.now()) {
  const d = json(raw);
  if (!d || typeof d !== 'object' || Array.isArray(d) || !NUMS.some(k => valid(d[k]))) return null;
  const out = { receivedAt, device: String(d.device ?? '--'), line: String(d.line ?? '--'),
    state: STATES.includes(d.state) ? d.state : 'UNKNOWN' };
  for (const k of NUMS) out[k] = valid(d[k]) ? d[k] : null;
  return out;
}
export function parseEvent(raw, receivedAt = Date.now()) {
  const d = json(raw);
  const o = d && typeof d === 'object' ? d : { event: String(d ?? raw).trim() };
  if (!EVENTS.includes(o.event)) return null;
  return { event: o.event, receivedAt, shift_count: valid(o.shift_count) ? o.shift_count : null };
}
export function parseStatus(raw) {
  const d = json(raw);
  const s = String(d?.status ?? d ?? raw).trim().toLowerCase();
  return s === 'online' || s === 'offline' ? s : null;
}
export function formatDuration(s) {
  if (!valid(s)) return '--';
  s = Math.floor(s);
  return [s / 3600, (s % 3600) / 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
}
export const formatCount = n => valid(n) ? n.toLocaleString('en-US') : '--';
export const computeRemaining = (target, today) => valid(target) && target > 0 && valid(today) ? Math.max(0, target - today) : null;
export function targetProgress(target, today, pct) {
  if (!(target > 0)) return { bar: 0, label: 'Not set', done: false };
  const p = valid(pct) ? pct : valid(today) ? today / target * 100 : null;
  return p === null ? { bar: 0, label: '--', done: false } : { bar: Math.min(100, p), label: p.toFixed(1) + '%', done: p >= 100 };
}
export function validateTarget(input) {
  const s = String(input).trim(), n = Number(s);
  return /^\d+$/.test(s) && n >= 1 && n <= 10_000_000 ? n : null;
}
export function validateBrokerUrl(url, pageProtocol = 'http:') {
  const value = String(url ?? '').trim();
  if (!/^wss?:\/\/[^\s]+$/i.test(value)) return 'Enter a valid ws:// or wss:// broker URL.';
  if (pageProtocol === 'https:' && /^ws:\/\//i.test(value)) {
    return 'This page is loaded over HTTPS, so the broker URL must use wss://.';
  }
  return null;
}
export function validateTopicPrefix(topic) {
  const value = String(topic ?? '').trim().replace(/\/+$/, '');
  if (!value || /[+#\s]/.test(value)) return 'Enter a single-line base topic without spaces, +, or #.';
  return null;
}
export function isMqttAuthError(err) {
  const code = Number(err?.code ?? err?.returnCode);
  if (code === 4 || code === 5 || code === 134 || code === 135) return true;
  const msg = String(err?.message ?? err ?? '');
  return /not authorized|bad user ?name|bad password|authentication failed|credentials/i.test(msg);
}
