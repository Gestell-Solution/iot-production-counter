import test from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../js/domain/domain.js';
import { createStore, availability } from '../js/state/store.js';

const frame = { device: 'a', line: 'line-a', state: 'RUNNING', total_count: 9, shift_count: 2, today_count: 3, rate_ppm: 28, last_hour: 4, runtime_s: 5, downtime_s: 0, stops: 0, target: 10, target_pct: 30 };

test('UT-01 telemetry parser', () => {
  assert.equal(d.parseTelemetry(JSON.stringify({ ...frame, reject_count: 1 })).shift_count, 2);
  for (const bad of ['{oops', 'null', '[]', '{}']) assert.equal(d.parseTelemetry(bad), null);
  const t = d.parseTelemetry('{"shift_count":-1,"rate_ppm":"NaN","stops":1,"state":"X"}');
  assert.deepEqual([t.shift_count, t.rate_ppm, t.state], [null, null, 'UNKNOWN']);
});
test('UT-02 event and status parsers', () => {
  assert.equal(d.parseEvent('{"event":"MACHINE_STOPPED"}', 7).receivedAt, 7);
  assert.equal(d.parseEvent('SHIFT_RESET').event, 'SHIFT_RESET');
  assert.equal(d.parseEvent('nope'), null);
  assert.equal(d.parseStatus(' Online '), 'online');
  assert.equal(d.parseStatus('{"status":"offline"}'), 'offline');
});
test('UT-03 durations', () => assert.deepEqual([0, 3665, 90061].map(d.formatDuration), ['00:00:00', '01:01:05', '25:01:01']));
test('UT-04 target math', () => {
  assert.equal(d.targetProgress(0, 5).label, 'Not set');
  assert.deepEqual(d.targetProgress(100, 115, 115), { bar: 100, label: '115.0%', done: true });
  assert.equal(d.targetProgress(5000, 3120).label, '62.4%');
  assert.equal(d.computeRemaining(100, 115), 0);
  for (const bad of ['0', '-50', 'abc', '1.5']) assert.equal(d.validateTarget(bad), null);
});
test('UT-05 bounded buffers and staleness', () => {
  const s = createStore();
  for (let i = 0; i < 1000; i++) s.addTelemetry({ receivedAt: i });
  for (let i = 0; i < 200; i++) s.addEvent({ i });
  assert.deepEqual([s.get().history.length, s.get().events.length], [720, 100]);
  s.setConnection('connected'); s.setStatus('online');
  assert.equal(availability(s.get(), 999 + 15000), 'ONLINE');
  assert.equal(availability(s.get(), 999 + 15001), 'STALE');
  s.setStatus('offline');
  assert.equal(availability(s.get()), 'OFFLINE');
});
test('production history counts observed lifetime-count increases by five-minute bucket', () => {
  const s = createStore();
  s.addTelemetry({ total_count: 10, receivedAt: 1 });
  s.addTelemetry({ total_count: 13, receivedAt: 2 });
  s.addTelemetry({ total_count: 2, receivedAt: 300001 });
  s.addTelemetry({ total_count: 5, receivedAt: 300002 });
  assert.deepEqual(s.get().production, [
    { start: 0, count: 3 },
    { start: 300000, count: 3 }
  ]);
  s.reset();
  assert.deepEqual(s.get().production, []);
});
test('notification inbox tracks read state, clears read items, and survives adapter reset', () => {
  const s = createStore();
  s.addNotification({ message: 'Machine stopped', tone: 'warning', receivedAt: 1 });
  s.addNotification({ message: 'Target achieved', tone: 'success', receivedAt: 2 });
  const [first, second] = s.get().notifications;
  s.markNotificationRead(first.id);
  s.reset();
  assert.equal(s.get().notifications.length, 2);
  assert.equal(s.get().notifications[0].read, true);
  s.clearReadNotifications();
  assert.deepEqual(s.get().notifications.map(n => n.id), [second.id]);
  s.markAllNotificationsRead();
  assert.equal(s.get().notifications[0].read, true);
  for (let i = 0; i < 105; i++) s.addNotification({ message: `Notice ${i}`, tone: 'info', receivedAt: i });
  assert.equal(s.get().notifications.length, 100);
  assert.equal(s.get().notifications.at(-1).message, 'Notice 104');
});
test('auth and broker connection validators', () => {
  assert.equal(d.validateBrokerUrl('ws://localhost:9001'), null);
  assert.equal(d.validateBrokerUrl('wss://broker.example.com:8884/mqtt', 'https:'), null);
  assert.ok(d.validateBrokerUrl('ws://localhost:9001', 'https:'));
  assert.ok(d.validateBrokerUrl('http://localhost:9001'));
  assert.equal(d.validateTopicPrefix('factory/line-a/'), null);
  assert.ok(d.validateTopicPrefix('factory/+/telemetry'));
  assert.ok(d.validateTopicPrefix(''));
  assert.equal(d.isMqttAuthError({ code: 5 }), true);
  assert.equal(d.isMqttAuthError(new Error('Connection refused: Not authorized')), true);
  assert.equal(d.isMqttAuthError(new Error('ECONNREFUSED')), false);
});
