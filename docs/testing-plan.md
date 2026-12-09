# 🧪 Testing Plan

<div align="center">

![Status](https://img.shields.io/badge/Status-Planned-blue)
![Project](https://img.shields.io/badge/Project-Smart_Production_Counter-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Checks to run before installing on a real machine**

*Smart Production Counter - Gestell Company*

</div>

---

## 📋 Table of Contents

- [Functional Tests](#-functional-tests)
- [Field Test](#-field-test)

---

## ✅ Functional Tests

| # | Test | Action | Expected Result |
|---|------|--------|-----------------|
| 1 | Power on | Connect USB | OLED shows `WAITING` |
| 2 | Counting | Press the sensor button 10 times | Count = 10 |
| 3 | Long press | Hold the button 3 s | Counts only once |
| 4 | Idle detection | Stop pressing for the idle timeout | `STOPPED`, red LED, buzzer |
| 5 | Recovery | Press once | `RUNNING`, downtime stops growing |
| 6 | New shift | Use the shift button | Shift counters reset |
| 7 | Power cut | Restart the device | Counts restored |
| 8 | Wi-Fi loss | Turn the router off | Counting and OLED keep working |
| 9 | MQTT | Subscribe to `factory/#` | Telemetry arrives every 5 s |

---

## 🏭 Field Test

| Step | Task |
|------|------|
| 1 | Run 500 real pieces |
| 2 | Count them manually at the same time |
| 3 | Record the error percentage |

> 💡 Do not claim an accuracy figure to customers until this test is done.

---

[⬅️ Back to main README](../README.md)
