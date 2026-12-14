# 📦 ESP32 Smart Production Counter (ESP-IDF Project)

<div align="center">

![Status](https://img.shields.io/badge/Status-Scaffolded-blue)
![ESP-IDF](https://img.shields.io/badge/ESP--IDF-6.1.1-green)
![Target](https://img.shields.io/badge/Target-ESP32-red)
![License](https://img.shields.io/badge/License-Gestell-orange)

**ESP-IDF project workspace for the Smart Production Counter firmware**

*Smart Production Counter - Gestell Company*

</div>

---

## 📋 Table of Contents

- [Project Structure](#-project-structure)
- [Prerequisites](#-prerequisites)
- [Build & Flash](#-build--flash)
- [QEMU DevContainer](#-qemu-devcontainer)
- [Component Dependency Rules](#-component-dependency-rules)

---

## 📁 Project Structure

```
esp32-iot-smart-production-counter/
├── CMakeLists.txt        # Sets EXTRA_COMPONENT_DIRS (config, mcal, hal, app)
├── sdkconfig             # ESP-IDF 6.1.1 configuration (CONFIG_IDF_TARGET="esp32")
├── .clangd               # Strips target-specific GCC flags for clangd IDE indexing
├── .devcontainer/        # Dockerized ESP-IDF + QEMU environment
├── config/               # Pin mapping and default constants
├── mcal/                 # Microcontroller Abstraction Layer (ESP-IDF driver wrappers)
├── hal/                  # Hardware Abstraction Layer (sensor, OLED, LED, buzzer, storage, network)
├── app/                  # Application logic (counter, state, rate, shift, target, display, telemetry)
└── main/                 # Entry point (app_main)
```

---

## 🛠️ Prerequisites

- **ESP-IDF v6.1.1** (or compatible ESP-IDF v6.x toolchain)
- **Target:** `esp32`
- **Hardware (optional for QEMU):** ESP32 DevKit + USB cable (see [../../../hardware/wiring.md](../../../hardware/wiring.md))

---

## 🚀 Build & Flash

Run from inside `firmware/Src/esp32-iot-smart-production-counter/`:

```bash
# 1. Source ESP-IDF environment (adjust path to your ESP-IDF install)
. $HOME/esp/esp-idf/export.sh

# 2. Verify target
idf.py set-target esp32

# 3. Configure project (optional)
idf.py menuconfig

# 4. Build firmware
idf.py build

# 5. Flash and open serial monitor
idf.py -p /dev/ttyUSB0 flash monitor
```

---

## 🐳 QEMU DevContainer

This project includes a ready-to-use DevContainer in `.devcontainer/`:
- Base image: `espressif/idf:latest`
- Automatically sources `/opt/esp/idf/export.sh` in `~/.bashrc`
- Pre-configured VS Code extensions: `espressif.esp-idf-extension` and `espressif.esp-idf-web`

Open the folder in VS Code and select **Reopen in Container** to build and emulate without physical hardware.

---

## 🧱 Component Dependency Rules

To keep the codebase modular and testable, dependencies strictly flow **top-down**:

1. `main` → depends on `app`, `hal`, `mcal`, `config`
2. `app` → depends on `hal`, `config` (must not call raw ESP-IDF peripheral drivers directly)
3. `hal` → depends on `mcal`, `config`
4. `mcal` → depends on `mcal_types` and ESP-IDF system components (`driver`, `nvs_flash`, `esp_wifi`, `mqtt`, `esp_timer`, etc.)
5. `config` → header-only constants (`counter_pins.h`, `counter_defaults.h`)

---

## 📚 Layer Documentation

- [config/README.md](./config/README.md)
- [mcal/README.md](./mcal/README.md)
- [hal/README.md](./hal/README.md)
- [app/README.md](./app/README.md)
- [main/README.md](./main/README.md)

---

[⬅️ Back to Firmware README](../../README.md)
