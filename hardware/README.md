# 🛠️ Hardware & PCB Design

<div align="center">

![Status](https://img.shields.io/badge/Status-Planned-blue)
![MCU](https://img.shields.io/badge/MCU-ESP32-green)
![Supply](https://img.shields.io/badge/Supply-5V%20USB%20%7C%2012--24V%20DC-yellow)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Commercial enclosure concept, custom PCB architecture, pin mapping, and bill of materials**

*Smart Production Counter - Gestell Company*

</div>

---

## 📋 Table of Contents

- [Commercial Product Concept](#-commercial-product-concept)
- [Factory Machine Installation](#-factory-machine-installation)
- [Custom Carrier PCB Concept](#-custom-carrier-pcb-concept)
- [Pin Mapping](#-pin-mapping)
- [Electrical Isolation & Safety](#-electrical-isolation--safety)
- [Hardware Documents](#-hardware-documents)

---

## 🏭 Commercial Product Concept

Finished **IP65 industrial enclosure** concept for factory-floor deployment (`SPC-100`):

![Commercial Product Enclosure](./images/product-enclosure.png)

### Key Enclosure Highlights
- **IP65 Polycarbonate / ABS Housing** with 4 corner mounting flanges for machine frames or electrical cabinets.
- **0.96" SSD1306 OLED Display** behind a protective bezel showing machine state, Wi-Fi connectivity, live shift count, rate (`ppm`), downtime (`DT`), and daily target (`%`).
- **Operator Interface:** Green `RUN` LED, Red `STOP` LED, perforated `ALARM` piezo buzzer port, and rugged `NEW SHIFT` button (hold 2 s).
- **M16 Waterproof Cable Glands** for shielded `12–24V DC` power and industrial sensor entry.

---

## 🏗️ Factory Machine Installation

How the unit mounts onto a real production line (`Conveyor` + `M18 Sensor` + `24V Control Cabinet`):

![Factory Machine Installation](./images/machine-installation.png)

1. **Sensor Mounting:** An industrial `12–24V` photoelectric/proximity sensor mounts on an L-bracket facing passing products on the conveyor.
2. **Cable Routing:** The sensor cable runs along the machine frame (secured with zip ties) into the enclosure's bottom gland (`GPIO27` via PC817 optocoupler).
3. **Display Enclosure:** The IP65 unit mounts at operator eye level on the machine post.
4. **Power Connection:** The second bottom gland feeds `12–24V DC` from the machine's DIN-rail power cabinet.

---

## 🔌 Custom Carrier PCB Concept

2-Layer FR4 carrier board concept (`GESTELL SPC-100 REV 1.0`) integrating power regulation, optocoupler isolation, and local UI peripherals:

![Custom PCB Layout](./images/pcb-layout.png)

### PCB Subsystems
| Block | Components | Purpose |
| :--- | :--- | :--- |
| **MCU & Debug** | `ESP32-WROOM-32`, `CP2102`, USB-C, `EN`/`BOOT` | Wi-Fi/MQTT compute, flashing, and serial logging |
| **Power Stage** | `12–24V` terminal, Buck `5V` regulator + `AMS1117-3.3` | Steps industrial `12–24V DC` down to clean `3.3V` logic power |
| **Sensor Isolation** | `PC817` optocoupler, `2.2kΩ` resistor, `1N4148` diode | Electrically isolates `12–24V` factory sensors from `GPIO27` |
| **Display & Alerts** | 4-pin I2C OLED header, Buzzer (`GPIO25`), `RUN`/`STOP` LEDs (`220Ω`) | Local operator status and audible stop/target alerts |
| **User Input** | Tactile `SW_SHIFT` (`GPIO14`) | Manual new-shift reset (2 s hold) |

---

## 📍 Pin Mapping

| Function | ESP32 Pin | Electrical Behavior | Reference |
| :--- | :---: | :--- | :--- |
| **Sensor Signal** | `GPIO27` | Active LOW (via PC817 or direct 3.3V prototype) | [wiring.md](./wiring.md) |
| **New-Shift Button** | `GPIO14` | Active LOW (to GND, internal/external pull-up) | [wiring.md](./wiring.md) |
| **OLED SDA** | `GPIO21` | I2C Data | [wiring.md](./wiring.md) |
| **OLED SCL** | `GPIO22` | I2C Clock | [wiring.md](./wiring.md) |
| **Buzzer** | `GPIO25` | Active HIGH | [wiring.md](./wiring.md) |
| **Green LED (`RUN`)** | `GPIO26` | Active HIGH via `220–330 Ω` resistor | [wiring.md](./wiring.md) |
| **Red LED (`STOP`)** | `GPIO33` | Active HIGH via `220–330 Ω` resistor | [wiring.md](./wiring.md) |

---

## ⚡ Electrical Isolation & Safety

1. **Never connect 12–24 V industrial sensors directly to ESP32 GPIOs** — always route through the **PC817 optocoupler** stage.
2. **Use shielded sensor cable** and route it away from high-voltage motor or VFD/inverter lines.
3. **Never tie into machine safety or control relays** — this device is strictly an observer.

Full installation rules: [../docs/installation-safety.md](../docs/installation-safety.md).

---

## 📚 Hardware Documents

- **Pinout & Sensor Options:** [wiring.md](./wiring.md)
- **Prototype & Factory BOM:** [bill-of-materials.md](./bill-of-materials.md)

---

[⬅️ Back to main README](../README.md)
