// Local copy first (works on an offline LAN), CDN as fallback.
const SOURCES = [new URL('../../assets/vendor/mqtt.min.js', import.meta.url).href, 'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js'];
const load = src => new Promise((ok, no) => {
  const el = Object.assign(document.createElement('script'), { src, onload: ok, onerror: no });
  document.head.append(el);
});

export function createMqtt(cb, cfg) {
  let client, closed = false, delay = 1000;
  const base = cfg.topic.replace(/\/+$/, '');
  return {
    async connect() {
      cb.onConnection('connecting');
      try {
        if (!globalThis.mqtt) await load(SOURCES[0]).catch(() => load(SOURCES[1]));
        if (closed) return;
        client = globalThis.mqtt.connect(cfg.url, { username: cfg.username || undefined, password: cfg.password || undefined,
          clientId: 'spc-dash-' + Math.random().toString(16).slice(2, 10), reconnectPeriod: delay });
      } catch (e) { cb.onConnection('disconnected'); cb.onError('Could not connect. Check the broker URL.'); return; }
      client.on('connect', () => {
        delay = client.options.reconnectPeriod = 1000;
        cb.onConnection('connected');
        client.subscribe(['telemetry', 'event', 'status'].map(c => `${base}/${c}`), { qos: 1 });
      });
      client.on('reconnect', () => { delay = client.options.reconnectPeriod = Math.min(delay * 2, 30000); });
      client.on('close', () => { if (!closed) cb.onConnection('reconnecting'); });
      client.on('error', e => cb.onError(e.message));
      client.on('message', (topic, payload) => {
        const handler = { telemetry: cb.onTelemetry, event: cb.onEvent, status: cb.onStatus }[topic.slice(base.length + 1)];
        handler?.(payload.toString());
      });
    },
    disconnect() { closed = true; client?.end(true); },
    publish: cmd => new Promise((ok, no) => {
      if (!client?.connected) return no(new Error('Broker is not connected'));
      client.publish(`${base}/cmd`, JSON.stringify(cmd), { qos: 1 }, e => e ? no(e) : ok());
    })
  };
}
