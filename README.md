# 🏭 Smart Production Counter

<div align="center">

![Status](https://img.shields.io/badge/Status-Planned-blue)
![Platform](https://img.shields.io/badge/Platform-ESP32%20%7C%20MQTT%20%7C%20Web-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**IoT-Based Production Counting & Machine Downtime Monitoring**

*Developed by Gestell Company - Professional Embedded Solutions*

</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [System Architecture](#-system-architecture)
- [Features](#-features)
- [Hardware Components](#-hardware-components)
- [Software Components](#-software-components)
- [Getting Started](#-getting-started)
- [Project Structure](#-project-structure)
- [Development Team](#-development-team)
- [Documentation](#-documentation)
- [License](#-license)

---

## 🎯 Overview

The **Smart Production Counter** is an IoT solution that gives production managers live data from the factory floor. An ESP32 mounted on a machine counts every piece through a sensor, detects stoppages, and shows the results on an OLED screen and a dashboard over Wi-Fi and MQTT.

It solves a common problem: managers often have no real-time view of piece count, production speed, downtime, hourly rate or shift totals.

### Key Capabilities

- 🔢 **Production Counting**: Every passing piece is counted
- ⚡ **Production Rate**: Pieces per minute and per hour
- 🟢 **Machine State**: Running or stopped
- ⏱️ **Downtime Tracking**: Idle time measured automatically
- 🎯 **Target Tracking**: Shift and daily progress
- 📊 **Dashboard & Telemetry**: Web dashboard and MQTT data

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
│  Input:  IR / Proximity Sensor (piece detection)         │
│  Output: OLED Display, Buzzer, Status LED                │
│  Logic:  Counting, Rate, Idle Detection, Shift Totals    │
└──────────────────────────────────────────────────────────┘
```

---

## ✨ Features

### 🔢 Production Monitoring
- Live production count
- Production rate (pieces per minute and per hour)
- Shift production total
- Target production with completion percentage

### ⏱️ Machine Status & Downtime
- Machine state: **RUNNING** or **STOPPED**
- Idle detection: no pulses for a set time means the machine is stopped
- Total downtime per shift

### 🔔 Alerts
- Buzzer alarm when the machine stops
- LED indication of machine status

### 🔗 Connectivity
- Wi-Fi data transfer
- MQTT telemetry
- Auto-reconnect for Wi-Fi and MQTT

### 📊 Dashboard Example

**Production Line A: 🟢 RUNNING**

| Production Count | Production Rate | Downtime | Daily Target |
|:---:|:---:|:---:|:---:|
| **1,284** pieces | **42** pieces/min | **12** minutes | **75%** complete |

*Sample data for demo design only, not results from a built device.*

---

## 🛠️ Hardware Components

### Core Components
| Component | Specification | Quantity |
|-----------|---------------|----------|
| **MCU** | ESP32 DevKit | 1 |
| **Sensor** | IR or Proximity Sensor | 1 |
| **Display** | OLED 0.96" (I2C) | 1 |
| **Alarm** | Buzzer | 1 |
| **Indicator** | LED with resistor | 1 |
| **Power** | 5V USB | 1 |

> 💡 For a quick test, use a Hall sensor with a magnet, or a push button, to simulate passing pieces.

### Pin Mapping (example, adjust per board)
| Function | ESP32 Pin | Note |
|----------|-----------|------|
| Sensor Signal | GPIO27 | Active LOW |
| OLED SDA | GPIO21 | I2C |
| OLED SCL | GPIO22 | I2C |
| Buzzer | GPIO25 | Active HIGH |
| Status LED | GPIO26 | Active HIGH |

> ⚠️ Industrial sensors often use 12–24 V. Never connect them directly to the ESP32; use an optocoupler.

---

## 💻 Software Components

### 1) ESP32 Firmware
- Pulse counting with noise filtering (debounce)
- Rate, downtime and shift calculations
- OLED, buzzer and LED control
- Saves counts so they survive a power cut

### 2) Web Dashboard
- Live count, rate, state, downtime and target
- New shift reset

### 3) MQTT Broker
- Mosquitto (local) or HiveMQ Cloud
- Topics:
  - Publish: `factory/line-a/telemetry`, `factory/line-a/status`
  - Subscribe: `factory/line-a/cmd` (new shift, set target)

---

## 🚀 Getting Started

### Prerequisites
- Arduino IDE with the ESP32 board package
- Libraries for MQTT, JSON and the OLED display
- USB cable and a 2.4 GHz Wi-Fi network

### Implementation Steps (estimated 4–6 hours)

| Step | Task |
|------|------|
| 1 | Wire the sensor, OLED, buzzer and LED to the ESP32 |
| 2 | Program counting and test with a push button |
| 3 | Add idle detection and downtime |
| 4 | Add production rate, shift total and target |
| 5 | Connect Wi-Fi and MQTT |
| 6 | Build the dashboard |
| 7 | Install the real sensor and compare with a manual count |

---

## 📁 Project Structure

```
smart-production-counter/
├── firmware/              # ESP32 code (planned)
├── dashboard/             # Web dashboard (planned)
├── hardware/
│   ├── bill-of-materials.md
│   └── wiring.md
├── docs/
│   ├── architecture.md
│   ├── mqtt-topics.md
│   ├── testing-plan.md
│   ├── installation-safety.md
│   ├── user-guide.md
│   └── roadmap.md
├── .github/               # Issue and PR templates
├── README.md
├── LICENSE
├── CHANGELOG.md
└── .gitignore / .gitattributes / .editorconfig
```

---

## 👥 Development Team

- **Founder:** Hesham Ahmed (Gestell)
- **Delivery:** Development Team

---

## 📚 Documentation

- Wiring: `hardware/wiring.md`
- Bill of materials: `hardware/bill-of-materials.md`
- Architecture: `docs/architecture.md`
- MQTT topics: `docs/mqtt-topics.md`
- Testing plan: `docs/testing-plan.md`
- Installation and safety: `docs/installation-safety.md`
- User guide: `docs/user-guide.md`
- Roadmap: `docs/roadmap.md`

### Scope
This is **not a full OEE system**. It is a core for monitoring production and downtime.

### Target Customers
Plastics, packaging and textile factories, assembly lines and industrial workshops.

---

## 📄 License

**Proprietary Software – All rights reserved by Gestell Company**  
For licensing inquiries, contact: Hisham4Ahmed@gmail.com
