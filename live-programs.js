// Programs that live-test.js runs in the browser and run-test.js without one.
module.exports = {
site: `#include <WiFi.h>
#include <ESPAsyncWebServer.h>
AsyncWebServer server(80); AsyncWebSocket ws("/ws"); AsyncEventSource events("/events"); unsigned long t = 0;
const char page[] PROGMEM = R"rawliteral(<!DOCTYPE HTML><html><head><title>Toto</title><link rel="stylesheet" href="/style.css"><script src="/app.js"></script></head><body><h1>Toto</h1><p id="sock">-</p><p id="news">-</p><p id="file">-</p><p id="out">-</p>
<button id="b1" onclick="led()">1</button><button id="b2">2</button><button id="b3">3</button><button id="b4">4</button><button id="b5">5</button><button id="b6" onclick="window.location.href='https://evil.example/'">6</button>
<form action="/hi"><input name="name" id="name"><button id="go">go</button></form><form action="/save" method="post"><input name="v" value="42" type="hidden"><button id="post">save</button></form>
<script>
const $ = id => document.getElementById(id), out = s => { $('out').textContent = s; };
async function led() { const r = await fetch('/led?on=1'); out(await r.text() + ' ' + location.hostname); }
$('b2').onclick = () => { const x = new XMLHttpRequest(); x.onreadystatechange = function () { if (this.readyState == 4 && this.status == 200) out('xhr ' + JSON.stringify(JSON.parse(this.responseText))); }; x.open('GET', '/json', true); x.send(); };
let ws; function start() { ws = new WebSocket(\`ws://\${window.location.hostname}/ws\`); ws.onopen = () => { $('sock').innerHTML = 'open'; }; ws.onclose = () => setTimeout(start, 500); ws.onmessage = e => out('echo ' + e.data); } window.addEventListener('load', start);
$('b3').onclick = () => ws.send('hello বাংলা'); $('b4').onclick = () => ws.send(new Uint8Array([1, 0, 255])); $('b5').onclick = () => fetch('https://cdn.example/x.js').catch(() => {});
const ev = new EventSource('/events'); ev.addEventListener('ms', e => { $('news').textContent = 'tick ' + e.data; });
</script></body></html>)rawliteral";
void onWs(AsyncWebSocket *s, AsyncWebSocketClient *c, AwsEventType type, void *arg, uint8_t *data, size_t len) { if (type == WS_EVT_DATA) { AwsFrameInfo *i = (AwsFrameInfo *)arg; if (i->opcode == WS_TEXT) { String m = ""; for (size_t k = 0; k < len; k++) m += (char)data[k]; Serial.println("ws: " + m); s->textAll(m); } else Serial.printf("bytes %d\\n", (int)len); } else if (type == WS_EVT_DISCONNECT) Serial.println("gone"); }
void setup() { Serial.begin(115200); WiFi.begin("home", "12345678"); while (WiFi.status() != WL_CONNECTED) delay(100);
  server.on("/", HTTP_GET, [](AsyncWebServerRequest *r) { r->send(200, "text/html", page); }); server.on("/app.js", HTTP_GET, [](AsyncWebServerRequest *r) { r->send(200, "text/javascript", "addEventListener('load', () => { document.getElementById('file').textContent = 'from app.js'; });"); }); server.on("/style.css", HTTP_GET, [](AsyncWebServerRequest *r) { r->send(200, "text/css", "h1 { color: rgb(200, 0, 0); }"); });
  server.on("/led", HTTP_GET, [](AsyncWebServerRequest *r) { r->send(200, "text/plain", "led " + r->getParam("on")->value()); }); server.on("/json", HTTP_GET, [](AsyncWebServerRequest *r) { r->send(200, "application/json", "{\\"v\\":5}"); }); server.on("/hi", HTTP_GET, [](AsyncWebServerRequest *r) { r->send(200, "text/html", "<p>Hi " + r->getParam("name")->value() + "</p><a href=\\"/\\">home</a>"); });
  server.on("/save", HTTP_POST, [](AsyncWebServerRequest *r) { Serial.println("posted " + r->getParam("v", true)->value()); r->redirect("/"); });
  ws.onEvent(onWs); server.addHandler(&ws); server.addHandler(&events); server.begin(); Serial.println("ready"); }
void loop() { ws.cleanupClients(); if (millis() - t > 200) { t = millis(); events.send(String(t).c_str(), "ms", t); } delay(5); }`,
links: `#include <WiFi.h>
#include <WebServer.h>
#include <WebSocketsServer.h>
WebServer server(80); WebSocketsServer ws(81); unsigned long t = 0;
const char PAGE[] PROGMEM = R"=====(<!DOCTYPE html><html><body><input type="range" oninput="s.send(this.value)"><p id="v"></p><script>var s = new WebSocket('ws://' + window.location.hostname + ':81/'); s.onmessage = function (e) { document.getElementById('v').innerHTML = JSON.parse(e.data).t; };</script></body></html>)=====";
void ev(uint8_t num, WStype_t type, uint8_t *payload, size_t length) { switch (type) { case WStype_DISCONNECTED: Serial.printf("[%u] gone\\n", num); break; case WStype_CONNECTED: { IPAddress ip = ws.remoteIP(num); Serial.printf("[%u] from %d.%d.%d.%d url: %s\\n", num, ip[0], ip[1], ip[2], ip[3], payload); ws.sendTXT(num, "{\\"t\\":10}"); } break; case WStype_TEXT: Serial.printf("[%u] %s\\n", num, payload); break; default: break; } }
void setup() { Serial.begin(115200); WiFi.softAP("Toto"); server.on("/", []() { server.sendHeader("Cache-Control", "no-cache"); server.send_P(200, "text/html", PAGE); }); server.begin(); ws.begin(); ws.onEvent(ev); Serial.println("ready"); }
void loop() { ws.loop(); server.handleClient(); if (millis() - t > 300) { t = millis(); String s = "{\\"t\\":" + String(t) + "}"; ws.broadcastTXT(s); } }`,
cam: `#include "esp_camera.h"
#include <WiFi.h>
#include "esp_http_server.h"
#define PART_BOUNDARY "123456789000000000000987654321"
static const char *CT = "multipart/x-mixed-replace;boundary=" PART_BOUNDARY; static const char *B = "\\r\\n--" PART_BOUNDARY "\\r\\n"; static const char *P = "Content-Type: image/jpeg\\r\\nContent-Length: %u\\r\\n\\r\\n";
httpd_handle_t stream_httpd = NULL, camera_httpd = NULL;
static esp_err_t stream_handler(httpd_req_t *req) { camera_fb_t *fb = NULL; esp_err_t res = httpd_resp_set_type(req, CT); if (res != ESP_OK) return res; char part_buf[64]; while (true) { fb = esp_camera_fb_get(); if (!fb) { res = ESP_FAIL; } else { res = httpd_resp_send_chunk(req, B, strlen(B)); if (res == ESP_OK) { size_t hlen = snprintf(part_buf, 64, P, fb->len); res = httpd_resp_send_chunk(req, part_buf, hlen); } if (res == ESP_OK) res = httpd_resp_send_chunk(req, (const char *)fb->buf, fb->len); esp_camera_fb_return(fb); } if (res != ESP_OK) break; } Serial.println("stream over"); return res; }
static esp_err_t index_handler(httpd_req_t *req) { httpd_resp_set_type(req, "text/html"); const char *page = "<h1>Eye</h1><img id=s><script>document.getElementById('s').src = window.location.protocol + '//' + window.location.hostname + ':81/stream';</script>"; return httpd_resp_send(req, page, strlen(page)); }
static esp_err_t cmd(httpd_req_t *req) { char *buf = NULL; size_t n = httpd_req_get_url_query_len(req) + 1; char v[32] = {0}; if (n > 1) { buf = (char *)malloc(n); if (httpd_req_get_url_query_str(req, buf, n) == ESP_OK && httpd_query_key_value(buf, "go", v, sizeof(v)) == ESP_OK) Serial.println(v); free(buf); } httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*"); return httpd_resp_send(req, "ok", 2); }
void setup() { Serial.begin(115200); camera_config_t c; c.pixel_format = PIXFORMAT_JPEG; c.frame_size = FRAMESIZE_QVGA; c.jpeg_quality = 12; c.fb_count = 1; if (esp_camera_init(&c) != ESP_OK) return; WiFi.softAP("cam"); httpd_config_t config = HTTPD_DEFAULT_CONFIG();
  httpd_uri_t i = { .uri = "/", .method = HTTP_GET, .handler = index_handler, .user_ctx = NULL }; httpd_uri_t a = { .uri = "/action", .method = HTTP_GET, .handler = cmd, .user_ctx = NULL }; httpd_uri_t s = { .uri = "/stream", .method = HTTP_GET, .handler = stream_handler, .user_ctx = NULL };
  if (httpd_start(&camera_httpd, &config) == ESP_OK) { httpd_register_uri_handler(camera_httpd, &i); httpd_register_uri_handler(camera_httpd, &a); } config.server_port += 1; config.ctrl_port += 1; if (httpd_start(&stream_httpd, &config) == ESP_OK) httpd_register_uri_handler(stream_httpd, &s); Serial.println("ready"); }
void loop() { delay(10); }`,
fft: `#include <ESP_I2S.h>
#include <arduinoFFT.h>
I2SClass mic; const int N = 1024; float re[N], im[N]; ArduinoFFT<float> fft(re, im, N, 16000.0f);
void setup() { Serial.begin(115200); mic.setPins(@sck, @ws, -1, @sd); mic.begin(I2S_MODE_STD, 16000, I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_MONO, I2S_STD_SLOT_LEFT); }
void loop() { float top = 0; for (int i = 0; i < N; i++) { int32_t v = 0; mic.readBytes((char *)&v, 4); re[i] = v >> 8; im[i] = 0; top = max(top, (float)fabs(re[i])); } fft.dcRemoval(); fft.windowing(FFTWindow::Hann, FFTDirection::Forward); fft.compute(FFTDirection::Forward); fft.complexToMagnitude(); Serial.printf("%.1f Hz loud %d\\n", fft.majorPeak(), (int)top); }`,
vox: `#include "DFRobot_DF2301Q.h"
DFRobot_DF2301Q_I2C asr; void setup() { Serial.begin(115200); while (!asr.begin()) { Serial.println("no"); delay(500); } asr.setVolume(4); asr.setWakeTime(20); Serial.println("ready"); }
void loop() { uint8_t c = asr.getCMDID(); if (c) Serial.printf("id %d\\n", c); delay(50); }`,
plain: `#include <WiFi.h>
WiFiServer server(80); String header;
void setup() { Serial.begin(115200); WiFi.softAP("x"); server.begin(); }
void loop() { WiFiClient client = server.available(); if (client) { String line = ""; while (client.connected()) { if (client.available()) { char c = client.read(); header += c; if (c == '\\n') { if (line.length() == 0) { client.println("HTTP/1.1 200 OK"); client.println("Content-type:text/html"); client.println("Connection: close"); client.println(); client.println(header.indexOf("GET /26/on") >= 0 ? "<p>on</p>" : "<p>off</p>"); client.println(); break; } else line = ""; } else if (c != '\\r') line += c; } } header = ""; client.stop(); Serial.println("bye"); } }`,
wsout: `#include <WiFi.h>
#include <WebSocketsClient.h>
WebSocketsClient c; void ev(WStype_t t, uint8_t *p, size_t n) { if (t == WStype_CONNECTED) { Serial.println("in"); c.sendTXT("yo"); } if (t == WStype_TEXT) Serial.printf("got %s\\n", p); }
void setup() { Serial.begin(115200); WiFi.begin("a", "b"); while (WiFi.status() != WL_CONNECTED) delay(100); c.begin("192.168.0.2", 8080, "/"); c.onEvent(ev); } void loop() { c.loop(); }`,
ntp: `#include <NTPClient.h>
#include <WiFi.h>
#include <WiFiUdp.h>
WiFiUDP udp; NTPClient clock1(udp, "pool.ntp.org", 21600);
void setup() { Serial.begin(115200); WiFi.begin("a", "b"); while (WiFi.status() != WL_CONNECTED) delay(100); clock1.begin(); }
void loop() { clock1.update(); Serial.println(clock1.getFormattedTime()); delay(1000); }`,
encoder: `#include <ESP32Encoder.h>
ESP32Encoder e;
void setup() { Serial.begin(115200); ESP32Encoder::useInternalWeakPullResistors = puType::up; e.attachHalfQuad(@clk, @dt); e.setCount(0); }
void loop() { Serial.println((int32_t)e.getCount()); delay(200); }`,
};
