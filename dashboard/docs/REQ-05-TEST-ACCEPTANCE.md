# 🧪 REQ-05: Verification, Testing & Acceptance Criteria

<div align="center">

![Status](https://img.shields.io/badge/Status-Draft-blue)
![Testing](https://img.shields.io/badge/Testing-Unit_%7C_Integration_%7C_E2E-green)
![Project](https://img.shields.io/badge/Project-Smart_Production_Counter-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Test matrix, acceptance criteria, MQTT simulation checks, and Definition of Done**

*Smart Production Counter - Gestell Company*

</div>

---

## 📑 Table of Contents

- [1. Testing Strategy](#1-testing-strategy)
- [2. Unit Test Requirements](#2-unit-test-requirements)
- [3. Integration & MQTT End-to-End Tests](#3-integration--mqtt-end-to-end-tests)
- [4. Resilience & Failure Mode Tests](#4-resilience--failure-mode-tests)
- [5. Phase 1 Definition of Done (Acceptance Checklist)](#5-phase-1-definition-of-done-acceptance-checklist)

---

## 1. Testing Strategy

Dashboard verification aligns with the system test plan in [../../docs/testing-plan.md](../../docs/testing-plan.md) and runs in three tiers:
1. **Unit Tests:** Pure domain logic (payload validation, duration formatting, target remaining math, buffer caps).
2. **Component / UI Integration Tests:** Rendering states (`WAITING`, `RUNNING`, `STOPPED`, `OFFLINE`, `STALE`), modal confirmations, disabled button guards.
3. **Broker / Hardware E2E Tests:** Live MQTT roundtrip against a local Mosquitto broker (using a simulator script first, then a real/QEMU ESP32 running `app_telemetry`).

---

## 2. Unit Test Requirements

| Test ID | Target Module | Test Cases | Expected Result |
| :--- | :--- | :--- | :--- |
| **UT-01** | Telemetry Parser | Valid 13-field JSON; extra Phase 2 fields; malformed JSON; negative/NaN numbers | Valid frames parsed cleanly; extra fields ignored; invalid frames rejected safely without throwing |
| **UT-02** | Event Parser | JSON event object (`MACHINE_STOPPED`); legacy plain-string event (`"SHIFT_RESET"`) | Both normalized into uniform event objects with arrival timestamp |
| **UT-03** | Formatters | `formatDuration(0)`, `formatDuration(3665)`, `formatDuration(90061)` | `"00:00:00"`, `"01:01:05"`, `"25:01:01"` |
| **UT-04** | Target Math | `target = 0`, `today_count > target` (`115%`), normal progress (`62.4%`) | No `NaN`/`Infinity`; remaining clamped at `0`; progress bar clamped at `100%` visually |
| **UT-05** | Ring Buffers | Push `1000` telemetry points and `200` events | Buffers remain capped (`<= 720` telemetry, `<= 100` events) |

---

## 3. Integration & MQTT End-to-End Tests

Mapped directly to [../../docs/testing-plan.md](../../docs/testing-plan.md) functional tests:

| Test ID | Scenario | Action | Expected Dashboard Behavior |
| :--- | :--- | :--- | :--- |
| **E2E-01** | Initial Power On (`WAITING`) | Device connects, publishes `status: "online"` and telemetry `state: "WAITING"`, `shift_count: 0` | Status badge `ONLINE`, machine pill `WAITING`, counters show `0` |
| **E2E-02** | Live Counting (`RUNNING`) | 10 sensor pulses occur; telemetry updates every 5 s | `shift_count` increments to `10`, state transitions to `RUNNING`, `MACHINE_RUNNING` appears in Event Feed, and the production chart records the observed count increase |
| **E2E-03** | Idle Stoppage (`STOPPED`) | Idle timeout expires on device | State pill turns red `STOPPED`, `stops` increments, `downtime_s` begins climbing, `MACHINE_STOPPED` logged in Event Feed |
| **E2E-04** | Recovery | Next piece arrives | State returns to `RUNNING`, `downtime_s` freezes, `runtime_s` resumes climbing |
| **E2E-05** | Remote New Shift | Click **New Shift** → Confirm | Publishes `{"cmd":"new_shift", ...}` to `factory/line-a/cmd`; device resets shift counters and emits `SHIFT_RESET` |
| **E2E-06** | Remote Set Target | Click **Set Target** → enter `2000` → Save | Publishes `{"cmd":"set_target","value":2000, ...}`; next telemetry reflects `target: 2000` and recalculated `target_pct` |
| **E2E-07** | Target Reached | `today_count >= target` | `TARGET_REACHED` event appears, target card shows `100%` completed state |
| **E2E-08** | Hardware Shift Button | Hold `GPIO14` 2 s on device | Dashboard receives `SHIFT_RESET` event and zeroed shift telemetry automatically |
| **E2E-09** | Pop-up Notifications | Trigger machine stop/recovery, target reached, shift reset, and device/broker connectivity transitions | One non-blocking notification appears per event or transition; startup and repeated status frames do not create duplicate notifications |
| **E2E-10** | Notification Inbox | Open Notifications, mark one/all read, then clear read items | New notifications appear newest-first, unread count updates, and unread items remain until marked read or the dashboard session ends |

---

## 4. Resilience & Failure Mode Tests

| Test ID | Failure Mode | Expected Dashboard Behavior |
| :--- | :--- | :--- |
| **RF-01** | **ESP32 Power Cut / Wi-Fi Drop** | Broker triggers retained LWT `offline` on `status`; dashboard switches badge to `OFFLINE` and disables command buttons |
| **RF-02** | **Telemetry Freeze (`> 15 s`)** | While `status` is still `online`, missing 3 consecutive frames triggers `STALE` warning banner with elapsed seconds |
| **RF-03** | **MQTT Broker Restart** | Dashboard shows `RECONNECTING`, reconnects automatically once broker is back, and resumes live updates without page refresh |
| **RF-04** | **Invalid User Input** | Entering `0`, `-50`, or `"abc"` in Set Target modal shows inline validation error and blocks publishing |
| **RF-05** | **24h Soak / Simulator Run** | Stream 5 s telemetry continuously in headless browser; memory stays stable and UI remains responsive |

---

## 5. Phase 1 Definition of Done (Acceptance Checklist)

The Phase 1 Dashboard milestone is complete when all items below are verified:
- [ ] All **Must** requirements (`FR-01` through `FR-10`, `FR-13`, `FR-14`, `FR-16`) implemented and manually verified.
- [ ] Built-in Demo/Simulator mode works out of the box with zero external broker required for UI review.
- [ ] Live MQTT over WebSocket verified against a real Mosquitto broker (`telemetry`, `event`, `status`, `cmd`).
- [ ] Unit tests (`UT-01`–`UT-05`) pass via `node --test` (or test script) and UI checks pass in browser.
- [ ] Responsive layout verified on Desktop (`1280px+`) and Mobile (`375px`).
- [ ] Zero hardcoded Wi-Fi/MQTT credentials in repository.
- [ ] [../README.md](../README.md) and [../../docs/roadmap.md](../../docs/roadmap.md) updated with setup instructions and status.
