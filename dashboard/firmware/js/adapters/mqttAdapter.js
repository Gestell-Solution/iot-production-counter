import { isMqttAuthError } from '../domain/domain.js';

// Local copy first (works on an offline LAN), CDN as fallback.
const SOURCES = [new URL('../../assets/vendor/mqtt.min.js', import.meta.url).href, 'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js'];
const load = src => new Promise((ok, no) => {
  const el = Object.assign(document.createElement('script'), { src, onload: ok, onerror: no });
  document.head.append(el);
});

export function createMqtt(cb, cfg) {
  let client, closed = false, delay = 1000, authenticated = false, connectTimer;
  const base = cfg.topic.trim().replace(/\/+$/, '');
  const clearConnectTimer = () => { if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; } };

  return {
    async connect() {
      cb.onConnection('connecting');
      try {
        if (!globalThis.mqtt) await load(SOURCES[0]).catch(() => load(SOURCES[1]));
        if (closed) return;
        client = globalThis.mqtt.connect(cfg.url, {
          username: cfg.username || undefined,
          password: cfg.password || undefined,
          clientId: 'spc-dash-' + Math.random().toString(16).slice(2, 10),
          reconnectPeriod: delay,
          connectTimeout: 8000
        });
      } catch (e) {
        cb.onConnection('disconnected');
        cb.onAuthError?.('Could not initialize MQTT client. Check the broker URL.');
        return;
      }

      connectTimer = setTimeout(() => {
        if (!authenticated && !closed) {
          closed = true;
          client?.end(true);
          cb.onConnection('disconnected');
          cb.onAuthError?.('Connection timed out. Check the broker URL and ensure the broker is running.');
        }
      }, 9000);

      client.on('connect', () => {
        authenticated = true;
        clearConnectTimer();
        delay = client.options.reconnectPeriod = 1000;
        cb.onConnection('connected');
        client.subscribe(['telemetry', 'event', 'status'].map(c => `${base}/${c}`), { qos: 1 });
      });
      client.on('reconnect', () => {
        if (!authenticated) return;
        delay = client.options.reconnectPeriod = Math.min(delay * 2, 30000);
      });
      client.on('close', () => {
        if (!closed && authenticated) cb.onConnection('reconnecting');
      });
      client.on('error', e => {
        if (isMqttAuthError(e)) {
          closed = true;
          clearConnectTimer();
          client?.end(true);
          cb.onConnection('disconnected');
          cb.onAuthError?.('Invalid username or password.');
          return;
        }
        if (!authenticated) {
          closed = true;
          clearConnectTimer();
          client?.end(true);
          cb.onConnection('disconnected');
          cb.onAuthError?.(`Broker connection failed: ${e?.message || 'Unable to reach broker.'}`);
          return;
        }
        cb.onError?.(e.message);
      });
      client.on('message', (topic, payload) => {
        const handler = { telemetry: cb.onTelemetry, event: cb.onEvent, status: cb.onStatus }[topic.slice(base.length + 1)];
        handler?.(payload.toString());
      });
    },
    disconnect() {
      closed = true;
      clearConnectTimer();
      client?.end(true);
    },
    publish: cmd => new Promise((ok, no) => {
      if (!client?.connected) return no(new Error('Broker is not connected'));
      client.publish(`${base}/cmd`, JSON.stringify(cmd), { qos: 1 }, e => e ? no(e) : ok());
    })
  };
}
