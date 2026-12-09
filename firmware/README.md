# 🔧 Firmware (ESP32)

<div align="center">

![Status](https://img.shields.io/badge/Status-Not_Started-blue)
![Project](https://img.shields.io/badge/Project-Smart_Production_Counter-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Code that runs on the device**

*Smart Production Counter - Gestell Company*

</div>

---

## 🧩 Planned Modules

| Module | Job |
|--------|-----|
| **Pulse counter** | Counts pieces from the sensor with debounce |
| **Production logic** | Rate, hourly total, shift total, target % |
| **Idle detection** | No pulse for a set time = STOPPED, tracks downtime |
| **Display / alerts** | OLED, status LED, buzzer |
| **Network** | Wi-Fi, web dashboard server, MQTT |
| **Storage** | Keeps counts after a power cut |

---

## ⚙️ Device Settings

Wi-Fi name and password, MQTT broker address and login, device ID, daily target, idle timeout, pieces per pulse.

> 🔒 Keep these in a local `secrets.h` / `config.h` file. Both are in `.gitignore` and must **never** be committed.

---

[⬅️ Back to main README](../README.md)
