# 📘 Complete Dashboard, MQTT & Deployment Study Guide (English)

<div align="center">

![Status](https://img.shields.io/badge/Status-Active-green)
![Audience](https://img.shields.io/badge/Audience-Engineering_Team-blue)
![Stack](https://img.shields.io/badge/Stack-HTML_CSS_JS_%7C_Docker_Mosquitto_%7C_Tailscale_Funnel_%7C_GitHub_Pages-orange)
![License](https://img.shields.io/badge/License-Gestell-orange)

**End-to-end engineering playbook explaining every architecture decision, file, command, and lesson learned — from requirements to live production deployment**

*Smart Production Counter — Gestell Company*

> 🌐 **Language:** **English** | [العربية (Arabic Guide)](./dashboard-mqtt-guide.ar.md)

</div>

---

## 📋 Table of Contents

- [1. Big Picture Architecture](#-1-big-picture-architecture)
- [2. Key Engineering Decisions (Why We Chose This Stack)](#-2-key-engineering-decisions-why-we-chose-this-stack)
- [3. Phase A — Requirements First (`dashboard/docs/`)](#-3-phase-a--requirements-first-dashboarddocs)
- [4. Phase B — Dashboard Code, Auth & Tests (`dashboard/firmware/`)](#-4-phase-b--dashboard-code-auth--tests-dashboardfirmware)
- [5. Phase C — Isolated Docker Mosquitto Server (`mosquitto/`)](#-5-phase-c--isolated-docker-mosquitto-server-mosquitto)
- [6. Phase D — Permanent Public `wss://` URL via Tailscale Funnel](#-6-phase-d--permanent-public-wss-url-via-tailscale-funnel)
- [7. Phase E — Automated GitHub Pages Deployment](#-7-phase-e--automated-github-pages-deployment)
- [8. Phase F — Linking ESP32 Firmware & Team Collaboration](#-8-phase-f--linking-esp32-firmware--team-collaboration)
- [9. Future Project Decision Matrix (Cheat Sheet)](#-9-future-project-decision-matrix-cheat-sheet)
- [10. Daily Operations & Troubleshooting](#-10-daily-operations--troubleshooting)

---

## 🏗️ 1. Big Picture Architecture

The **Smart Production Counter** separates **hardware counting** (ESP32), **message routing** (MQTT Broker), **public secure exposure** (TLS WebSocket Funnel), and **visualization** (Static Web Dashboard):

```
┌───────────────────────────┐   MQTT TCP (1883)    ┌──────────────────────────────┐
│  ESP32 Device             │ ───────────────────► │  Docker: spc-mosquitto       │
│  (config/include/         │ ◄─────────────────── │  • Port 1883 (MQTT TCP)      │
│   secrets.h)              │   cmd: new_shift /   │  • Port 9001 (WebSockets)    │
└───────────────────────────┘   set_target         │  • Auth: passwd + ACL        │
                                                   └──────────────┬───────────────┘
                                                                  │ Docker Network: spc-net
                                                                  │ http://spc-mosquitto:9001
                                                                  ▼
┌───────────────────────────┐   WSS (TLS 443)      ┌──────────────────────────────┐
│  GitHub Pages Dashboard   │ ◄──────────────────► │  Docker: spc-tailscale       │
│  (https://.../dashboard)  │   mqtt.min.js        │  • Tailscale Funnel (HTTPS)  │
│  • Zero secrets in code   │                      │  • Permanent *.ts.net domain │
└───────────────────────────┘                      └──────────────────────────────┘
```

### Why These Ports & Protocols?
- **ESP32 (`1883` TCP):** Microcontrollers use lightweight TCP sockets (`mqtt://<BROKER_IP>:1883`).
- **Browsers (`9001` WebSocket → `443` WSS):** Web browsers **cannot** open raw TCP connections to port `1883`. They must use MQTT over WebSockets (`ws://` on `http://` LANs, or encrypted **`wss://`** on `https://` public sites).

---

## 🧠 2. Key Engineering Decisions (Why We Chose This Stack)

| Decision | Options Considered | What We Chose & Why |
| :--- | :--- | :--- |
| **Dashboard Hosting** | 1) Embedded web server inside ESP32 flash<br>2) Independent static Web App over MQTT WebSockets | **Independent Web App** — Keeps ESP32 RAM/flash free, supports unlimited simultaneous viewers (office, wallboard TV, mobile), includes a built-in Demo Simulator, and scales to Phase 2 multi-machine monitoring. |
| **Frontend Tech** | 1) React / Vue + Vite build pipeline<br>2) Zero-build Vanilla HTML5 + CSS3 + ES Modules | **Zero-build Vanilla HTML/CSS/JS** — No `npm install`, no bundler maintenance, runs directly from any static host (`python3 -m http.server`, GitHub Pages, Nginx) with `inter.woff2` and `mqtt.min.js` bundled locally for offline LAN reliability. |
| **Broker Deployment** | 1) Every developer installs Mosquitto in `/etc/mosquitto`<br>2) Managed Cloud (HiveMQ/EMQX)<br>3) One isolated Docker Mosquitto | **Isolated Docker Mosquitto** — Avoids multi-server fragmentation across 4 developers, never pollutes host `/etc/` or conflicts with other projects, and stays 100% free and under owner control. |
| **Public `wss://` Tunnel** | 1) Cloudflare Quick Tunnel (`trycloudflare.com`)<br>2) `ngrok` free static domain<br>3) Cloudflare Named Tunnel on `gestell-co.com`<br>4) **Tailscale Funnel in Docker** | **Tailscale Funnel in Docker** — Gives a **permanent `wss://` URL** across restarts without modifying the company's live website DNS (`gestell-co.com`), and avoids `ngrok`'s `ERR_NGROK_6024` browser warning page that breaks WebSocket handshakes. |
| **Domain Protection** | Moving `gestell-co.com` nameservers vs leaving `gestell-co.com` untouched | **Left `gestell-co.com` untouched** — Protects the live company website (`@`, `www`, `apply`, SPF/DMARC) from DNS migration risks; custom subdomain (`counter.gestell-co.com`) only needs a single `CNAME` record if desired later. |

---

## 📋 3. Phase A — Requirements First (`dashboard/docs/`)

Before writing UI code, we authored 5 requirement documents (`REQ-01` through `REQ-05`) inside [`dashboard/docs/`](../dashboard/docs/):

| Document | Purpose | Key Contract / Rule Defined |
| :--- | :--- | :--- |
| [REQ-01-PRD.md](../dashboard/docs/REQ-01-PRD.md) | Product Requirements | Personas, Phase 1 vs Phase 2 scope, explicit non-OEE / observe-only boundaries, `FR-01`..`FR-17`, `NFR-01`..`NFR-06`. |
| [REQ-02-ARCHITECTURE.md](../dashboard/docs/REQ-02-ARCHITECTURE.md) | Technical Architecture | Transport adapter isolation (`mqttAdapter` vs `simulatorAdapter`), `ONLINE` / `OFFLINE` / `STALE` (`> 15 s`) state machine, bounded memory buffers for 24h wallboards. |
| [REQ-03-DATA-CONTRACT.md](../dashboard/docs/REQ-03-DATA-CONTRACT.md) | MQTT & Data Contract | Topics (`telemetry`, `event`, `status`, `cmd`), exact 13-field telemetry JSON schema, event formats, and `new_shift` / `set_target` command envelopes. |
| [REQ-04-UI-UX-SPEC.md](../dashboard/docs/REQ-04-UI-UX-SPEC.md) | UI/UX & Wireframe | Dark default + Light toggle, Gestell branding, status color semantics matching physical LEDs, confirmation modals, responsive breakpoints. |
| [REQ-05-TEST-ACCEPTANCE.md](../dashboard/docs/REQ-05-TEST-ACCEPTANCE.md) | Test & Acceptance | Unit tests (`UT-01`..`UT-05`), MQTT E2E tests (`E2E-01`..`E2E-08`), failure mode tests (`RF-01`..`RF-05`), Definition of Done. |

> **Team Lesson:** Defining `REQ-03-DATA-CONTRACT.md` first allows the Dashboard team and ESP32 Firmware team to work in parallel without guessing JSON field names or topic structures.

---

## 💻 4. Phase B — Dashboard Code, Auth & Tests (`dashboard/firmware/`)

### 4.1 Folder Structure & Responsibilities

```text
dashboard/firmware/
├── index.html                   # Login screen (#loginView), App shell (#appShell), modals
├── styles/main.css              # CSS custom properties (Dark default + [data-theme=light]), responsive grid
├── start.bat                    # Windows one-click local HTTP server (http://localhost:8000)
├── package.json                 # Enables ES modules for `node --test`
├── assets/
│   ├── gestell-logo.png         # Full Gestell logo (Login screen)
│   ├── gestell-mark.png         # Compact Gestell mark (Header + favicon)
│   └── vendor/
│       ├── inter.woff2          # Local font (works offline)
│       └── mqtt.min.js          # Local mqtt.js 5.10.1 bundle (works offline)
├── js/
│   ├── config.js                # Pre-upload settings: brokerUrl, baseTopic, allowDemoMode (NO passwords!)
│   ├── main.js                  # App bootstrap, auth session handling, modals, theme, 1 s stale ticker
│   ├── adapters/
│   │   ├── mqttAdapter.js       # MQTT over WebSocket client, CONNACK auth gate, exponential backoff
│   │   └── simulatorAdapter.js  # Built-in 5 s telemetry + state machine simulator for offline UI testing
│   ├── domain/domain.js         # Pure parsers, validators (validateBrokerUrl, validateTarget, isMqttAuthError)
│   ├── state/store.js           # Reactive store + bounded buffers (720 telemetry, 100 events, 100 notices)
│   └── ui/render.js             # Safe DOM rendering via textContent, SVG production chart, 30-min timeline
└── tests/dashboard.test.js      # 8 Node unit tests covering domain parsers, auth validators & store limits
```

### 4.2 How Authentication Works Without Secrets in Git
Because a static web app's JavaScript is visible to anyone who opens the page:
1. **Zero passwords in `config.js`:** `js/config.js` only holds the public broker URL (`brokerUrl`), default topic (`baseTopic`), and `allowDemoMode`.
2. **Real broker validation (`CONNACK`):** Clicking **Sign in** attempts a real MQTT connection with the entered `username` and `password`.
   - `#appShell` remains `hidden` until Mosquitto returns a successful `connect` (`CONNACK`).
   - Invalid credentials trigger `isMqttAuthError` and display `"Invalid username or password."` inside `#loginView`.
3. **Session storage:** Unchecked *"Keep me signed in"* stores credentials in `sessionStorage` (cleared when the tab closes); checked stores in `localStorage`. Clicking **Logout** clears both storages, disconnects MQTT, and wipes the password field.
4. **HTTPS Mixed Content guard:** `validateBrokerUrl()` blocks plain `ws://` URLs when the page is loaded over `https://`.

### 4.3 Running Locally & Testing
```bash
# Run local HTTP server (ES modules cannot run via file://)
cd dashboard/firmware
python3 -m http.server 8000     # open http://localhost:8000

# Run unit tests (Node 18+)
node --test tests/*.test.js
```

---

## 🐳 5. Phase C — Isolated Docker Mosquitto Server (`mosquitto/`)

To ensure **zero host OS pollution** (nothing installed into `/etc/mosquitto/`) and **zero team conflicts**, the broker lives inside `mosquitto/` at the repository root and is **excluded from Git** via `.gitignore` (`/mosquitto/`).

### 5.1 Files Inside `mosquitto/`
- `config/mosquitto.conf`:
  - `listener 1883 0.0.0.0` (`protocol mqtt`) for ESP32 devices on LAN
  - `listener 9001 0.0.0.0` (`protocol websockets`) for browser dashboards
  - `allow_anonymous false`, `password_file /mosquitto/config/passwd`, `acl_file /mosquitto/config/acl`
  - `persistence true` (`persistence_location /mosquitto/data/`)
- `config/acl`:
  - `esp32-line-a`: `write` to `telemetry`, `event`, `status`; `read` from `cmd`
  - `dash-supervisor`: `read` from `factory/+/telemetry|event|status`; `write` to `factory/+/cmd`
- `config/passwd`: Created via `mosquitto_passwd` (`chmod 600`), never committed to Git.
- `start.sh`: Creates isolated Docker network `spc-net` and starts `spc-mosquitto` (`eclipse-mosquitto:2`) with `--restart unless-stopped`.
- `stop.sh`: Stops and removes running containers (`spc-tailscale`, `spc-mosquitto`) and network `spc-net` while preserving `data/` and `tailscale/state/`.
- `users.sh`: Helper to add or rotate user passwords (`./mosquitto/users.sh <username>`).

### 5.2 Host Conflict Lesson Learned
When we first ran `./mosquitto/start.sh`, port `1883` failed with `address already in use` because a system `mosquitto.service` was active on the host, and Docker needed user group access:
```bash
sudo usermod -aG docker $USER
newgrp docker                     # or log out & log back in
sudo systemctl stop mosquitto
sudo systemctl disable mosquitto  # keeps host OS clean on reboot
./mosquitto/start.sh
```

---

## 🔒 6. Phase D — Permanent Public `wss://` URL via Tailscale Funnel

### 6.1 Why `wss://` Was Needed & Why Tailscale Funnel Won
- GitHub Pages serves over `https://`, so browsers enforce `wss://` (TLS WebSockets).
- Cloudflare Quick Tunnel (`trycloudflare.com`) generates a **new random URL** every time the container restarts.
- `ngrok` free tier injects an HTML interstitial warning page (`ERR_NGROK_6024`) on the WebSocket HTTP GET handshake, breaking `mqtt.js`.
- **Tailscale Funnel in Docker (`tailscale/tailscale:stable`)** solves all three:
  1. Runs completely inside Docker on `spc-net` (`TS_USERSPACE=true`, `TS_SERVE_CONFIG=/config/serve.json`).
  2. Persists node identity & Let's Encrypt TLS certificates in `mosquitto/tailscale/state/`, keeping **`wss://spc-mosquitto.<tailnet>.ts.net` permanent across restarts**.
  3. Proxies `HTTPS :443` directly to `http://spc-mosquitto:9001` cleanly (`HTTP/1.1 101 Switching Protocols` + `MQTT CONNACK`).

### 6.2 Setup Steps Performed
1. In Tailscale Admin Console (`login.tailscale.com`):
   - **DNS:** Kept `MagicDNS` enabled and clicked **Enable HTTPS...** under **HTTPS Certificates**.
   - **Settings → Keys:** Generated a **Reusable** Auth Key (`tskey-auth-...`) and saved it to gitignored `mosquitto/.tailscale-authkey` (`chmod 600`).
2. Ran `./mosquitto/funnel.sh`, then opened the one-time Funnel approval link printed in logs to enable Funnel on the tailnet.
3. Verified public connectivity:
   - `docker exec spc-tailscale tailscale funnel status` showed `Funnel on` → `proxy http://spc-mosquitto:9001`.
   - Browser login test against `wss://spc-mosquitto.tail196284.ts.net` succeeded with `Live MQTT`, `Broker connected`, and `Device ONLINE`.

---

## 🚀 7. Phase E — Automated GitHub Pages Deployment

File: [`.github/workflows/deploy-dashboard.yml`](../.github/workflows/deploy-dashboard.yml)

### How It Works
1. Triggers on pushes to `Master` touching `dashboard/firmware/**` or the workflow file (plus manual `workflow_dispatch`).
2. Checks out `Master` using **`actions/checkout@v6`** with `ref: Master` and `fetch-depth: 0` *(Note: `checkout@v4` failed with `exit code 128` / `couldn't find remote ref` during shallow SHA fetch and triggered Node 20 deprecation warnings; `v6` + explicit branch ref fixed both).*
3. Runs `node --test tests/*.test.js` on Node 22 so broken code never deploys.
4. Packages **only** `dashboard/firmware` via `actions/upload-pages-artifact@v3` and deploys via `actions/deploy-pages@v4`.
5. In GitHub Repo **Settings → Pages → Source**, set to **`GitHub Actions`**.
6. Live URL: `https://gestell-solution.github.io/iot-production-counter/`.

### Optional Custom Subdomain (`counter.gestell-co.com`)
Without touching the main website (`@`, `www`, `apply`) or nameservers in Namecheap:
1. Add one `CNAME` record in Namecheap Advanced DNS: `Host = counter`, `Value = gestell-solution.github.io.`.
2. Enter `counter.gestell-co.com` in GitHub **Settings → Pages → Custom domain** and enable **Enforce HTTPS**.

---

## 🔧 8. Phase F — Linking ESP32 Firmware & Team Collaboration

### 8.1 Firmware Configuration (`config/include/`)
- [`counter_defaults.h`](../firmware/Src/esp32-iot-smart-production-counter/config/include/counter_defaults.h): Defines line identity, all 4 MQTT topics (`factory/line-a/telemetry|event|status|cmd`), timing defaults (`50 ms` debounce, `30 s` idle timeout, `5000 ms` telemetry interval), and optionally includes `secrets.h` via `__has_include`.
- [`secrets.h.example`](../firmware/Src/esp32-iot-smart-production-counter/config/include/secrets.h.example): Safe template committed to Git.
- `secrets.h` *(gitignored)*: Holds local Wi-Fi credentials, `SPC_MQTT_BROKER_URI` (`mqtt://<LAPTOP_LAN_IP>:1883`), and `esp32-line-a` credentials.

### 8.2 Team Collaboration Rules
- **Remote developers (e.g., Alexandria):** Only need the GitHub Pages URL + `dash-supervisor` credentials. If testing separate simulated lines on the shared broker, switch **Base topic** in Settings to `factory/dev-<name>`.
- **Zero code changes on server restart:** Restarting Docker (`./mosquitto/funnel.sh`) keeps the exact same `wss://` URL — no edits to `config.js` or re-deploys needed.
- **Only thing that can change:** Your laptop's local Wi-Fi IP (`192.168.1.5`) for the ESP32 if your router reassigns it via DHCP (fix by setting a DHCP Reservation in the router).

---

## 🧭 9. Future Project Decision Matrix (Cheat Sheet)

Use this table at the start of any new IoT project to pick the right setup in 5 minutes:

| Project Scenario | Recommended Broker | Tunnel / Public Access | Dashboard Hosting |
| :--- | :--- | :--- | :--- |
| **1. UI Demo / No Hardware Yet** | Built-in `simulatorAdapter.js` | None needed | Local `http.server` or GitHub Pages |
| **2. Team Dev / Owner Laptop as Server** | **Isolated Docker Mosquitto** (`mosquitto/`) | **Docker Tailscale Funnel** (permanent `wss://`, 0 host installs) | **GitHub Pages** (`actions/upload-pages-artifact`) |
| **3. Always-On 24/7 Cloud Production** | Docker Mosquitto on a **VPS** (or Managed EMQX/HiveMQ Cloud) | Reverse proxy (Nginx / Caddy SSL `wss://`) on VPS domain | Cloudflare Pages / GitHub Pages / VPS Nginx |
| **4. Factory Floor Offline LAN (No Internet)** | Docker Mosquitto on factory PC / Raspberry Pi (`ws://192.168.x.x:9001`) | None (LAN only) | Static Nginx / Python server on same factory PC |

---

## 🩺 10. Daily Operations & Troubleshooting

| Task / Issue | Command / Fix |
| :--- | :--- |
| **Start Broker + Permanent Funnel** | `./mosquitto/funnel.sh` |
| **Stop Broker + Funnel cleanly** | `./mosquitto/stop.sh` |
| **Add / change MQTT user password** | `./mosquitto/users.sh <username>` then `./mosquitto/start.sh` |
| **Check running containers** | `docker ps` (expect `spc-mosquitto` and `spc-tailscale`) |
| **Check Funnel status** | `docker exec spc-tailscale tailscale funnel status` |
| **Inspect Mosquitto logs** | `docker logs -f spc-mosquitto` |
| **Test MQTT publish from CLI** | `mosquitto_pub -h 127.0.0.1 -p 1883 -u esp32-line-a -P "<PASS>" -t "factory/line-a/status" -r -m "online"` |
| **Clear retained test topic** | `mosquitto_pub -h 127.0.0.1 -p 1883 -u esp32-line-a -P "<PASS>" -t "factory/line-a/status" -r -n` |
| **Dashboard works locally, fails on HTTPS** | Ensure `brokerUrl` starts with `wss://` (not `ws://`) and Funnel shows `(Funnel on)` |

---

[⬅️ Back to Documentation Index](./README.md) · [📊 Dashboard README](../dashboard/README.md) · [🇸🇦 النسخة العربية](./dashboard-mqtt-guide.ar.md)
