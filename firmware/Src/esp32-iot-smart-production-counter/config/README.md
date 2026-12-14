# ⚙️ `config` Layer

Header-only configuration component providing hardware pin assignments and system defaults across all firmware layers.

---

## 📁 Files

| File | Current State | Intended Contents |
| :--- | :--- | :--- |
| [include/counter_pins.h](./include/counter_pins.h) | Empty placeholder | GPIO assignments matching [hardware/wiring.md](../../../../hardware/wiring.md) |
| [include/counter_defaults.h](./include/counter_defaults.h) | Empty placeholder | Default debounce time, idle timeout, telemetry interval, NVS keys, I2C address/frequency, and target defaults |
| [CMakeLists.txt](./CMakeLists.txt) | Registered | `idf_component_register(INCLUDE_DIRS "include")` |

---

## 📍 Planned Pin Mapping (`counter_pins.h`)

| Macro (Planned) | GPIO | Active Level | Function |
| :--- | :---: | :--- | :--- |
| Sensor input | `GPIO27` | Active LOW | IR / Proximity / Optocoupler pulse input |
| Shift button | `GPIO14` | Active LOW (to GND) | New-shift reset (hold 2 s) |
| OLED SDA | `GPIO21` | I2C | SSD1306 data line |
| OLED SCL | `GPIO22` | I2C | SSD1306 clock line |
| Buzzer | `GPIO25` | Active HIGH | Audible alarm (3 beeps stop, 5 beeps target) |
| Green LED | `GPIO26` | Active HIGH | Running / Waiting indicator |
| Red LED | `GPIO33` | Active HIGH | Stopped indicator |

> **Note:** Keep Wi-Fi SSID/password and MQTT credentials out of committed headers (use `secrets.h`, `config.h`, `Kconfig`, or NVS provisioning).

---

[⬅️ Back to ESP-IDF Project README](../README.md)
