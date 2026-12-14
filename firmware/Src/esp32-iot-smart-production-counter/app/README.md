# 🧠 `app` Layer (Application Logic)

Domain logic for production counting, machine state detection, rate/shift/target calculations, local OLED UI, and MQTT telemetry.

---

## 🧩 Components

All components below currently have registered `CMakeLists.txt` placeholders awaiting implementation:

| Component | Responsibility |
| :--- | :--- |
| `app_config` | Loads, validates, and persists runtime settings (device ID, line name, idle timeout, daily target, pieces/pulse) via `hal_storage` |
| `app_counter` | Aggregates piece pulses into `total_count`, `shift_count`, and `today_count`, and triggers periodic/event-based NVS persistence |
| `app_machine_state` | Implements the state machine (`WAITING` → `RUNNING` ↔ `STOPPED`), idle timeout monitoring, `runtime_s`, `downtime_s`, and `stops` count; drives `hal_led` and `hal_buzzer` |
| `app_rate` | Calculates rolling production rate (`rate_ppm` over last 60 s) and hourly output (`last_hour` over last 60 min) |
| `app_shift` | Handles shift lifecycle and reset via `hal_button` (2 s hold) or remote `new_shift` MQTT command; emits `SHIFT_RESET` event |
| `app_target` | Tracks daily target (`target`, `target_pct`), triggers `TARGET_REACHED` event and 5-beep buzzer alert once reached, and handles `set_target` commands |
| `app_display` | Renders the 3-zone OLED screen via `hal_oled` (top: state + Wi-Fi; center: shift count; bottom: rate, downtime, target %) |
| `app_telemetry` | Serializes telemetry JSON every 5 s to `factory/line-a/telemetry`, publishes events to `factory/line-a/event`, and parses incoming `factory/line-a/cmd` payloads |

---

## 🔄 Machine State Machine (`app_machine_state`)

```
              first piece
  [WAITING] ───────────────► [RUNNING]
                               │   ▲
          idle timeout         │   │ next piece
          expires              ▼   │
                             [STOPPED]
```

- **Telemetry & Events Spec:** [../../../../docs/mqtt-topics.md](../../../../docs/mqtt-topics.md)
- **System Architecture Spec:** [../../../../docs/architecture.md](../../../../docs/architecture.md)

---

[⬅️ Back to ESP-IDF Project README](../README.md)
