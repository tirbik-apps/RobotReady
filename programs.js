// Programs as people write them. @pin, @1data: the pin the design gave to that wire (of the second part).
module.exports = {
blink:[['lamp'],`const int LED = @pin;
unsigned long last = 0; bool on = false;
void setup() { pinMode(LED, OUTPUT); Serial.begin(115200); }
void loop() { if (millis() - last >= 500) { last = millis(); on = !on; digitalWrite(LED, on ? HIGH : LOW); Serial.println(on ? "ON" : "OFF"); } }`],
irq:[['button'],`volatile int count = 0;
void IRAM_ATTR hit() { count++; }
void setup() { Serial.begin(115200); pinMode(@pin, INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(@pin), hit, FALLING); }
void loop() { noInterrupts(); int c = count; interrupts(); Serial.print("count = "); Serial.println(c); delay(200); }`],
servo:[['sg90'],`#include <ESP32Servo.h>
Servo myservo; int pos = 0;
void setup() { ESP32PWM::allocateTimer(0); myservo.setPeriodHertz(50); myservo.attach(@signal, 500, 2400); }
void loop() { for (pos = 0; pos <= 180; pos += 1) { myservo.write(pos); delay(15); } for (pos = 180; pos >= 0; pos--) { myservo.write(pos); delay(15); } }`],
klass:[['sonar','buzzer'],`#define TRIG @trig
#define ECHO @echo
enum State { FAR, NEAR, TOUCHING };
class Eye { public: Eye(int t, int e) : trig(t), echo(e) {} void begin() { pinMode(trig, OUTPUT); pinMode(echo, INPUT); } float cm() { digitalWrite(trig, LOW); delayMicroseconds(2); digitalWrite(trig, HIGH); delayMicroseconds(10); digitalWrite(trig, LOW); long d = pulseIn(echo, HIGH, 30000); return d * 0.0343 / 2; } private: int trig, echo; };
Eye eye(TRIG, ECHO); State state = FAR;
const char* names[] = {"far", "near", "touching"};
void setup() { Serial.begin(115200); eye.begin(); }
void loop() { float d = eye.cm(); state = d < 10 ? TOUCHING : d < 50 ? NEAR : FAR; Serial.printf("%.1f cm %s\\n", d, names[state]); switch (state) { case NEAR: tone(@1pin, 440, 50); break; case TOUCHING: tone(@1pin, 880); break; default: noTone(@1pin); } delay(100); }`],
strings:[[],`String cmd = "";
void handle(String c) { c.trim(); c.toUpperCase(); int i = c.indexOf(' '); String a = i < 0 ? c : c.substring(0, i); int v = i < 0 ? 0 : c.substring(i + 1).toInt(); if (a == "SPEED" && v > 0) Serial.println("speed is " + String(v) + "/" + String(3.14159, 3)); else if (a.startsWith("HE")) Serial.println(F("help")); else { char b[32]; snprintf(b, sizeof(b), "? %s %05d %x", a.c_str(), v, 255); Serial.println(b); } }
void setup() { Serial.begin(115200); while (!Serial); handle(" speed 42 "); handle("hello"); handle("foo -7"); char t[] = "1,2,3"; int s = 0; for (char *p = strtok(t, ","); p != NULL; p = strtok(NULL, ",")) s += atoi(p); Serial.println(s); }
void loop() { if (Serial.available()) { cmd = Serial.readStringUntil('\\n'); handle(cmd); } }`],
rainbow:[[{id:'led',n:8}],`#include <Adafruit_NeoPixel.h>
#define N 8
Adafruit_NeoPixel strip(N, @data, NEO_GRB + NEO_KHZ800);
uint32_t Wheel(byte p) { p = 255 - p; if (p < 85) return strip.Color(255 - p * 3, 0, p * 3); if (p < 170) { p -= 85; return strip.Color(0, p * 3, 255 - p * 3); } p -= 170; return strip.Color(p * 3, 255 - p * 3, 0); }
void setup() { strip.begin(); strip.setBrightness(50); strip.show(); }
void loop() {
  static uint8_t j = 0; for (uint16_t i = 0; i < strip.numPixels(); i++) strip.setPixelColor(i, Wheel((i * 256 / N + j) & 255)); strip.show(); j++; delay(20); }`],
pid:[['mpu'],`#include <Wire.h>
const int MPU = 0x68; int16_t ax, ay, az; float kp = 2.0, ki = 0.1, kd = 0.5, sum = 0, last = 0;
void setup() { Serial.begin(115200); Wire.begin(@sda, @scl); Wire.beginTransmission(MPU); Wire.write(0x6B); Wire.write(0); Wire.endTransmission(true); }
void loop() { Wire.beginTransmission(MPU); Wire.write(0x3B); Wire.endTransmission(false); Wire.requestFrom(MPU, 6, true); ax = Wire.read() << 8 | Wire.read(); ay = Wire.read() << 8 | Wire.read(); az = Wire.read() << 8 | Wire.read(); float a = atan2(ay, az) * 180 / PI; float e = 0 - a; sum += e; float out = kp * e + ki * sum + kd * (e - last); last = e; out = constrain(out, -255, 255); Serial.print(a); Serial.print("\\t"); Serial.println(out, 1); delay(50); }`],
ticker:[['lamp'],`#include <Ticker.h>
Ticker t; bool s = false; void flip() { s = !s; digitalWrite(@pin, s); }
void setup() { Serial.begin(115200); pinMode(@pin, OUTPUT); t.attach(0.3, flip); }
void loop() { delay(1000); Serial.println("tick"); }`],
webserver:[['lamp'],`#include <WiFi.h>
#include <WebServer.h>
WebServer server(80);
void root() { server.send(200, "text/html", "<h1>Hi</h1>"); }
void setup() { pinMode(@pin, OUTPUT); Serial.begin(115200); WiFi.begin("a", "b"); while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); } Serial.println(WiFi.localIP()); server.on("/", root); server.on("/on", []() { digitalWrite(@pin, HIGH); server.send(200, "text/plain", "on"); }); server.begin(); }
void loop() { server.handleClient(); }`],
json:[[],`#include <ArduinoJson.h>
void setup() { Serial.begin(115200); JsonDocument d; d["a"] = 5; serializeJson(d, Serial); }
void loop() {}`],
eeprom:[[],`#include <EEPROM.h>
void setup() { Serial.begin(115200); EEPROM.begin(64); int n = EEPROM.read(0); EEPROM.write(0, n + 1); EEPROM.commit(); Serial.println(n); }
void loop() {}`],
oldledc:[['lamp'],`void setup() { ledcSetup(0, 5000, 8); ledcAttachPin(@pin, 0); }
void loop() { for (int d = 0; d < 256; d++) { ledcWrite(0, d); delay(5); } }`],
tb:[['tb6612',{id:'tt',n:2}],`struct Motor { uint8_t pwm, in1, in2; };
Motor motors[2] = { {@pwma, @ain1, @ain2}, {@pwmb, @bin1, @bin2} };
void drive(const Motor &m, int speed) { digitalWrite(m.in1, speed > 0); digitalWrite(m.in2, speed < 0); analogWrite(m.pwm, abs(speed)); }
void setup() { for (auto &m : motors) { pinMode(m.pwm, OUTPUT); pinMode(m.in1, OUTPUT); pinMode(m.in2, OUTPUT); } }
void loop() { drive(motors[0], 200); drive(motors[1], -200); delay(1000); drive(motors[0], 0); drive(motors[1], 0); delay(500); }`],
vec:[[],`#include <vector>
#include <map>
std::vector<int> v;
void setup() { Serial.begin(115200); for (int i = 0; i < 5; i++) v.push_back(i * i); int s = 0; for (int x : v) s += x; Serial.println(s); Serial.println(v.size()); }
void loop() {}`],
task:[['lamp'],`TaskHandle_t h; QueueHandle_t q;
void blink(void *arg) { int n = 0; for (;;) { digitalWrite(@pin, n & 1); xQueueSend(q, &n, portMAX_DELAY); n++; vTaskDelay(pdMS_TO_TICKS(100)); } }
void setup() { Serial.begin(115200); pinMode(@pin, OUTPUT); q = xQueueCreate(5, sizeof(int)); xTaskCreatePinnedToCore(blink, "blink", 2048, NULL, 1, &h, 0); }
void loop() { int x; if (xQueueReceive(q, &x, pdMS_TO_TICKS(500)) == pdTRUE) Serial.println(x); }`],
sleep:[[],`#include "esp_sleep.h"
RTC_DATA_ATTR int boots = 0;
void setup() { Serial.begin(115200); boots++; Serial.println("Boot " + String(boots)); esp_sleep_enable_timer_wakeup(2 * 1000000ULL); esp_deep_sleep_start(); }
void loop() {}`],
union_:[['pot'],`const float table[3][2] = {{1.5, 2}, {3, 4}, {5, 6}};
#define SQ(x) ((x) * (x))
byte buf[4]; union U { float f; uint8_t b[4]; };
void setup() { Serial.begin(115200); U u; u.f = 1.0f; Serial.println(u.b[3], HEX); memcpy(buf, u.b, 4); Serial.println(buf[2]); Serial.println(random(10, 11)); Serial.println(map(512, 0, 1023, 0, 100)); Serial.println(bitRead(5, 2)); Serial.println(SQ(3 + 1)); Serial.println(sqrt(2), 4); Serial.println(table[1][1]); Serial.println(1 / 3.0, 5); Serial.println(0b101, BIN); int raw = analogRead(@out); float volt = raw * 3.3 / 4095.0; Serial.println(volt); Serial.println(analogReadMilliVolts(@out)); }
void loop() { goto end; end: delay(10); }`],
misc:[['pot'],`const float table[3][2] = {{1.5, 2}, {3, 4}, {5, 6}};
#define SQ(x) ((x) * (x))
byte buf[4];
void setup() { Serial.begin(115200); Serial.println(random(10, 11)); Serial.println(map(512, 0, 1023, 0, 100)); Serial.println(bitRead(5, 2)); Serial.println(SQ(3 + 1)); Serial.println(sqrt(2), 4); Serial.println(table[1][1]); Serial.println(1 / 3.0, 5); Serial.println(0b101, BIN); int raw = analogRead(@out); float volt = raw * 3.3 / 4095.0; Serial.println(volt); Serial.println(analogReadMilliVolts(@out)); Serial.println(-7 / 2); Serial.println(-7 % 3); Serial.println((byte)300); Serial.println('A' + 1); Serial.println((char)('A' + 1)); Serial.println(1000000 * 3000); Serial.println(5 / 2 * 2.0); }
void loop() { delay(10); }`],
inherit:[[],`class Shape { protected: String n; public: Shape(String s) : n(s) {} virtual float area() = 0; void tell() { Serial.printf("%s %.2f\\n", n.c_str(), area()); } virtual ~Shape() {} };
class Sq : public Shape { float a; public: Sq(float x) : Shape("sq"), a(x) {} float area() override { return a * a; } };
class Ci : public Shape { float r; public: Ci(float x) : Shape("ci"), r(x) {} float area() override { return PI * r * r; } };
Shape* list[2];
void setup() { Serial.begin(115200); list[0] = new Sq(3); list[1] = new Ci(1.5); for (Shape* s : list) s->tell(); delete list[0]; }
void loop() {}`],
fsm:[['button','lamp'],`enum class Mode : uint8_t { Idle, Run, Stop };
Mode m = Mode::Idle; uint32_t t0; bool lastB = HIGH; static const uint32_t DEBOUNCE = 30;
struct Ev { uint32_t at; Mode to; }; Ev log_[8]; int nlog = 0;
bool pressed() { static uint32_t t = 0; bool b = digitalRead(@pin); if (b != lastB && millis() - t > DEBOUNCE) { t = millis(); lastB = b; return b == LOW; } return false; }
void go(Mode n) { m = n; t0 = millis(); log_[nlog++ % 8] = {t0, n}; Serial.print(F("-> ")); Serial.println((int)n); }
void setup() { Serial.begin(115200); pinMode(@pin, INPUT_PULLUP); pinMode(@1led, OUTPUT); }
void loop() { switch (m) { case Mode::Idle: if (pressed()) go(Mode::Run); break; case Mode::Run: digitalWrite(@1led, (millis() / 100) % 2); if (pressed() || millis() - t0 > 2000) go(Mode::Stop); break; default: digitalWrite(@1led, LOW); go(Mode::Idle); } }`],
lcd:[['lcd','dht22'],`#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include "DHT.h"
#define DHTPIN @1data
#define DHTTYPE DHT22
DHT dht(DHTPIN, DHTTYPE); LiquidCrystal_I2C lcd(0x27, 16, 2);
void setup() { Serial.begin(9600); Wire.begin(@sda, @scl); dht.begin(); lcd.init(); lcd.backlight(); }
void loop() { delay(500); float h = dht.readHumidity(); float t = dht.readTemperature(); if (isnan(h) || isnan(t)) { Serial.println(F("Failed to read from DHT sensor!")); return; } lcd.setCursor(0, 0); lcd.print("Temp: "); lcd.print(t, 1); lcd.print((char)223); lcd.print("C"); lcd.setCursor(0, 1); lcd.print("Hum: " + String(h, 0) + "%"); Serial.println(t); }`],
line:[[{id:'line',n:3},'l298',{id:'tt',n:2}],`const int S[] = {@out, @out, @out}; const int NS = sizeof(S) / sizeof(S[0]);
int mn[NS], mx[NS]; float lastErr = 0;
int norm(int i) { int v = analogRead(S[i]); mn[i] = min(mn[i], v); mx[i] = max(mx[i], v); if (mx[i] - mn[i] < 50) return 0; return constrain(map(v, mn[i], mx[i], 0, 1000), 0, 1000); }
void setup() { Serial.begin(115200); for (int i = 0; i < NS; ++i) { mn[i] = 4095; mx[i] = 0; } }
void loop() { long w = 0, s = 0; for (int i = 0; i < NS; i++) { int v = norm(i); w += (long)v * (i - 1) * 1000; s += v; } float e = s > 0 ? (float)w / s : lastErr; lastErr = e; Serial.println(e); delay(100); }`],
espnow:[[],`#include <esp_now.h>
#include <WiFi.h>
void setup() { esp_now_init(); }
void loop() {}`],
oled:[['oled'],`#include <Wire.h>
#include <Adafruit_SSD1306.h>
#define SCREEN_WIDTH 128
Adafruit_SSD1306 display(SCREEN_WIDTH, 64, &Wire, -1);
static const unsigned char PROGMEM heart[] = { 0x66, 0xff, 0xff, 0xff, 0x7e, 0x3c, 0x18, 0x00 };
int x = 60, y = 30, dx = 2, dy = 1;
void eyes(int o) { display.fillRoundRect(20 + o, 10, 30, 40, 8, SSD1306_WHITE); display.fillRoundRect(78 + o, 10, 30, 40, 8, SSD1306_WHITE); }
void setup() { Serial.begin(115200); Wire.begin(@sda, @scl); if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) { Serial.println(F("SSD1306 allocation failed")); for (;;); } }
void loop() { display.clearDisplay(); eyes(sin(millis() / 500.0) * 10); display.drawBitmap(x, y, heart, 8, 8, WHITE); x += dx; y += dy; if (x < 0 || x > 120) dx = -dx; if (y < 0 || y > 56) dy = -dy; display.display(); }`],
tof:[['tof'],`#include <Wire.h>
#include "Adafruit_VL53L0X.h"
Adafruit_VL53L0X lox = Adafruit_VL53L0X();
void setup() { Serial.begin(115200); lox.begin(); }
void loop() { VL53L0X_RangingMeasurementData_t m; lox.rangingTest(&m, false); Serial.println(m.RangeMilliMeter); }`],
sscan:[[],`void setup() { Serial.begin(115200); int a, b; if (sscanf("12:34", "%d:%d", &a, &b) == 2) Serial.println(a + b); uint64_t big = 1ULL << 40; Serial.println(big); Serial.println((uint32_t)(big >> 35)); const char *w[] = {"Sun", "Mon"}; Serial.println(w[1]); char c = 'x'; Serial.write(c); Serial.println(); int arr[2][3] = {{1,2,3},{4,5,6}}; int *p = &arr[0][0]; Serial.println(*(p + 2)); String s = "a,b,c"; s.replace(",", "-"); s += 5; s += 'z'; Serial.println(s + " " + s.length()); do { a--; } while (a > 0); Serial.println(a ? "t" : "f"); }
void loop() {}`],
mpu:[['mpu'],`#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>
#include <Wire.h>
Adafruit_MPU6050 mpu;
void setup(void) { Serial.begin(115200); Wire.begin(@sda, @scl); if (!mpu.begin()) { Serial.println("no chip"); while (1) { delay(10); } } mpu.setAccelerometerRange(MPU6050_RANGE_8_G); mpu.setGyroRange(MPU6050_RANGE_500_DEG); mpu.setFilterBandwidth(MPU6050_BAND_21_HZ); }
void loop() { sensors_event_t a, g, temp; mpu.getEvent(&a, &g, &temp); Serial.print("Z: "); Serial.print(a.acceleration.z); Serial.print(" T: "); Serial.println(temp.temperature); delay(500); }`],
ping:[['sonar'],`#include <NewPing.h>
NewPing sonar(@trig, @echo, 200);
void setup() { Serial.begin(115200); }
void loop() { delay(50); Serial.print(sonar.ping_cm()); Serial.println("cm"); Serial.println(NewPing::convert_cm(sonar.ping_median(5))); }`],
step:[['stepper'],`#include <Stepper.h>
Stepper m(2048, @in1, @in3, @in2, @in4);
void setup() { Serial.begin(115200); m.setSpeed(10); }
void loop() { m.step(200); delay(2000); }`],
scale:[['hx711'],`#include "HX711.h"
HX711 scale;
void setup() { Serial.begin(115200); scale.begin(@dt, @sck); scale.set_scale(420.f); scale.set_offset(80000); }
void loop() { if (scale.wait_ready_timeout(1000)) Serial.println(scale.get_units(1), 1); else Serial.println("HX711 not found."); }`],
remote:[[],`// car controlled over ESP-NOW, state machine and struct packet
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
struct __attribute__((packed)) Packet { uint8_t kind; int16_t x; int16_t y; bool button; uint32_t count; char name[8]; };
Packet out, in; volatile bool fresh = false; portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;
uint8_t all[6] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};
void onGet(const esp_now_recv_info *info, const uint8_t *data, int len) { if (len != sizeof(Packet)) { Serial.printf("bad %d\\n", len); return; } memcpy(&in, data, sizeof(in)); fresh = true; }
void onSent(const wifi_tx_info_t *info, esp_now_send_status_t st) { static int n = 0; if (n++ < 2) Serial.printf("sent %02X %s\\n", info->des_addr[0], st == ESP_NOW_SEND_SUCCESS ? "ok" : "fail"); }
void setup() { Serial.begin(115200); WiFi.mode(WIFI_STA); esp_wifi_set_channel(1, WIFI_SECOND_CHAN_NONE); if (esp_now_init() != ESP_OK) { Serial.println("no"); return; }
  esp_now_peer_info_t peer = {}; memcpy(peer.peer_addr, all, 6); peer.channel = 0; peer.encrypt = false; if (esp_now_add_peer(&peer) != ESP_OK) Serial.println("peer?");
  esp_now_register_recv_cb(esp_now_recv_cb_t(onGet)); esp_now_register_send_cb(onSent); Serial.println(sizeof(Packet)); strcpy(out.name, "toto"); }
void loop() { out.kind = 2; out.x = -300; out.count++; esp_now_send(all, (uint8_t *)&out, sizeof(out)); if (fresh) { fresh = false; Serial.println(in.x); } delay(300); }`],
jsonapi:[[],`#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
const char *ssid = "home", *pass = "x";
String ask(const String &q) { WiFiClientSecure client; client.setInsecure(); HTTPClient http; http.begin(client, "https://example.com/v1"); http.addHeader("Content-Type", "application/json"); JsonDocument d; d["q"] = q; JsonArray a = d["list"].to<JsonArray>(); a.add(1); a.add("two"); JsonObject o = d["o"].to<JsonObject>(); o["t"] = 0.7; String body; serializeJson(d, body); Serial.println(body); int code = http.POST(body); Serial.println(code > 0 ? "answer" : "no answer"); String r = code > 0 ? http.getString() : ""; http.end(); return r; }
void setup() { Serial.begin(115200); WiFi.begin(ssid, pass); while (WiFi.status() != WL_CONNECTED) { delay(200); } ask("hi"); JsonDocument r; const char *t = "{\\"choices\\":[{\\"message\\":{\\"content\\":\\"Hey \\\\u0986\\"}}],\\"ok\\":true,\\"none\\":null}"; auto e = deserializeJson(r, t); if (e) { Serial.print(F("bad: ")); Serial.println(e.f_str()); } const char *c = r["choices"][0]["message"]["content"] | "nothing"; Serial.println(c); if (r["ok"].as<bool>()) Serial.println("ok"); if (r["none"].isNull()) Serial.println("null"); int z = r["zz"] | 42; Serial.println(z); for (JsonPair p : r.as<JsonObject>()) Serial.println(p.key().c_str()); String s = r["choices"][0]["message"]["content"].as<String>(); Serial.println(s.length()); Serial.println(deserializeJson(r, "{\\"a\\":").c_str()); }
void loop() { delay(1000); }`],
menu:[[],`#include <vector>
#include <functional>
#include <map>
#include <queue>
struct Item { String name; std::function<void()> go; };
std::vector<Item> menu; std::map<String, int> score; std::queue<int> jobs; int hits = 0;
template <typename T, size_t N> size_t count(T (&a)[N]) { return N; }
template <typename T> class Smooth { std::vector<T> v; size_t most; public: Smooth(size_t n) : most(n) {} void add(T x) { v.push_back(x); if (v.size() > most) v.erase(v.begin()); } float mean() const { if (v.empty()) return 0; float s = 0; for (const T &x : v) s += x; return s / v.size(); } };
Smooth<int> smooth(3); int leds[] = {1, 2, 3};
void setup() { Serial.begin(115200); menu.push_back({"blink", []() { hits++; Serial.println("blink!"); }}); menu.push_back({"stop", [] { Serial.println("stop!"); }}); for (auto &m : menu) { Serial.print(m.name + ": "); m.go(); }
  score["toto"] = 3; score["dimu"]++; score["toto"] += 2; for (auto &p : score) Serial.printf("%s=%d\\n", p.first.c_str(), p.second); for (const auto &[k, v] : score) Serial.println(k + v); if (score.find("x") == score.end()) Serial.println("no x");
  for (int i = 0; i < 5; i++) smooth.add(i * 10); Serial.println(smooth.mean()); Serial.println(count(leds)); jobs.push(4); jobs.push(5); while (!jobs.empty()) { Serial.println(jobs.front()); jobs.pop(); } }
void loop() { delay(100); }`],
files:[[],`#include <Preferences.h>
#include <SPIFFS.h>
#include <time.h>
#define LOG(fmt, ...) Serial.printf("[%lu] " fmt "\\n", millis(), ##__VA_ARGS__)
enum State : uint8_t { IDLE, RUN, STOP }; const char *const NAMES[] PROGMEM = {"idle", "run", "stop"};
class Pid { public: float kp, ki, kd; Pid(float p, float i, float d) : kp(p), ki(i), kd(d) {} float step(float e, float dt) { sum += e * dt; sum = constrain(sum, -10.0f, 10.0f); float r = kp * e + ki * sum + kd * (e - last) / dt; last = e; return r; } private: float sum = 0, last = 0; };
Pid pid(2, 0.5, 0.1); State st = IDLE; union Bits { uint32_t all; struct { uint8_t a, b; uint16_t c; } part; uint8_t raw[4]; };
void setup() { Serial.begin(115200); Bits b; b.all = 0x12345678; LOG("%02X %02X %04X", b.part.a, b.raw[1], b.part.c); st = RUN; LOG("%s %d", NAMES[st], (int)st); Serial.println(pid.step(1.5, 0.01), 3); if (!SPIFFS.begin(true)) return; File f = SPIFFS.open("/log.csv", FILE_WRITE); f.printf("%d,%d\\n", 1, 2); f.println("x"); f.close(); f = SPIFFS.open("/log.csv", "a"); f.print("end"); f.close(); f = SPIFFS.open("/log.csv"); while (f.available()) { String l = f.readStringUntil('\\n'); l.trim(); Serial.println(l); } Serial.println(f.size()); f.close(); Serial.println(SPIFFS.exists("/no")); struct tm t; if (!getLocalTime(&t, 100)) Serial.println("no time"); int32_t v = 0; static_assert(sizeof(v) == 4, "x"); uint8_t *p = reinterpret_cast<uint8_t *>(&v); p[1] = 1; Serial.println(v); }
void loop() { delay(100); }`],
air:[[],`#include <WiFi.h>
#include <esp_now.h>
#include <PubSubClient.h>
#include <time.h>
struct Msg { int id; float v; };
void got(const esp_now_recv_info_t *i, const uint8_t *d, int n) { Msg m; memcpy(&m, d, sizeof(m)); Serial.printf("got %d %.1f from %02X\\n", m.id, m.v, i->src_addr[5]); }
void sent(const wifi_tx_info_t *i, esp_now_send_status_t s) { Serial.println(s == ESP_NOW_SEND_SUCCESS ? "yes" : "no"); }
WiFiClient net; PubSubClient mq(net); uint8_t one[] = {1, 2, 3, 4, 5, 6};
void onMsg(char *t, byte *p, unsigned int n) { String s; for (unsigned int i = 0; i < n; i++) s += (char)p[i]; Serial.println(String(t) + " " + s); }
void setup() { Serial.begin(115200); WiFi.mode(WIFI_STA); esp_now_init(); esp_now_register_recv_cb(got); esp_now_register_send_cb(sent); esp_now_peer_info_t p; memset(&p, 0, sizeof(p)); memcpy(p.peer_addr, one, 6); esp_now_add_peer(&p); Msg m{7, 1.5}; Serial.println(esp_now_send(one, (uint8_t *)&m, sizeof(m)) == ESP_OK); delay(5);
  WiFi.begin("a", "b"); while (WiFi.status() != WL_CONNECTED) delay(50); mq.setServer("broker.local", 1883); mq.setCallback(onMsg); mq.connect("x"); mq.subscribe("toto/+/set"); mq.publish("toto/eye/set", "blue"); mq.publish("toto/eye", "no"); mq.publish("toto/a/set", String(5).c_str()); mq.loop(); mq.loop(); mq.loop();
  configTzTime("<+06>-6", "pool.ntp.org"); struct tm t; if (getLocalTime(&t)) { char b[40]; strftime(b, sizeof(b), "%Y-%m-%d %H:%M %A", &t); Serial.println(b); time_t z = mktime(&t); Serial.println((long)z); } }
void loop() { mq.loop(); delay(10); }`],
udp:[[],`#include <WiFi.h>
#include <WiFiUdp.h>
WiFiUDP udp; IPAddress ip(192,168,4,1); char buf[64];
void setup(){Serial.begin(115200);WiFi.softAP("toto","12345678");Serial.println(WiFi.softAPIP());udp.begin(4210);Serial.println(ip);}
void loop(){int n=udp.parsePacket();if(n){int k=udp.read(buf,63);buf[k]=0;Serial.println(buf);}udp.beginPacket(ip,4210);udp.print("hi");udp.endPacket();delay(500);}`],
bits:[[],`#include <WiFi.h>
struct K { int a; float b; };
float quick(float number) { long i; float x2, y; x2 = number * 0.5F; y = number; i = *(long *)&y; i = 0x5f3759df - (i >> 1); y = *(float *)&i; y = y * (1.5F - (x2 * y * y)); return y; }
void setup() { Serial.begin(115200); Serial.println(quick(4), 4); float f = 1.5; byte b[4]; memcpy(b, &f, 4); Serial.println(b[3], HEX); float g; memcpy(&g, b, sizeof(g)); Serial.println(g); int v = 0; uint8_t *p = (uint8_t *)&v; p[1] = 1; Serial.println(v); K k = {3, 2.5}; float *q = (float *)((uint8_t *)&k + 4); *q = 9.5; Serial.println(k.b); int32_t arr[2] = {1, 2}; memset(arr, 0, sizeof(arr)); Serial.println(arr[1]); uint16_t w = 0xABCD; Serial.println(((byte *)&w)[0], HEX); double d = 1; int64_t big; memcpy(&big, &d, 8); Serial.println((int)(big >> 32), HEX); K z[2]; memset(z, 0, sizeof(z)); Serial.println(z[1].a); }
void loop() { delay(1); }`],
funcs:[[],`#include <functional>
#include <memory>
std::function<void(int)> f; enum class Mood : uint8_t { Happy, Sad }; Mood q=Mood::Happy; const char* names[]={"a","b"}; std::array<int,3> a={1,2,3};
void setup(){Serial.begin(115200);int k=3;f=[k](int x){Serial.println(x+k);};f(4);switch(q){case Mood::Happy:Serial.println("happy");break;default:break;}for(auto x:a)Serial.println(x);auto s=std::string("hey");Serial.println(s.c_str());Serial.println(std::max(3,4));Serial.println(static_cast<int>(3.9));std::unique_ptr<int> p(new int(5));Serial.println(*p);}
void loop(){delay(10);}`],
operators:[[],`#include <ESPmDNS.h>
#include <ArduinoOTA.h>
#include <ESP32Servo.h>
#include <SPI.h>
struct P{int x=0,y=0;P operator+(const P&o)const{P r;r.x=x+o.x;r.y=y+o.y;return r;}};
class Base{public:virtual void go()=0;virtual ~Base(){}};class A:public Base{public:void go()override{Serial.println("A");}};
namespace foo{int z=4;int f(){return z;}}
using namespace foo; constexpr int NN=4; auto lam=[](int a,int b)->int{return a*b;};
void setup(){Serial.begin(115200);P a,b;a.x=1;b.x=2;P c=a+b;Serial.println(c.x);Base*q=new A();q->go();delete q;Serial.println(foo::f());Serial.println(lam(3,4));Serial.printf("%5.2f %s %d\\n",3.14159,"x",5);int arr[2][3]={{1,2,3},{4,5,6}};Serial.println(arr[1][2]);do{}while(false);Serial.println("end");}
void loop(){
  static int n=0;n++;delay(10);}`],
tft:[['tft13'],`#include <Adafruit_GFX.h>
#include <Adafruit_ST7789.h>
#include <SPI.h>
Adafruit_ST7789 tft = Adafruit_ST7789(@cs, @dc, @mosi, @sck, @rst);
GFXcanvas16 canvas(60, 20);
void setup() { Serial.begin(115200); tft.init(240, 240); tft.setRotation(2); tft.fillScreen(ST77XX_BLACK); tft.setCursor(10, 10); tft.setTextColor(ST77XX_YELLOW); tft.setTextSize(3); tft.println("Hello"); tft.fillCircle(120, 120, 40, ST77XX_RED); tft.drawRGBBitmap(0, 200, canvas.getBuffer(), 60, 20); uint16_t c = tft.color565(255, 0, 0); Serial.println(c == ST77XX_RED); Serial.println(millis()); }
void loop() { delay(100); }`],
espi:[['tft24'],`#include <TFT_eSPI.h>
TFT_eSPI tft = TFT_eSPI(); TFT_eSprite spr = TFT_eSprite(&tft);
void setup() { Serial.begin(115200); tft.init(); tft.setRotation(1); tft.fillScreen(TFT_NAVY); tft.setTextDatum(MC_DATUM); tft.drawString("Toto", 120, 120, 4); tft.drawCentreString(String(5) + " C", 120, 20, 2); spr.createSprite(100, 50); Serial.println(tft.width()); }
void loop() { spr.fillSprite(TFT_BLACK); spr.fillSmoothCircle(25 + millis() / 10 % 50, 25, 10, TFT_WHITE); spr.pushSprite(10, 180); delay(20); }`],
fast:[[{id:'led',n:8}],`#include <FastLED.h>
#define LED_PIN @data
#define NUM_LEDS 8
CRGB leds[NUM_LEDS]; uint8_t hue = 0;
void setup() { Serial.begin(115200); FastLED.addLeds<WS2812B, LED_PIN, GRB>(leds, NUM_LEDS).setCorrection(TypicalLEDStrip); FastLED.setBrightness(128); fill_solid(leds, NUM_LEDS, CRGB::Blue); leds[0] = CRGB::Red; leds[1] = CRGB(0, 255, 0); leds[2] = CHSV(0, 255, 255); leds[3] = 0xFF8800; FastLED.show(); Serial.println(leds[0].r); }
void loop() {
  EVERY_N_MILLISECONDS(100) { hue++; } if (hue > 5) { fill_rainbow(leds, NUM_LEDS, hue, 7); leds[beatsin8(20, 0, 7)] += CHSV(hue, 200, 255); fadeToBlackBy(leds, NUM_LEDS, 20); FastLED.show(); } delay(10); }`],
mix:[['stepper','clock','bme280','bh1750'],`#include <AccelStepper.h>
#include <RTClib.h>
#include <TinyGPSPlus.h>
#include <Bounce2.h>
#include <Adafruit_BME280.h>
#include <BH1750.h>
AccelStepper st(AccelStepper::HALF4WIRE, @0in1, @0in2, @0in3, @0in4); RTC_DS3231 rtc; TinyGPSPlus gps; Bounce b; Adafruit_BME280 bme; BH1750 lux;
void setup() { Serial.begin(115200); Wire.begin(@1sda, @1scl); st.setMaxSpeed(800); st.setAcceleration(400); st.moveTo(400); st.runToPosition(); Serial.println(st.currentPosition()); Serial.println(rtc.begin()); rtc.adjust(DateTime(2027, 1, 3, 9, 30, 15)); DateTime n = rtc.now(); Serial.printf("%04d-%02d-%02d %02d:%02d %d\\n", n.year(), n.month(), n.day(), n.hour(), n.minute(), n.dayOfTheWeek()); DateTime f = n + TimeSpan(1, 0, 0, 0); Serial.println(f.day());
 const char* s = "$GPRMC,123519,A,2342.500,N,09022.500,E,022.4,084.4,230327,,*00\\n"; while (*s) gps.encode(*s++); Serial.println(gps.location.lat(), 4); Serial.println(gps.location.lng(), 4); Serial.println(gps.date.year()); b.attach(40, INPUT_PULLUP); b.interval(5); if (!bme.begin(0x76)) Serial.println("no bme"); Serial.println(bme.readTemperature(), 0); lux.begin(); Serial.println(lux.readLightLevel(), 0); }
void loop() { b.update(); if (b.fell()) Serial.println("press"); delay(1); }`],
async:[[],`#include <WiFi.h>
#include <AsyncTCP.h>
#include <ESPAsyncWebServer.h>
AsyncWebServer server(80); int led = 0;
const char index_html[] PROGMEM = R"rawliteral(<h1>Hi %NAME%</h1><a href="/on?x=1">on</a>)rawliteral";
String processor(const String& var) { if (var == "NAME") return "Toto"; return String(); }
void setup() { Serial.begin(115200); WiFi.begin("a", "b"); while (WiFi.status() != WL_CONNECTED) delay(100);
  server.on("/", HTTP_GET, [](AsyncWebServerRequest *request){ request->send_P(200, "text/html", index_html, processor); });
  server.on("/on", HTTP_GET, [](AsyncWebServerRequest *request){ String m; if (request->hasParam("x")) m = request->getParam("x")->value(); else m = "none"; led = m.toInt(); request->send(200, "text/plain", "led " + String(led)); });
  server.onNotFound([](AsyncWebServerRequest *request){ request->send(404, "text/plain", "nope"); }); server.begin(); Serial.println(WiFi.localIP()); }
void loop() { delay(1000); }`],
ble:[[],`#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#define SERVICE_UUID "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define CHARACTERISTIC_UUID "beb5483e-36e1-4688-b7f5-ea07361b26a8"
BLECharacteristic *pChar; bool deviceConnected = false; int value = 0;
class MyServer : public BLEServerCallbacks { void onConnect(BLEServer* s) { deviceConnected = true; Serial.println("in"); } void onDisconnect(BLEServer* s) { deviceConnected = false; Serial.println("out"); s->startAdvertising(); } };
class MyCb : public BLECharacteristicCallbacks { void onWrite(BLECharacteristic* c) { String v = c->getValue(); if (v.length() > 0) { Serial.print("got "); Serial.println(v); } } };
void setup() { Serial.begin(115200); BLEDevice::init("Toto"); BLEServer *pServer = BLEDevice::createServer(); pServer->setCallbacks(new MyServer()); BLEService *s = pServer->createService(SERVICE_UUID); pChar = s->createCharacteristic(CHARACTERISTIC_UUID, BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_NOTIFY); pChar->addDescriptor(new BLE2902()); pChar->setCallbacks(new MyCb()); pChar->setValue("Hello"); s->start(); BLEAdvertising *a = BLEDevice::getAdvertising(); a->addServiceUUID(SERVICE_UUID); a->setScanResponse(true); BLEDevice::startAdvertising(); }
void loop() { if (deviceConnected) { value++; pChar->setValue(String(value).c_str()); pChar->notify(); } delay(500); }`],
cam:[[],`#include "esp_camera.h"
#include <WebServer.h>
#include <WiFi.h>
WebServer server(80);
void pic() { camera_fb_t *fb = esp_camera_fb_get(); if (!fb) { server.send(500, "text/plain", "no"); return; } server.send_P(200, "image/jpeg", (const char *)fb->buf, fb->len); esp_camera_fb_return(fb); }
void setup() { Serial.begin(115200); camera_config_t config; config.ledc_channel = LEDC_CHANNEL_0; config.ledc_timer = LEDC_TIMER_0; config.pin_d0 = 11; config.pin_xclk = 15; config.xclk_freq_hz = 20000000; config.pixel_format = PIXFORMAT_JPEG; config.frame_size = FRAMESIZE_VGA; config.jpeg_quality = 12; config.fb_count = 1; config.grab_mode = CAMERA_GRAB_LATEST;
 esp_err_t err = esp_camera_init(&config); if (err != ESP_OK) { Serial.printf("Camera init failed 0x%x", err); return; } sensor_t *s = esp_camera_sensor_get(); s->set_vflip(s, 1); WiFi.softAP("cam"); server.on("/", pic); server.begin(); camera_fb_t *fb = esp_camera_fb_get(); Serial.printf("%u %ux%u %02x\\n", fb->len, fb->width, fb->height, fb->buf[0]); esp_camera_fb_return(fb); }
void loop() { server.handleClient(); delay(2); }`]
};
