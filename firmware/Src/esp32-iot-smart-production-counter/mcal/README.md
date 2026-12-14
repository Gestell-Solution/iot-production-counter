# 🔌 `mcal` Layer (Microcontroller Abstraction Layer)

Thin hardware-facing wrappers around **ESP-IDF** peripheral and connectivity APIs. All `mcal_*` drivers return standardized status codes defined in `mcal_types`.

---

## 🧩 Components

| Component | Status | Wrapped ESP-IDF Subsystem | Responsibility |
| :--- | :--- | :--- | :--- |
| `mcal_types` | **Started** (`mcal_types.h`) | — | Defines `mcal_status_t` (`MCAL_OK`, `MCAL_ERR_INVALID_ARG`, `MCAL_ERR_TIMEOUT`, `MCAL_ERR_FAIL`) |
| `mcal_gpio` | Registered (`CMakeLists.txt` only) | `driver/gpio` | Digital input/output setup, pull-ups, ISR edge interrupts, read/write |
| `mcal_i2c` | Registered (`CMakeLists.txt` only) | `driver/i2c_master` | I2C master bus initialization and register/buffer transfers (for OLED) |
| `mcal_timer` | Registered (`CMakeLists.txt` only) | `esp_timer` | High-resolution timestamps (`us`/`ms`), periodic software timers |
| `mcal_nvs` | Registered (`CMakeLists.txt` only) | `nvs_flash` | Non-volatile key-value read/write/commit for persistent counters & config |
| `mcal_wifi` | Registered (`CMakeLists.txt` only) | `esp_wifi`, `esp_netif`, `esp_event` | Wi-Fi STA initialization, connection state, auto-reconnect |
| `mcal_mqtt` | Registered (`CMakeLists.txt` only) | `mqtt_client` | MQTT client lifecycle, publish, subscribe, LWT, event callbacks |

---

## 📐 Design Rules

1. **No application logic** inside `mcal`: only peripheral initialization, read/write, and error mapping to `mcal_status_t`.
2. **Thread safety / ISR safety:** Keep GPIO ISRs minimal (defer processing via FreeRTOS queues/notifications).
3. **Explicit `REQUIRES`:** When implementing each component, list its ESP-IDF dependencies (`driver`, `nvs_flash`, `esp_wifi`, `mqtt`, `esp_timer`, `mcal_types`) in its `CMakeLists.txt`.

---

[⬅️ Back to ESP-IDF Project README](../README.md)
