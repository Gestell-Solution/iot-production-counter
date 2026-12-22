# 📡 REQ-03: MQTT & Data Contract Specification

<div align="center">

![Status](https://img.shields.io/badge/Status-Draft-blue)
![Contract](https://img.shields.io/badge/Contract-MQTT_JSON-green)
![Project](https://img.shields.io/badge/Project-Smart_Production_Counter-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Exact topic hierarchy, JSON schemas, field types, units, and command/event contracts**

*Smart Production Counter - Gestell Company*

</div>

---

## 📑 Table of Contents

- [1. Topic Namespace](#1-topic-namespace)
- [2. Telemetry Payload (`telemetry`)](#2-telemetry-payload-telemetry)
- [3. Event Payload (`event`)](#3-event-payload-event)
- [4. Availability Payload (`status` / LWT)](#4-availability-payload-status--lwt)
- [5. Remote Command Payloads (`cmd`)](#5-remote-command-payloads-cmd)
- [6. Validation & Compatibility Rules](#6-validation--compatibility-rules)

---

## 1. Topic Namespace

Per [../../docs/mqtt-topics.md](../../docs/mqtt-topics.md), topics follow `<root>/<line>/<channel>`:
- Default Phase 1 root/line prefix: `factory/line-a`
- Phase 2 multi-line subscription wildcard: `factory/+/telemetry`, `factory/+/event`, `factory/+/status`

| Topic Pattern | Direction | QoS | Retain | Frequency / Trigger |
| :--- | :--- | :---: | :---: | :--- |
| `factory/<line>/telemetry` | Device ➜ Dashboard | `0` or `1` | `false` (or `true` optional) | Every **5 seconds** |
| `factory/<line>/event` | Device ➜ Dashboard | `1` | `false` | On state change, target reached, or shift reset |
| `factory/<line>/status` | Device ➜ Dashboard | `1` | `true` | On connect (`online`) and Broker LWT (`offline`) |
| `factory/<line>/cmd` | Dashboard ➜ Device | `1` | `false` | On user command (`new_shift`, `set_target`) |

---

## 2. Telemetry Payload (`telemetry`)

### 2.1 Field Specification
All 13 fields defined in [../../docs/mqtt-topics.md](../../docs/mqtt-topics.md) and [../README.md](../README.md):

| Field | Type | Unit / Allowed Values | Nullable | Description |
| :--- | :--- | :--- | :---: | :--- |
| `device` | `string` | e.g. `"spc-esp32-01"` | No | Unique ESP32 device identifier |
| `line` | `string` | e.g. `"line-a"` | No | Production line display name / slug |
| `state` | `string` (enum) | `"WAITING"` \| `"RUNNING"` \| `"STOPPED"` | No | Current machine state from `app_machine_state` |
| `total_count` | `integer` (`>= 0`) | pieces | No | Lifetime cumulative piece count (NVS persisted) |
| `shift_count` | `integer` (`>= 0`) | pieces | No | Pieces counted in the current shift |
| `today_count` | `integer` (`>= 0`) | pieces | No | Pieces counted today |
| `rate_ppm` | `number` (`>= 0`) | pieces / minute | No | Pieces counted in the last 60 seconds |
| `last_hour` | `integer` (`>= 0`) | pieces | No | Pieces counted in the last 60 minutes |
| `runtime_s` | `integer` (`>= 0`) | seconds | No | Total time in `RUNNING` state during current shift |
| `downtime_s` | `integer` (`>= 0`) | seconds | No | Total time in `STOPPED` state during current shift |
| `stops` | `integer` (`>= 0`) | count | No | Number of transitions into `STOPPED` during current shift |
| `target` | `integer` (`>= 0`) | pieces | No | Configured daily production target |
| `target_pct` | `number` (`>= 0`) | percent (`0.0` – `100.0+`) | No | `today_count / target * 100` (can exceed `100` on over-production) |

### 2.2 Example Payload
```json
{
  "device": "spc-line-a-01",
  "line": "line-a",
  "state": "RUNNING",
  "total_count": 148920,
  "shift_count": 1245,
  "today_count": 3120,
  "rate_ppm": 28.0,
  "last_hour": 1640,
  "runtime_s": 7420,
  "downtime_s": 540,
  "stops": 3,
  "target": 5000,
  "target_pct": 62.4
}
```

---

## 3. Event Payload (`event`)

> **Contract Alignment Note:** [../../docs/mqtt-topics.md](../../docs/mqtt-topics.md) specifies the 4 event names (`MACHINE_RUNNING`, `MACHINE_STOPPED`, `TARGET_REACHED`, `SHIFT_RESET`) without fixing the JSON envelope. The schema below standardizes the contract between `app_telemetry` (firmware) and the dashboard.

### 3.1 Canonical JSON Schema (Recommended)
```json
{
  "device": "spc-line-a-01",
  "line": "line-a",
  "event": "MACHINE_STOPPED",
  "shift_count": 1245,
  "today_count": 3120,
  "uptime_s": 7960
}
```

| Event Name | Trigger Condition | Dashboard Treatment |
| :--- | :--- | :--- |
| `MACHINE_RUNNING` | Machine transitions from `WAITING` or `STOPPED` to `RUNNING` | Info badge (Green) in Event Feed |
| `MACHINE_STOPPED` | Idle timeout expires (`RUNNING` → `STOPPED`) | Alert badge (Red) in Event Feed; optional visual flash/toast |
| `TARGET_REACHED` | `today_count >= target` (fired once per target achievement) | Milestone badge (Gold/Green) + toast banner |
| `SHIFT_RESET` | Triggered via `GPIO14` 2 s hold or remote `new_shift` command | Neutral/Blue badge in Event Feed; confirms remote `new_shift` |

### 3.2 Backward-Compatible String Fallback
To remain resilient during early firmware prototyping, the dashboard parser shall also accept a plain string payload (e.g., `"MACHINE_STOPPED"`) on `factory/<line>/event` and normalize it into `{ event: "MACHINE_STOPPED" }` with browser arrival time.

---

## 4. Availability Payload (`status` / LWT)

- **Topic:** `factory/<line>/status`
- **Retained:** `true`
- **Payload (plain text or JSON):**
  - `"online"` — published by ESP32 immediately upon MQTT connection
  - `"offline"` — published automatically by Broker Last Will & Testament (LWT) on unexpected disconnect, or cleanly before intentional sleep/reboot

The dashboard shall normalize trimmed lowercase strings (`"online"` / `"offline"`) as well as JSON `{ "status": "online" }` if extended later.

---

## 5. Remote Command Payloads (`cmd`)

> **Contract Alignment Note:** [../../docs/mqtt-topics.md](../../docs/mqtt-topics.md) defines `new_shift` and `set_target`. The JSON envelope below standardizes what the dashboard publishes and what firmware `app_telemetry` parses on `factory/<line>/cmd`.

### 5.1 `new_shift`
Resets `shift_count`, `runtime_s`, `downtime_s`, and `stops` to `0`, transitions state appropriately, and triggers `SHIFT_RESET` event.

```json
{
  "cmd": "new_shift",
  "req_id": "cmd-1734895600123"
}
```

### 5.2 `set_target`
Updates the daily production target (persisted by `app_config` / `app_target` in NVS) and recalculates `target_pct`.

```json
{
  "cmd": "set_target",
  "value": 6000,
  "req_id": "cmd-1734895612456"
}
```

| Field | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `cmd` | `string` | `"new_shift"` \| `"set_target"` | Required |
| `value` | `integer` | `1` to `10,000,000` | Required when `cmd == "set_target"` |
| `req_id` | `string` | UUID or timestamp ID | Optional correlation ID for tracing/future ack support |

---

## 6. Validation & Compatibility Rules

1. **Unknown Fields:** Dashboard parsers must ignore unrecognized extra fields in `telemetry` and `event` payloads (forward-compatible with Phase 2 fields like `reject_count` or `stop_reason`).
2. **Missing / Invalid Fields:**
   - If `state` is not in `{WAITING, RUNNING, STOPPED}`, display `UNKNOWN` without crashing.
   - Numeric fields must pass `Number.isFinite(v) && v >= 0`; negative or `NaN` values must be rejected/clamped safely.
3. **Target Calculation Consistency:** Firmware is the source of truth for `target_pct`, while the dashboard computes `remaining = Math.max(0, target - today_count)` locally.
4. **Timestamps:** Because the ESP32 prototype may not have an RTC/SNTP lock on an isolated factory LAN, the dashboard **always stamps received telemetry and events with browser arrival time** (`receivedAt`) when `ts` is absent.
