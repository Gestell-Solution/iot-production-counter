# 🎨 REQ-04: UI/UX & Wireframe Specification

<div align="center">

![Status](https://img.shields.io/badge/Status-Draft-blue)
![Design](https://img.shields.io/badge/Design-Industrial_Wallboard_%26_Responsive-green)
![Project](https://img.shields.io/badge/Project-Smart_Production_Counter-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Screen layout, visual hierarchy, color semantics, component behavior, and responsive design**

*Smart Production Counter - Gestell Company*

</div>

---

## 📑 Table of Contents

- [1. Design Principles](#1-design-principles)
- [2. Visual Status Semantics](#2-visual-status-semantics)
- [3. Screen Layout & Wireframe (Phase 1)](#3-screen-layout--wireframe-phase-1)
- [4. Widget Specifications](#4-widget-specifications)
- [5. User Flows & Dialogs](#5-user-flows--dialogs)
- [6. Responsive Breakpoints](#6-responsive-breakpoints)
- [7. Accessibility & Localization](#7-accessibility--localization)

---

## 1. Design Principles

1. **Glanceable Factory Readability:** Supervisors and operators glance at screens under bright industrial lighting or from across a bay. Primary numbers (`shift_count`, `state`, `target_pct`) must dominate visual hierarchy.
2. **Industrial Dark Default + Light Mode Toggle:** Low-glare dark slate background (`#0B111B` / `#111827`) with high-contrast card surfaces (`#182232`) by default, plus a header toggle to switch to a high-contrast Light Mode, and tabular numerals (`font-variant-numeric: tabular-nums`) so fast-changing digits never jitter horizontally.
3. **Gestell Branding:** The top bar includes the **Gestell** company logo alongside the **Smart Production Counter** title.
4. **Zero Ambiguity on Disconnection:** Never silently show 2-hour-old counts as "live". Stale or offline states must visually dim/flag live values and disable remote controls.

---

## 2. Visual Status Semantics

Consistent with the hardware LEDs and OLED in [../../docs/user-guide.md](../../docs/user-guide.md):

| State / Status | Visual Color | Badge Style | Meaning |
| :--- | :--- | :--- | :--- |
| **`RUNNING`** | Emerald Green (`#10B981`) | Solid green dot + label | Pieces arriving normally |
| **`WAITING`** | Amber / Teal (`#F59E0B` or `#14B8A6`) | Pulsing dot + label | Powered/new shift, awaiting first piece |
| **`STOPPED`** | Signal Red (`#EF4444`) | Solid red badge + subtle card border alert | Idle timeout exceeded |
| **`OFFLINE`** | Slate Gray (`#64748B`) | Muted gray badge | MQTT LWT `offline` or broker disconnected |
| **`STALE`** | Warning Amber (`#F59E0B`) | Warning banner (`No update for 18s`) | Device `online` but telemetry delayed `> 15 s` |

---

## 3. Screen Layout & Wireframe (Phase 1)

```
┌─────────────────────────────────────────────────────────────────────────┐
│ [Gestell Logo] Smart Production Counter  Line: line-a (spc-01) [● RUN]  │
│ Broker: Connected │ Device: ONLINE │ Updated 2s ago  [☀/🌙] [⚙ Settings]│
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌────────────────────┐  ┌────────────────────┐  ┌───────────────────┐  │
│  │   SHIFT COUNT      │  │   PRODUCTION RATE  │  │   DAILY TARGET    │  │
│  │      1,245         │  │    28.0 pcs/min    │  │   3,120 / 5,000   │  │
│  │   Today: 3,120     │  │  Last Hour: 1,640  │  │  [██████░░░] 62%  │  │
│  │   Total: 148,920   │  │                    │  │  Remaining: 1,880 │  │
│  └────────────────────┘  └────────────────────┘  └───────────────────┘  │
│                                                                         │
│  ┌────────────────────┐  ┌────────────────────┐  ┌───────────────────┐  │
│  │   RUNTIME (SHIFT)  │  │  DOWNTIME (SHIFT)  │  │   REMOTE ACTIONS  │  │
│  │     02:03:40       │  │     00:09:00       │  │ [ 🔄 New Shift ]  │  │
│  │                    │  │   Stops: 3         │  │ [ 🎯 Set Target ] │  │
│  └────────────────────┘  └────────────────────┘  └───────────────────┘  │
│                                                                         │
│  ┌─────────────────────────────────────┐ ┌───────────────────────────┐  │
│  │  PRODUCTION  [Hourly] [Daily] [Weekly]│ │  LIVE EVENT FEED         │  │
│  │  Production by hour / day / week     │ │  14:22:10 ● RUNNING       │  │
│  │  [‹]        Production chart       [›]│ │  14:19:05 ■ STOPPED       │  │
│  └─────────────────────────────────────┘ └───────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Widget Specifications

| Widget | Fields Bound | Formatting & Rules |
| :--- | :--- | :--- |
| **Top Status Bar** | `line`, `device`, `state`, `status` | Shows **Gestell** company logo, app title, line name, device ID, prominent `state` pill, broker + device connectivity, live `Updated Xs ago` counter, Dark/Light theme toggle, and Settings button. |
| **Shift & Total Counters Card** | `shift_count`, `today_count`, `total_count` | Primary hero metric: `shift_count` (`>= 40 px`, comma-separated). Secondary lines: `today_count` and lifetime `total_count`. |
| **Production Rate Card** | `rate_ppm`, `last_hour` | Shows `rate_ppm` (1 decimal place, e.g. `28.0 pcs/min`) and `last_hour` (`1,640 pcs`). |
| **Daily Target Progress Card** | `target`, `today_count`, `target_pct` | Progress bar `0–100%`, percentage label (`62.4%`), ratio `3,120 / 5,000`, and `Remaining: 1,880`. Turns celebration green when `>= 100%`. |
| **Runtime Card** | `runtime_s` | Formatted `HH:MM:SS` (e.g., `02:03:40`) plus active percentage of shift (`runtime_s / (runtime_s + downtime_s)`). |
| **Downtime & Stops Card** | `downtime_s`, `stops` | Formatted `HH:MM:SS` highlighted in amber/red when `downtime_s > 0`, plus `Stops: N`. |
| **Remote Actions Panel** | Publishes `cmd` | Two explicit actions: **New Shift** (danger/warning outlined button) and **Set Target** (primary action button). Disabled when `OFFLINE` or broker disconnected. |
| **Production History Carousel** | Differences in `total_count` | One chart box with hourly output across 24 hours, daily output across 7 days, and weekly output across 4 weeks. Switch with period buttons, desktop arrows, or touch swipe. History is session-only and unobserved periods are left blank; a future database will provide persistent history. |
| **Live Event Feed** | `event` topic | Scrollable reverse-chronological list with color icon, event label, arrival timestamp (`HH:MM:SS`), and optional count snapshot. |
| **Pop-up Notifications & Inbox** | Events and connection state transitions | Non-blocking, queued in-app notifications for machine stop/recovery, target reached, shift reset, device online/offline, stale telemetry/recovery, and broker disconnect/reconnect. A mailbox-style inbox tracks unread/read items, supports marking all read and clearing read items, and keeps up to 100 entries for the current page session. Do not notify repeatedly while a condition persists. |

---

## 5. User Flows & Dialogs

### 5.1 New Shift Confirmation Flow (`new_shift`)
1. Supervisor clicks **New Shift**.
2. Modal opens: *"Start a new shift on `line-a`? Current shift count (`1,245`), runtime, downtime, and stop count will reset to zero."*
3. Supervisor clicks **Confirm New Shift** → button shows spinner (`Sending...`) → publishes `{ "cmd": "new_shift", "req_id": "..." }`.
4. Modal closes with toast notification; KPIs reset as soon as `SHIFT_RESET` / next `telemetry` arrives.

### 5.2 Set Daily Target Flow (`set_target`)
1. Supervisor clicks **Set Target** (or inline edit icon on Target card).
2. Modal/popover opens pre-filled with current `target` (e.g. `5000`), numeric input validation (`integer >= 1`).
3. Clicking **Save Target** publishes `{ "cmd": "set_target", "value": <N>, "req_id": "..." }`.
4. UI displays confirmation toast and updates when next telemetry reflects the new `target`.

### 5.3 Connection Settings Drawer / Modal
Allows editing without rebuilding code:
- Transport Mode (`MQTT WebSocket` / `Demo Simulator`)
- Broker WebSocket URL (`ws://192.168.1.50:9001` or `wss://...`)
- Username & Password (optional)
- Base Topic Prefix (default `factory/line-a`)
- Save & Reconnect button + Reset to Defaults button

---

## 6. Responsive Breakpoints

| Breakpoint | Target Device | Grid Layout |
| :--- | :--- | :--- |
| `>= 1280 px` | TV Wallboard / Desktop | 3-column KPI grid + 2-column Chart/Event split (`60% / 40%`) |
| `768 px – 1279 px` | Tablet / Laptop | 2-column KPI grid + stacked Chart & Event Feed |
| `< 768 px` | Supervisor Smartphone | Single-column stack; sticky compact Status Header at top |

---

## 7. Accessibility & Localization

- **Color Independence:** Every state (`RUNNING`, `WAITING`, `STOPPED`, `OFFLINE`) uses both color **and** explicit text/icon so color-blind operators can read status immediately.
- **Keyboard Navigation:** Confirmation and Settings modals must trap focus and close on `Escape`.
- **Language:** English only (`en`) for Phase 1.
