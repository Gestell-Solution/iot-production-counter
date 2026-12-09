# 🏗️ System Architecture

<div align="center">

![Status](https://img.shields.io/badge/Status-Planned-blue)
![Project](https://img.shields.io/badge/Project-Smart_Production_Counter-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**How the device, dashboard and MQTT fit together**

*Smart Production Counter - Gestell Company*

</div>

---

## 📋 Table of Contents

- [Data Flow](#-data-flow)
- [Machine States](#-machine-states)
- [Calculations](#-calculations)

---

## 🔄 Data Flow

```
Sensor ──► ESP32 ──► OLED / LEDs / Buzzer
                │
                └─ Wi-Fi ─┬─► Web Dashboard
                          └─► MQTT Broker ─► Node-RED / Database / Cloud
```

> 💡 Counting and the OLED work without Wi-Fi. The network is only needed for the dashboard and MQTT.

---

## 🟢 Machine States

| State | Meaning | Changes to |
|-------|---------|-----------|
| **WAITING** | No piece counted yet | RUNNING on first piece |
| **RUNNING** | Pieces are arriving | STOPPED when idle timeout passes |
| **STOPPED** | No piece for the idle timeout | RUNNING on next piece |

> ⚠️ Set the idle timeout to at least 2–3 times the normal time between two pieces, or a slow machine will be reported as stopped.

---

## 🧮 Calculations

| Value | Definition |
|-------|-----------|
| **Rate** | Pieces counted in the last 60 seconds |
| **Last hour** | Pieces counted in the last 60 minutes |
| **Downtime** | Total time in STOPPED state during the shift |
| **Target %** | Today's count ÷ daily target × 100 |

---

[⬅️ Back to main README](../README.md)
