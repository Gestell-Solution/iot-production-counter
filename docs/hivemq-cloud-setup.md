# ☁️ HiveMQ Cloud + Domain Hosting Setup Guide

<div align="center">

![Status](https://img.shields.io/badge/Status-Active-blue)
![Broker](https://img.shields.io/badge/Broker-HiveMQ_Cloud_Serverless-green)
![Protocol](https://img.shields.io/badge/Protocol-MQTTS_8883_%7C_WSS_8884-green)
![License](https://img.shields.io/badge/License-Gestell-orange)

**Zero-install shared MQTT broker for the whole team + static domain hosting for the Web Dashboard**

*Smart Production Counter - Gestell Company*

</div>

---

## 📋 Table of Contents

- [1. Why This Setup](#-1-why-this-setup)
- [2. Create the Shared HiveMQ Cloud Cluster](#-2-create-the-shared-hivemq-cloud-cluster)
- [3. Team Accounts & Topic Isolation](#-3-team-accounts--topic-isolation)
- [4. Upload the Dashboard to Your Domain](#-4-upload-the-dashboard-to-your-domain)
- [5. Connect the Dashboard to HiveMQ Cloud](#-5-connect-the-dashboard-to-hivemq-cloud)
- [6. Quick Test Before ESP32 Hardware](#-6-quick-test-before-esp32-hardware)
- [7. Notes for ESP32 Firmware (`mcal_mqtt`)](#-7-notes-for-esp32-firmware-mcal_mqtt)
- [8. Troubleshooting](#-8-troubleshooting)

---

## 🎯 1. Why This Setup

- **Single Shared Broker:** All 4 developers, the ESP32 device(s), and the hosted Dashboard connect to **one central HiveMQ Cloud cluster** (Free Serverless tier).
- **Zero Local Pollution:** No Mosquitto installation in `/etc/` or local machines.
- **HTTPS-Ready:** HiveMQ Cloud provides **TLS WebSockets (`wss://` on port `8884`)**, which works seamlessly when the Dashboard is hosted on `https://your-domain.com`.

```
┌─────────────────────────┐   MQTTS (TLS 8883)   ┌─────────────────────────┐   WSS (TLS 8884/mqtt)   ┌─────────────────────────┐
│     ESP32 Device        │ ───────────────────► │   HiveMQ Cloud Broker   │ ──────────────────────► │  Hosted Web Dashboard   │
│  (factory/line-a)       │ ◄─────────────────── │  (1 Shared Cluster)     │ ◄────────────────────── │  (https://your-domain)  │
└─────────────────────────┘                      └─────────────────────────┘                         └─────────────────────────┘
```

*(For offline/local factory LAN deployments without internet, see the self-hosted [Mosquitto Setup Guide](./mosquitto-setup.md).)*

---

## ☁️ 2. Create the Shared HiveMQ Cloud Cluster

1. Sign up / log in at [console.hivemq.cloud](https://console.hivemq.cloud/).
2. Click **Create New Cluster** → choose **Serverless (Free)**.
3. Once the cluster is **Running**, open **Overview** and copy the **Cluster URL** (for example: `abc123def456.s1.eu.hivemq.cloud`).
4. Note the two ports provided by HiveMQ Cloud:
   - **ESP32 / CLI Clients (TLS TCP):** port `8883`
   - **Web Dashboard (TLS WebSockets):** port `8884` with path `/mqtt` → `wss://<CLUSTER_URL>:8884/mqtt`

---

## 👥 3. Team Accounts & Topic Isolation

### 3.1 Create Credentials in Access Management
Inside your HiveMQ Cloud cluster, open **Access Management** and add separate credentials (never share one password across hardware and browsers):

| Username | Used By | Purpose |
| :--- | :--- | :--- |
| `esp32-line-a` | Production / Demo ESP32 | Publishes `telemetry`, `event`, `status`; subscribes to `cmd` |
| `dash-supervisor` | Hosted Web Dashboard | Subscribes to `telemetry`, `event`, `status`; publishes `cmd` |

> 🔒 Never commit HiveMQ credentials to Git (`secrets.h`, `.env`, and `config.h` are already ignored by [`.gitignore`](../.gitignore)).

### 3.2 Prevent Team Collisions with Topic Namespaces
Because all 4 developers share this single broker, use separate **Base topics** during development so one developer's tests or `new_shift` commands do not reset another developer's dashboard:

| Environment | Base Topic (`Settings → Base topic`) |
| :--- | :--- |
| **Official Demo / Production** | `factory/line-a` |
| **Developer 1 Testing** | `factory/dev-1` |
| **Developer 2 Testing** | `factory/dev-2` |
| **Developer 3 Testing** | `factory/dev-3` |
| **Developer 4 Testing** | `factory/dev-4` |

*(For pure UI work without any broker, developers can keep the Dashboard in **Demo simulator** mode.)*

---

## 🌐 4. Upload the Dashboard to Your Domain

All paths inside [`dashboard/firmware/`](../dashboard/firmware) are relative, so it works at either a domain root (`https://counter.yourdomain.com/`) or a subpath (`https://yourdomain.com/counter/`).

### Files to Upload
Upload the **contents** of `dashboard/firmware/` to your web host (cPanel `public_html`, Nginx, Cloudflare Pages, Netlify, Vercel, or GitHub Pages):

```text
index.html
styles/main.css
js/main.js
js/adapters/mqttAdapter.js
js/adapters/simulatorAdapter.js
js/domain/domain.js
js/state/store.js
js/ui/render.js
assets/gestell-logo.png
assets/gestell-mark.png
assets/vendor/inter.woff2
assets/vendor/mqtt.min.js
```

> ℹ️ You do **not** need to upload `tests/`, `start.bat`, `package.json`, or `README.md` to the production web host (though keeping them does no harm).

### Access Protection Note
The dashboard UI itself does not have a login screen (anyone who opens the URL and has broker credentials can view or send commands). If your domain is public on the internet, put **Basic Auth** (Nginx/cPanel) or **Cloudflare Access** in front of the hosted URL.

---

## 🔗 5. Connect the Dashboard to HiveMQ Cloud

1. Open your hosted URL (`https://your-domain.com`).
2. Click **Settings** in the top-right header.
3. Fill in:
   - **Mode:** `MQTT WebSocket`
   - **Broker WebSocket URL:** `wss://<CLUSTER_URL>:8884/mqtt`
     *(Make sure it starts with `wss://`, includes `:8884`, and ends with `/mqtt`!)*
   - **Username:** `dash-supervisor`
   - **Password:** *(your HiveMQ password)*
   - **Base topic:** `factory/line-a` *(or `factory/dev-1` during personal testing)*
4. Click **Save and reconnect**.
5. Verify the header shows **Mode: `Live MQTT`** and **Broker: `Connected`**.

---

## 🧪 6. Quick Test Before ESP32 Hardware

You can verify the full pipeline immediately without touching local Mosquitto servers:

### Option A — Using HiveMQ Cloud Built-in Web Client (Zero Install)
1. In HiveMQ Cloud Console, open **Web Client** and click **Connect with credentials** using `esp32-line-a`.
2. **Subscribe** to `factory/line-a/cmd` (to watch commands sent from the Dashboard).
3. **Publish** `online` (with **Retain** checked) to topic `factory/line-a/status`.
4. **Publish** a telemetry JSON to `factory/line-a/telemetry`:
   ```json
   {"device":"spc-line-a-01","line":"line-a","state":"RUNNING","total_count":148920,"shift_count":1245,"today_count":3120,"rate_ppm":28.5,"last_hour":1640,"runtime_s":7420,"downtime_s":540,"stops":3,"target":5000,"target_pct":62.4}
   ```
5. In your hosted Dashboard, confirm **Device: `ONLINE`**, **`RUNNING`**, and click **Set target** or **New shift** — confirm the command JSON appears in HiveMQ Web Client under `factory/line-a/cmd`.

### Option B — Using `mosquitto_pub` / `mosquitto_sub` CLI (Optional)
If a developer already has `mosquitto-clients` installed, connect directly to HiveMQ Cloud over TLS port `8883`:
```bash
mosquitto_pub -h <CLUSTER_URL> -p 8883 \
  --capath /etc/ssl/certs/ \
  -u esp32-line-a -P "<PASSWORD>" \
  -t "factory/line-a/status" -r -m "online"
```

---

## 🔧 7. Notes for ESP32 Firmware (`mcal_mqtt`)

When implementing the ESP32 side (`mcal_mqtt` / `hal_mqtt` / `app_telemetry`):
- **Broker URI:** `mqtts://<CLUSTER_URL>:8883`
- **TLS Root CA:** HiveMQ Cloud requires TLS (`8883`); enable ESP-IDF certificate bundle (`CONFIG_MBEDTLS_CERTIFICATE_BUNDLE=y`) or embed the ISRG Root X1 CA certificate in `esp_mqtt_client_config_t`.
- **SNI / Credentials:** Set `.credentials.username` and `.credentials.authentication.password` using the `esp32-line-a` account (stored in `secrets.h` / NVS, never committed to Git).
- **LWT:** Configure Last Will on `<base_topic>/status` with payload `"offline"`, QoS `1`, `retain = 1`, and publish `"online"` (retained) immediately upon `MQTT_EVENT_CONNECTED`.

---

## 🩺 8. Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| Dashboard shows `Disconnected` / connection error | Missing `/mqtt` path or wrong port | Ensure URL is `wss://<CLUSTER_URL>:8884/mqtt` |
| Works in Demo mode, fails in `Live MQTT` | Wrong username/password in HiveMQ Access Management | Verify credentials in HiveMQ Console → **Access Management** |
| `Broker: Connected`, but `Device: OFFLINE` | No retained `"online"` message on `<base_topic>/status` | Publish `"online"` (retained) to `factory/line-a/status` and confirm `Base topic` matches |
| Two developers overwrite each other's counts | Both are using `factory/line-a` | Switch personal testing to `factory/dev-<name>` |

---

[⬅️ Back to Documentation Index](./README.md) · [📡 MQTT Topics](./mqtt-topics.md) · [🦟 Self-Hosted Mosquitto Guide](./mosquitto-setup.md)
