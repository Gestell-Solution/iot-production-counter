#ifndef COUNTER_DEFAULTS_H
#define COUNTER_DEFAULTS_H

#if defined(__has_include)
#  if __has_include("secrets.h")
#    include "secrets.h"
#  endif
#endif

/* Device & Production Line Identity */
#define SPC_DEFAULT_DEVICE_ID           "spc-line-a-01"
#define SPC_DEFAULT_LINE_NAME           "line-a"

/* MQTT Topics (matching docs/mqtt-topics.md & dashboard/docs/REQ-03-DATA-CONTRACT.md) */
#define SPC_MQTT_TOPIC_BASE             "factory/" SPC_DEFAULT_LINE_NAME
#define SPC_MQTT_TOPIC_TELEMETRY        SPC_MQTT_TOPIC_BASE "/telemetry"
#define SPC_MQTT_TOPIC_EVENT            SPC_MQTT_TOPIC_BASE "/event"
#define SPC_MQTT_TOPIC_STATUS           SPC_MQTT_TOPIC_BASE "/status"
#define SPC_MQTT_TOPIC_CMD              SPC_MQTT_TOPIC_BASE "/cmd"

/* Fallback Broker URI & Credentials when secrets.h is not present */
#ifndef SPC_WIFI_SSID
#  define SPC_WIFI_SSID                 ""
#endif
#ifndef SPC_WIFI_PASSWORD
#  define SPC_WIFI_PASSWORD             ""
#endif
#ifndef SPC_MQTT_BROKER_URI
#  define SPC_MQTT_BROKER_URI           "mqtt://localhost:1883"
#endif
#ifndef SPC_MQTT_USERNAME
#  define SPC_MQTT_USERNAME             ""
#endif
#ifndef SPC_MQTT_PASSWORD
#  define SPC_MQTT_PASSWORD             ""
#endif

/* Production Counting & Machine Timing Defaults */
#define SPC_SENSOR_DEBOUNCE_MS          50U
#define SPC_SHIFT_HOLD_MS               2000U
#define SPC_IDLE_TIMEOUT_S              30U
#define SPC_TELEMETRY_INTERVAL_MS       5000U
#define SPC_PIECES_PER_PULSE            1U
#define SPC_DEFAULT_DAILY_TARGET        5000U

/* OLED Display (SSD1306 over I2C) */
#define SPC_OLED_I2C_ADDR               0x3CU
#define SPC_OLED_I2C_FREQ_HZ            400000U

/* NVS Namespace */
#define SPC_NVS_NAMESPACE               "spc_cfg"

#endif /* COUNTER_DEFAULTS_H */
