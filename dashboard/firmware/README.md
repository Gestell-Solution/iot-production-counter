# Smart Production Counter dashboard (Gestell)

Zero-build HTML, CSS and ES modules.

## Run
    cd dashboard/firmware
    python3 -m http.server 8000     # open http://localhost:8000
    # Or on Windows, double-click start.bat

Opening `index.html` directly from disk does not work (ES modules need HTTP).

On load, the dashboard opens the **Sign In** screen:
- Enter your MQTT **Username** and **Password** to connect to the configured broker, or click **Open Demo Simulator** for local UI testing without a broker.
- Before uploading `dashboard/firmware/` to a domain or server, set the default `brokerUrl` and `baseTopic` in `js/config.js` (never store passwords in `config.js`).

The production chart has hourly, daily, and weekly views. Its history is collected only while the page is open and is cleared on reload; it is not a substitute for the planned database-backed history.

## Real broker

### Option 1 — Isolated Docker Mosquitto + Permanent Tailscale Funnel (Current Team/Demo Setup)
- Full step-by-step architecture, Docker isolation, Tailscale Funnel (`wss://`), and GitHub Pages CI/CD guide:
  - English: [../../docs/dashboard-mqtt-guide.md](../../docs/dashboard-mqtt-guide.md)
  - العربية: [../../docs/dashboard-mqtt-guide.ar.md](../../docs/dashboard-mqtt-guide.ar.md)

### Option 2 — Local Factory LAN (Mosquitto)
Mosquitto needs both TCP (`1883` for ESP32) and WebSocket (`9001` for the browser):

    listener 1883 0.0.0.0
    protocol mqtt

    listener 9001 0.0.0.0
    protocol websockets

    allow_anonymous false
    password_file /etc/mosquitto/passwd
    acl_file /etc/mosquitto/acl

See the full setup, `mosquitto_passwd` user creation, firewall rules, and CLI simulation guide in [../../docs/mosquitto-setup.md](../../docs/mosquitto-setup.md).

Credentials are kept in this browser's `localStorage` (unencrypted). Use `wss://` outside a trusted LAN.

## Tests (Node 18+)
    node --test tests/*.test.js      # from dashboard/firmware/

`mqtt.js` 5.10.1 is bundled in `assets/vendor/`. Replace `assets/gestell-logo.png` to change the logo.
