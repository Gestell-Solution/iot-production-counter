# 📋 REQ-01: Product Requirements Document (PRD)

<div align="center">

![Status](https://img.shields.io/badge/Status-Draft-blue)
![Phase](https://img.shields.io/badge/Phase-1_Prototype_&_2_Roadmap-green)
![Project](https://img.shields.io/badge/Project-Smart_Production_Counter-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Product vision, user personas, functional & non-functional requirements for the Web Dashboard**

*Smart Production Counter - Gestell Company*

</div>

---

## 📑 Table of Contents

- [1. Purpose & Product Vision](#1-purpose--product-vision)
- [2. Scope & Boundaries](#2-scope--boundaries)
- [3. Target Users & Personas](#3-target-users--personas)
- [4. Phase Breakdown](#4-phase-breakdown)
- [5. Functional Requirements](#5-functional-requirements)
- [6. Non-Functional Requirements](#6-non-functional-requirements)
- [7. Open Decisions](#7-open-decisions)

---

## 1. Purpose & Product Vision

The **Smart Production Counter Dashboard** provides factory managers, production supervisors, and line leads with a real-time web interface to monitor production lines without physically walking to each machine's OLED screen.

It connects to ESP32 counting units (either directly on the local LAN or via an MQTT broker) to surface:
- Live piece counts (`shift_count`, `today_count`, `total_count`)
- Instantaneous & hourly speed (`rate_ppm`, `last_hour`)
- Machine state (`WAITING`, `RUNNING`, `STOPPED`) and online/offline availability
- Shift runtime, accumulated downtime, and stoppage count (`runtime_s`, `downtime_s`, `stops`)
- Daily target progress (`target`, `target_pct`)
- Remote operator actions (`new_shift`, `set_target`)

---

## 2. Scope & Boundaries

### ✅ In Scope (Phase 1 — Prototype / MVP)
- Single-line live monitoring view (`factory/line-a/*` or configurable line topic)
- Real-time updates via MQTT over WebSockets (or ESP32 HTTP/WebSocket)
- Machine connection status (`online` / `offline` via MQTT LWT + stale-telemetry detection)
- Event activity feed (`MACHINE_RUNNING`, `MACHINE_STOPPED`, `TARGET_REACHED`, `SHIFT_RESET`)
- Remote commands: Start New Shift (`new_shift`) and Update Daily Target (`set_target`)
- Responsive layout usable on desktop browsers, wallboard TVs, and mobile phones on the factory Wi-Fi/LAN

### 🔮 Future Scope (Phase 2 — Commercial Product, per `docs/roadmap.md`)
- Multi-machine / multi-line factory floor overview (`factory/+/telemetry`)
- Downtime reason tagging (operator/supervisor categorization of stops)
- Reject / scrap piece counter alongside good count
- Historical production logs, shift summaries, and CSV/PDF export reports
- Mobile/WhatsApp/Email/Push stoppage & target alerts

### ❌ Explicitly Out of Scope
- **Full OEE suite:** Per [../../README.md](../../README.md), this product is **not a full OEE system** (no complex ERP/MES scheduling, quality-defect root-cause trees, or maintenance ticketing).
- **Machine control / safety interlocking:** Per [../../docs/installation-safety.md](../../docs/installation-safety.md), the system **only observes** the machine and must never start, stop, or alter physical machine actuation.

---

## 3. Target Users & Personas

| Persona | Primary Environment | Key Goals | Frequency of Use |
| :--- | :--- | :--- | :--- |
| **Production Supervisor** | Factory floor (tablet/phone) or office PC | Spot stopped machines immediately, monitor target pace, trigger `new_shift` / adjust `set_target` | Continuous / every 5–15 min |
| **Factory Manager** | Office desktop or TV wallboard | Track shift/daily output across lines, compare actual output vs. target, assess total downtime | Periodic / wallboard glance |
| **Line Operator / Technician** | Beside the machine | Verify sensor pulses are registering accurately during setup and shift handovers | Start/end of shift, troubleshooting |

**Target Industries:** Plastics, packaging, and textile factories, assembly lines, and industrial workshops.

---

## 4. Phase Breakdown

| Requirement Group | Phase 1 (MVP) | Phase 2 (Product) |
| :--- | :---: | :---: |
| Single-line live KPIs (`state`, counts, rate, downtime, target) | ✅ | ✅ |
| Online / Offline LWT indicator & stale telemetry badge | ✅ | ✅ |
| Live event log (in-memory session stream) | ✅ | ✅ (persisted) |
| Remote `new_shift` and `set_target` commands | ✅ | ✅ |
| Session trend charts (rate & count over recent window) | ✅ | ✅ (multi-day history) |
| Multi-line overview grid (`factory/+/...`) | — | ✅ |
| Downtime reason codes & Reject counter | — | ✅ |
| Persistent database, shift history & CSV/PDF reports | — | ✅ |
| Push / phone alerts & user authentication / RBAC | — | ✅ |

---

## 5. Functional Requirements

### 5.1 Connectivity & Device Status
| ID | Requirement | Priority | Source / Reference |
| :--- | :--- | :---: | :--- |
| **FR-01** | The dashboard shall connect to an MQTT broker over WebSockets (`ws://` / `wss://`) using configurable host, port, path, client ID, and optional username/password, OR connect to the ESP32 embedded HTTP/WS server in standalone mode. | Must | [../README.md](../README.md) |
| **FR-02** | The dashboard shall subscribe to `<base_topic>/status` (retained LWT) and display device connectivity as `ONLINE` or `OFFLINE`. | Must | [../../docs/mqtt-topics.md](../../docs/mqtt-topics.md) |
| **FR-03** | If no telemetry message arrives within `> 15 s` (3× the 5 s publish interval) while status is `online`, the dashboard shall mark the telemetry as **STALE** and show the elapsed time since the last update. | Must | [../../docs/mqtt-topics.md](../../docs/mqtt-topics.md) |
| **FR-04** | The dashboard shall automatically attempt reconnection with exponential backoff if the broker/WebSocket connection drops, displaying a clear connection state banner. | Must | — |

### 5.2 Live Production Monitoring
| ID | Requirement | Priority | Source / Reference |
| :--- | :--- | :---: | :--- |
| **FR-05** | The dashboard shall display the current machine state (`WAITING`, `RUNNING`, `STOPPED`) with distinct color coding and iconography matching the physical LED semantics. | Must | [../../docs/architecture.md](../../docs/architecture.md) |
| **FR-06** | The dashboard shall display `shift_count`, `today_count`, and `total_count` as formatted integers, updating immediately upon receiving each telemetry frame. | Must | [../../docs/mqtt-topics.md](../../docs/mqtt-topics.md) |
| **FR-07** | The dashboard shall display current production speed (`rate_ppm` in pieces/min) and rolling 60-minute output (`last_hour`). | Must | [../../docs/architecture.md](../../docs/architecture.md) |
| **FR-08** | The dashboard shall display shift `runtime_s` and `downtime_s` formatted cleanly as `HH:MM:SS` (or `Xh Ym Zs`), along with the shift `stops` counter. | Must | [../../docs/mqtt-topics.md](../../docs/mqtt-topics.md) |
| **FR-09** | The dashboard shall display the daily `target`, `target_pct` progress bar (clamped visually to `0–100%` while showing actual `%` text if `> 100%`), and remaining pieces to target (`max(0, target - today_count)`). | Must | [../../docs/architecture.md](../../docs/architecture.md) |

### 5.3 Events & Real-Time Trends
| ID | Requirement | Priority | Source / Reference |
| :--- | :--- | :---: | :--- |
| **FR-10** | The dashboard shall subscribe to `<base_topic>/event` and append incoming events (`MACHINE_RUNNING`, `MACHINE_STOPPED`, `TARGET_REACHED`, `SHIFT_RESET`) to a reverse-chronological live event feed with local arrival timestamps. | Must | [../../docs/mqtt-topics.md](../../docs/mqtt-topics.md) |
| **FR-11** | When `TARGET_REACHED` is received (or `target_pct >= 100`), the dashboard shall highlight the target card in a completed state without blocking other UI interactions. | Should | [../../docs/user-guide.md](../../docs/user-guide.md) |
| **FR-12** | The dashboard shall plot a rolling in-browser time-series chart of `rate_ppm` (and optionally `shift_count` growth) over the active session (e.g., last 30–60 minutes of received telemetry). | Should | — |

### 5.4 Remote Commands
| ID | Requirement | Priority | Source / Reference |
| :--- | :--- | :---: | :--- |
| **FR-13** | The dashboard shall provide a **New Shift** button that opens a confirmation modal (preventing accidental resets) and publishes `new_shift` to `<base_topic>/cmd`. | Must | [../../docs/user-guide.md](../../docs/user-guide.md) |
| **FR-14** | The dashboard shall provide a **Set Target** control accepting a positive integer (`>= 1`) and publishing `set_target` to `<base_topic>/cmd`. | Must | [../../docs/mqtt-topics.md](../../docs/mqtt-topics.md) |
| **FR-15** | Command controls shall be disabled (with an explanatory tooltip) when the dashboard is disconnected from the broker or the target device status is `offline`, and shall show pending/confirmed feedback based on subsequent telemetry or `SHIFT_RESET` event arrival. | Should | — |

### 5.5 Configuration & Multi-Line Readiness (Phase 1.5 / Phase 2)
| ID | Requirement | Priority | Source / Reference |
| :--- | :--- | :---: | :--- |
| **FR-16** | The dashboard shall allow configuring the MQTT connection profile (broker URL, topic prefix/line ID, credentials) via UI settings persisted locally (`localStorage`) or via build/runtime environment configuration, without hardcoding secrets in Git. | Must | [../../firmware/README.md](../../firmware/README.md) |
| **FR-17** | Topic subscription logic shall avoid hardcoding `line-a` so switching lines or extending to multi-line cards (`factory/+/telemetry`) requires no architectural rewrite. | Should | [../../docs/roadmap.md](../../docs/roadmap.md) |

---

## 6. Non-Functional Requirements

| ID | Category | Requirement | Target / Metric |
| :--- | :--- | :--- | :--- |
| **NFR-01** | **Latency** | UI KPI update time after an MQTT `telemetry` or `event` message arrives | `< 200 ms` render latency |
| **NFR-02** | **Reliability** | Continuous wallboard operation without memory leaks or browser tab crash | `>= 24 hours` continuous run with bounded chart/event buffers |
| **NFR-03** | **Usability** | Readability on a factory wallboard or tablet from 2–3 meters away | High-contrast status indicators, large KPI typography (`>= 32 px` primary counts) |
| **NFR-04** | **Resilience** | Graceful handling of malformed JSON, missing fields, `target = 0`, or out-of-range numbers | Zero uncaught exceptions; fallback `--` display |
| **NFR-05** | **Security** | No credentials committed to source control; support authenticated MQTT (`username`/`password`) and TLS (`wss://`); LAN-only warning for unauthenticated embedded mode | Compliant with [../../docs/installation-safety.md](../../docs/installation-safety.md) |
| **NFR-06** | **Portability** | Works on modern Chromium, Firefox, and Safari (desktop & mobile) with zero mandatory cloud dependency on a local factory LAN | Local Mosquitto + static web app support |

---

## 7. Confirmed Decisions

- **Primary Deployment Mode (Phase 1):** **Static Web App connecting to an MQTT Broker over WebSockets** (`ws://` / `wss://`) with a built-in **Demo Simulator** mode (no ESP32 embedded HTTP server required in Phase 1; transport abstraction remains ready for future adapters).
- **Frontend Tech Stack:** Simple, zero-build **Vanilla HTML5 + CSS3 + JavaScript (ES Modules)** (`dashboard/`).
- **UI Language:** English only (`en`) for Phase 1.
- **Theme:** Industrial **Dark Mode** by default, with a user toggle for **Light Mode**.
- **Company Branding:** Display the **Gestell** company logo in the dashboard header/top bar (place the final logo file in `dashboard/assets/gestell-logo.svg` or `.png` when provided; use an inline SVG/wordmark placeholder until then).
