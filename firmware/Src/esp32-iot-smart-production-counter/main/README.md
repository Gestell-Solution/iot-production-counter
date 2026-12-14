# 🚦 `main` Component

Application entry point for the ESP-IDF firmware.

---

## 📁 Files

| File | Current State | Role |
| :--- | :--- | :--- |
| [main.c](./main.c) | Stub (`app_main` is empty) | System startup, NVS/HAL/App initialization, and FreeRTOS task orchestration |
| [CMakeLists.txt](./CMakeLists.txt) | Configured | Registers `main.c` and `INCLUDE_DIRS "."` |

---

## 🔄 Planned `app_main()` Startup Sequence

1. Initialize `hal_storage` (NVS) and load `app_config` + saved counters.
2. Initialize `hal_oled`, `hal_led`, `hal_buzzer`, `hal_sensor`, and `hal_button`.
3. Restore `app_counter`, `app_machine_state` (`WAITING`), `app_rate`, `app_shift`, and `app_target`.
4. Start local FreeRTOS tasks for sensor/button handling, idle timeout & rate updates, and OLED refresh (independent of Wi-Fi).
5. Start `hal_network` (Wi-Fi STA), `hal_mqtt`, and `app_telemetry` (5 s periodic publish + command listener).

---

[⬅️ Back to ESP-IDF Project README](../README.md)
