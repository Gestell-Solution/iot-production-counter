# 🏗️ REQ-02: System & Technical Architecture

<div align="center">

![Status](https://img.shields.io/badge/Status-Draft-blue)
![Protocol](https://img.shields.io/badge/Protocol-MQTT_over_WebSocket_%7C_HTTP-green)
![Project](https://img.shields.io/badge/Project-Smart_Production_Counter-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Deployment topologies, frontend/transport architecture, state management, and security boundaries**

*Smart Production Counter - Gestell Company*

</div>

---

## 📑 Table of Contents

- [1. Architectural Context](#1-architectural-context)
- [2. Deployment Topologies](#2-deployment-topologies)
- [3. Recommended Frontend Architecture](#3-recommended-frontend-architecture)
- [4. Data & State Lifecycle](#4-data--state-lifecycle)
- [5. Edge Cases & Resilience](#5-edge-cases--resilience)
- [6. Security & Network Architecture](#6-security--network-architecture)
- [7. Tech Stack Recommendation](#7-tech-stack-recommendation)

---

## 1. Architectural Context

Per [../../docs/architecture.md](../../docs/architecture.md), the ESP32 firmware operates independently of the network for core counting, OLED rendering, LEDs, and buzzer alerts. The Dashboard is an **observer and remote command client** connected over Wi-Fi/LAN.

```
┌──────────────────┐        MQTT (TCP/TLS)        ┌──────────────────────┐
│  ESP32 Device(s) │ ───────────────────────────► │     MQTT Broker      │
│  (factory/line-a)│ ◄─────────────────────────── │ Mosquitto / HiveMQ   │
└──────────────────┘       cmd: new_shift /       └──────────┬───────────┘
                           set_target                        │
                                                             │ MQTT over WS/WSS
                                                             ▼
                                                  ┌──────────────────────┐
                                                  │    Web Dashboard     │
                                                  │  (Browser Client)    │
                                                  └──────────────────────┘
```

---

## 2. Deployment Topologies

Per [../README.md](../README.md), two deployment modes are defined. The dashboard codebase should decouple **UI components** from the **transport adapter** so both modes remain viable.

### Option A — MQTT Broker Web Dashboard (Recommended for Phase 1 & Phase 2)
- **Transport:** Browser connects directly to Mosquitto (local LAN WebSocket listener, e.g., port `9001`) or HiveMQ Cloud (`wss://...:8884/mqtt`) via `mqtt.js`.
- **Hosting:** Static files (`dist/`) served by Nginx, a lightweight local server, Node-RED, or opened on the factory LAN.
- **Pros:**
  - Zero load on the ESP32 HTTP stack (ESP32 only maintains a single MQTT TCP connection).
  - Supports multiple simultaneous dashboard viewers (supervisor phone + office PC + wallboard TV).
  - Seamless upgrade path to Phase 2 multi-machine monitoring (`factory/+/telemetry`).
- **Requirement:** MQTT broker must have WebSockets enabled (e.g., Mosquitto `listener 9001` + `protocol websockets`).

### Option B — Embedded Web Server on ESP32 (Single-Machine LAN Prototype)
- **Transport:** ESP32 `esp_http_server` serves a compressed single-page asset (`gzip`) and exposes WebSocket `/ws` or REST `/api/telemetry` + `/api/cmd`.
- **Pros:** Zero external broker required for bench demos.
- **Constraints:** Strict flash/RAM budget on `ESP32-WROOM-32` (`<= 150 KB` gzipped bundle recommended, no external CDN fonts/scripts when offline on isolated AP/LAN).

### Option C — Backend Gateway + Database (Phase 2 Product)
- **Transport:** Lightweight Node.js / Python / Go subscriber ingests MQTT into SQLite/TimescaleDB/PostgreSQL and exposes REST + WebSocket APIs for historical shift reports, downtime reasons, and reject logs.

---

## 3. Recommended Frontend Architecture

To keep Phase 1 clean and Phase 2 extensible, organize the dashboard into four isolated layers:

```
dashboard/
├── index.html             # Single-page entry point (semantic HTML, no build step)
├── assets/                # Brand assets (Gestell logo) & optional local vendor scripts
├── styles/
│   └── main.css           # CSS variables (Dark default + Light theme), responsive grid, cards
└── js/
    ├── main.js            # App bootstrap, DOM bindings, 1 s stale/clock ticker
    ├── adapters/          # Transport abstraction (mqttAdapter.js, simulatorAdapter.js)
    ├── domain/            # Payload validators, KPI formatters, duration & target math
    ├── state/             # Store: connection, device status, bounded telemetry & event buffers
    └── ui/                # DOM renderers (header, KPI cards, SVG rate chart, event feed, modals)
```

### Key Design Rules
1. **Transport Interface (`TelemetryTransport`):**
   - `connect(config)` / `disconnect()`
   - `subscribeLine(lineTopicPrefix)`
   - `publishCommand(lineTopicPrefix, cmdPayload)`
   - Emits normalized callbacks: `onConnectionChange`, `onStatus`, `onTelemetry`, `onEvent`, `onError`
2. **Mock / Simulator Adapter:**
   - Include a built-in **Demo / Simulator Mode** (or standalone MQTT simulator script) so UI development and testing do not block on physical ESP32 hardware.
3. **Pure Domain Formatters:**
   - `formatDuration(seconds)` → `HH:MM:SS`
   - `computeRemaining(target, todayCount)` → `Math.max(0, target - todayCount)`
   - `computeRateHealth(...)` and safe clamping for `target_pct`.

---

## 4. Data & State Lifecycle

### 4.1 Connection & Availability State Machine

```
[DISCONNECTED] ──connect()──► [CONNECTING] ──ack──► [CONNECTED]
      ▲                            │                     │
      │                       error/timeout        socket drop
      └────────────────────────────┴─────────────────────▼
                                                   [RECONNECTING]
```

Independent of broker connection, each monitored line maintains a **Device Availability State**:

| Status (`<line>/status`) | Telemetry Age (`now - lastTelemetryAt`) | UI Badge | Command Buttons |
| :--- | :--- | :--- | :--- |
| `offline` (or unseen) | Any | `OFFLINE` (Gray/Red) | Disabled |
| `online` | `<= 15 s` | `ONLINE` (Green) | Enabled |
| `online` | `> 15 s` | `STALE` (Amber warning) | Enabled with warning / confirmation |

### 4.2 Bounded In-Memory Buffers (24h Wallboard Safety)
To satisfy **NFR-02** (24+ hours continuous wallboard operation without memory growth):
- **Telemetry History Buffer:** Fixed-size ring buffer (e.g., max `720` samples = 1 hour at 5 s interval).
- **Event Feed Buffer:** Fixed-size array capped at `100` most recent events (oldest evicted).
- **Timers:** Single `1 s` UI tick interval to update "Last updated X s ago" and check stale threshold (`> 15 s`), cleared properly on unmount.

---

## 5. Edge Cases & Resilience

| Scenario | Expected Dashboard Behavior |
| :--- | :--- |
| **ESP32 reboots / power cut** | Retained LWT changes to `offline` on unclean drop, then `online` on reconnect; NVS-restored counts appear in next telemetry frame without resetting UI session abruptly. |
| **Shift reset occurs physically on GPIO14** | Firmware publishes `SHIFT_RESET` event and next telemetry has `shift_count: 0`, `runtime_s: 0`, `downtime_s: 0`, `stops: 0`; dashboard updates immediately and logs the event. |
| **Daily target set to `0` or invalid** | Guard against division by zero if dashboard ever computes fallback `target_pct`; display `0%` or `Not Set`. |
| **Malformed or partial JSON payload** | Catch `JSON.parse` errors, increment a diagnostic warning counter in dev console/status footer, and retain last valid known KPIs marked stale rather than crashing. |
| **Duplicate command clicks** | Disable Submit/Confirm button while publish is in-flight (`1–2 s` debounce/lock) and verify state change on next telemetry tick. |

---

## 6. Security & Network Architecture

Aligned with [../../docs/installation-safety.md](../../docs/installation-safety.md) and [../../docs/mqtt-topics.md](../../docs/mqtt-topics.md):
1. **LAN Isolation:** Embedded HTTP/WS mode has no authentication and must operate strictly on a trusted factory LAN/VLAN.
2. **Broker Authentication:** Production MQTT brokers must disable anonymous access and enforce per-client username/password credentials.
3. **TLS:** Remote/cloud MQTT connections (e.g., HiveMQ Cloud) must use `wss://` (TLS).
4. **Secret Handling:** Broker credentials must never be committed to Git. Use `.env.local` (gitignored) or runtime settings modal (`localStorage` / `sessionStorage`).
5. **Input Sanitization:** Render all incoming MQTT string fields (`device`, `line`, `state`, `event`) as plain text (never `innerHTML` / unsanitized HTML) to prevent injection from compromised topics.

---

## 7. Confirmed Tech Stack (Simple Static Web App)

| Layer | Selected Option | Rationale |
| :--- | :--- | :--- |
| **Core Stack** | **Vanilla HTML5 + CSS3 + JavaScript (ES Modules)** | Zero build step (`npm run build` not required), easy to maintain, open/serve with any static HTTP server (`python3 -m http.server`, Nginx, VS Code Live Server). |
| **Styling** | **Plain CSS3 with CSS Custom Properties** | Clean Dark Mode default + Light Mode via `[data-theme="light"]`, responsive CSS Grid/Flexbox for wallboard, desktop, and mobile. |
| **MQTT Client** | **`mqtt.js` browser bundle** over WebSocket | Industry-standard browser MQTT client (`ws://` / `wss://`) loaded via CDN with optional local vendor copy in `dashboard/assets/` for offline factory LANs. |
| **Charts** | **Lightweight pure JS + SVG line/area chart** | Zero external chart library dependencies, crisp scaling on TV wallboards, and minimal CPU/memory footprint over 24h+ runs. |
| **Testing** | **Node built-in test runner (`node --test`) + Manual/Browser E2E** | Unit tests for `domain/` and `state/` pure ES modules require zero third-party test framework bloat. |
