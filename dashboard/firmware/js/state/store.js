export const LIMITS = { telemetry: 720, events: 100, staleMs: 15000 };
export function createStore() {
  const subs = new Set();
  const blank = () => ({ connection: 'disconnected', status: null, latest: null, history: [], events: [], badFrames: 0 });
  let s = blank();
  const emit = () => subs.forEach(f => f(s));
  const push = (a, v, max) => { a.push(v); if (a.length > max) a.shift(); };
  return {
    get: () => s,
    subscribe: f => (subs.add(f), () => subs.delete(f)),
    reset() { s = blank(); emit(); },
    setConnection(c) { s.connection = c; emit(); },
    setStatus(v) { s.status = v; emit(); },
    addTelemetry(t) { s.latest = t; push(s.history, t, LIMITS.telemetry); emit(); },
    addEvent(e) { push(s.events, e, LIMITS.events); emit(); },
    addBadFrame() { s.badFrames++; emit(); }
  };
}
/** OFFLINE, STALE or ONLINE, as in REQ-02 section 4.1. */
export function availability(s, now = Date.now()) {
  if (s.connection !== 'connected' || s.status !== 'online') return 'OFFLINE';
  return !s.latest || now - s.latest.receivedAt > LIMITS.staleMs ? 'STALE' : 'ONLINE';
}
