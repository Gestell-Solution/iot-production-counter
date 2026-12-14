# 🧪 Firmware Tests

<div align="center">

![Status](https://img.shields.io/badge/Status-Planned-blue)
![Framework](https://img.shields.io/badge/Framework-ESP--IDF%20Unity%20%7C%20QEMU-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Unit, component, and hardware-in-the-loop test plan for the ESP32 firmware**

*Smart Production Counter - Gestell Company*

</div>

---

## 📌 Current Status

This directory is currently a placeholder (`firmware/Test/`). No test source files have been added yet.

---

## 🎯 Planned Test Layers

| Test Level | Target | Scope |
| :--- | :--- | :--- |
| **1. App Unit Tests** | `app_counter`, `app_machine_state`, `app_rate`, `app_shift`, `app_target` | Pure state transitions (`WAITING` → `RUNNING` → `STOPPED`), rolling 60 s / 60 m rate windows, target %, shift reset |
| **2. HAL / Debounce Tests** | `hal_sensor`, `hal_button`, `hal_storage` | Pulse debounce filtering, long-press (2 s) detection, NVS persistence across reboot |
| **3. QEMU Simulation** | Full firmware image | Boot smoke test, simulated GPIO pulses, OLED I2C mock, offline resilience |
| **4. Bench & Field Tests** | Real ESP32 + hardware | All 9 functional checks + 500-piece accuracy benchmark in [../../docs/testing-plan.md](../../docs/testing-plan.md) |

---

## 🔗 References

- **Functional & Field Testing Plan:** [../../docs/testing-plan.md](../../docs/testing-plan.md)
- **ESP-IDF Project:** [../Src/esp32-iot-smart-production-counter/README.md](../Src/esp32-iot-smart-production-counter/README.md)

---

[⬅️ Back to Firmware README](../README.md)
