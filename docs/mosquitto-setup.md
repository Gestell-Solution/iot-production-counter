# 🦟 Mosquitto MQTT Broker Setup & Operations Guide

<div align="center">

![Status](https://img.shields.io/badge/Status-Active-blue)
![Broker](https://img.shields.io/badge/Broker-Eclipse_Mosquitto_2.x-green)
![Protocol](https://img.shields.io/badge/Protocol-TCP_1883_%7C_WS_9001-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Step-by-step installation, WebSocket configuration, authentication, ACLs, and end-to-end testing with the Dashboard**

*Smart Production Counter - Gestell Company*

</div>

---

## 📋 Table of Contents

- [1. How Mosquitto Connects ESP32 & Dashboard](#-1-how-mosquitto-connects-esp32--dashboard)
- [2. Installation](#-2-installation)
- [3. Broker Configuration (`mosquitto.conf`)](#-3-broker-configuration-mosquittoconf)
- [4. Users, Passwords & Permissions (ACL)](#-4-users-passwords--permissions-acl)
- [5. Network & Firewall](#-5-network--firewall)
- [6. Connecting the Web Dashboard](#-6-connecting-the-web-dashboard)
- [7. Testing Without ESP32 Hardware (CLI Simulation)](#-7-testing-without-esp32-hardware-cli-simulation)
- [8. TLS / WSS Note for External Hosting](#-8-tls--wss-note-for-external-hosting)
- [9. Troubleshooting](#-9-troubleshooting)

---

## 🔌 1. How Mosquitto Connects ESP32 & Dashboard

The **ESP32 firmware** and the **Web Dashboard** use different transport protocols to talk to the same Mosquitto broker:

```
┌─────────────────────────┐   MQTT over TCP    ┌─────────────────────────┐   MQTT over WebSockets   ┌─────────────────────────┐
│     ESP32 Device        │ ─────────────────► │   Eclipse Mosquitto     │ ───────────────────────► │     Web Dashboard       │
│  (factory/line-a)       │ ◄───────────────── │                         │ ◄─────────────────────── │  (Browser / Wallboard)  │
└─────────────────────────┘     Port 1883      │  • Listener 1883 (TCP)  │        Port 9001         └─────────────────────────┘
                                               │  • Listener 9001 (WS)   │
                                               └─────────────────────────┘
```

| Client | Protocol | Port | URL / Host Format |
| :--- | :--- | :---: | :--- |
| **ESP32 Firmware** (`mcal_mqtt`) | MQTT over TCP | `1883` | `mqtt://<BROKER_IP>:1883` |
| **Web Dashboard** (`mqttAdapter.js`) | MQTT over WebSockets | `9001` | `ws://<BROKER_IP>:9001` |

> 💡 Browsers cannot open raw TCP sockets on port `1883`. Mosquitto **must** have a `websockets` listener (`9001`) enabled for the dashboard to connect.

---

## 📦 2. Installation

Choose the environment where your Mosquitto broker will run (a factory PC, Raspberry Pi, Linux server, or your dev laptop).

### Option A — Ubuntu / Debian / Raspberry Pi OS (Recommended for Factory LAN)
```bash
sudo apt update
sudo apt install -y mosquitto mosquitto-clients
sudo systemctl enable mosquitto
```

### Option B — Windows
1. Download the official installer from [mosquitto.org/download](https://mosquitto.org/download/).
2. Install to the default folder (`C:\Program Files\mosquitto\`).
3. Add `C:\Program Files\mosquitto\` to your Windows **PATH** (so `mosquitto`, `mosquitto_passwd`, `mosquitto_pub`, and `mosquitto_sub` work from any terminal).
4. Configuration file location is typically `C:\Program Files\mosquitto\mosquitto.conf`.

### Option C — Docker (Fastest for Local Testing)
Create a working directory (outside Git or keep credentials gitignored) with `config/mosquitto.conf`:
```bash
docker run -d --name spc-mosquitto \
  -p 1883:1883 -p 9001:9001 \
  -v $(pwd)/mosquitto.conf:/mosquitto/config/mosquitto.conf \
  -v $(pwd)/passwd:/mosquitto/config/passwd \
  -v $(pwd)/acl:/mosquitto/config/acl \
  eclipse-mosquitto:2
```

---

## ⚙️ 3. Broker Configuration (`mosquitto.conf`)

### Production / Factory LAN Configuration (With Authentication)

#### Linux (`/etc/mosquitto/conf.d/spc.conf`)
Create `/etc/mosquitto/conf.d/spc.conf` so you keep the distro's base `/etc/mosquitto/mosquitto.conf` clean:

```conf
# Persistence (retains LWT / retained messages across broker restarts)
persistence true
persistence_location /var/lib/mosquitto/

# Logging
log_dest file /var/log/mosquitto/mosquitto.log
log_type error
log_type warning
log_type notice

# 1) Standard MQTT TCP listener for ESP32 devices
listener 1883 0.0.0.0
protocol mqtt

# 2) WebSocket listener for the Web Dashboard (browser)
listener 9001 0.0.0.0
protocol websockets

# Security: require username & password + topic ACLs
allow_anonymous false
password_file /etc/mosquitto/passwd
acl_file /etc/mosquitto/acl
```

#### Windows (`C:\Program Files\mosquitto\mosquitto.conf`)
Replace/append at the bottom of `mosquitto.conf`:

```conf
listener 1883 0.0.0.0
protocol mqtt

listener 9001 0.0.0.0
protocol websockets

allow_anonymous false
password_file C:\Program Files\mosquitto\passwd
acl_file C:\Program Files\mosquitto\acl
```

> ⚠️ **Important (`0.0.0.0`):** In Mosquitto 2.x, if you omit `0.0.0.0` (or only write `listener 9001` without authentication), Mosquitto binds to `127.0.0.1` only. Binding `0.0.0.0` is required so the ESP32 and tablets/wallboards on the same Wi-Fi/LAN can connect.

### Quick Bench-Only Mode (No Password — Local Dev Testing Only)
If you only want a 2-minute local test on `localhost` before creating passwords:
```conf
listener 1883 127.0.0.1
listener 9001 127.0.0.1
protocol websockets
allow_anonymous true
```
> 🔒 Never use `allow_anonymous true` on a real factory network or open internet.

---

## 🔐 4. Users, Passwords & Permissions (ACL)

Create **separate accounts** for the ESP32 hardware and the Dashboard so credentials can be rotated independently and permissions stay tightly scoped.

### 4.1 Create Users (`mosquitto_passwd`)

**On Linux:**
```bash
# Create the password file and first user (ESP32 device)
sudo mosquitto_passwd -c /etc/mosquitto/passwd esp32-line-a

# Add the Dashboard user (omit -c so you don't overwrite the file!)
sudo mosquitto_passwd /etc/mosquitto/passwd dash-supervisor

# Ensure Mosquitto user can read the file
sudo chown mosquitto:mosquitto /etc/mosquitto/passwd
sudo chmod 640 /etc/mosquitto/passwd
```

**On Windows (Run Terminal / PowerShell as Administrator):**
```powershell
cd "C:\Program Files\mosquitto"
.\mosquitto_passwd.exe -c passwd esp32-line-a
.\mosquitto_passwd.exe passwd dash-supervisor
```

> ⚠️ Remember: use `-c` **only** for the very first user. Using `-c` again deletes existing users!
> Note that `mosquitto.passwd` is listed in the repository [`.gitignore`](../.gitignore) — never commit password files to Git.

### 4.2 Configure Topic Permissions (ACL)

Create `/etc/mosquitto/acl` (or `C:\Program Files\mosquitto\acl`):

```conf
# ESP32 device on line-a: publishes telemetry/events/status, reads remote commands
user esp32-line-a
topic write factory/line-a/telemetry
topic write factory/line-a/event
topic write factory/line-a/status
topic read factory/line-a/cmd

# Dashboard supervisor: reads all factory lines, sends remote commands
user dash-supervisor
topic read factory/+/telemetry
topic read factory/+/event
topic read factory/+/status
topic write factory/+/cmd
```

### 4.3 Restart & Verify Broker Status

**Linux:**
```bash
sudo systemctl restart mosquitto
sudo systemctl status mosquitto
```

**Windows (Admin PowerShell):**
```powershell
Restart-Service mosquitto
```
*(Or run interactively in a console for live logs: `mosquitto -c "C:\Program Files\mosquitto\mosquitto.conf" -v`)*

---

## 🌐 5. Network & Firewall

1. **Find the Broker LAN IP** (the machine running Mosquitto):
   - Linux: `hostname -I` or `ip a` (e.g. `192.168.1.50`)
   - Windows: `ipconfig` (IPv4 Address on your LAN/Wi-Fi adapter)
2. **Allow ports `1883` and `9001` in the firewall:**
   - **Linux (`ufw`):**
     ```bash
     sudo ufw allow 1883/tcp comment "Mosquitto MQTT TCP (ESP32)"
     sudo ufw allow 9001/tcp comment "Mosquitto MQTT WebSockets (Dashboard)"
     ```
   - **Windows Defender Firewall (Admin PowerShell):**
     ```powershell
     New-NetFirewallRule -DisplayName "Mosquitto MQTT TCP" -Direction Inbound -Protocol TCP -LocalPort 1883 -Action Allow
     New-NetFirewallRule -DisplayName "Mosquitto MQTT WS"  -Direction Inbound -Protocol TCP -LocalPort 9001 -Action Allow
     ```

---

## 📊 6. Connecting the Web Dashboard

1. Serve the dashboard over HTTP (do not open `index.html` via `file://`):
   ```bash
   cd dashboard/firmware
   python3 -m http.server 8000
   ```
   *(On Windows, double-click [`dashboard/firmware/start.bat`](../dashboard/firmware/start.bat).)*
2. Open `http://localhost:8000` (or `http://<HOST_IP>:8000` from another device on the LAN).
3. Click **Settings** in the top-right bar and set:
   - **Mode:** `MQTT WebSocket`
   - **Broker WebSocket URL:** `ws://localhost:9001` (same PC) or `ws://<BROKER_IP>:9001` (from LAN/tablet)
   - **Username:** `dash-supervisor`
   - **Password:** *(password created in Step 4.1)*
   - **Base topic:** `factory/line-a`
4. Click **Save and reconnect**.
   - The top bar should show **Mode: `Live MQTT`** and **Broker: `Connected`**.

> 🔒 **Credential Handling Note:** The dashboard stores `Settings` in the browser's `localStorage` (`spc.config`) unencrypted so factory wallboards reconnect automatically after a refresh. Never hardcode credentials in JavaScript source files, and use `wss://` whenever traffic leaves a trusted factory LAN.

---

## 🧪 7. Testing Without ESP32 Hardware (CLI Simulation)

You can verify the complete MQTT roundtrip with the Dashboard right now using `mosquitto_pub` and `mosquitto_sub`, even before flashing the ESP32.

### Step 1 — Watch All Traffic & Remote Commands (Terminal 1)
```bash
mosquitto_sub -h localhost -p 1883 \
  -u esp32-line-a -P "<ESP32_PASSWORD>" \
  -t "factory/line-a/#" -v
```

### Step 2 — Mark Device `online` (Terminal 2)
Publish a **retained** (`-r`) `"online"` status so the Dashboard enables **Set target** and **New shift**:
```bash
mosquitto_pub -h localhost -p 1883 \
  -u esp32-line-a -P "<ESP32_PASSWORD>" \
  -t "factory/line-a/status" -r -m "online"
```

### Step 3 — Send a Telemetry Frame
Send a payload matching [`REQ-03-DATA-CONTRACT.md`](../dashboard/docs/REQ-03-DATA-CONTRACT.md):
```bash
mosquitto_pub -h localhost -p 1883 \
  -u esp32-line-a -P "<ESP32_PASSWORD>" \
  -t "factory/line-a/telemetry" \
  -m '{"device":"spc-line-a-01","line":"line-a","state":"RUNNING","total_count":148920,"shift_count":1245,"today_count":3120,"rate_ppm":28.5,"last_hour":1640,"runtime_s":7420,"downtime_s":540,"stops":3,"target":5000,"target_pct":62.4}'
```
✅ The Dashboard immediately switches to **Device: `ONLINE`**, shows **`RUNNING`**, updates all KPIs, and plots `28.5` on the chart.

### Step 4 — Send Events
```bash
# Machine stopped event
mosquitto_pub -h localhost -p 1883 \
  -u esp32-line-a -P "<ESP32_PASSWORD>" \
  -t "factory/line-a/event" \
  -m '{"device":"spc-line-a-01","line":"line-a","event":"MACHINE_STOPPED","shift_count":1245,"today_count":3120}'
```

### Step 5 — Test Dashboard Remote Commands (`cmd`)
1. In the Dashboard, click **Set target** → enter `6000` → click **Save target**.
2. In **Terminal 1** (`mosquitto_sub`), you should immediately see:
   ```text
   factory/line-a/cmd {"cmd":"set_target","value":6000,"req_id":"cmd-..."}
   ```
3. Click **New shift** → **Confirm new shift** in the Dashboard, and verify Terminal 1 prints:
   ```text
   factory/line-a/cmd {"cmd":"new_shift","req_id":"cmd-..."}
   ```

### Step 6 — Test Offline LWT State
```bash
mosquitto_pub -h localhost -p 1883 \
  -u esp32-line-a -P "<ESP32_PASSWORD>" \
  -t "factory/line-a/status" -r -m "offline"
```
✅ The Dashboard switches to **Device: `OFFLINE`**, shows the red offline banner, and disables remote command buttons.

---

## 🛡️ 8. TLS / WSS Note for External Hosting

If you host the Dashboard on an **`https://`** domain (e.g., GitHub Pages, Netlify, or an HTTPS factory portal), browsers block unencrypted `ws://` connections (Mixed Content policy). In that scenario, choose one of:
1. Terminate SSL in **Nginx** in front of Mosquitto port `9001` and connect via `wss://your-domain/mqtt`, **or**
2. Configure `certfile` / `keyfile` directly on the Mosquitto `9001` listener, **or**
3. Use a managed TLS broker like **HiveMQ Cloud** (`wss://<cluster>.hivemq.cloud:8884/mqtt` for Dashboard, port `8883` for ESP32).

---

## 🩺 9. Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| Dashboard stays `Connecting` / `Disconnected` | WebSockets listener `9001` not configured or Mosquitto not restarted | Verify `listener 9001 0.0.0.0` + `protocol websockets` in `mosquitto.conf` and restart service |
| Works on `localhost`, fails from tablet/phone | Bound to `127.0.0.1` or Firewall blocking port `9001` | Bind `0.0.0.0`, open TCP `9001` & `1883` in firewall, and use `ws://<BROKER_IP>:9001` |
| `Not authorized` / immediate disconnect | Wrong username/password or missing ACL entry | Re-check `passwd` user (without overwriting via `-c`) and verify `acl_file` permissions |
| Dashboard `Broker: Connected` but `Device: OFFLINE` | No retained `"online"` on `<base_topic>/status` or base topic mismatch | Ensure ESP32/CLI publishes `"online"` to `factory/line-a/status` and Settings `Base topic` matches |
| Dashboard `ONLINE` turns `STALE` after 15 s | No `telemetry` received in the last `15 s` | Normal stale indicator when device pauses sending; verify ESP32 5 s telemetry timer |
| Browser blocks `ws://` connection | Dashboard loaded over `https://` | Serve locally over `http://` on LAN, or upgrade broker WebSocket endpoint to `wss://` |

---

[⬅️ Back to Documentation Index](./README.md) · [📡 MQTT Topics](./mqtt-topics.md) · [📊 Dashboard README](../dashboard/README.md)
