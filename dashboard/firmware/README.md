# Smart Production Counter dashboard (Gestell)

Zero-build HTML, CSS and ES modules.

## Run
    cd dashboard
    python3 -m http.server 8000     # open http://localhost:8000

It starts in **Demo simulator** mode. Opening `index.html` directly from disk does not work (ES modules need HTTP).

The production chart has hourly, daily, and weekly views. Its history is collected only while the page is open and is cleared on reload; it is not a substitute for the planned database-backed history.

## Real broker
Mosquitto needs a WebSocket listener:

    listener 9001
    protocol websockets
    password_file /etc/mosquitto/passwd
    allow_anonymous false

Then open Settings, pick **MQTT WebSocket**, enter `ws://<broker>:9001`, credentials and base topic (`factory/line-a`).
Credentials are kept in this browser's `localStorage` (unencrypted). Use `wss://` outside a trusted LAN.

## Tests (Node 18+)
    node --test tests/*.test.js      # from dashboard/

`mqtt.js` 5.10.1 is bundled in `assets/vendor/`. Replace `assets/gestell-logo.png` to change the logo.
