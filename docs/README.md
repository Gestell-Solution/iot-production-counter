# 📚 Documentation

<div align="center">

![Status](https://img.shields.io/badge/Status-Active-blue)
![Project](https://img.shields.io/badge/Project-Smart_Production_Counter-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Central index for architecture, MQTT protocol, safety, testing, and user documentation**

*Smart Production Counter - Gestell Company*

</div>

---

## 📑 Documents Index

| Document | Purpose | Audience |
| :--- | :--- | :--- |
| [architecture.md](./architecture.md) | End-to-end data flow, machine states (`WAITING`, `RUNNING`, `STOPPED`), and metric formulas | Engineers & Architects |
| [mqtt-topics.md](./mqtt-topics.md) | MQTT topics (`telemetry`, `event`, `status`, `cmd`), JSON fields, and security notes | Firmware & Dashboard Devs |
| [dashboard-mqtt-guide.md](./dashboard-mqtt-guide.md) | Complete English study guide: Dashboard, Auth, Docker Mosquitto, Tailscale Funnel (`wss://`), and GitHub Pages CI/CD | All Developers (Study & Reference) |
| [dashboard-mqtt-guide.ar.md](./dashboard-mqtt-guide.ar.md) | الدليل الشامل بالعربية: شرح الداشبورد، عزل Docker Mosquitto، Tailscale Funnel، والنشر على GitHub Pages | كل المطورين (للمذاكرة والمرجع) |
| [mosquitto-setup.md](./mosquitto-setup.md) | Self-hosted Mosquitto installation, WebSocket `9001` listener, passwords/ACL, and CLI testing | Local Factory LAN Deployments |
| [testing-plan.md](./testing-plan.md) | 9 bench functional tests and the 500-piece field accuracy test | QA & Field Engineers |
| [installation-safety.md](./installation-safety.md) | Electrical isolation rules (12–24 V optocoupler), shielding, and cabinet safety | Electricians & Installers |
| [user-guide.md](./user-guide.md) | Operator guide for the OLED layout, LED/buzzer patterns, and shift reset | Machine Operators |
| [roadmap.md](./roadmap.md) | Phase 1 (Prototype) and Phase 2 (Commercial Product) milestones | Product & Engineering |

---

## 🔗 Related Sections

- **Root Overview:** [../README.md](../README.md)
- **Hardware & PCB:** [../hardware/README.md](../hardware/README.md)
- **ESP32 Firmware:** [../firmware/README.md](../firmware/README.md)
- **Web Dashboard:** [../dashboard/README.md](../dashboard/README.md)

---

[⬅️ Back to main README](../README.md)
