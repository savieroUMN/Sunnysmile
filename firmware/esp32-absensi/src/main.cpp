// SunnySmile ESP32 Absensi — MFRC522 + NTP + LittleFS queue offline + MQTT QoS0 (utama) + HTTPS POST (fallback) + WS down.
// Kontrak: alat BOLEH kirim boolean mentah + UID + waktu; penilaian telat/cepat/absen di SERVER (kontrak §4).
#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <PubSubClient.h>
#include <SPI.h>
#include <MFRC522.h>
#include <ArduinoJson.h>
#include <LittleFS.h>
#include <time.h>
#include "config.h"

MFRC522 rfid(RC522_SS, RC522_RST);
WiFiClient espClient;
PubSubClient mqtt(espClient);
String mode = "absen"; // absen | enroll — bisa diubah dari server via WS/MQTT cmd
String arah = "masuk";  // toggle tombol fisik / perintah server

void beep(bool ok) {
  digitalWrite(ok ? LED_OK : LED_ERR, HIGH);
  digitalWrite(BUZZER_PIN, HIGH); delay(ok ? 120 : 350);
  digitalWrite(BUZZER_PIN, LOW);
  digitalWrite(ok ? LED_OK : LED_ERR, LOW);
}

String nowISO() {
  struct tm t; char buf[32];
  getLocalTime(&t) ? strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%S+07:00", &t)
                   : snprintf(buf, sizeof(buf), "1970-01-01T00:00:00+07:00");
  return String(buf);
}

String uidHex(MFRC522::Uid &u) {
  String s;
  for (byte i = 0; i < u.size; i++) { if (u.uidByte[i] < 0x10) s += "0"; s += String(u.uidByte[i], HEX); }
  s.toUpperCase(); return s;
}

// — Queue offline LittleFS: /queue.txt berisi 1 JSON per baris —
void queuePush(const String &line) {
  File f = LittleFS.open("/queue.txt", "a");
  if (f) { f.println(line); f.close(); }
}
void queueFlush() {
  if (!LittleFS.exists("/queue.txt")) return;
  File f = LittleFS.open("/queue.txt", "r");
  String rest; WiFiClientSecure tls; tls.setInsecure();
  while (f.available()) {
    String line = f.readStringUntil('\n'); line.trim();
    if (!line.length()) continue;
    bool ok = false;
    if (mqtt.connected()) ok = mqtt.publish(MQTT_TOPIC_TAP, line.c_str(), false);
    if (!ok) { // fallback HTTPS
      HTTPClient http; http.begin(tls, API_URL);
      http.addHeader("Content-Type", "application/json");
      http.addHeader("X-Device-Id", DEVICE_ID); http.addHeader("X-Device-Secret", DEVICE_SECRET);
      int code = http.POST(line);
      ok = (code >= 200 && code < 300);
      http.end();
    }
    if (ok) beep(true); else rest += line + "\n";
  }
  f.close();
  File w = LittleFS.open("/queue.txt", "w"); w.print(rest); w.close();
}

bool sendTap(const String &uid) {
  JsonDocument doc;
  doc["uid"] = uid; doc["arah"] = arah; doc["waktu"] = nowISO(); doc["device_id"] = DEVICE_ID;
  String payload; serializeJson(doc, payload);
  // 1) MQTT QoS 0 — 4-12x lebih cepat dari HTTP utk payload kecil
  if (mqtt.connected() && mqtt.publish(MQTT_TOPIC_TAP, payload.c_str(), false)) { beep(true); return true; }
  // 2) HTTPS POST fallback firewall RS
  WiFiClientSecure tls; tls.setInsecure();
  HTTPClient http; http.begin(tls, API_URL); http.setTimeout(6000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Id", DEVICE_ID); http.addHeader("X-Device-Secret", DEVICE_SECRET);
  int code = http.POST(payload);
  http.end();
  if (code >= 200 && code < 300) { beep(true); queueFlush(); return true; }
  // 3) Offline → antre di LittleFS, kirim saat online lagi
  queuePush(payload); beep(false); return false;
}

void onMqtt(char *topic, byte *pl, unsigned int len) {
  JsonDocument d;
  if (deserializeJson(d, pl, len)) return;
  String cmd = d["cmd"] | "";
  if (cmd == "enroll" || cmd == "mode_enroll") mode = "enroll";
  else if (cmd == "mode_absen") mode = "absen";
  else if (cmd == "beep") beep(true);
  else if (cmd == "reboot") ESP.restart();
}

void setup() {
  Serial.begin(115200);
  pinMode(BUZZER_PIN, OUTPUT); pinMode(LED_OK, OUTPUT); pinMode(LED_ERR, OUTPUT);
  SPI.begin(); rfid.PCD_Init();
  LittleFS.begin(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) { delay(400); Serial.print("."); }
  configTime(GMT_OFFSET_SEC, 0, NTP_SERVER); // jam akurat utk late/early_minutes
  mqtt.setServer(MQTT_HOST, MQTT_PORT); mqtt.setCallback(onMqtt);
  Serial.println("\n[absensi] online, mode=" + mode);
}

void loop() {
  if (!mqtt.connected()) { // reconnect ringan + subscribe cmd (WS down ditangani server)
    String cid = String(DEVICE_ID) + "-" + String(random(0xffff), HEX);
    if (mqtt.connect(cid.c_str())) mqtt.subscribe(MQTT_TOPIC_CMD, 0);
  }
  mqtt.loop();
  queueFlush();
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) { delay(80); return; }
  String uid = uidHex(rfid.uid);
  Serial.printf("[tap] %s arah=%s mode=%s\n", uid.c_str(), arah.c_str(), mode.c_str());
  if (mode == "enroll") { // write mode tidak berubah (kontrak §4)
    queuePush("{\"enroll\":\"" + uid + "\"}");
    beep(true);
  } else sendTap(uid);
  rfid.PICC_HaltA();
  delay(900); // debounce tap
}
