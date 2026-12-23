# 🏭 Smart Production Counter

<div align="center">

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Product &amp; PCB Preview](#-product--pcb-preview)
- [System Architecture](#-system-architecture)
- [Features](#-features)
- [Hardware Components](#-hardware-components)
- [Software Components](#-software-components)
- [Getting Started](#-getting-started)
- [Project Structure &amp; READMEs](#-project-structure--readmes)
- [Development Team](#-development-team)
- [Documentation](#-documentation)
- [License](#-license)

---

## 🎯 Overview

The **Smart Production Counter** is an IoT solution that gives production managers live data from the factory floor. An ESP32 mounted on a machine counts every piece through an industrial sensor, detects stoppages, tracks downtime, and shows the results on a local OLED screen and a web dashboard over Wi-Fi and MQTT.

It solves a common problem: managers often have no real-time view of piece count, production speed, downtime, hourly rate, or shift totals.

### Key Capabilities

- 🔢 **Production Counting:** Every passing piece is counted with noise debounce
- ⚡ **Production Rate:** Pieces per minute (`rate_ppm`) and per hour (`last_hour`)
- 🟢 **Machine State:** `WAITING`, `RUNNING`, or `STOPPED`
- ⏱️ **Downtime Tracking:** Idle time measured automatically per shift
- 🎯 **Target Tracking:** Daily target and completion percentage
- 📊 **Dashboard & Telemetry:** Live MQTT telemetry and web dashboard
- 🔌 **Offline Resilience:** Local counting, OLED, LEDs, buzzer, and NVS persistence keep working without Wi-Fi

---

## 🖼️ Product & PCB Preview

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./hardware/images/product-enclosure.png" alt="Commercial Product Enclosure Concept" />
      <br />
      <strong>Commercial IP65 Enclosure Concept (SPC-100)</strong>
    </td>
    <td align="center" width="50%">
      <img src="./hardware/images/pcb-layout.png" alt="Custom PCB Concept" />
      <br />
      <strong>Custom Carrier PCB Concept (Rev 1.0)</strong>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="./hardware/images/machine-installation.png" alt="Real Factory Machine Installation" width="75%" />
      <br />
      <strong>Real-World Factory Line Installation (M18 Sensor + Conveyor + 24V Cabinet)</strong>
    </td>
  </tr>
</table>

See [hardware/README.md](./hardware/README.md) for full enclosure, machine installation, PCB, isolation, and BOM details.

---

## 🏗️ System Architecture

```
┌──────────────────────────────────────────────────────────┐
│                      USER INTERFACE                      │
├────────────────────────────┬─────────────────────────────┤
│  📊 Web Dashboard          │  (Future) Mobile App        │
└──────────────▲─────────────┴──────────────▲──────────────┘
               │                            │
               │            MQTT            │
        ┌──────┴────────────────────────────┴──────┐
        │               MQTT Broker                │
        └────────────────────▲─────────────────────┘
                             │ Wi-Fi
┌────────────────────────────┴─────────────────────────────┐
│                  EMBEDDED DEVICE (ESP32)                 │
├──────────────────────────────────────────────────────────┤
│  Input:  IR / Proximity / Opto-Isolated Industrial Sensor│
│  Output: 0.96" OLED Display, Buzzer, Green/Red LEDs      │
│  Logic:  Counting, Rate, Idle Detection, Shift & NVS     │
└──────────────────────────────────────────────────────────┘
```

---

## ✨ Features

### 🔢 Production Monitoring

- Live production count (`total_count`, `shift_count`, `today_count`)
- Production rate (`rate_ppm` over last 60 s and `last_hour` over last 60 min)
- Target production with completion percentage (`target_pct`)

### ⏱️ Machine Status & Downtime

- Machine states: **WAITING**, **RUNNING**, or **STOPPED**
- Idle detection: no pulses for the configured timeout marks the machine **STOPPED**
- Automatic downtime (`downtime_s`), runtime (`runtime_s`), and stop count (`stops`) per shift

### 🔔 Operator Alerts

- Buzzer alarms: 3 beeps on stop, 5 beeps when daily target is reached
- Status LEDs: Green solid (`RUNNING`), Green blinking (`WAITING`), Red solid (`STOPPED`)

### 🔗 Connectivity

- Wi-Fi STA with auto-reconnect
- MQTT telemetry (`factory/line-a/telemetry` every 5 s), events (`factory/line-a/event`), LWT status (`factory/line-a/status`), and remote commands (`factory/line-a/cmd`)

---

## 🛠️ Hardware Components

| Component              | Specification                                                                                     | Pin                                  |
| :--------------------- | :------------------------------------------------------------------------------------------------ | :----------------------------------- |
| **MCU**          | ESP32 (`ESP32-WROOM-32` / DevKit)                                                               | —                                   |
| **Sensor**       | IR / Hall / Push button (prototype) or 12–24 V industrial sensor via **PC817 optocoupler** | `GPIO27` (Active LOW)              |
| **Shift Button** | Tactile push button (hold 2 s for new shift)                                                      | `GPIO14` (to GND)                  |
| **Display**      | 0.96" I2C OLED (SSD1306)                                                                          | `GPIO21` (SDA), `GPIO22` (SCL)   |
| **Buzzer**       | Piezo / active buzzer                                                                             | `GPIO25` (Active HIGH)             |
| **Status LEDs**  | Green (`RUN`) + Red (`STOP`) with 220–330 Ω resistors                                       | `GPIO26` (Green), `GPIO33` (Red) |

> ⚠️ Industrial 12–24 V sensors must **never** connect directly to ESP32 pins — always isolate with an optocoupler ([docs/installation-safety.md](./docs/installation-safety.md)).

---

## 💻 Software Components

### 1) ESP32 Firmware ([firmware/README.md](./firmware/README.md))

- Built with **ESP-IDF v6.1.1** (`CONFIG_IDF_TARGET="esp32"`) and includes a **QEMU DevContainer**.
- Layered C architecture: `config` → `mcal` → `hal` → `app` → `main` (currently scaffolded with CMake components, `mcal_types.h`, and `main.c` stub).

### 2) Web Dashboard ([dashboard/README.md](./dashboard/README.md))

- Implemented zero-build HTML/CSS/JS live monitor (`dashboard/firmware/`) with MQTT Login/Logout, Demo Simulator, production charts, notifications, and automated GitHub Pages deployment.
- Full Team Study Guides: [English](./docs/dashboard-mqtt-guide.md) · [العربية](./docs/dashboard-mqtt-guide.ar.md).

### 3) MQTT Broker ([docs/mqtt-topics.md](./docs/mqtt-topics.md))

- Mosquitto (local) or HiveMQ Cloud.

---

## 🚀 Getting Started

### Prerequisites

- **ESP-IDF v6.1.1** (or VS Code DevContainer with `espressif/idf` + QEMU)
- USB cable and a 2.4 GHz Wi-Fi network
- MQTT broker (Mosquitto or HiveMQ)

### Quick Build (ESP-IDF)

```bash
cd firmware/Src/esp32-iot-smart-production-counter
idf.py set-target esp32
idf.py build
idf.py -p /dev/ttyUSB0 flash monitor
```

---

## 📁 Project Structure & READMEs

```
iot-production-counter/
├── README.md                                  # Project overview (this file)
├── CHANGELOG.md                               # Release & change history
├── LICENSE                                    # Gestell proprietary license
├── docs/                                      # System specifications & guides
│   └── README.md                              # Docs index
├── hardware/                                  # Enclosure, PCB, BOM & wiring
│   ├── README.md                              # Hardware & PCB overview
│   └── images/                                # Product & PCB concept renders
├── dashboard/                                 # Web dashboard (planned)
│   └── README.md                              # Dashboard architecture & MQTT UI spec
└── firmware/                                  # ESP32 ESP-IDF firmware
    ├── README.md                              # Firmware overview & architecture
    ├── Test/
    │   └── README.md                          # Firmware test plan
    └── Src/esp32-iot-smart-production-counter/
        ├── README.md                          # ESP-IDF build & DevContainer guide
        ├── config/README.md                   # Pins & defaults layer
        ├── mcal/README.md                     # Microcontroller Abstraction Layer
        ├── hal/README.md                      # Hardware Abstraction Layer
        ├── app/README.md                      # Application logic layer
        └── main/README.md                     # Entry point (app_main)
```

---

## 👥 Development Team

- **Founder:** Hesham Ahmed (Gestell)
- **Delivery:** Development Team

---

## 📚 Documentation

- **Documentation Index:** [docs/README.md](./docs/README.md)
- **System Architecture:** [docs/architecture.md](./docs/architecture.md)
- **Dashboard & MQTT Complete Guide:** [English](./docs/dashboard-mqtt-guide.md) · [العربية](./docs/dashboard-mqtt-guide.ar.md)
- **MQTT Topics & Payloads:** [docs/mqtt-topics.md](./docs/mqtt-topics.md)
- **Hardware & PCB:** [hardware/README.md](./hardware/README.md) · [hardware/wiring.md](./hardware/wiring.md) · [hardware/bill-of-materials.md](./hardware/bill-of-materials.md)
- **Testing Plan:** [docs/testing-plan.md](./docs/testing-plan.md)
- **Installation & Safety:** [docs/installation-safety.md](./docs/installation-safety.md)
- **User Guide:** [docs/user-guide.md](./docs/user-guide.md)
- **Roadmap:** [docs/roadmap.md](./docs/roadmap.md)

### Scope

This is **not a full OEE system**. It is a core for monitoring production and downtime.

### Target Customers

Plastics, packaging, and textile factories, assembly lines, and industrial workshops.

---

## 📄 License

**Proprietary Software – All rights reserved by Gestell Company**
For licensing inquiries, contact: `Hisham4Ahmed@gmail.com`
