const PRODUCTION_BUCKET_MS = 5 * 60 * 1000;
const PRODUCTION_WINDOW_MS = 28 * 24 * 60 * 60 * 1000;
export const LIMITS = { telemetry: 720, events: 100, notifications: 100, production: 8064, staleMs: 15000 };
export function createStore() {
  const subs = new Set();
  let notificationId = 0;
  const blank = (notifications = []) => ({ connection: 'disconnected', status: null, latest: null, history: [], production: [], events: [], notifications, badFrames: 0 });
  let s = blank();
  const emit = () => subs.forEach(f => f(s));
  const push = (a, v, max) => { a.push(v); if (a.length > max) a.shift(); };
  return {
    get: () => s,
    subscribe: f => (subs.add(f), () => subs.delete(f)),
    reset() { s = blank(s.notifications); emit(); },
    setConnection(c) { s.connection = c; emit(); },
    setStatus(v) { s.status = v; emit(); },
    addTelemetry(t) {
      const previous = s.latest;
      if (Number.isFinite(t.total_count)) {
        const start = Math.floor(t.receivedAt / PRODUCTION_BUCKET_MS) * PRODUCTION_BUCKET_MS;
        const delta = previous && Number.isFinite(previous.total_count)
          ? Math.max(0, t.total_count - previous.total_count) : 0;
        let bucket = s.production.find(b => b.start === start);
        if (bucket) bucket.count += delta;
        else push(s.production, { start, count: delta }, LIMITS.production);
        const cutoff = start - PRODUCTION_WINDOW_MS;
        s.production = s.production.filter(b => b.start >= cutoff);
      }
      s.latest = t;
      push(s.history, t, LIMITS.telemetry);
      emit();
    },
    addEvent(e) { push(s.events, e, LIMITS.events); emit(); },
    addNotification(n) {
      push(s.notifications, { ...n, id: ++notificationId, read: false }, LIMITS.notifications);
      emit();
    },
    markNotificationRead(id) {
      const n = s.notifications.find(item => item.id === id);
      if (n && !n.read) { n.read = true; emit(); }
    },
    markAllNotificationsRead() {
      if (s.notifications.some(n => !n.read)) {
        s.notifications.forEach(n => { n.read = true; });
        emit();
      }
    },
    clearReadNotifications() {
      const remaining = s.notifications.filter(n => !n.read);
      if (remaining.length !== s.notifications.length) { s.notifications = remaining; emit(); }
    },
    addBadFrame() { s.badFrames++; emit(); }
  };
}
/** OFFLINE, STALE or ONLINE, as in REQ-02 section 4.1. */
export function availability(s, now = Date.now()) {
  if (s.connection !== 'connected' || s.status !== 'online') return 'OFFLINE';
  return !s.latest || now - s.latest.receivedAt > LIMITS.staleMs ? 'STALE' : 'ONLINE';
}
