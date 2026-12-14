# 🛠️ `hal` Layer (Hardware Abstraction Layer)

Device-level abstractions built on top of `mcal` and `config`. Each module represents a physical peripheral or communication service used by the `app` layer.

---

## 🧩 Components

All components below currently have registered `CMakeLists.txt` placeholders awaiting implementation:

| Component | Depends On (Planned) | Responsibility |
| :--- | :--- | :--- |
| `hal_sensor` | `mcal_gpio`, `mcal_timer`, `config` | Piece-detection input with noise filtering & debounce (handles long-hold pulses as a single piece) |
| `hal_button` | `mcal_gpio`, `mcal_timer`, `config` | New-shift push button driver with debounce and 2-second long-press detection |
| `hal_led` | `mcal_gpio`, `config` | Green & Red LED patterns (solid ON, blinking for `WAITING`, OFF) |
| `hal_buzzer` | `mcal_gpio`, `mcal_timer`, `config` | Non-blocking beep sequences (3 beeps on stop, 5 beeps on daily target reached) |
| `hal_oled` | `mcal_i2c`, `config` | 0.96" SSD1306 I2C OLED driver (init, clear, text/number rendering) |
| `hal_storage` | `mcal_nvs`, `config` | High-level save/load API for counts, shift totals, downtime, and runtime config |
| `hal_network` | `mcal_wifi`, `config` | Manages Wi-Fi connectivity status and exposes online/offline state to `app` |
| `hal_mqtt` | `mcal_mqtt`, `hal_network`, `config` | Topic publish/subscribe abstraction, LWT `online`/`offline` status, and command dispatch |

---

## 📐 Design Rules

- **Non-blocking operation:** `hal_buzzer` and `hal_led` blinking must never block sensor counting.
- **Offline tolerance:** `hal_network` and `hal_mqtt` failures must return cleanly without crashing or stalling local `hal_sensor` / `hal_oled` operation.

---

[⬅️ Back to ESP-IDF Project README](../README.md)
