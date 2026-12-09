# 🔌 Wiring & Pin Mapping

<div align="center">

![Status](https://img.shields.io/badge/Status-Planned-blue)
![Project](https://img.shields.io/badge/Project-Smart_Production_Counter-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**How to connect everything to the ESP32**

*Smart Production Counter - Gestell Company*

</div>

---

## 📋 Table of Contents

- [Pin Mapping](#-pin-mapping)
- [Sensor Options](#-sensor-options)

---

## 📍 Pin Mapping

| Function | ESP32 Pin | Note |
|----------|-----------|------|
| Sensor signal | GPIO27 | Active LOW |
| New-shift button | GPIO14 | To GND |
| OLED SDA | GPIO21 | I2C |
| OLED SCL | GPIO22 | I2C |
| Buzzer | GPIO25 | Active HIGH |
| Green LED | GPIO26 | With resistor |
| Red LED | GPIO33 | With resistor |

---

## 🎯 Sensor Options

| # | Sensor | Connection |
|---|--------|-----------|
| 1 | Push button (simulation) | GPIO27 to GND |
| 2 | IR obstacle module | VCC to 3V3, GND to GND, OUT to GPIO27 |
| 3 | Hall sensor + magnet | Powered from 5 V, output to GPIO27 |
| 4 | Industrial 12–24 V sensor | **Only through an optocoupler** |

> ⚠️ Never connect 12–24 V directly to the ESP32.

---

[⬅️ Back to main README](../README.md)
