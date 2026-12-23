# 📡 MQTT Topics

<div align="center">

![Status](https://img.shields.io/badge/Status-Planned-blue)
![Project](https://img.shields.io/badge/Project-Smart_Production_Counter-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Telemetry, events and remote commands**

*Smart Production Counter - Gestell Company*

</div>

---

## 📋 Table of Contents

- [Topics](#-topics)
- [Telemetry Fields](#-telemetry-fields)
- [Commands](#-commands)

---

## 📨 Topics

| Topic | Direction | Content |
|-------|-----------|---------|
| `factory/line-a/telemetry` | Device ➜ Broker | State, counts, rate, downtime, target (JSON, every 5 s) |
| `factory/line-a/event` | Device ➜ Broker | `MACHINE_RUNNING`, `MACHINE_STOPPED`, `TARGET_REACHED`, `SHIFT_RESET` |
| `factory/line-a/status` | Device ➜ Broker | `online` / `offline` (retained) |
| `factory/line-a/cmd` | Broker ➜ Device | Remote commands |

---

## 📊 Telemetry Fields

| Field | Description |
|-------|-------------|
| `device`, `line` | Device ID and line name |
| `state` | WAITING / RUNNING / STOPPED |
| `total_count`, `shift_count`, `today_count` | Piece counters |
| `rate_ppm`, `last_hour` | Production speed |
| `runtime_s`, `downtime_s`, `stops` | Run and stop statistics |
| `target`, `target_pct` | Daily target and completion |

---

## 🎛️ Commands

| Command | Effect |
|---------|--------|
| `new_shift` | Reset shift counters |
| `set_target` | Change the daily target |

> 🔒 For real use, disable anonymous access on the broker and set a username and password. See [Dashboard & MQTT Complete Engineering Guide](./dashboard-mqtt-guide.md) (or [Arabic version](./dashboard-mqtt-guide.ar.md)) and [Mosquitto Broker Setup & Operations Guide](./mosquitto-setup.md).

---

[⬅️ Back to main README](../README.md)
