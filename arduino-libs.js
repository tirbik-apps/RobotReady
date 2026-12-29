// Small versions of well-known libraries, written new for the pretend board: the same names and results, not their code.
(function (root) {
  'use strict';
  const LIBS = {
    // ---- the C++ standard library, as far as sketches use it. A list grows by __room; copying a list copies its things.
    'vector': `#pragma once
template<typename T> class std_vector {
public:
  T d[1]; uint32_t n = 0;
  typedef T* iterator; typedef const T* const_iterator;
  std_vector() {}
  std_vector(uint32_t k) { resize(k); }
  std_vector(uint32_t k, T v) { resize(k, v); }
  std_vector(T* a, T* b) { while (a != b) { push_back(*a); a++; } }
  void init_(T* a, int k) { n = 0; for (int i = 0; i < k; i++) push_back(a[i]); }
  void reserve(uint32_t k) { if (k > (uint32_t)__len(d)) __room(d, k); }
  uint32_t capacity() const { return __len(d); }
  void shrink_to_fit() {}
  uint32_t size() const { return n; }
  bool empty() const { return n == 0; }
  void clear() { n = 0; }
  void push_back(const T& v) { T c = v; if (n >= (uint32_t)__len(d)) __room(d, n * 2 + 2); d[n] = c; n++; }
  void emplace_back(const T& v) { push_back(v); }
  void pop_back() { if (!n) __stop("pop_back on an empty std::vector"); n--; }
  T& operator[](uint32_t i) { if (i >= n) __stop("a place outside of the std::vector was used. Compare with size() first"); return d[i]; }
  T& at(uint32_t i) { if (i >= n) __stop("at(): this place is outside of the std::vector"); return d[i]; }
  T& front() { if (!n) __stop("front() of an empty std::vector"); return d[0]; }
  T& back() { if (!n) __stop("back() of an empty std::vector"); return d[n - 1]; }
  T* data() { return d; }
  T* begin() { return d; }
  T* end() { return d + n; }
  void resize(uint32_t k) { if (k > (uint32_t)__len(d)) __room(d, k); T z{}; for (uint32_t i = n; i < k; i++) d[i] = z; n = k; }
  void resize(uint32_t k, T v) { if (k > (uint32_t)__len(d)) __room(d, k); for (uint32_t i = n; i < k; i++) d[i] = v; n = k; }
  void assign(uint32_t k, T v) { n = 0; resize(k, v); }
  T* erase(T* p) { int i = p - d; if (i < 0 || i >= (int)n) __stop("erase: this place is outside of the std::vector"); for (uint32_t k = i; k + 1 < n; k++) d[k] = d[k + 1]; n--; return d + i; }
  T* erase(T* a, T* b) { int i = a - d, m = b - a; for (uint32_t k = i; k + m < n; k++) d[k] = d[k + m]; n -= m; return d + i; }
  T* insert(T* p, const T& v) { int i = p - d; T c = v; push_back(c); for (int k = n - 1; k > i; k--) d[k] = d[k - 1]; d[i] = c; return d + i; }
  bool operator==(const std_vector& o) { if (n != o.n) return false; for (uint32_t i = 0; i < n; i++) if (!(d[i] == o.d[i])) return false; return true; }
};
`,
    'array': `#pragma once
template<typename T, int N> class std_array {
public:
  T d[N];
  typedef T* iterator;
  void init_(T* a, int k) { for (int i = 0; i < k && i < N; i++) d[i] = a[i]; }
  uint32_t size() const { return N; }
  bool empty() const { return N == 0; }
  T& operator[](uint32_t i) { if (i >= N) __stop("a place outside of the std::array was used"); return d[i]; }
  T& at(uint32_t i) { if (i >= N) __stop("at(): this place is outside of the std::array"); return d[i]; }
  T& front() { return d[0]; }
  T& back() { return d[N - 1]; }
  T* data() { return d; }
  T* begin() { return d; }
  T* end() { return d + N; }
  void fill(const T& v) { for (int i = 0; i < N; i++) d[i] = v; }
};
`,
    'utility': `#pragma once
template<typename A, typename B> struct std_pair { A first; B second; };
template<typename A, typename B> std_pair<A, B> std_make_pair(A a, B b) { std_pair<A, B> p; p.first = a; p.second = b; return p; }
template<typename T> void std_swap(T& a, T& b) { T c = a; a = b; b = c; }
`,
    'map': `#pragma once
#include <utility>
template<typename K, typename V> class std_map {
public:
  std_pair<K, V> d[1]; uint32_t n = 0;
  typedef std_pair<K, V>* iterator;
  void init_(std_pair<K, V>* a, int k) { n = 0; for (int i = 0; i < k; i++) (*this)[a[i].first] = a[i].second; }
  int spot(const K& k) { int i = 0; while (i < (int)n && d[i].first < k) i++; return i; }
  bool here(int i, const K& k) { return i < (int)n && d[i].first == k; }
  V& operator[](const K& k) { K c = k; int i = spot(c); if (!here(i, c)) { if (n >= (uint32_t)__len(d)) __room(d, n * 2 + 2); for (int j = n; j > i; j--) d[j] = d[j - 1]; n++; V z{}; d[i].first = c; d[i].second = z; } return d[i].second; }
  V& at(const K& k) { int i = spot(k); if (!here(i, k)) __stop("at(): this key is not in the std::map"); return d[i].second; }
  std_pair<K, V>* find(const K& k) { int i = spot(k); return here(i, k) ? d + i : d + n; }
  uint32_t count(const K& k) { return here(spot(k), k) ? 1 : 0; }
  bool contains(const K& k) { return here(spot(k), k); }
  void insert(const std_pair<K, V>& p) { std_pair<K, V> c = p; if (!here(spot(c.first), c.first)) (*this)[c.first] = c.second; }
  void emplace(const K& k, const V& v) { if (!here(spot(k), k)) (*this)[k] = v; }
  uint32_t erase(const K& k) { int i = spot(k); if (!here(i, k)) return 0; for (uint32_t j = i; j + 1 < n; j++) d[j] = d[j + 1]; n--; return 1; }
  std_pair<K, V>* erase(std_pair<K, V>* p) { int i = p - d; for (uint32_t j = i; j + 1 < n; j++) d[j] = d[j + 1]; n--; return d + i; }
  uint32_t size() const { return n; }
  bool empty() const { return n == 0; }
  void clear() { n = 0; }
  std_pair<K, V>* begin() { return d; }
  std_pair<K, V>* end() { return d + n; }
};
`,
    'unordered_map': `#pragma once
#include <map>
`,
    'unordered_set': `#pragma once
#include <set>
`,
    'functional': `#pragma once
#include <algorithm>
#include <array>
#include <vector>
#include <map>
`,
    'set': `#pragma once
template<typename T> class std_set {
public:
  T d[1]; uint32_t n = 0;
  typedef T* iterator;
  void init_(T* a, int k) { n = 0; for (int i = 0; i < k; i++) insert(a[i]); }
  int spot(const T& k) { int i = 0; while (i < (int)n && d[i] < k) i++; return i; }
  void insert(const T& k) { T c = k; int i = spot(c); if (i < (int)n && d[i] == c) return; if (n >= (uint32_t)__len(d)) __room(d, n * 2 + 2); for (int j = n; j > i; j--) d[j] = d[j - 1]; d[i] = c; n++; }
  uint32_t count(const T& k) { int i = spot(k); return i < (int)n && d[i] == k ? 1 : 0; }
  bool contains(const T& k) { return count(k) == 1; }
  T* find(const T& k) { return count(k) ? d + spot(k) : d + n; }
  uint32_t erase(const T& k) { if (!count(k)) return 0; for (uint32_t j = spot(k); j + 1 < n; j++) d[j] = d[j + 1]; n--; return 1; }
  uint32_t size() const { return n; }
  bool empty() const { return n == 0; }
  void clear() { n = 0; }
  T* begin() { return d; }
  T* end() { return d + n; }
};
`,
    'deque': `#pragma once
#include <vector>
template<typename T> class std_deque : public std_vector<T> {
public:
  void push_front(const T& v) { this->insert(this->begin(), v); }
  void pop_front() { if (this->empty()) __stop("pop_front on an empty std::deque"); this->erase(this->begin()); }
};
`,
    'queue': `#pragma once
#include <vector>
template<typename T> class std_queue {
  std_vector<T> v;
public:
  void push(const T& x) { v.push_back(x); }
  void emplace(const T& x) { v.push_back(x); }
  void pop() { if (v.empty()) __stop("pop() on an empty std::queue"); v.erase(v.begin()); }
  T& front() { if (v.empty()) __stop("front() of an empty std::queue"); return v[0]; }
  T& back() { return v.back(); }
  uint32_t size() const { return v.size(); }
  bool empty() const { return v.empty(); }
};
`,
    'stack': `#pragma once
#include <vector>
template<typename T> class std_stack {
  std_vector<T> v;
public:
  void push(const T& x) { v.push_back(x); }
  void pop() { if (v.empty()) __stop("pop() on an empty std::stack"); v.pop_back(); }
  T& top() { if (v.empty()) __stop("top() of an empty std::stack"); return v.back(); }
  uint32_t size() const { return v.size(); }
  bool empty() const { return v.empty(); }
};
`,
    'atomic': `#pragma once
template<typename T> class std_atomic {
  T v;
public:
  std_atomic() { v = T(); }
  std_atomic(T x) { v = x; }
  T load() const { return v; }
  T load(int) const { return v; }
  void store(T x) { v = x; }
  void store(T x, int) { v = x; }
  T exchange(T x) { T o = v; v = x; return o; }
  T fetch_add(T x) { T o = v; v += x; return o; }
  T fetch_sub(T x) { T o = v; v -= x; return o; }
  operator T() const { return v; }
  T operator=(T x) { v = x; return x; }
  T operator++() { return ++v; }
  T operator++(int) { return v++; }
  T operator--() { return --v; }
  T operator--(int) { return v--; }
  T operator+=(T x) { v += x; return v; }
  T operator-=(T x) { v -= x; return v; }
};
typedef std_atomic<bool> std_atomic_bool; typedef std_atomic<int> std_atomic_int; typedef std_atomic<uint8_t> std_atomic_uint8_t; typedef std_atomic<uint32_t> std_atomic_uint32_t; typedef std_atomic<uint64_t> std_atomic_uint64_t;
enum { std_memory_order_relaxed, std_memory_order_consume, std_memory_order_acquire, std_memory_order_release, std_memory_order_acq_rel, std_memory_order_seq_cst };
`,
    'memory': `#pragma once
template<typename T> class std_unique_ptr {
  T* p = nullptr;
public:
  std_unique_ptr() {}
  std_unique_ptr(T* q) { p = q; }
  T* get() const { return p; }
  T& operator*() { if (!p) __stop("this unique_ptr is empty"); return *p; }
  T* operator->() { if (!p) __stop("this unique_ptr is empty"); return p; }
  operator bool() const { return p != nullptr; }
  void reset() { p = nullptr; }
  void reset(T* q) { p = q; }
  T* release() { T* q = p; p = nullptr; return q; }
};
template<typename T> std_unique_ptr<T> std_make_unique() { std_unique_ptr<T> p(new T()); return p; }
template<typename T, typename A> std_unique_ptr<T> std_make_unique(A a) { std_unique_ptr<T> p(new T(a)); return p; }
template<typename T, typename A, typename B> std_unique_ptr<T> std_make_unique(A a, B b) { std_unique_ptr<T> p(new T(a, b)); return p; }
template<typename T, typename A, typename B, typename C> std_unique_ptr<T> std_make_unique(A a, B b, C c) { std_unique_ptr<T> p(new T(a, b, c)); return p; }
`,
    'algorithm': `#pragma once
#include <utility>
template<typename T> void std_sort(T* a, T* b) { int n = b - a; for (int i = 1; i < n; i++) { T c = a[i]; int j = i; while (j > 0 && c < a[j - 1]) { a[j] = a[j - 1]; j--; } a[j] = c; } }
template<typename T, typename F> void std_sort(T* a, T* b, F f) { int n = b - a; for (int i = 1; i < n; i++) { T c = a[i]; int j = i; while (j > 0 && f(c, a[j - 1])) { a[j] = a[j - 1]; j--; } a[j] = c; } }
template<typename T> void std_reverse(T* a, T* b) { while (a < b) { b--; if (a < b) { T c = *a; *a = *b; *b = c; a++; } } }
template<typename T, typename V> void std_fill(T* a, T* b, V v) { while (a != b) { *a = v; a++; } }
template<typename T, typename V> T* std_find(T* a, T* b, V v) { while (a != b) { if (*a == v) return a; a++; } return b; }
template<typename T, typename F> T* std_find_if(T* a, T* b, F f) { while (a != b) { if (f(*a)) return a; a++; } return b; }
template<typename T, typename V> int std_count(T* a, T* b, V v) { int n = 0; while (a != b) { if (*a == v) n++; a++; } return n; }
template<typename T, typename F> int std_count_if(T* a, T* b, F f) { int n = 0; while (a != b) { if (f(*a)) n++; a++; } return n; }
template<typename T, typename F> void std_for_each(T* a, T* b, F f) { while (a != b) { f(*a); a++; } }
template<typename T, typename F> bool std_any_of(T* a, T* b, F f) { while (a != b) { if (f(*a)) return true; a++; } return false; }
template<typename T, typename F> bool std_all_of(T* a, T* b, F f) { while (a != b) { if (!f(*a)) return false; a++; } return true; }
template<typename T> T* std_max_element(T* a, T* b) { T* m = a; while (a != b) { if (*m < *a) m = a; a++; } return m; }
template<typename T> T* std_min_element(T* a, T* b) { T* m = a; while (a != b) { if (*a < *m) m = a; a++; } return m; }
template<typename T, typename U> U* std_copy(T* a, T* b, U* c) { while (a != b) { *c = *a; a++; c++; } return c; }
`,
    'numeric': `#pragma once
template<typename T, typename V> V std_accumulate(T* a, T* b, V v) { while (a != b) { v = v + *a; a++; } return v; }
`,
    // ---- the clock. Without Wi-Fi it starts in 1970, like on the real board
    'time.h': `#pragma once
typedef int64_t time_t;
struct tm { int tm_sec, tm_min, tm_hour, tm_mday, tm_mon, tm_year, tm_wday, tm_yday, tm_isdst; };
struct timeval { time_t tv_sec; int64_t tv_usec; };
struct timezone { int tz_minuteswest, tz_dsttime; };
int32_t __gmt = 0;
time_t time(time_t* t) { time_t v = (time_t)__time(); if (t) *t = v; return v; }
struct tm* gmtime_r(const time_t* t, struct tm* r) {
  int64_t s = *t; int64_t days = s / 86400; int rest = s - days * 86400; if (rest < 0) { rest += 86400; days--; }
  r->tm_hour = rest / 3600; r->tm_min = rest % 3600 / 60; r->tm_sec = rest % 60; r->tm_wday = (int)((days % 7 + 11) % 7); r->tm_isdst = 0;
  int y = 1970; while (true) { int l = (y % 4 == 0 && (y % 100 != 0 || y % 400 == 0)) ? 366 : 365; if (days < l) break; days -= l; y++; }
  r->tm_year = y - 1900; r->tm_yday = days; int m = 0; int leap = (y % 4 == 0 && (y % 100 != 0 || y % 400 == 0)) ? 1 : 0;
  while (true) { int l = m == 1 ? 28 + leap : (m == 3 || m == 5 || m == 8 || m == 10) ? 30 : 31; if (days < l) break; days -= l; m++; }
  r->tm_mon = m; r->tm_mday = days + 1; return r;
}
struct tm __tm;
struct tm* gmtime(const time_t* t) { return gmtime_r(t, &__tm); }
struct tm* localtime_r(const time_t* t, struct tm* r) { time_t v = *t + __gmt; return gmtime_r(&v, r); }
struct tm* localtime(const time_t* t) { return localtime_r(t, &__tm); }
time_t mktime(struct tm* r) { int64_t days = 0; int y = r->tm_year + 1900; for (int k = 1970; k < y; k++) days += (k % 4 == 0 && (k % 100 != 0 || k % 400 == 0)) ? 366 : 365; int leap = (y % 4 == 0 && (y % 100 != 0 || y % 400 == 0)) ? 1 : 0; for (int m = 0; m < r->tm_mon; m++) days += m == 1 ? 28 + leap : (m == 3 || m == 5 || m == 8 || m == 10) ? 30 : 31; time_t v = (days + r->tm_mday - 1) * 86400 + r->tm_hour * 3600 + r->tm_min * 60 + r->tm_sec - __gmt; return v; }
double difftime(time_t a, time_t b) { return (double)(a - b); }
int gettimeofday(struct timeval* v, void* z) { v->tv_sec = time(nullptr); v->tv_usec = micros() % 1000000; return 0; }
void configTime(long gmt, int dst, const char* a, const char* b = nullptr, const char* c = nullptr) { __gmt = gmt + dst; __zone(a); }
void __tz(const char* z) { int i = 0; if (z[0] == '<') { while (z[i] && z[i] != '>') i++; if (z[i]) i++; } else while (z[i] && isalpha(z[i])) i++; int s = -1; if (z[i] == '-') { s = 1; i++; } else if (z[i] == '+') i++; int h = 0, m = 0; while (z[i] >= '0' && z[i] <= '9') { h = h * 10 + z[i] - '0'; i++; } if (z[i] == ':') { i++; while (z[i] >= '0' && z[i] <= '9') { m = m * 10 + z[i] - '0'; i++; } } __gmt = s * (h * 3600 + m * 60); if (z[i] && z[i] != ',') __say("summertime"); }
void configTzTime(const char* z, const char* a, const char* b = nullptr, const char* c = nullptr) { __tz(z); __zone(a); }
int setenv(const char* n, const char* v, int o) { if (strcmp(n, "TZ") == 0) __tz(v); return 0; }
void tzset() {}
bool getLocalTime(struct tm* r, uint32_t ms = 5000) { uint32_t t = millis(); while (true) { time_t v = time(nullptr); localtime_r(&v, r); if (r->tm_year > 116) return true; if (millis() - t >= ms) return false; delay(10); } }
size_t strftime(char* b, size_t n, const char* f, const struct tm* r) { String s = __fmt(r, f); if (s.length() >= n) return 0; strcpy(b, s.c_str()); return s.length(); }
`,
    'sys/time.h': `#pragma once
#include <time.h>
`,
    'ctime': `#pragma once
#include <time.h>
`,
    'esp_sntp.h': `#pragma once
#include <time.h>
`,
    // ---- ESP-NOW. There is no second board in the page, only the air
    'esp_now.h': `#pragma once
#define ESP_NOW_ETH_ALEN 6
#define ESP_NOW_KEY_LEN 16
#define ESP_NOW_MAX_DATA_LEN 250
#define ESP_ERR_ESPNOW_NOT_INIT 12389
#define ESP_ERR_ESPNOW_ARG 12390
#define ESP_ERR_ESPNOW_NOT_FOUND 12393
#define ESP_ERR_ESPNOW_EXIST 12395
#define WIFI_IF_STA 0
#define WIFI_IF_AP 1
typedef int esp_now_send_status_t;
typedef int wifi_interface_t;
enum { ESP_NOW_SEND_SUCCESS, ESP_NOW_SEND_FAIL };
struct esp_now_peer_info_t { uint8_t peer_addr[6]; uint8_t lmk[16]; uint8_t channel; int ifidx; bool encrypt; void* priv; };
struct wifi_tx_info_t { uint8_t* des_addr; uint8_t* src_addr; };
struct esp_now_recv_info_t { uint8_t* src_addr; uint8_t* des_addr; };
typedef esp_now_recv_info_t esp_now_recv_info;
typedef void (*__now_got)(const esp_now_recv_info_t*, const uint8_t*, int);
uint8_t __nowfrom[6]; uint8_t __nowto[6]; esp_now_recv_info_t __nowinfo; __now_got __nowgot = nullptr;
int esp_now_init() { return __now(0, nullptr, nullptr, 0); }
int esp_now_deinit() { return 0; }
int esp_now_add_peer(const esp_now_peer_info_t* p) { return __now(1, p->peer_addr, nullptr, 0); }
int esp_now_del_peer(const uint8_t* m) { return __now(2, m, nullptr, 0); }
bool esp_now_is_peer_exist(const uint8_t* m) { return __now(4, m, nullptr, 0) == 1; }
int esp_now_send(const uint8_t* m, const uint8_t* b, size_t n) { return __now(3, m, b, n); }
int esp_now_set_pmk(const uint8_t* k) { return 0; }
void __nowin(const uint8_t* mac, const uint8_t* b, int n) { memcpy(__nowfrom, mac, 6); __nowinfo.src_addr = __nowfrom; __nowinfo.des_addr = __nowto; if (__nowgot) __nowgot(&__nowinfo, b, n); }
void (*__nowsent)(const wifi_tx_info_t*, int) = nullptr;
void __nowdone(const uint8_t* mac, int s) { __nowtx.des_addr = mac; if (__nowsent) __nowsent(&__nowtx, s); }
int esp_now_register_recv_cb(__now_got f) { __nowgot = f; __nowcb(0, __nowin); return 0; }
typedef __now_got esp_now_recv_cb_t;
typedef void (*esp_now_send_cb_t)(const uint8_t*, int);
wifi_tx_info_t __nowtx;
int esp_now_register_send_cb(void (*f)(const uint8_t*, int)) { __nowcb(1, f); return 0; }
int esp_now_register_send_cb(void (*f)(const wifi_tx_info_t*, int)) { __nowsent = f; __nowcb(1, __nowdone); return 0; }
int esp_now_unregister_recv_cb() { __nowgot = nullptr; return 0; }
int esp_now_unregister_send_cb() { __nowcb(1, nullptr); return 0; }
`,
    // ---- MQTT: a pretend broker that gives every message back to those who asked for its topic
    'PubSubClient.h': `#pragma once
#include <WiFi.h>
#include <vector>
#define MQTT_CONNECTION_TIMEOUT -4
#define MQTT_CONNECTION_LOST -3
#define MQTT_CONNECT_FAILED -2
#define MQTT_DISCONNECTED -1
#define MQTT_CONNECTED 0
typedef void (*__mqtt_cb)(char*, uint8_t*, unsigned int);
struct __mqtt_msg { String topic; String text; };
class PubSubClient {
  __mqtt_cb cb = nullptr; bool on = false; int st = -1; bool server = false; unsigned int most = 256; std_vector<String> subs; std_vector<__mqtt_msg> box; std_vector<__mqtt_msg> kept;
  bool fits(const String& f, const String& t) { unsigned int i = 0, j = 0; while (i < f.length()) { char c = f.charAt(i); if (c == '#') return true; if (c == '+') { while (j < t.length() && t.charAt(j) != '/') j++; i++; continue; } if (j >= t.length() || t.charAt(j) != c) return i + 2 == f.length() && j == t.length() && f.endsWith("/#"); i++; j++; } return j == t.length(); }
public:
  PubSubClient() {}
  PubSubClient(WiFiClient& c) {}
  PubSubClient(const char* host, int port, WiFiClient& c) { server = true; }
  PubSubClient& setServer(const char* host, int port) { server = true; return *this; }
  PubSubClient& setServer(IPAddress host, int port) { server = true; return *this; }
  PubSubClient& setCallback(__mqtt_cb f) { cb = f; return *this; }
  PubSubClient& setClient(WiFiClient& c) { return *this; }
  PubSubClient& setKeepAlive(int s) { return *this; }
  PubSubClient& setSocketTimeout(int s) { return *this; }
  bool setBufferSize(int n) { most = n; return true; }
  int getBufferSize() { return most; }
  bool connect(const char* id, const char* user = nullptr, const char* pass = nullptr) { if (WiFi.status() != WL_CONNECTED || !server) { st = -2; return false; } delay(60); __say("mqtt"); on = true; st = 0; return true; }
  bool connect(const char* id, const char* user, const char* pass, const char* wt, int q, bool r, const char* wm) { return connect(id, user, pass); }
  bool connect(const char* id, const char* wt, int q, bool r, const char* wm) { return connect(id); }
  bool connected() { if (on && WiFi.status() != WL_CONNECTED) { on = false; st = -3; } return on; }
  void disconnect() { on = false; st = -1; subs.clear(); }
  int state() { return st; }
  bool subscribe(const char* t, int q = 0) { if (!connected()) return false; subs.push_back(String(t)); for (auto& m : kept) if (fits(String(t), m.topic)) box.push_back(m); return true; }
  bool unsubscribe(const char* t) { for (unsigned int i = 0; i < subs.size(); i++) if (subs[i] == t) { subs.erase(subs.begin() + i); return true; } return true; }
  bool publish(const char* t, const char* p, bool keep = false) { return send(String(t), String(p), keep); }
  bool publish(const char* t, const uint8_t* p, unsigned int n, bool keep = false) { String s; for (unsigned int i = 0; i < n; i++) s += (char)p[i]; return send(String(t), s, keep); }
  bool send(String t, String p, bool keep) { if (!connected()) return false; if (t.length() + p.length() + 7 > most) { __say("mqttlong"); return false; } __mqtt_msg m; m.topic = t; m.text = p; if (keep) kept.push_back(m); for (auto& s : subs) if (fits(s, t)) { box.push_back(m); break; } delay(1); return true; }
  bool loop() { if (!connected()) return false; if (!box.empty()) { __mqtt_msg m = box[0]; box.erase(box.begin()); if (cb) { char tb[256]; uint8_t pb[1024]; m.topic.toCharArray(tb, 256); unsigned int n = m.text.length(); for (unsigned int i = 0; i < n && i < 1024; i++) pb[i] = m.text.charAt(i); cb(tb, pb, n); } } return true; }
};
`,
    // ---- a web server that answers by itself, next to loop()
    'ESPAsyncWebServer.h': `#pragma once
#include <WiFi.h>
#include <WebServer.h>
#include <FS.h>
#include <functional>
#include <vector>
#define HTTP_PUT 4
#define HTTP_DELETE 0
typedef std::function<String(const String&)> AwsTemplateProcessor;
typedef int WebRequestMethodComposite;
class AsyncWebParameter { String n, v; bool p; public: AsyncWebParameter(const String& a, const String& b, bool post) { n = a; v = b; p = post; } const String& name() { return n; } const String& value() { return v; } bool isPost() { return p; } bool isFile() { return false; } };
class AsyncWebServerResponse { public: int code = 200; String type; String body; std_vector<String> heads; void addHeader(const String& a, const String& b) { heads.push_back(a); heads.push_back(b); } void setCode(int c) { code = c; } void setContentType(const String& t) { type = t; } };
class AsyncResponseStream : public AsyncWebServerResponse { public: void print(const String& s) { body += s; } void println(const String& s) { body += s; body += "\\n"; } };
class AsyncWebServerRequest {
  WebServer* w; std_vector<AsyncWebParameter*> given;
public:
  AsyncWebServerRequest(WebServer* s) { w = s; for (int i = 0; i < w->args(); i++) given.push_back(new AsyncWebParameter(w->argName(i), w->arg(i), w->method() == HTTP_POST)); }
  ~AsyncWebServerRequest() { for (auto p : given) delete p; }
  String url() { return w->uri(); }
  int method() { return w->method(); }
  const char* methodToString() { return w->method() == HTTP_POST ? "POST" : "GET"; }
  int params() { return given.size(); }
  int args() { return given.size(); }
  AsyncWebParameter* getParam(int i) { return i < (int)given.size() ? given[i] : nullptr; }
  AsyncWebParameter* getParam(const String& n, bool post = false, bool file = false) { for (auto p : given) if (p->name() == n && p->isPost() == post) return p; return nullptr; }
  bool hasParam(const String& n, bool post = false, bool file = false) { return getParam(n, post) != nullptr; }
  bool hasArg(const char* n) { for (auto p : given) if (p->name() == n) return true; return false; }
  String arg(const String& n) { for (auto p : given) if (p->name() == n) return p->value(); return String(""); }
  String arg(int i) { return given[i]->value(); }
  String argName(int i) { return given[i]->name(); }
  String host() { return WiFi.localIP().toString(); }
  bool authenticate(const char* u, const char* p) { return true; }
  static String fill(const String& s, AwsTemplateProcessor f) { String o; int a = 0; while (true) { int b = s.indexOf('%', a); if (b < 0) break; int c = s.indexOf('%', b + 1); if (c < 0) break; o += s.substring(a, b); if (c == b + 1) o += '%'; else o += f(s.substring(b + 1, c)); a = c + 1; } o += s.substring(a); return o; }
  void send(int code) { w->send(code, "text/plain", ""); }
  void send(int code, const String& type, const String& body) { w->send(code, type, body); }
  void send(int code, const String& type, const String& body, AwsTemplateProcessor f) { w->send(code, type, fill(body, f)); }
  void send_P(int code, const String& type, const char* body) { w->send(code, type, String(body)); }
  void send_P(int code, const String& type, const char* body, AwsTemplateProcessor f) { w->send(code, type, fill(String(body), f)); }
  void send(FS& fs, const String& path, const String& type = "text/html", bool download = false) { File f = fs.open(path, "r"); if (!f) { w->send(404, "text/plain", "Not found"); return; } w->send(200, type, f.readString()); f.close(); }
  void send(FS& fs, const String& path, const String& type, bool download, AwsTemplateProcessor p) { File f = fs.open(path, "r"); if (!f) { w->send(404, "text/plain", "Not found"); return; } w->send(200, type, fill(f.readString(), p)); f.close(); }
  void send(AsyncWebServerResponse* r) { for (unsigned int i = 0; i + 1 < r->heads.size(); i += 2) w->sendHeader(r->heads[i], r->heads[i + 1]); w->send(r->code, r->type, r->body); delete r; }
  AsyncWebServerResponse* beginResponse(int code, const String& type = "", const String& body = "") { AsyncWebServerResponse* r = new AsyncWebServerResponse(); r->code = code; r->type = type; r->body = body; return r; }
  AsyncResponseStream* beginResponseStream(const String& type) { AsyncResponseStream* r = new AsyncResponseStream(); r->type = type; return r; }
  void redirect(const String& to) { w->sendHeader("Location", to); w->send(302, "text/plain", "to " + to); }
};
typedef std::function<void(AsyncWebServerRequest*)> ArRequestHandlerFunction;
struct __aroute { String path; int how; ArRequestHandlerFunction f; };
class AsyncStaticWebHandler { public: String from, to, first = "index.html"; FS* fs; AsyncStaticWebHandler& setDefaultFile(const char* n) { first = n; return *this; } AsyncStaticWebHandler& setCacheControl(const char* n) { return *this; } };
class AsyncWebSocket; class AsyncWebSocketClient;
enum AwsEventType { WS_EVT_CONNECT, WS_EVT_DISCONNECT, WS_EVT_PONG, WS_EVT_ERROR, WS_EVT_DATA };
enum AwsFrameType { WS_CONTINUATION, WS_TEXT, WS_BINARY };
struct AwsFrameInfo { uint8_t message_opcode; uint32_t num; uint8_t final; uint8_t masked; uint8_t opcode; uint64_t len; uint8_t mask[4]; uint64_t index; };
class AsyncWebSocketClient { public: int room; uint32_t who; AsyncWebSocketClient(int r, uint32_t n) { room = r; who = n; } uint32_t id() { return who; } IPAddress remoteIP() { return IPAddress(192, 168, 0, 20); } void text(const String& s) { __wsput(room, who, s.c_str(), s.length(), 0); } void text(const char* s) { __wsput(room, who, s, strlen(s), 0); } void binary(uint8_t* p, size_t n) { __wsput(room, who, p, n, 1); } void ping() {} void close() { __wsbye(room, who); } bool canSend() { return true; } bool queueIsFull() { return false; } };
typedef std::function<void(AsyncWebSocket*, AsyncWebSocketClient*, AwsEventType, void*, uint8_t*, size_t)> AwsEventHandler;
class AsyncWebSocket {
  std_vector<AsyncWebSocketClient*> all; AwsEventHandler f; AwsFrameInfo info;
public:
  String path; int room = -1;
  AsyncWebSocket(const char* p) { path = p; }
  void onEvent(AwsEventHandler g) { f = g; }
  void textAll(const String& s) { __wsput(room, -1, s.c_str(), s.length(), 0); }
  void textAll(const char* s) { __wsput(room, -1, s, strlen(s), 0); }
  void textAll(const char* s, size_t n) { __wsput(room, -1, s, n, 0); }
  void text(uint32_t id, const String& s) { __wsput(room, id, s.c_str(), s.length(), 0); }
  void binaryAll(uint8_t* p, size_t n) { __wsput(room, -1, p, n, 1); }
  void binary(uint32_t id, uint8_t* p, size_t n) { __wsput(room, id, p, n, 1); }
  void printfAll(const char* s, int a) { char t[256]; int n = snprintf(t, sizeof(t), s, a); __wsput(room, -1, t, n, 0); }
  void cleanupClients(int n = 8) {}
  int count() { return __wsn(room); }
  bool hasClient(uint32_t id) { return __wsin(room, id); }
  AsyncWebSocketClient* client(uint32_t id) { for (auto c : all) if (c->who == id) return c; return nullptr; }
  bool availableForWriteAll() { return true; }
  void closeAll() { __wsbye(room, -1); }
  void enable(bool on) {}
  void turn() {
    int t; while ((t = __wsev(room)) >= 0) {
      uint32_t n = __wsnum(); int len = __wslen(); uint8_t* b = (uint8_t*)malloc(len + 1); __wsget(b);
      if (t == 1) { AsyncWebSocketClient* c = new AsyncWebSocketClient(room, n); all.push_back(c); if (f) f(this, c, WS_EVT_CONNECT, nullptr, nullptr, 0); }
      else if (t == 0) { for (unsigned int i = 0; i < all.size(); i++) if (all[i]->who == n) { AsyncWebSocketClient* c = all[i]; all.erase(all.begin() + i); if (f) f(this, c, WS_EVT_DISCONNECT, nullptr, nullptr, 0); delete c; break; } }
      else { AsyncWebSocketClient* c = client(n); info.message_opcode = info.opcode = t == 3 ? WS_BINARY : WS_TEXT; info.num = 0; info.final = 1; info.len = len; info.index = 0; if (f && c) f(this, c, WS_EVT_DATA, &info, b, len); }
      free(b);
    }
  }
};
class AsyncEventSourceClient { public: int room; uint32_t who; AsyncEventSourceClient(int r, uint32_t n) { room = r; who = n; } uint32_t lastId() { return 0; } bool connected() { return __wsin(room, who); } void send(const char* m, const char* e = nullptr, uint32_t id = 0, uint32_t again = 0) { String s = e ? e : ""; s += "\\n"; s += m; __wsput(room, who, s.c_str(), s.length(), 0); } };
class AsyncEventSource {
  std::function<void(AsyncEventSourceClient*)> f;
public:
  String path; int room = -1;
  AsyncEventSource(const char* p) { path = p; }
  void onConnect(std::function<void(AsyncEventSourceClient*)> g) { f = g; }
  void send(const char* m, const char* e = nullptr, uint32_t id = 0, uint32_t again = 0) { String s = e ? e : ""; s += "\\n"; s += m; __wsput(room, -1, s.c_str(), s.length(), 0); }
  void send(const String& m, const char* e = nullptr, uint32_t id = 0, uint32_t again = 0) { send(m.c_str(), e, id, again); }
  int count() { return __wsn(room); }
  void close() { __wsbye(room, -1); }
  void turn() { int t; while ((t = __wsev(room)) >= 0) if (t == 1 && f) { AsyncEventSourceClient c(room, __wsnum()); f(&c); } }
};
class AsyncWebServer {
  WebServer* w; std_vector<__aroute> r; std_vector<AsyncStaticWebHandler*> files; ArRequestHandlerFunction lost; std_vector<AsyncWebSocket*> socks; std_vector<AsyncEventSource*> news; int door;
public:
  AsyncWebServer(int port) { w = new WebServer(port); door = port; }
  void on(const char* p, ArRequestHandlerFunction f) { on(p, HTTP_ANY, f); }
  void on(const char* p, int how, ArRequestHandlerFunction f) { __aroute x; x.path = p; x.how = how; x.f = f; r.push_back(x); }
  void onNotFound(ArRequestHandlerFunction f) { lost = f; }
  AsyncStaticWebHandler& serveStatic(const char* p, FS& fs, const char* dir) { AsyncStaticWebHandler* h = new AsyncStaticWebHandler(); h->from = p; h->to = dir; h->fs = &fs; files.push_back(h); return *h; }
  void addHandler(AsyncWebSocket* s) { socks.push_back(s); }
  void addHandler(AsyncEventSource* s) { news.push_back(s); }
  void answer() {
    AsyncWebServerRequest q(w); String u = q.url();
    for (auto& x : r) if ((x.path == u || (x.path.endsWith("*") && u.startsWith(x.path.substring(0, x.path.length() - 1)))) && (x.how == HTTP_ANY || x.how == q.method())) { x.f(&q); return; }
    for (auto h : files) if (u.startsWith(h->from)) { String p = h->to + u.substring(h->from.length()); if (!p.startsWith("/")) p = "/" + p; if (p.endsWith("/")) p += h->first; if (h->fs->exists(p)) { q.send(*h->fs, p, p.endsWith(".css") ? "text/css" : p.endsWith(".js") ? "text/javascript" : "text/html"); return; } }
    if (lost) lost(&q); else q.send(404, "text/plain", "Not found");
  }
  static void run(void* me) { AsyncWebServer* s = (AsyncWebServer*)me; for (;;) { s->w->handleClient(); for (auto x : s->socks) { if (x->room < 0) x->room = __wsup(s->door, x->path.c_str(), 0); x->turn(); } for (auto x : s->news) { if (x->room < 0) x->room = __wsup(s->door, x->path.c_str(), 1); x->turn(); } delay(5); } }
  void begin() { w->onNotFound([this]() { answer(); }); w->begin(); xTaskCreate(run, "async_tcp", 8192, this, 3, nullptr); }
  void end() { w->stop(); }
};
class DefaultHeaders { std_vector<String> h; public: static DefaultHeaders& Instance() { static DefaultHeaders d; return d; } void addHeader(const char* a, const char* b) {} };
`,
    'AsyncTCP.h': `#pragma once
#include <WiFi.h>
`,
    // ---- Bluetooth LE as a small server; the phone is a panel beside the program
    'BLEDevice.h': `#pragma once
#include <vector>
class BLEUUID { public: String s; BLEUUID() {} BLEUUID(const char* t) { s = t; } BLEUUID(String t) { s = t; } BLEUUID(uint16_t n) { s = String(n, HEX); } String toString() { return s; } };
class BLECharacteristic; class BLEServer;
class BLECharacteristicCallbacks { public: virtual void onRead(BLECharacteristic* c) {} virtual void onWrite(BLECharacteristic* c) {} virtual void onNotify(BLECharacteristic* c) {} };
class BLEServerCallbacks { public: virtual void onConnect(BLEServer* s) {} virtual void onDisconnect(BLEServer* s) {} };
class BLEDescriptor { public: BLEDescriptor() {} BLEDescriptor(const char* u) {} void setValue(const char* v) {} void setValue(String v) {} };
class BLE2902 : public BLEDescriptor { public: void setNotifications(bool v) {} void setIndications(bool v) {} };
class BLE2901 : public BLEDescriptor { public: void setDescription(String v) {} };
class BLECharacteristic {
  String v; int k = -1; BLECharacteristicCallbacks* cb = nullptr; String u; int how;
public:
  static const uint32_t PROPERTY_READ = 1; static const uint32_t PROPERTY_WRITE = 2; static const uint32_t PROPERTY_NOTIFY = 4; static const uint32_t PROPERTY_BROADCAST = 8; static const uint32_t PROPERTY_INDICATE = 16; static const uint32_t PROPERTY_WRITE_NR = 32;
  BLECharacteristic(String uuid, int props) { u = uuid; how = props; k = __bleadd(uuid.c_str(), props); }
  void setCallbacks(BLECharacteristicCallbacks* c) { cb = c; }
  BLECharacteristicCallbacks* getCallbacks() { return cb; }
  void addDescriptor(BLEDescriptor* d) {}
  void show(bool say) { __bleset(k, v.c_str(), v.length(), say); }
  void setValue(String s) { v = s; show(false); }
  void setValue(const char* s) { v = s; show(false); }
  void setValue(uint8_t* b, size_t n) { v = ""; for (size_t i = 0; i < n; i++) v += (char)b[i]; show(false); }
  void setValue(int n) { setValue((uint8_t*)&n, 4); }
  void setValue(uint32_t n) { setValue((uint8_t*)&n, 4); }
  void setValue(uint16_t n) { setValue((uint8_t*)&n, 2); }
  void setValue(float n) { setValue((uint8_t*)&n, 4); }
  void take(const String& s) { v = s; show(false); if (cb) cb->onWrite(this); }
  String getValue() { return v; }
  const char* getData() { return v.c_str(); }
  size_t getLength() { return v.length(); }
  String getUUID() { return u; }
  void notify() { show(true); delay(1); }
  void indicate() { notify(); }
};
class BLEAdvertising { public: void addServiceUUID(const char* u) {} void addServiceUUID(BLEUUID u) {} void setScanResponse(bool v) {} void setMinPreferred(uint16_t v) {} void setMaxPreferred(uint16_t v) {} void start() { __bleon(1); } void stop() { __bleon(0); } };
BLEAdvertising __bleadv;
std_vector<BLECharacteristic*> __blechars;
class BLEService { public: BLECharacteristic* createCharacteristic(const char* u, uint32_t p) { BLECharacteristic* c = new BLECharacteristic(String(u), p); __blechars.push_back(c); return c; } BLECharacteristic* createCharacteristic(BLEUUID u, uint32_t p) { return createCharacteristic(u.s.c_str(), p); } void addCharacteristic(BLECharacteristic* c) { __blechars.push_back(c); } void start() {} void stop() {} };
class BLEServer {
  int n = 0; BLEServerCallbacks* cb = nullptr;
public:
  void setCallbacks(BLEServerCallbacks* c) { cb = c; }
  BLEService* createService(const char* u) { return new BLEService(); }
  BLEService* createService(BLEUUID u) { return new BLEService(); }
  BLEAdvertising* getAdvertising() { return &__bleadv; }
  void startAdvertising() { __bleon(1); }
  int getConnectedCount() { return n; }
  void disconnect(int id) { __bleon(2); }
  int getConnId() { return 0; }
  void hear() { char b[513]; int e = __bleev(b, 512); if (e == -2) { n = 1; if (cb) cb->onConnect(this); } else if (e == -3) { n = 0; if (cb) cb->onDisconnect(this); } else if (e >= 0 && e < (int)__blechars.size()) { String s; int l = __blelen(); for (int i = 0; i < l; i++) s += b[i]; __blechars[e]->take(s); } }
  static void run(void* me) { for (;;) ((BLEServer*)me)->hear(); }
};
class BLEDevice { public: static void init(String name) { __blename(name.c_str()); } static BLEServer* createServer() { BLEServer* s = new BLEServer(); xTaskCreate(BLEServer::run, "ble", 4096, s, 2, nullptr); return s; } static BLEAdvertising* getAdvertising() { return &__bleadv; } static void startAdvertising() { __bleon(1); } static void stopAdvertising() { __bleon(0); } static void setMTU(uint16_t n) {} static void setPower(int p) {} static void deinit(bool all) { __bleon(0); } };
`,
    'BLEServer.h': `#pragma once
#include <BLEDevice.h>
`,
    'BLEUtils.h': `#pragma once
#include <BLEDevice.h>
`,
    'BLE2902.h': `#pragma once
#include <BLEDevice.h>
`,
    // ---- open lines (web sockets), the best known library
    'WebSockets.h': `#pragma once
#include <WiFi.h>
#include <functional>
enum WStype_t { WStype_ERROR, WStype_DISCONNECTED, WStype_CONNECTED, WStype_TEXT, WStype_BIN, WStype_FRAGMENT_TEXT_START, WStype_FRAGMENT_BIN_START, WStype_FRAGMENT, WStype_FRAGMENT_FIN, WStype_PING, WStype_PONG };
`,
    'WebSocketsServer.h': `#pragma once
#include <WebSockets.h>
#define WEBSOCKETS_SERVER_CLIENT_MAX 5
typedef std::function<void(uint8_t num, WStype_t type, uint8_t* payload, size_t length)> WebSocketServerEvent;
class WebSocketsServer {
  int port, room = -1; WebSocketServerEvent f;
public:
  WebSocketsServer(uint16_t p, const String& origin = "", const String& protocol = "arduino") { port = p; }
  void begin() { if (room < 0) room = __wsup(port, "", 0); }
  void close() { __wsbye(room, -1); }
  void onEvent(WebSocketServerEvent g) { f = g; }
  void loop() {
    int t = __wsev(room); if (t < 0) return;
    int n = __wsnum(), len = __wslen(); uint8_t* b = (uint8_t*)malloc(len + 1); __wsget(b);
    if (f) f(n, t == 1 ? WStype_CONNECTED : t == 0 ? WStype_DISCONNECTED : t == 2 ? WStype_TEXT : WStype_BIN, b, len);
    free(b);
  }
  bool sendTXT(uint8_t n, const char* s, size_t len = 0) { return __wsput(room, n, s, len ? len : strlen(s), 0) > 0; }
  bool sendTXT(uint8_t n, uint8_t* s, size_t len = 0) { return __wsput(room, n, s, len ? len : strlen((const char*)s), 0) > 0; }
  bool sendTXT(uint8_t n, String& s) { return __wsput(room, n, s.c_str(), s.length(), 0) > 0; }
  bool broadcastTXT(const char* s, size_t len = 0) { __wsput(room, -1, s, len ? len : strlen(s), 0); return true; }
  bool broadcastTXT(uint8_t* s, size_t len = 0) { __wsput(room, -1, s, len ? len : strlen((const char*)s), 0); return true; }
  bool broadcastTXT(String& s) { __wsput(room, -1, s.c_str(), s.length(), 0); return true; }
  bool sendBIN(uint8_t n, const uint8_t* p, size_t len) { return __wsput(room, n, p, len, 1) > 0; }
  bool broadcastBIN(const uint8_t* p, size_t len) { __wsput(room, -1, p, len, 1); return true; }
  bool sendPing(uint8_t n) { return __wsin(room, n); }
  bool broadcastPing() { return true; }
  void disconnect() { __wsbye(room, -1); }
  void disconnect(uint8_t n) { __wsbye(room, n); }
  void setAuthorization(const char* u, const char* p) { __say("nologin"); }
  int connectedClients(bool ping = false) { return __wsn(room); }
  bool clientIsConnected(uint8_t n) { return __wsin(room, n); }
  void enableHeartbeat(uint32_t a, uint32_t b, uint8_t c) {}
  void disableHeartbeat() {}
  IPAddress remoteIP(uint8_t n) { return IPAddress(192, 168, 0, 20 + n); }
};
`,
    // The other end is a pretend one that sends back what it gets, like the MQTT server above
    'WebSocketsClient.h': `#pragma once
#include <WebSockets.h>
#include <vector>
typedef std::function<void(WStype_t type, uint8_t* payload, size_t length)> WebSocketClientEvent;
class WebSocketsClient {
  WebSocketClientEvent f; String url; bool on = false, want = false; unsigned long at = 0, again = 500; std_vector<String> back;
  void tell(WStype_t t, const String& s) { uint8_t* b = (uint8_t*)malloc(s.length() + 1); memcpy(b, s.c_str(), s.length() + 1); if (f) f(t, b, s.length()); free(b); }
public:
  void begin(const char* host, uint16_t port, const char* u = "/", const char* protocol = "arduino") { url = u; want = true; at = millis() + 80; __say("wsout"); }
  void begin(String host, uint16_t port, String u = "/", String protocol = "arduino") { begin(host.c_str(), port, u.c_str()); }
  void beginSSL(const char* host, uint16_t port, const char* u = "/", const char* a = "", const char* protocol = "arduino") { begin(host, port, u); at = millis() + 700; }
  void onEvent(WebSocketClientEvent g) { f = g; }
  void loop() {
    if (!want) return;
    if (WiFi.status() != WL_CONNECTED) { if (on) { on = false; tell(WStype_DISCONNECTED, ""); } at = millis() + again; return; }
    if (!on) { if ((long)(millis() - at) < 0) return; on = true; tell(WStype_CONNECTED, url); return; }
    if (back.size() && (long)(millis() - at) >= 0) { String s = back[0]; back.erase(back.begin()); at = millis() + 30; tell(WStype_TEXT, s); }
  }
  bool sendTXT(const char* s, size_t n = 0) { if (!on) return false; back.push_back(String(s)); at = millis() + 60; return true; }
  bool sendTXT(String& s) { return sendTXT(s.c_str()); }
  bool sendTXT(uint8_t* s, size_t n = 0) { return sendTXT((const char*)s); }
  bool sendBIN(const uint8_t* p, size_t n) { return on; }
  bool sendPing() { return on; }
  void disconnect() { want = false; if (on) { on = false; tell(WStype_DISCONNECTED, ""); } }
  void setReconnectInterval(unsigned long t) { again = t; }
  void setAuthorization(const char* u, const char* p) {}
  void setExtraHeaders(const char* h = nullptr) {}
  void enableHeartbeat(uint32_t a, uint32_t b, uint8_t c) {}
  void disableHeartbeat() {}
  bool isConnected() { return on; }
};
`,
    // ---- the web server of Espressif itself, as the camera example uses it
    'esp_http_server.h': `#pragma once
#include <WebServer.h>
#include <vector>
typedef int httpd_method_t;
#define HTTPD_RESP_USE_STRLEN -1
#define HTTPD_400_BAD_REQUEST 400
#define HTTPD_404_NOT_FOUND 404
#define HTTPD_500_INTERNAL_SERVER_ERROR 500
#define HTTPD_TYPE_TEXT "text/html"
#define HTTPD_TYPE_JSON "application/json"
#define HTTPD_TYPE_OCTET "application/octet-stream"
typedef int httpd_err_code_t;
class __httpd;
typedef __httpd* httpd_handle_t;
struct httpd_req_t { httpd_handle_t handle; int method; char uri[513]; size_t content_len; void* user_ctx; WebServer* w; String type; int code; bool more; int at; };
struct httpd_uri_t { const char* uri; httpd_method_t method; esp_err_t (*handler)(httpd_req_t* r); void* user_ctx; };
struct httpd_config_t { unsigned task_priority; size_t stack_size; int core_id; uint16_t server_port; uint16_t ctrl_port; uint16_t max_open_sockets; uint16_t max_uri_handlers; uint16_t max_resp_headers; uint16_t backlog_conn; bool lru_purge_enable; uint16_t recv_wait_timeout; uint16_t send_wait_timeout; };
httpd_config_t __httpdcfg() { httpd_config_t c; c.task_priority = 5; c.stack_size = 4096; c.core_id = 0; c.server_port = 80; c.ctrl_port = 32768; c.max_open_sockets = 7; c.max_uri_handlers = 8; c.max_resp_headers = 8; c.backlog_conn = 5; c.lru_purge_enable = false; c.recv_wait_timeout = 5; c.send_wait_timeout = 5; return c; }
#define HTTPD_DEFAULT_CONFIG() __httpdcfg()
class __httpd {
public:
  WebServer* w; std_vector<httpd_uri_t> r; unsigned int most;
  __httpd(int port, int m) { w = new WebServer(port); most = m; }
  void answer() {
    httpd_req_t q; q.handle = this; q.w = w; q.method = w->method(); q.code = 200; q.type = "text/html"; q.more = false; q.at = 0; q.content_len = w->arg("plain").length();
    String u = w->uri(); if (w->__query().length()) u += "?" + w->__query(); strncpy(q.uri, u.c_str(), 512); q.uri[512] = 0; String p = w->uri();
    for (auto& x : r) if (p == x.uri && (x.method == q.method || x.method == HTTP_ANY)) { q.user_ctx = x.user_ctx; x.handler(&q); return; }
    w->send(404, "text/html", "Nothing matches the given URI");
  }
  static void run(void* me) { __httpd* s = (__httpd*)me; for (;;) { s->w->handleClient(); delay(5); } }
};
esp_err_t httpd_start(httpd_handle_t* h, const httpd_config_t* c) { __httpd* s = new __httpd(c->server_port, c->max_uri_handlers); *h = s; s->w->onNotFound([s]() { s->answer(); }); s->w->begin(); xTaskCreate(__httpd::run, "httpd", c->stack_size, s, 5, nullptr); return ESP_OK; }
esp_err_t httpd_stop(httpd_handle_t h) { if (h) h->w->stop(); return ESP_OK; }
esp_err_t httpd_register_uri_handler(httpd_handle_t h, const httpd_uri_t* u) { if (h->r.size() >= h->most) { __say("httpdfull", h->most); return ESP_FAIL; } h->r.push_back(*u); return ESP_OK; }
esp_err_t httpd_resp_set_type(httpd_req_t* q, const char* t) { q->type = t; return ESP_OK; }
esp_err_t httpd_resp_set_status(httpd_req_t* q, const char* s) { q->code = atoi(s); return ESP_OK; }
esp_err_t httpd_resp_set_hdr(httpd_req_t* q, const char* a, const char* b) { q->w->sendHeader(a, b); return ESP_OK; }
esp_err_t httpd_resp_send(httpd_req_t* q, const char* b, int n) { q->w->__type(q->code, q->type.c_str()); if (b) q->w->__part(b, n < 0 ? strlen(b) : n); return q->w->__here() ? ESP_OK : ESP_FAIL; }
esp_err_t httpd_resp_sendstr(httpd_req_t* q, const char* b) { return httpd_resp_send(q, b, -1); }
esp_err_t httpd_resp_send_chunk(httpd_req_t* q, const char* b, int n) { q->w->__type(q->code, q->type.c_str()); if (!b || n == 0) return ESP_OK; delayMicroseconds(200); q->w->__part(b, n < 0 ? strlen(b) : n); return q->w->__here() ? ESP_OK : ESP_FAIL; }
esp_err_t httpd_resp_sendstr_chunk(httpd_req_t* q, const char* b) { return httpd_resp_send_chunk(q, b, -1); }
esp_err_t httpd_resp_send_err(httpd_req_t* q, int e, const char* m) { q->code = e; q->type = "text/html"; return httpd_resp_send(q, m ? m : "", -1); }
esp_err_t httpd_resp_send_404(httpd_req_t* q) { return httpd_resp_send_err(q, 404, "This URI does not exist"); }
esp_err_t httpd_resp_send_500(httpd_req_t* q) { return httpd_resp_send_err(q, 500, "Server has encountered an unexpected error"); }
size_t httpd_req_get_url_query_len(httpd_req_t* q) { return q->w->__query().length(); }
esp_err_t httpd_req_get_url_query_str(httpd_req_t* q, char* b, size_t n) { String s = q->w->__query(); if (!s.length()) return ESP_FAIL; strncpy(b, s.c_str(), n - 1); b[n - 1] = 0; return ESP_OK; }
esp_err_t httpd_query_key_value(const char* s, const char* k, char* v, size_t n) { String all = String("&") + s + "&", key = String("&") + k + "="; int a = all.indexOf(key); if (a < 0) return ESP_FAIL; a += key.length(); String x = all.substring(a, all.indexOf('&', a)); strncpy(v, x.c_str(), n - 1); v[n - 1] = 0; return ESP_OK; }
size_t httpd_req_get_hdr_value_len(httpd_req_t* q, const char* k) { return q->w->header(k).length(); }
esp_err_t httpd_req_get_hdr_value_str(httpd_req_t* q, const char* k, char* v, size_t n) { String s = q->w->header(k); if (!s.length()) return ESP_FAIL; strncpy(v, s.c_str(), n - 1); v[n - 1] = 0; return ESP_OK; }
int httpd_req_recv(httpd_req_t* q, char* b, size_t n) { String s = q->w->arg("plain"); int left = (int)s.length() - q->at; if (left <= 0) return 0; if ((int)n < left) left = n; memcpy(b, s.c_str() + q->at, left); q->at += left; return left; }
`,
    'uri/UriWildcard.h': `#pragma once
`,
    // ---- from sound to notes: how strong each pitch is
    'arduinoFFT.h': `#pragma once
enum FFTDirection { Reverse, Forward };
enum FFTWindow { Rectangle, Hamming, Hann, Triangle, Nuttall, Blackman, Blackman_Nuttall, Blackman_Harris, Flat_top, Welch, Precompiled };
#define FFT_FORWARD FFTDirection::Forward
#define FFT_REVERSE FFTDirection::Reverse
#define FFT_WIN_TYP_HAMMING FFTWindow::Hamming
#define FFT_WIN_TYP_HANN FFTWindow::Hann
template <typename T> class ArduinoFFT {
  T *re, *im; unsigned int n; T hz;
public:
  ArduinoFFT(T* a, T* b, unsigned int count, T rate, bool keep = false) { re = a; im = b; n = count; hz = rate; }
  void setArrays(T* a, T* b, unsigned int count = 0) { re = a; im = b; if (count) n = count; }
  void dcRemoval() { double s = 0; for (unsigned int i = 0; i < n; i++) s += re[i]; s /= n; for (unsigned int i = 0; i < n; i++) re[i] -= s; }
  void windowing(FFTWindow w, FFTDirection d, bool more = false) {
    for (unsigned int i = 0; i < n / 2; i++) {
      double r = (double)i / (n - 1), f = 1;
      if (w == FFTWindow::Hamming) f = 0.54 - 0.46 * cos(6.283185307 * r);
      else if (w == FFTWindow::Hann) f = 0.54 * (1.0 - cos(6.283185307 * r));
      else if (w == FFTWindow::Triangle) f = 1.0 - (2.0 * fabs(i - (n - 1) / 2.0) / (n - 1));
      else if (w == FFTWindow::Blackman) f = 0.42323 - 0.49755 * cos(6.283185307 * r) + 0.07922 * cos(12.566370614 * r);
      else if (w == FFTWindow::Welch) { double h = (n - 1) / 2.0; f = 1.0 - sq((i - h) / h); }
      else if (w != FFTWindow::Rectangle) f = 0.5 * (1.0 - cos(6.283185307 * r));
      if (d == FFTDirection::Forward) { re[i] *= f; re[n - 1 - i] *= f; } else { re[i] /= f; re[n - 1 - i] /= f; }
    }
  }
  void compute(FFTDirection d) { __fft(re, im, n, d == FFTDirection::Reverse); }
  void complexToMagnitude() { for (unsigned int i = 0; i < n; i++) re[i] = sqrt(re[i] * re[i] + im[i] * im[i]); }
  void majorPeak(T* f, T* v) { double top = 0; unsigned int k = 0; for (unsigned int i = 1; i < (n >> 1) + 1; i++) if (re[i - 1] < re[i] && re[i] > re[i + 1] && re[i] > top) { top = re[i]; k = i; } double d = k ? 0.5 * ((re[k - 1] - re[k + 1]) / (re[k - 1] - 2.0 * re[k] + re[k + 1])) : 0; *f = (k + d) * hz / (k == (n >> 1) ? n : n - 1); *v = fabs(re[k ? k - 1 : 0] - 2.0 * re[k] + re[k + 1]); }
  T majorPeak() { T f, v; majorPeak(&f, &v); return f; }
};
`,
    // ---- small helpers people like
    'NTPClient.h': `#pragma once
#include <WiFi.h>
#include <WiFiUdp.h>
#include <time.h>
class NTPClient {
  long off = 0; unsigned long every = 60000, last = 0; bool set = false; time_t at = 0;
  static String two(int v) { return v < 10 ? "0" + String(v) : String(v); }
public:
  NTPClient(WiFiUDP& u) {} NTPClient(WiFiUDP& u, long o) { off = o; } NTPClient(WiFiUDP& u, const char* pool, long o = 0, unsigned long ms = 60000) { off = o; every = ms; }
  void begin() {} void begin(unsigned int port) {} void end() {}
  bool forceUpdate() { if (WiFi.status() != WL_CONNECTED) { delay(1000); return false; } delay(60); configTime(0, 0, "pool.ntp.org"); struct tm t; if (!getLocalTime(&t, 3000)) return false; at = time(nullptr); last = millis(); set = true; return true; }
  bool update() { if (!set || millis() - last >= every) return forceUpdate(); return false; }
  bool isTimeSet() { return set; }
  void setTimeOffset(int o) { off = o; } void setUpdateInterval(unsigned long ms) { every = ms; } void setPoolServerName(const char* p) {}
  unsigned long getEpochTime() { return off + at + (millis() - last) / 1000; }
  int getDay() { return (getEpochTime() / 86400 + 4) % 7; } int getHours() { return getEpochTime() % 86400 / 3600; } int getMinutes() { return getEpochTime() % 3600 / 60; } int getSeconds() { return getEpochTime() % 60; }
  String getFormattedTime() { return two(getHours()) + ":" + two(getMinutes()) + ":" + two(getSeconds()); }
};
`,
    'ESP32Encoder.h': `#pragma once
enum class puType { up, down, none };
class ESP32Encoder {
  int a, b; volatile long n = 0; int div = 1, was = 0;
  static void turn(void* p) { ESP32Encoder* e = (ESP32Encoder*)p; int x = digitalRead(e->a), y = digitalRead(e->b), now = (x << 1) | y; static const int8_t T[16] = {0, -1, 1, 0, 1, 0, 0, -1, -1, 0, 0, 1, 0, 1, -1, 0}; e->n += T[e->was * 4 + now]; e->was = now; }
  void go(int pa, int pb, int d) { a = pa; b = pb; div = d; int m = useInternalWeakPullResistors == puType::up ? INPUT_PULLUP : useInternalWeakPullResistors == puType::down ? INPUT_PULLDOWN : INPUT; pinMode(a, m); pinMode(b, m); was = (digitalRead(a) << 1) | digitalRead(b); attachInterruptArg(digitalPinToInterrupt(a), turn, this, CHANGE); attachInterruptArg(digitalPinToInterrupt(b), turn, this, CHANGE); }
public:
  static puType useInternalWeakPullResistors;
  void attachHalfQuad(int pa, int pb) { go(pa, pb, 2); } void attachSingleEdge(int pa, int pb) { go(pa, pb, 4); } void attachFullQuad(int pa, int pb) { go(pa, pb, 1); }
  long getCount() { return n / div; } long clearCount() { n = 0; return 0; } void setCount(long v) { n = v * div; } void setFilter(int v) {} void pauseCount() {} void resumeCount() {}
};
puType ESP32Encoder::useInternalWeakPullResistors = puType::down;
`,
    // ---- a sensor that knows spoken commands
    'DFRobot_DF2301Q.h': `#pragma once
#include <Wire.h>
#define DF2301Q_I2C_ADDR 0x64
class DFRobot_DF2301Q_I2C {
  uint8_t get(uint8_t r) { Wire.beginTransmission(0x64); Wire.write(r); if (Wire.endTransmission(false) != 0) return 0; Wire.requestFrom(0x64, 1); return Wire.available() ? Wire.read() : 0; }
  void set(uint8_t r, uint8_t v) { Wire.beginTransmission(0x64); Wire.write(r); Wire.write(v); Wire.endTransmission(); }
public:
  bool begin() { Wire.begin(); Wire.beginTransmission(0x64); Wire.write(0); return Wire.endTransmission() == 0; }
  uint8_t getCMDID() { uint8_t v = get(2); delay(50); return v; }
  void playByCMDID(uint8_t n) { set(3, n); delay(1000); }
  uint8_t getWakeTime() { return get(6); }
  void setWakeTime(uint8_t s) { set(6, s); }
  void setVolume(uint8_t v) { set(5, v); }
  void setMuteMode(uint8_t m) { set(4, m ? 1 : 0); }
};
`,
    // ---- a camera: the picture comes from the page (its own camera, a file, or a drawn face that moves)
    'esp_camera.h': `#pragma once
enum pixformat_t { PIXFORMAT_RGB565, PIXFORMAT_YUV422, PIXFORMAT_YUV420, PIXFORMAT_GRAYSCALE, PIXFORMAT_JPEG, PIXFORMAT_RGB888 };
enum framesize_t { FRAMESIZE_96X96, FRAMESIZE_QQVGA, FRAMESIZE_QCIF, FRAMESIZE_HQVGA, FRAMESIZE_240X240, FRAMESIZE_QVGA, FRAMESIZE_CIF, FRAMESIZE_HVGA, FRAMESIZE_VGA, FRAMESIZE_SVGA, FRAMESIZE_XGA, FRAMESIZE_HD, FRAMESIZE_SXGA, FRAMESIZE_UXGA };
enum camera_fb_location_t { CAMERA_FB_IN_PSRAM, CAMERA_FB_IN_DRAM };
enum camera_grab_mode_t { CAMERA_GRAB_WHEN_EMPTY, CAMERA_GRAB_LATEST };
#define LEDC_CHANNEL_0 0
#define LEDC_TIMER_0 0
#define OV2640_PID 0x26
#define OV3660_PID 0x3660
struct camera_config_t { int pin_pwdn; int pin_reset; int pin_xclk; int pin_sccb_sda; int pin_sccb_scl; int pin_d7; int pin_d6; int pin_d5; int pin_d4; int pin_d3; int pin_d2; int pin_d1; int pin_d0; int pin_vsync; int pin_href; int pin_pclk; int xclk_freq_hz; int ledc_timer; int ledc_channel; pixformat_t pixel_format; framesize_t frame_size; int jpeg_quality; size_t fb_count; camera_fb_location_t fb_location; camera_grab_mode_t grab_mode; };
#include <sys/time.h>
struct camera_fb_t { uint8_t* buf; size_t len; size_t width; size_t height; pixformat_t format; struct timeval timestamp; };
const int __camw[14] = {96, 160, 176, 240, 240, 320, 400, 480, 640, 800, 1024, 1280, 1280, 1600};
const int __camh[14] = {96, 120, 144, 176, 240, 240, 296, 320, 480, 600, 768, 720, 1024, 1200};
camera_fb_t __camfb; bool __camup = false; int __camsize = 0, __camq = 12, __camflip = 0;
int __camset(int v) { return 0; }
struct __camid { uint16_t PID; };
class sensor_t { public: __camid id; int set_vflip(sensor_t* s, int v) { __camflip = (__camflip & 2) | (v ? 1 : 0); return 0; } int set_hmirror(sensor_t* s, int v) { __camflip = (__camflip & 1) | (v ? 2 : 0); return 0; } int set_brightness(sensor_t* s, int v) { return 0; } int set_contrast(sensor_t* s, int v) { return 0; } int set_saturation(sensor_t* s, int v) { return 0; } int set_quality(sensor_t* s, int v) { __camq = v; return 0; } int set_special_effect(sensor_t* s, int v) { return 0; } int set_whitebal(sensor_t* s, int v) { return 0; } int set_awb_gain(sensor_t* s, int v) { return 0; } int set_wb_mode(sensor_t* s, int v) { return 0; } int set_exposure_ctrl(sensor_t* s, int v) { return 0; } int set_aec2(sensor_t* s, int v) { return 0; } int set_ae_level(sensor_t* s, int v) { return 0; } int set_gain_ctrl(sensor_t* s, int v) { return 0; } int set_gainceiling(sensor_t* s, int v) { return 0; } int set_lenc(sensor_t* s, int v) { return 0; } int set_framesize(sensor_t* s, framesize_t v) { __camsize = v; return 0; } };
sensor_t __camsensor;
esp_err_t esp_camera_init(const camera_config_t* c) { __say("camera"); if (c->frame_size > FRAMESIZE_SVGA && !psramFound()) return ESP_FAIL; __camsize = c->frame_size; __camq = c->jpeg_quality; __camflip = 0; __camfb.format = c->pixel_format; if (c->pixel_format != PIXFORMAT_JPEG && c->frame_size > FRAMESIZE_QVGA && !psramFound()) return ESP_FAIL; __camup = true; delay(300); return ESP_OK; }
esp_err_t esp_camera_deinit() { __camup = false; return ESP_OK; }
camera_fb_t* esp_camera_fb_get() { if (!__camup) return nullptr; delay(40); int w = __camw[__camsize], h = __camh[__camsize]; int n = __camlen(__camfb.format, w, h, __camq, __camflip); __camfb.width = w; __camfb.height = h; __camfb.buf = (uint8_t*)(psramFound() ? ps_malloc(n) : malloc(n)); if (!__camfb.buf) return nullptr; __cam(__camfb.buf); __camfb.len = n; __camfb.timestamp.tv_sec = millis() / 1000; __camfb.timestamp.tv_usec = millis() % 1000 * 1000; return &__camfb; }
void esp_camera_fb_return(camera_fb_t* f) { if (f && f->buf) { free(f->buf); f->buf = nullptr; } }
sensor_t* esp_camera_sensor_get() { __camsensor.id.PID = OV2640_PID; return &__camsensor; }
`,
    // ---- parts of the list with their well-known libraries
    'FastLED.h': `#pragma once
#include <Adafruit_NeoPixel.h>
#include <vector>
#define FASTLED_VERSION 3009000
enum { WS2812B = 1, WS2812, WS2811, WS2813, WS2815, SK6812, NEOPIXEL };
enum EOrder { RGB = 0, RBG, GRB, GBR, BRG, BGR };
struct CHSV { uint8_t h, s, v; CHSV() { h = s = v = 0; } CHSV(uint8_t a, uint8_t b, uint8_t c) { h = a; s = b; v = c; } };
uint8_t scale8(uint8_t a, uint8_t b) { return (a * (1 + b)) >> 8; }
uint8_t qadd8(uint8_t a, uint8_t b) { int s = a + b; return s > 255 ? 255 : s; }
uint8_t qsub8(uint8_t a, uint8_t b) { return a > b ? a - b : 0; }
struct CRGB {
  uint8_t r, g, b;
  enum HTMLColorCode { Black = 0x000000, White = 0xFFFFFF, Red = 0xFF0000, Green = 0x008000, Blue = 0x0000FF, Yellow = 0xFFFF00, Cyan = 0x00FFFF, Magenta = 0xFF00FF, Orange = 0xFFA500, Purple = 0x800080, Pink = 0xFFC0CB, Lime = 0x00FF00, Gold = 0xFFD700, Aqua = 0x00FFFF, Violet = 0xEE82EE, Navy = 0x000080, Teal = 0x008080, Gray = 0x808080, Indigo = 0x4B0082, DarkRed = 0x8B0000, DeepPink = 0xFF1493, HotPink = 0xFF69B4, SkyBlue = 0x87CEEB, Turquoise = 0x40E0D0, Brown = 0xA52A2A, Silver = 0xC0C0C0, Maroon = 0x800000, Olive = 0x808000 };
  CRGB() { r = g = b = 0; }
  CRGB(uint8_t x, uint8_t y, uint8_t z) { r = x; g = y; b = z; }
  CRGB(uint32_t c) { r = c >> 16; g = c >> 8; b = c; }
  CRGB(const CHSV& c) { uint32_t q = __hue(c.h, c.s, c.v); r = q >> 16; g = q >> 8; b = q; }
  CRGB& nscale8(uint8_t s) { r = scale8(r, s); g = scale8(g, s); b = scale8(b, s); return *this; }
  CRGB& fadeToBlackBy(uint8_t s) { return nscale8(255 - s); }
  CRGB& operator+=(const CRGB& o) { r = qadd8(r, o.r); g = qadd8(g, o.g); b = qadd8(b, o.b); return *this; }
  CRGB& operator|=(const CRGB& o) { if (o.r > r) r = o.r; if (o.g > g) g = o.g; if (o.b > b) b = o.b; return *this; }
  bool operator==(const CRGB& o) const { return r == o.r && g == o.g && b == o.b; }
  bool operator!=(const CRGB& o) const { return !(*this == o); }
};
CRGB blend(const CRGB& a, const CRGB& b, uint8_t n) { return CRGB((uint8_t)(a.r + (b.r - a.r) * n / 256), (uint8_t)(a.g + (b.g - a.g) * n / 256), (uint8_t)(a.b + (b.b - a.b) * n / 256)); }
void fill_solid(CRGB* l, int n, const CRGB& c) { for (int i = 0; i < n; i++) l[i] = c; }
void fill_rainbow(CRGB* l, int n, uint8_t h, uint8_t step = 5) { for (int i = 0; i < n; i++) { l[i] = CRGB(CHSV(h, 240, 255)); h += step; } }
void fadeToBlackBy(CRGB* l, int n, uint8_t s) { for (int i = 0; i < n; i++) l[i].nscale8(255 - s); }
void nscale8(CRGB* l, int n, uint8_t s) { for (int i = 0; i < n; i++) l[i].nscale8(s); }
uint8_t sin8(uint8_t t) { return (uint8_t)(128 + 127 * sin(t * 6.2831853 / 256)); }
uint8_t cos8(uint8_t t) { return sin8(t + 64); }
uint8_t random8() { return random(256); }
uint8_t random8(int m) { return random(m); }
uint8_t random8(int a, int m) { return random(a, m); }
uint16_t random16() { return random(65536); }
uint16_t random16(int m) { return random(m); }
uint8_t beat8(uint16_t bpm) { return (uint32_t)(millis() * bpm * 256.0 / 60000); }
uint8_t beatsin8(uint16_t bpm, uint8_t lo = 0, uint8_t hi = 255) { return lo + scale8(sin8(beat8(bpm)), hi - lo); }
uint16_t beatsin16(uint16_t bpm, uint16_t lo = 0, uint16_t hi = 65535) { return lo + (uint16_t)((hi - lo) * (sin(millis() * bpm * 6.2831853 / 60000) + 1) / 2); }
#define EVERY_N_MILLISECONDS(N) if ([](uint32_t n) { static uint32_t t = 0; if (millis() - t < n) return false; t = millis(); return true; }(N))
#define EVERY_N_MILLIS(N) EVERY_N_MILLISECONDS(N)
#define EVERY_N_SECONDS(N) EVERY_N_MILLISECONDS((N) * 1000)
struct __fled { Adafruit_NeoPixel* s; CRGB* l; int n; };
class CLEDController { public: CLEDController& setCorrection(uint32_t c) { return *this; } CLEDController& setTemperature(uint32_t c) { return *this; } };
#define TypicalLEDStrip 0xFFB0F0
#define TypicalSMD5050 0xFFB0F0
class CFastLED {
  std_vector<__fled> all; uint8_t br = 255; CLEDController c;
public:
  CLEDController& put(int pin, CRGB* l, int n) { __fled x; x.s = new Adafruit_NeoPixel(n, pin, NEO_GRB + NEO_KHZ800); x.s->begin(); x.l = l; x.n = n; all.push_back(x); return c; }
  void setBrightness(uint8_t v) { br = v; }
  uint8_t getBrightness() { return br; }
  void setMaxPowerInVoltsAndMilliamps(int v, int ma) {}
  void setCorrection(uint32_t c) {}
  void show() { for (auto& x : all) { for (int i = 0; i < x.n; i++) x.s->setPixelColor(i, scale8(x.l[i].r, br), scale8(x.l[i].g, br), scale8(x.l[i].b, br)); x.s->show(); } }
  void show(uint8_t b) { uint8_t o = br; br = b; show(); br = o; }
  void clear(bool now = false) { for (auto& x : all) fill_solid(x.l, x.n, CRGB(0, 0, 0)); if (now) show(); }
  void delay(unsigned long ms) { show(); ::delay(ms); }
};
CFastLED FastLED;
`,
    'AccelStepper.h': `#pragma once
class AccelStepper {
  int how, p[4]; long at = 0, to = 0; float top = 1, acc = 1, v = 0; unsigned long last = 0; float want = 0;
  void out(int m) { for (int i = 0; i < 4; i++) digitalWrite(p[i], m >> i & 1); }
  void one(int d) { at += d; if (how == 1) { digitalWrite(p[1], d > 0); digitalWrite(p[0], HIGH); delayMicroseconds(1); digitalWrite(p[0], LOW); return; } const int half[8] = {1, 3, 2, 6, 4, 12, 8, 9}; const int full[4] = {5, 6, 10, 9}; if (how == 8) out(half[at & 7]); else if (how == 4) out(full[at & 3]); }
public:
  enum MotorInterfaceType { FUNCTION = 0, DRIVER = 1, FULL2WIRE = 2, FULL3WIRE = 3, FULL4WIRE = 4, HALF3WIRE = 6, HALF4WIRE = 8 };
  AccelStepper(int kind = 4, int a = 2, int b = 3, int c = 4, int d = 5) { how = kind; p[0] = a; p[1] = b; p[2] = c; p[3] = d; enableOutputs(); }
  void enableOutputs() { for (int i = 0; i < (how == 1 ? 2 : 4); i++) pinMode(p[i], OUTPUT); }
  void disableOutputs() { if (how != 1) out(0); }
  void setMaxSpeed(float s) { top = s; }
  float maxSpeed() { return top; }
  void setAcceleration(float a) { acc = a; }
  void setSpeed(float s) { want = s; }
  float speed() { return v; }
  void moveTo(long n) { to = n; }
  void move(long n) { to = at + n; }
  long distanceToGo() { return to - at; }
  long currentPosition() { return at; }
  long targetPosition() { return to; }
  void setCurrentPosition(long n) { at = to = n; v = 0; }
  bool runSpeed() { if (want == 0) return false; unsigned long t = micros(); if (t - last < 1000000.0 / fabs(want)) return false; last = t; one(want > 0 ? 1 : -1); return true; }
  bool run() { long d = to - at; if (d == 0 && fabs(v) < sqrt(2 * acc)) { v = 0; return false; } if (v == 0) { v = (d > 0 ? 1 : -1) * sqrt(2 * acc) * 0.676; last = micros(); } unsigned long t = micros(); float gap = 1000000.0 / fabs(v); if (t - last < gap) return true; last = t; one(v > 0 ? 1 : -1); d = to - at; float s = gap / 1000000.0, stop = v * v / (2 * acc); bool right = (d > 0) == (v > 0); if (!right || labs_(d) <= stop) v -= (v > 0 ? 1 : -1) * acc * s; else v += (v > 0 ? 1 : -1) * acc * s; if (v > top) v = top; if (v < -top) v = -top; if (fabs(v) < 1) v = d == 0 ? 0 : (d > 0 ? 1 : -1); return true; }
  long labs_(long n) { return n < 0 ? -n : n; }
  bool isRunning() { return !(v == 0 && to == at); }
  void stop() { long n = (long)(v * v / (2 * acc)) + 1; to = v > 0 ? at + n : v < 0 ? at - n : at; }
  void runToPosition() { while (run()) delayMicroseconds(20); }
  void runToNewPosition(long n) { moveTo(n); runToPosition(); }
  bool runSpeedToPosition() { if (to == at) return false; want = to > at ? fabs(want) : -fabs(want); return runSpeed(); }
  void setPinsInverted(bool a = false, bool b = false, bool c = false) {}
};
`,
    'RTClib.h': `#pragma once
#include <Wire.h>
class TimeSpan { public: long s; TimeSpan(long n = 0) { s = n; } TimeSpan(int d, int h, int m, int x) { s = d * 86400L + h * 3600L + m * 60 + x; } long totalseconds() { return s; } int days() { return s / 86400; } int hours() { return s / 3600 % 24; } int minutes() { return s / 60 % 60; } int seconds() { return s % 60; } };
class DateTime {
  int Y, M, D, h, m, s;
  static int long_(int y, int q) { const int n[12] = {31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31}; return q == 2 && y % 4 == 0 ? 29 : n[q - 1]; }
public:
  DateTime(uint32_t t = 946684800) { t -= 946684800; s = t % 60; t /= 60; m = t % 60; t /= 60; h = t % 24; uint32_t d = t / 24; Y = 2000; while (d >= (uint32_t)(Y % 4 == 0 ? 366 : 365)) { d -= Y % 4 == 0 ? 366 : 365; Y++; } M = 1; while (d >= (uint32_t)long_(Y, M)) { d -= long_(Y, M); M++; } D = d + 1; }
  DateTime(int y, int mo, int d, int hh = 0, int mm = 0, int ss = 0) { Y = y; M = mo; D = d; h = hh; m = mm; s = ss; }
  DateTime(const char* a, const char* b) { String x = a, y = b; Y = x.substring(7).toInt(); M = String("JanFebMarAprMayJunJulAugSepOctNovDec").indexOf(x.substring(0, 3)) / 3 + 1; D = x.substring(4, 6).toInt(); h = y.substring(0, 2).toInt(); m = y.substring(3, 5).toInt(); s = y.substring(6).toInt(); }
  int year() const { return Y; }
  int month() const { return M; }
  int day() const { return D; }
  int hour() const { return h; }
  int minute() const { return m; }
  int second() const { return s; }
  uint32_t unixtime() const { uint32_t d = D - 1; for (int y = 2000; y < Y; y++) d += y % 4 == 0 ? 366 : 365; for (int q = 1; q < M; q++) d += long_(Y, q); return 946684800 + ((d * 24 + h) * 60 + m) * 60 + s; }
  int dayOfTheWeek() const { return (unixtime() / 86400 + 4) % 7; }
  DateTime operator+(const TimeSpan& t) const { return DateTime((uint32_t)(unixtime() + t.s)); }
  bool operator<(const DateTime& o) const { return unixtime() < o.unixtime(); }
  bool operator>(const DateTime& o) const { return unixtime() > o.unixtime(); }
  bool operator==(const DateTime& o) const { return unixtime() == o.unixtime(); }
};
class RTC_DS3231 {
  TwoWire* w = &Wire;
  static int in(int v) { return (v >> 4) * 10 + (v & 15); }
  static int bc(int v) { return v / 10 << 4 | v % 10; }
public:
  bool begin(TwoWire* q = &Wire) { w = q; w->begin(); w->beginTransmission(0x68); return w->endTransmission() == 0; }
  bool lostPower() { return false; }
  void adjust(const DateTime& t) { w->beginTransmission(0x68); w->write(0); w->write(bc(t.second())); w->write(bc(t.minute())); w->write(bc(t.hour())); w->write(t.dayOfTheWeek()); w->write(bc(t.day())); w->write(bc(t.month())); w->write(bc(t.year() - 2000)); w->endTransmission(); }
  DateTime now() { w->beginTransmission(0x68); w->write(0); w->endTransmission(); w->requestFrom(0x68, 7); int s = in(w->read() & 127), m = in(w->read()), h = in(w->read() & 63); w->read(); int d = in(w->read()), M = in(w->read() & 31), y = in(w->read()); return DateTime(2000 + y, M < 1 ? 1 : M, d < 1 ? 1 : d, h, m, s); }
  float getTemperature() { return 25; }
};
`,
    'TinyGPSPlus.h': `#pragma once
class __gpsn { public: double v = 0; bool ok = false; bool isValid() { return ok; } bool isUpdated() { return ok; } uint32_t age() { return 0; } double value() { return v; } };
class __gpsl { public: double a = 0, b = 0; bool ok = false; bool isValid() { return ok; } bool isUpdated() { return ok; } uint32_t age() { return 0; } double lat() { return a; } double lng() { return b; } };
class __gpss : public __gpsn { public: double kmph() { return v * 1.852; } double knots() { return v; } double mps() { return v * 0.514444; } };
class __gpsm : public __gpsn { public: double meters() { return v; } };
class __gpst { public: int h = 0, m = 0, s = 0; bool ok = false; bool isValid() { return ok; } int hour() { return h; } int minute() { return m; } int second() { return s; } };
class __gpsd { public: int d = 0, m = 0, y = 0; bool ok = false; bool isValid() { return ok; } int day() { return d; } int month() { return m; } int year() { return y; } };
class TinyGPSPlus {
  String line; uint32_t n = 0, good = 0;
  String field(int k) { int a = 0; while (k-- > 0) { a = line.indexOf(',', a) + 1; if (a == 0) return String(""); } int b = line.indexOf(',', a); return b < 0 ? line.substring(a) : line.substring(a, b); }
  static double angle(const String& t, const String& side) { double x = t.toDouble(); int g = (int)(x / 100); x = g + (x - g * 100) / 60; return side == "S" || side == "W" ? -x : x; }
  void clock_(const String& t) { if (t.length() < 6) return; time.h = t.substring(0, 2).toInt(); time.m = t.substring(2, 4).toInt(); time.s = t.substring(4, 6).toInt(); time.ok = true; }
  bool done() { good++; if (line.length() < 6) return false; String k = line.substring(3, 6); clock_(field(1)); if (k == "GGA") { satellites.v = field(7).toInt(); satellites.ok = true; if (field(6).toInt() > 0) { place(2); altitude.v = field(9).toDouble(); altitude.ok = true; hdop.v = field(8).toDouble(); hdop.ok = true; } } else if (k == "RMC") { if (field(2) == "A") { place(3); speed.v = field(7).toDouble(); speed.ok = true; course.v = field(8).toDouble(); course.ok = true; } String d = field(9); if (d.length() >= 6) { date.d = d.substring(0, 2).toInt(); date.m = d.substring(2, 4).toInt(); date.y = 2000 + d.substring(4, 6).toInt(); date.ok = true; } } return true; }
  void place(int k) { if (field(k).length() == 0) return; location.a = angle(field(k), field(k + 1)); location.b = angle(field(k + 2), field(k + 3)); location.ok = true; }
public:
  __gpsl location; __gpsn satellites, hdop; __gpss speed; __gpsm altitude; __gpsn course; __gpst time; __gpsd date;
  bool encode(char c) { n++; if (c == '$') { line = "$"; return false; } if (c == '\\n' || c == '\\r') { if (line.length() == 0) return false; bool r = done(); line = ""; return r; } if (line.length() < 100) line += c; return false; }
  uint32_t charsProcessed() { return n; }
  uint32_t passedChecksum() { return good; }
  uint32_t failedChecksum() { return 0; }
};
`,
    'TinyGPS++.h': `#pragma once
#include <TinyGPSPlus.h>
`,
    'Bounce2.h': `#pragma once
class Bounce { protected: int p = -1, was = 1, now = 1, seen = 1; unsigned long t = 0, gap = 10; bool turned = false; public: Bounce() {} Bounce(int pin, unsigned long ms) { attach(pin); gap = ms; } void attach(int pin) { p = pin; now = seen = digitalRead(p); } void attach(int pin, int mode) { pinMode(pin, mode); attach(pin); } void interval(unsigned long ms) { gap = ms; } bool update() { int v = digitalRead(p); turned = false; if (v != seen) { seen = v; t = millis(); } else if (v != now && millis() - t >= gap) { was = now; now = v; turned = true; } return turned; } bool read() { return now; } bool rose() { return turned && now; } bool fell() { return turned && !now; } bool changed() { return turned; } };
namespace Bounce2 { class Button : public Bounce { int down = 1; public: void setPressedState(int s) { down = s; } bool isPressed() { return now == down; } bool pressed() { return turned && now == down; } bool released() { return turned && now != down; } }; }
`,
    'LedControl.h': `#pragma once
class LedControl { int d, c, l; uint8_t row[8]; void put(int a, int v) { digitalWrite(l, LOW); shiftOut(d, c, MSBFIRST, a); shiftOut(d, c, MSBFIRST, v); digitalWrite(l, HIGH); } public: LedControl(int data, int clk, int load, int n = 1) { d = data; c = clk; l = load; for (int i = 0; i < 8; i++) row[i] = 0; pinMode(d, OUTPUT); pinMode(c, OUTPUT); pinMode(l, OUTPUT); digitalWrite(l, HIGH); put(15, 0); put(11, 7); put(9, 0); clearDisplay(0); shutdown(0, true); } void shutdown(int a, bool off) { put(12, !off); } void setIntensity(int a, int v) { put(10, v); } void clearDisplay(int a) { for (int i = 0; i < 8; i++) { row[i] = 0; put(i + 1, 0); } } void setRow(int a, int r, uint8_t v) { row[r] = v; put(r + 1, v); } void setLed(int a, int r, int k, bool on) { if (on) row[r] |= 128 >> k; else row[r] &= ~(128 >> k); put(r + 1, row[r]); } void setColumn(int a, int k, uint8_t v) { for (int r = 0; r < 8; r++) setLed(a, r, k, v >> (7 - r) & 1); } int getDeviceCount() { return 1; } };
`,
    'Adafruit_BME280.h': `#pragma once
#include <Wire.h>
#define SEALEVELPRESSURE_HPA (1013.25)
class Adafruit_BME280 { int a = 0; public: bool begin(uint8_t addr = 0x77, TwoWire* w = &Wire) { w->begin(); w->beginTransmission(addr); if (w->endTransmission() != 0) return false; a = addr; return true; } float readTemperature() { delay(2); return __air(a, 0); } float readHumidity() { delay(2); return __air(a, 1); } float readPressure() { delay(2); return 101325; } float readAltitude(float sea) { return 44330.0 * (1.0 - pow(readPressure() / 100.0 / sea, 0.1903)); } uint32_t sensorID() { return a ? 0x60 : 0xFF; } };
`,
    'Adafruit_SHT31.h': `#pragma once
#include <Wire.h>
class Adafruit_SHT31 { int a = 0x44; public: bool begin(uint8_t addr = 0x44) { a = addr; Wire.begin(); Wire.beginTransmission(a); return Wire.endTransmission() == 0; } bool readBoth(float* t, float* h) { Wire.beginTransmission(a); Wire.write(0x24); Wire.write(0x00); if (Wire.endTransmission() != 0) { *t = NAN; *h = NAN; return false; } delay(20); Wire.requestFrom(a, 6); int x = Wire.read() << 8; x |= Wire.read(); Wire.read(); int y = Wire.read() << 8; y |= Wire.read(); Wire.read(); *t = -45 + 175.0 * x / 65535; *h = 100.0 * y / 65535; return true; } float readTemperature() { float t, h; readBoth(&t, &h); return t; } float readHumidity() { float t, h; readBoth(&t, &h); return h; } void heater(bool v) {} void reset() {} };
`,
    'BH1750.h': `#pragma once
#include <Wire.h>
class BH1750 { int a; TwoWire* w = &Wire; public: enum Mode { CONTINUOUS_HIGH_RES_MODE = 0x10, CONTINUOUS_HIGH_RES_MODE_2 = 0x11, CONTINUOUS_LOW_RES_MODE = 0x13, ONE_TIME_HIGH_RES_MODE = 0x20 }; BH1750(int addr = 0x23) { a = addr; } bool begin(Mode m = CONTINUOUS_HIGH_RES_MODE, int addr = 0x23, TwoWire* q = nullptr) { if (addr != 0x23) a = addr; if (q) w = q; w->beginTransmission(a); w->write((uint8_t)m); if (w->endTransmission() != 0) return false; delay(180); return true; } bool measurementReady(bool wait = false) { return true; } float readLightLevel() { w->requestFrom(a, 2); if (w->available() < 2) return -1; int v = w->read() << 8; v |= w->read(); return v / 1.2; } };
`,
    'Adafruit_MLX90614.h': `#pragma once
#include <Wire.h>
class Adafruit_MLX90614 { int a = 0x5A; double at(int r) { Wire.beginTransmission(a); Wire.write(r); if (Wire.endTransmission(false) != 0) return NAN; Wire.requestFrom(a, 3); int v = Wire.read(); v |= Wire.read() << 8; Wire.read(); return v * 0.02 - 273.15; } public: bool begin(uint8_t addr = 0x5A) { a = addr; Wire.begin(); Wire.beginTransmission(a); return Wire.endTransmission() == 0; } double readObjectTempC() { return at(7); } double readAmbientTempC() { return at(6); } double readObjectTempF() { return at(7) * 9 / 5 + 32; } double readAmbientTempF() { return at(6) * 9 / 5 + 32; } };
`,
    // ---- network helpers that have nothing to talk to here
    'esp_timer.h': `#pragma once
typedef void (*esp_timer_cb_t)(void*);
enum { ESP_TIMER_TASK = 0, ESP_TIMER_ISR = 1 };
typedef int esp_timer_dispatch_t;
struct esp_timer_create_args_t { esp_timer_cb_t callback; void* arg; int dispatch_method; const char* name; bool skip_unhandled_events; };
struct __EspTimer { hw_timer_t* h; esp_timer_cb_t f; void* arg; bool on; bool again; };
typedef __EspTimer* esp_timer_handle_t;
int esp_timer_create(const esp_timer_create_args_t* a, esp_timer_handle_t* out) { if (!a || !a->callback || !out) return 0x102; __EspTimer* t = new __EspTimer(); t->f = a->callback; t->arg = a->arg; t->on = false; t->h = timerBegin(1000000); *out = t; return 0; }
int __esp_timer_go(esp_timer_handle_t t, uint64_t us, bool again) { if (!t) return 0x102; if (t->on) return 0x103; t->on = true; t->again = again; timerWrite(t->h, 0); timerAttachInterrupt(t->h, [t]() { if (!t->again) t->on = false; t->f(t->arg); }); timerAlarm(t->h, us, again, 0); return 0; }
int esp_timer_start_periodic(esp_timer_handle_t t, uint64_t us) { return __esp_timer_go(t, us, true); }
int esp_timer_start_once(esp_timer_handle_t t, uint64_t us) { return __esp_timer_go(t, us, false); }
int esp_timer_stop(esp_timer_handle_t t) { if (!t) return 0x102; if (!t->on) return 0x103; t->on = false; timerDetachInterrupt(t->h); return 0; }
int esp_timer_delete(esp_timer_handle_t t) { if (!t) return 0x102; if (t->on) return 0x103; timerEnd(t->h); delete t; return 0; }
bool esp_timer_is_active(esp_timer_handle_t t) { return t && t->on; }
`,
    'esp_wifi.h': `#pragma once
#include <WiFi.h>
typedef int wifi_second_chan_t;
int esp_wifi_set_channel(int c, int s) { return c >= 1 && c <= 14 ? 0 : 258; }
int esp_wifi_set_ps(int m) { return 0; }
int esp_wifi_set_max_tx_power(int p) { return 0; }
int esp_wifi_set_promiscuous(bool on) { return 0; }
int esp_wifi_get_mac(int which, uint8_t* m) { uint8_t a[6] = {0x02, 0, 0, 0, 0, 0x57}; memcpy(m, a, 6); return 0; }
`,
    // Sending goes nowhere and nothing comes in: there is no second device
    'WiFiUdp.h': `#pragma once
#include <WiFi.h>
class WiFiUDP { bool on = false; int n = 0; public:
  int begin(int port) { on = true; __say("udp"); return 1; } int beginMulticast(IPAddress a, int port) { return begin(port); } void stop() { on = false; }
  int beginPacket(IPAddress a, int port) { n = 0; return 1; } int beginPacket(const char* a, int port) { n = 0; return 1; } int endPacket() { delay(1); return WiFi.status() == WL_CONNECTED ? 1 : 1; }
  int write(int c) { n++; return 1; } int write(const uint8_t* b, int k) { n += k; return k; } int write(const char* b, int k) { n += k; return k; }
  int print(const String& s) { n += s.length(); return s.length(); } int print(const char* s) { n += strlen(s); return strlen(s); } int print(int v) { return print(String(v)); } int print(float v) { return print(String(v)); } int println(const String& s) { return print(s) + 2; } int println(int v) { return print(v) + 2; }
  int parsePacket() { return 0; } int available() { return 0; } int read() { return -1; } int read(char* b, int k) { return 0; } int read(uint8_t* b, int k) { return 0; } int peek() { return -1; } void flush() {}
  IPAddress remoteIP() { return IPAddress(0, 0, 0, 0); } int remotePort() { return 0; }
};
typedef WiFiUDP NetworkUDP;
`,
    'DNSServer.h': `#pragma once
#include <WiFi.h>
class DNSServer { public: bool start(int port, const char* n, IPAddress a) { return true; } void stop() {} void processNextRequest() {} void setErrorReplyCode(int c) {} };
`,
    'ESPmDNS.h': `#pragma once
#include <WiFi.h>
class MDNSResponder { public: bool begin(const char* n) { if (WiFi.status() != WL_CONNECTED) return false; __say("mdns"); return true; } void end() {} void addService(const char* s, const char* p, int port) {} void addServiceTxt(const char* s, const char* p, const char* k, const char* v) {} void update() {} };
MDNSResponder MDNS;
`,
    'ArduinoOTA.h': `#pragma once
#include <WiFi.h>
#define U_FLASH 0
#define U_SPIFFS 100
enum ota_error_t { OTA_AUTH_ERROR, OTA_BEGIN_ERROR, OTA_CONNECT_ERROR, OTA_RECEIVE_ERROR, OTA_END_ERROR };
class ArduinoOTAClass { public: ArduinoOTAClass& setHostname(const char* n) { return *this; } ArduinoOTAClass& setPassword(const char* n) { return *this; } ArduinoOTAClass& setPort(int n) { return *this; } ArduinoOTAClass& onStart(std::function<void()> f) { return *this; } ArduinoOTAClass& onEnd(std::function<void()> f) { return *this; } ArduinoOTAClass& onProgress(std::function<void(unsigned int, unsigned int)> f) { return *this; } ArduinoOTAClass& onError(std::function<void(ota_error_t)> f) { return *this; } int getCommand() { return U_FLASH; } void begin() { __say("ota"); } void handle() {} };
ArduinoOTAClass ArduinoOTA;
`,
    'Adafruit_Sensor.h': `#pragma once
struct sensors_vec_t { float x, y, z; };
struct sensors_event_t { sensors_vec_t acceleration; sensors_vec_t gyro; float temperature; };
`,
    'Adafruit_MPU6050.h': `#pragma once
#include <Wire.h>
#include <Adafruit_Sensor.h>
enum { MPU6050_RANGE_2_G, MPU6050_RANGE_4_G, MPU6050_RANGE_8_G, MPU6050_RANGE_16_G };
enum { MPU6050_RANGE_250_DEG, MPU6050_RANGE_500_DEG, MPU6050_RANGE_1000_DEG, MPU6050_RANGE_2000_DEG };
enum { MPU6050_BAND_260_HZ, MPU6050_BAND_184_HZ, MPU6050_BAND_94_HZ, MPU6050_BAND_44_HZ, MPU6050_BAND_21_HZ, MPU6050_BAND_10_HZ, MPU6050_BAND_5_HZ };
class Adafruit_MPU6050 {
  TwoWire *w = nullptr; int addr = 0x68, ar = 0, gr = 0;
  void put(int reg, int v) { w->beginTransmission(addr); w->write(reg); w->write(v); w->endTransmission(); }
  int16_t word16() { int16_t v = w->read() << 8; v |= w->read(); return v; }
public:
  bool begin(int address = 0x68, TwoWire *wire = &Wire) { w = wire; addr = address; w->begin(); w->beginTransmission(addr); if (w->endTransmission() != 0) return false; put(0x6B, 0); return true; }
  void setAccelerometerRange(int r) { ar = r; put(0x1C, r << 3); }
  void setGyroRange(int r) { gr = r; put(0x1B, r << 3); }
  void setFilterBandwidth(int b) { put(0x1A, b); }
  bool getEvent(sensors_event_t *a, sensors_event_t *g, sensors_event_t *t) {
    w->beginTransmission(addr); w->write(0x3B); w->endTransmission(false); if (w->requestFrom(addr, 14) != 14) return false;
    float k = 9.80665f * (1 << ar) / 16384, q = 0.017453293f * 250 * (1 << gr) / 32768;
    a->acceleration.x = word16() * k; a->acceleration.y = word16() * k; a->acceleration.z = word16() * k; t->temperature = word16() / 340.0f + 36.53f;
    g->gyro.x = word16() * q; g->gyro.y = word16() * q; g->gyro.z = word16() * q; return true;
  }
};
`,
    'Adafruit_VL53L0X.h': `#pragma once
#include <Wire.h>
#include <VL53L0X.h>
struct VL53L0X_RangingMeasurementData_t { uint16_t RangeMilliMeter; uint8_t RangeStatus; };
class Adafruit_VL53L0X {
  VL53L0X eye;
public:
  bool begin(int address = 0x29, bool debug = false, TwoWire *wire = &Wire) { wire->begin(); return eye.init(); }
  void rangingTest(VL53L0X_RangingMeasurementData_t *m, bool debug = false) { int v = eye.readRangeSingleMillimeters(); m->RangeMilliMeter = v; m->RangeStatus = v > 2000 ? 4 : 0; }
  int readRange() { return eye.readRangeSingleMillimeters(); }
};
`,
    'NewPing.h': `#pragma once
class NewPing {
  int trig, echo; unsigned long far;
public:
  NewPing(int t, int e, int most = 500) { trig = t; echo = e; far = most * 57UL + 300; }
  unsigned long ping() { pinMode(trig, OUTPUT); pinMode(echo, INPUT); digitalWrite(trig, LOW); delayMicroseconds(4); digitalWrite(trig, HIGH); delayMicroseconds(10); digitalWrite(trig, LOW); unsigned long t = pulseIn(echo, HIGH, far + 3000); return t > far ? 0 : t; }
  unsigned long ping_cm() { return (ping() + 28) / 57; }
  unsigned long ping_median(int n = 5) { unsigned long v[15]; int k = 0; if (n > 15) n = 15; for (int i = 0; i < n; i++) { unsigned long t = ping(); if (t) { int j = k++; while (j > 0 && v[j - 1] > t) { v[j] = v[j - 1]; j--; } v[j] = t; } delay(29); } return k ? v[k / 2] : 0; }
  static unsigned long convert_cm(unsigned long t) { return (t + 28) / 57; }
};
`,
    'Stepper.h': `#pragma once
class Stepper {
  int p[4], turn, at = 0; unsigned long gap = 2000;
  void put(int k) { static const uint8_t F[4] = {0b0101, 0b0110, 0b1010, 0b1001}; for (int i = 0; i < 4; i++) digitalWrite(p[i], F[k] >> i & 1 ? HIGH : LOW); }
public:
  Stepper(int steps, int a, int b, int c, int d) { turn = steps; p[0] = a; p[1] = b; p[2] = c; p[3] = d; for (int i = 0; i < 4; i++) pinMode(p[i], OUTPUT); }
  void setSpeed(long rpm) { gap = 60000000UL / turn / rpm; }
  void step(int n) { for (int i = 0; i < abs(n); i++) { at = (at + (n > 0 ? 1 : 3)) % 4; put(at); delayMicroseconds(gap % 1000); delay(gap / 1000); } }
};
`,
    'SoftwareSerial.h': `#pragma once
class SoftwareSerial : public Stream {
  HardwareSerial port = HardwareSerial(1); int rx, tx;
public:
  SoftwareSerial(int r = -1, int t = -1, bool turned = false) { rx = r; tx = t; }
  void begin(long speed) { port.begin(speed, SERIAL_8N1, rx, tx); } void end() { port.end(); }
  int available() { return port.available(); } int read() { return port.read(); } int peek() { return port.peek(); } void flush() { port.flush(); }
  size_t write(uint8_t b) { return port.write(b); } bool listen() { return true; } bool isListening() { return true; } bool overflow() { return false; }
};
`,
    'HX711.h': `#pragma once
class HX711 {
  int d = -1, c = -1, more = 1; long zero = 0; float scale = 1;
public:
  void begin(int dout, int sck, int gain = 128) { d = dout; c = sck; more = gain == 64 ? 3 : gain == 32 ? 2 : 1; pinMode(d, INPUT); pinMode(c, OUTPUT); digitalWrite(c, LOW); }
  bool is_ready() { return digitalRead(d) == LOW; }
  bool wait_ready_timeout(unsigned long ms = 1000) { unsigned long t = millis(); while (!is_ready()) { if (millis() - t > ms) return false; delay(1); } return true; }
  long read() { while (!is_ready()) delay(1); uint32_t v = 0; for (int i = 0; i < 24 + more; i++) { digitalWrite(c, HIGH); delayMicroseconds(1); if (i < 24) v = v << 1 | digitalRead(d); digitalWrite(c, LOW); delayMicroseconds(1); } return (int32_t)(v << 8) >> 8; }
  long read_average(int n = 10) { double s = 0; for (int i = 0; i < n; i++) s += read(); return s / n; }
  double get_value(int n = 1) { return read_average(n) - zero; }
  float get_units(int n = 1) { return get_value(n) / scale; }
  void tare(int n = 10) { zero = read_average(n); }
  void set_scale(float s = 1) { scale = s; } float get_scale() { return scale; }
  void set_offset(long z = 0) { zero = z; } long get_offset() { return zero; }
  void power_down() { digitalWrite(c, HIGH); } void power_up() { digitalWrite(c, LOW); }
};
`,
  };
  if (typeof module !== 'undefined') module.exports = LIBS; else root.LIBS = LIBS;
})(this);
