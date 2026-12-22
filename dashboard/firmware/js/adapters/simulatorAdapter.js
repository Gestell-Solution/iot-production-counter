// Emits the same raw strings a broker would, so the parsers are exercised too.
export function createSimulator(cb) {
  let timer, n, d, at;
  const event = e => cb.onEvent(JSON.stringify({ event: e, shift_count: d.shift_count, today_count: d.today_count }), at);
  const send = () => cb.onTelemetry(JSON.stringify({ ...d, target_pct: +(d.today_count / d.target * 100).toFixed(1) }), at);
  const state = s => { if (d.state !== s) { if (s === 'STOPPED') d.stops++; d.state = s; event('MACHINE_' + s); } };
  const shift = () => Object.assign(d, { state: 'WAITING', shift_count: 0, runtime_s: 0, downtime_s: 0, stops: 0 });
  let recent = [];
  function tick() {
    n++;
    if (at) at += 1000;
    const phase = n % 420;               // 6 min running, then a 1 min stoppage
    if (n > 5) state(phase >= 360 ? 'STOPPED' : 'RUNNING');
    let made = 0;
    if (d.state === 'RUNNING') {
      d.runtime_s++;
      made = Math.random() < 0.45 + 0.08 * Math.sin(n / 90) ? 1 : 0;
      if (made) { d.shift_count++; d.total_count++; d.today_count++; if (d.today_count === d.target) event('TARGET_REACHED'); }
    } else if (d.state === 'STOPPED') d.downtime_s++;
    recent.push(made); if (recent.length > 3600) recent.shift();
    d.rate_ppm = recent.slice(-60).reduce((a, b) => a + b, 0);
    d.last_hour = recent.reduce((a, b) => a + b, 0);
    if (n % 5 === 0) send();
  }
  return {
    connect() {
      n = 0; recent = [];
      d = { device: 'spc-sim-01', line: 'line-a', total_count: 148920, today_count: 3120, rate_ppm: 0, last_hour: 0, target: 5000 };
      shift();
      cb.onConnection('connected'); cb.onStatus('online');
      at = Date.now() - 1800000;
      for (let i = 0; i < 1800; i++) tick();
      at = undefined; send();
      timer = setInterval(tick, 1000);
    },
    disconnect() { clearInterval(timer); },
    publish({ cmd, value }) {
      if (cmd === 'new_shift') { shift(); n = 0; event('SHIFT_RESET'); }
      if (cmd === 'set_target') { d.target = value; if (d.today_count >= value) event('TARGET_REACHED'); }
      send();
      return Promise.resolve();
    }
  };
}
