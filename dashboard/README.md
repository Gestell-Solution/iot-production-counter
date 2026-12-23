# 📊 Dashboard

<div align="center">

![Status](https://img.shields.io/badge/Status-Active-green)
![Protocol](https://img.shields.io/badge/Protocol-MQTT%20%7C%20HTTP-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Live monitoring interface for the Smart Production Counter**

*Smart Production Counter - Gestell Company*

</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Current Status](#-current-status)
- [Requirements & Specifications (REQ)](#-requirements--specifications-req)
- [UI Features & Layout](#-ui-features--layout)
- [Deployment Options](#-deployment-options)
- [MQTT Data Contract](#-mqtt-data-contract)
- [Security Notes](#-security-notes)

---

## 🎯 Overview

The **Dashboard** gives production supervisors and factory managers a live view of each production line without standing next to the machine. It displays real-time piece counts, production speed, machine state, downtime accumulation, and daily target completion, and allows starting a new shift or updating targets remotely.

---

## 📌 Current Status

- **Implementation:** Implemented in [`firmware/`](./firmware/) (zero-build HTML/CSS/ES Modules with MQTT login/logout, Demo Simulator, notifications, and unit tests) and deployed via GitHub Pages.
- **Complete Team Study Guides:** [English Guide](../docs/dashboard-mqtt-guide.md) · [الدليل العربي](../docs/dashboard-mqtt-guide.ar.md)
- **Contract Defined:** Topics, telemetry fields, and remote commands are specified in [../docs/mqtt-topics.md](../docs/mqtt-topics.md) and [docs/REQ-03-DATA-CONTRACT.md](./docs/REQ-03-DATA-CONTRACT.md).

---

## 📚 Requirements & Specifications (REQ)

| Document | Scope | Purpose |
| :--- | :--- | :--- |
| [REQ-01-PRD.md](./docs/REQ-01-PRD.md) | Product Requirements | Vision, personas, Phase 1 vs Phase 2 scope, `FR-*` and `NFR-*` requirements |
| [REQ-02-ARCHITECTURE.md](./docs/REQ-02-ARCHITECTURE.md) | System Architecture | Deployment options, transport adapter design, LWT/stale state, security & stack |
| [REQ-03-DATA-CONTRACT.md](./docs/REQ-03-DATA-CONTRACT.md) | MQTT & Data Contract | Topic patterns, 13-field `telemetry` JSON, `event`, `status` (LWT), and `cmd` schemas |
| [REQ-04-UI-UX-SPEC.md](./docs/REQ-04-UI-UX-SPEC.md) | UI/UX & Wireframes | Screen wireframe, KPI card rules, status colors, modals, and responsive breakpoints |
| [REQ-05-TEST-ACCEPTANCE.md](./docs/REQ-05-TEST-ACCEPTANCE.md) | Verification & Acceptance | Unit, MQTT E2E, failure-mode tests, and Phase 1 Definition of Done |

---

## 🖥️ UI Features & Layout

| Widget / Control | Data Source | Purpose |
| :--- | :--- | :--- |
| **Line Status Header** | `state`, `status` | Shows `online`/`offline` and machine state (`WAITING`, `RUNNING`, `STOPPED`) |
| **Shift & Total Counters** | `shift_count`, `total_count`, `today_count` | Live piece counts for the current shift, today, and lifetime |
| **Production Rate** | `rate_ppm`, `last_hour` | Current speed in pieces/min and pieces produced in the last 60 minutes |
| **Runtime & Downtime** | `runtime_s`, `downtime_s`, `stops` | Total active time, total stopped time, and number of stops |
| **Daily Target Progress** | `target`, `target_pct` | Progress bar showing percentage toward the daily production target |
| **Notifications Inbox** | Machine events and connection state | Queued pop-ups plus a session-only inbox with unread tracking for stop/recovery, target, shift, device, telemetry, and broker notifications |
| **New Shift Button** | Publishes `new_shift` to `factory/line-a/cmd` | Resets shift counters remotely |
| **Set Target Control** | Publishes `set_target` to `factory/line-a/cmd` | Updates the daily production target |

---

## 🛤️ Deployment Options

| # | Architecture | Transport | Best For |
| :---: | :--- | :--- | :--- |
| **1** | **Embedded Web Server on ESP32** | HTTP / WebSocket served directly by ESP32 on local Wi-Fi | Single-machine prototype, zero external server needed |
| **2** | **Node-RED / Grafana / Custom Web App** | MQTT Broker (Mosquitto local or HiveMQ Cloud) | Multi-machine factory floor, historical logging, and alerts |

---

## 📡 MQTT Data Contract

All telemetry, events, and commands follow [../docs/mqtt-topics.md](../docs/mqtt-topics.md):

- **Subscribe (from device):**
  - `factory/line-a/telemetry` — Periodic JSON payload every 5 s (`device`, `line`, `state`, `total_count`, `shift_count`, `today_count`, `rate_ppm`, `last_hour`, `runtime_s`, `downtime_s`, `stops`, `target`, `target_pct`)
  - `factory/line-a/event` — State/milestone events (`MACHINE_RUNNING`, `MACHINE_STOPPED`, `TARGET_REACHED`, `SHIFT_RESET`)
  - `factory/line-a/status` — Retained LWT availability (`online` / `offline`)
- **Publish (to device):**
  - `factory/line-a/cmd` — Remote commands (`new_shift`, `set_target`)

---

## 🔒 Security Notes

Per [../docs/installation-safety.md](../docs/installation-safety.md) and [../docs/mqtt-topics.md](../docs/mqtt-topics.md):

1. The embedded dashboard does not include authentication by default — keep the device on a **trusted factory LAN/VLAN**, never exposed directly to the public internet.
2. Disable anonymous access on the MQTT broker and enforce **username/password** (and TLS where supported) in production deployments.

---

[⬅️ Back to main README](../README.md)
