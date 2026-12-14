# 🔧 Firmware (ESP32 / ESP-IDF)

<div align="center">

![Status](https://img.shields.io/badge/Status-Scaffolded-blue)
![Framework](https://img.shields.io/badge/Framework-ESP--IDF%206.1.1-green)
![Target](https://img.shields.io/badge/Target-ESP32-red)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Embedded C firmware running on the ESP32 Smart Production Counter**

*Smart Production Counter - Gestell Company*

</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Directory Layout](#-directory-layout)
- [Layered Architecture](#-layered-architecture)
- [Implementation Status](#-implementation-status)
- [Device Configuration & Secrets](#-device-configuration--secrets)
- [Build, Flash & QEMU](#-build-flash--qemu)
- [Testing](#-testing)

---

## 🎯 Overview

The firmware is built on **Espressif ESP-IDF (v6.1.1)** targeting the **ESP32** SoC. It is structured around a strict **layered architecture** (`config` → `mcal` → `hal` → `app` → `main`) to isolate hardware drivers from business logic, simplify unit testing, and allow swapping sensors or display drivers without touching application state machines.

Key design requirement: **local counting, idle detection, OLED updates, LEDs, and buzzer alerts must continue working even when Wi-Fi or MQTT is offline.**

---

## 📁 Directory Layout

```
firmware/
├── README.md                                  # This file
├── Src/
│   └── esp32-iot-smart-production-counter/    # ESP-IDF project root
│       ├── CMakeLists.txt                     # Registers EXTRA_COMPONENT_DIRS (config, mcal, hal, app)
│       ├── sdkconfig                          # ESP-IDF 6.1.1 configuration (CONFIG_IDF_TARGET="esp32")
│       ├── .devcontainer/                     # ESP-IDF QEMU container setup
│       ├── config/                            # Pin mapping & default parameters
│       ├── mcal/                              # Microcontroller Abstraction Layer
│       ├── hal/                               # Hardware Abstraction Layer
│       ├── app/                               # Application & domain logic
│       └── main/                              # Application entry point (app_main)
└── Test/                                      # Firmware test suites (planned)
```

For full ESP-IDF build commands and component details, see [Src/esp32-iot-smart-production-counter/README.md](./Src/esp32-iot-smart-production-counter/README.md).

---

## 🏗️ Layered Architecture

```
┌───────────────────────────────────────────────────────────────────┐
│                         main (app_main)                           │
├───────────────────────────────────────────────────────────────────┤
│  app     app_config · app_counter · app_machine_state · app_rate  │
│          app_shift  · app_target  · app_display       · app_telemetry
├───────────────────────────────────────────────────────────────────┤
│  hal     hal_sensor · hal_button  · hal_led   · hal_buzzer        │
│          hal_oled   · hal_storage · hal_network · hal_mqtt        │
├───────────────────────────────────────────────────────────────────┤
│  mcal    mcal_types · mcal_gpio   · mcal_i2c  · mcal_timer        │
│          mcal_nvs   · mcal_wifi   · mcal_mqtt                     │
├───────────────────────────────────────────────────────────────────┤
│  config  counter_pins.h · counter_defaults.h                      │
└───────────────────────────────────────────────────────────────────┘
```

| Layer | Responsibility | Layer README |
| :--- | :--- | :--- |
| **`config`** | Hardware pin definitions and compile-time defaults | [config/README.md](./Src/esp32-iot-smart-production-counter/config/README.md) |
| **`mcal`** | Thin, uniform wrappers over ESP-IDF peripheral & network drivers | [mcal/README.md](./Src/esp32-iot-smart-production-counter/mcal/README.md) |
| **`hal`** | Device-level abstractions (debounced sensor, SSD1306 OLED, NVS storage, etc.) | [hal/README.md](./Src/esp32-iot-smart-production-counter/hal/README.md) |
| **`app`** | Production counting, state machine, rate, shift, target, UI & MQTT telemetry | [app/README.md](./Src/esp32-iot-smart-production-counter/app/README.md) |
| **`main`** | System initialization, RTOS task creation, and wiring modules together | [main/README.md](./Src/esp32-iot-smart-production-counter/main/README.md) |

---

## 📌 Implementation Status

| Component / Area | Current State | Notes |
| :--- | :--- | :--- |
| ESP-IDF project & component layout | **Ready** | Root `CMakeLists.txt`, `sdkconfig` (`esp32`), and all 23 component `CMakeLists.txt` files exist |
| DevContainer (ESP-IDF + QEMU) | **Ready** | Configured in `.devcontainer/devcontainer.json` and `Dockerfile` |
| `mcal_types` | **Started** | `mcal_status_t` enum defined in `mcal_types.h` |
| `config` headers | **Empty placeholders** | `counter_pins.h` and `counter_defaults.h` created, awaiting `#define` values |
| `mcal_*`, `hal_*`, `app_*` C/H code | **Pending** | Component directories and `CMakeLists.txt` registered; `.c`/`.h` source files to be implemented |
| `main/main.c` | **Stub** | Empty `app_main(void)` |
| `firmware/Test/` | **Empty** | Unit and integration tests planned |

---

## 🔒 Device Configuration & Secrets

Runtime and compile-time settings include:
- Wi-Fi SSID and password
- MQTT broker URI, port, username, and password
- Device ID and line name (e.g., `factory/line-a`)
- Daily production target, idle timeout, debounce window, and pieces-per-pulse multiplier

> **Security Rule:** Keep credentials in `secrets.h`, `config.h`, or `.env` (already listed in `.gitignore`). **Never** commit Wi-Fi or MQTT credentials to Git.

---

## 🚀 Build, Flash & QEMU

Inside `firmware/Src/esp32-iot-smart-production-counter` (with ESP-IDF environment sourced):

```bash
idf.py set-target esp32
idf.py build
idf.py -p /dev/ttyUSB0 flash monitor
```

See [Src/esp32-iot-smart-production-counter/README.md](./Src/esp32-iot-smart-production-counter/README.md) for detailed instructions, menuconfig, and QEMU emulation.

---

## 🧪 Testing

- Bench and field verification procedures are defined in [../docs/testing-plan.md](../docs/testing-plan.md).
- Firmware test plans and component test organization are documented in [Test/README.md](./Test/README.md).

---

[⬅️ Back to main README](../README.md)
