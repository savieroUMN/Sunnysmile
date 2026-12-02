#pragma once
// Konfigurasi alat absensi pintu-utama. Salin ke config.local.h untuk kredensial asli (jangan commit).
#define WIFI_SSID "Klinik-SunnySmile"
#define WIFI_PASS "ganti-password"
#define DEVICE_ID "pintu-utama"
#define DEVICE_SECRET "sunnysmile-dev-001"
// Prod VPS Jakarta (satu host dgn Bun → latency ±200ms):
#define MQTT_HOST "mqtt.sunnysmile.id"
#define MQTT_PORT 1883
#define MQTT_TOPIC_TAP "klinik/absen/tap"
#define MQTT_TOPIC_CMD "klinik/absen/cmd/pintu-utama"
// Fallback firewall RS (HTTPS POST JSON, payload SAMA dgn MQTT):
#define API_URL "https://api.sunnysmile.id/scan"
// WebSocket down (perintah enroll/mode tanpa broker tambahan):
#define WS_URL "wss://api.sunnysmile.id/ws/attendance"
#define NTP_SERVER "pool.ntp.org"
#define GMT_OFFSET_SEC (7*3600)
#define RC522_SS 5
#define RC522_RST 22
#define BUZZER_PIN 13
#define LED_OK 12
#define LED_ERR 14
