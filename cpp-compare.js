// Is the page's C++ the real C++? Writes random programs, runs them here and through a real compiler (32 bit, unsigned
// char, as on the ESP32) and compares every number. The compiler works the program out while it compiles (constexpr), so
// nothing foreign has to be started.  node cpp-compare.js <programs> <seed>   (Windows with MSVC, or Linux with g++)
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process'), B = require('./board.js');
const U = process.platform === 'win32' ? '' : 'u'; let seed = +process.argv[3] || 1; const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 4294967296 * n); }, pick = a => a[rnd(a.length)];
const INTS = ['uint8_t', 'int8_t', 'int16_t', 'uint16_t', 'int', 'uint32_t', 'char', 'bool', 'long', 'unsigned'], ALL = INTS.concat(['float', 'double', 'int64_t']);
// MSVC works some unsigned constants out wrongly while compiling: ~(-39 % 17u) becomes 13, and an int8_t can "hold" 238609293.
// So on Windows numbers written with u are left out and 8 bit values go through int. Linux compares everything.
const fit = (t, e) => process.platform === 'win32' && ['uint8_t', 'int8_t', 'char'].includes(t) ? `(int)(${e})` : e;
function program() {
  const vars = [], out = []; let id = 0;
  const isI = t => INTS.includes(t), of = f => vars.filter(v => f(v.t));
  const int = d => { const v = of(isI); const q = rnd(d <= 0 ? 2 : 13); if (q === 0 || !v.length) return pick([String(rnd(300)), '-' + (1 + rnd(99)), '0x' + rnd(65536).toString(16), rnd(50) + U, "'q'", 'K1', 'E2']); if (q < 3) return pick(v).n; if (q < 6) return `(${int(d - 1)} ${pick(['+', '-', '*', '&', '|', '^'])} ${int(d - 1)})`; if (q === 6) return `(${int(d - 1)} ${pick(['/', '%'])} ${1 + rnd(40)}${pick(['', '', U])})`; if (q === 7) return `(${int(d - 1)} ${pick(['<<', '>>'])} ${rnd(9)})`; if (q === 8) return `(${cond(d - 1)} ? ${int(d - 1)} : ${int(d - 1)})`; if (q === 9) { const t = pick(process.platform === 'win32' ? INTS.filter(x => !/^u/.test(x) || x === 'uint8_t') : INTS); return `(${t})(${fit(t, int(d - 1))})`; } if (q === 10) return `${pick(['-', '~', '!', '+'])}(${int(d - 1)})`; if (q === 11) { const k = rnd(3), t = k === 1 ? 'uint8_t' : ''; return `f${k}(${fit(t, int(d - 1))}, ${fit(t, int(d - 1))})`; } return `arr[(unsigned)(${int(d - 1)}) % 7u]`; };
  const cond = d => { const q = rnd(d <= 0 ? 1 : 4); return q === 0 ? `(${int(d - 1)} ${pick(['<', '>', '<=', '>=', '==', '!='])} ${int(d - 1)})` : q === 1 ? `(${cond(d - 1)} ${pick(['&&', '||'])} ${cond(d - 1)})` : q === 2 ? `(${real(d - 1)} ${pick(['<', '>'])} ${real(d - 1)})` : `!${cond(d - 1)}`; };
  const real = d => { const v = of(t => t === 'float' || t === 'double'), q = rnd(d <= 0 ? 2 : 6); if (q === 0 || !v.length) return pick([rnd(50) + '.5f', rnd(9) + '.125', rnd(20) + '.0f']); if (q === 1) return pick(v).n; if (q < 4) return `(${real(d - 1)} ${pick(['+', '-', '*'])} ${pick([real, int])(d - 1)})`; if (q === 4) return `(${real(d - 1)} / ${1 + rnd(9)}.5f)`; return `(float)(${int(d - 1)})`; };
  const show = v => isI(v.t) ? `P((int)${v.n});` : v.t === 'int64_t' ? `P((int)(${v.n} % 1000000007));` : `P(${v.n} > -90000 && ${v.n} < 90000 ? (int)(${v.n} * 100) : 7);`;
  const stmt = (d, deep) => {
    const q = rnd(12), i = of(isI), r = of(t => t === 'float' || t === 'double');
    if (q < 3) { const t = pick(ALL), n = 'v' + id++, e = isI(t) ? fit(t, int(3)) : t === 'int64_t' ? `(int64_t)(${int(2)}) * ${rnd(5000)}` : real(3); const s = `${t} ${n} = ${e};`; vars.push({ n, t }); return s + ' ' + show({ n, t }); }
    if (q < 6 && i.length) { const v = pick(i); return `${v.n} ${pick(['+=', '-=', '*=', '&=', '|=', '^=', '='])} ${fit(v.t, int(3))}; ${show(v)}`; } if (q === 6 && i.length) { const v = pick(i.filter(v => v.t !== 'bool').concat({ n: 'g0', t: 'int' })); return `${pick([v.n + '++', '++' + v.n, v.n + '--', '--' + v.n])}; P((int)(${v.n}${pick(['++', '--'])} * 3)); ${show(v)}`; }
    if (q === 7 && r.length) { const v = pick(r); return `${v.n} ${pick(['+=', '-=', '='])} ${real(2)}; if (${v.n} > 1e6 || ${v.n} < -1e6) ${v.n} = 1.5f; ${show(v)}`; } if (q === 8 && deep) { const k = vars.length, b = [0, 1].map(() => { const s = stmt(d, 0); vars.length = k; return s; }); return `if ${'(' + cond(2) + ')'} { ${b[0]} } else { ${b[1]} }`; }
    if (q === 9 && deep) { const k = vars.length, n = 'i' + id++, t = pick(['int', 'uint8_t', 'size_t']); vars.push({ n, t: 'uint8_t' }); const b = [stmt(d, 0), stmt(d, 0), rnd(3) ? '' : `if (${n} == 2) ${pick(['break', 'continue'])};`]; vars.length = k; return `for (${t} ${n} = 0; ${n} < ${1 + rnd(5)}; ${n}++) { ${b.join(' ').replace(new RegExp(`(^|[^\\w])${n} [-+*&|^]?= `, 'g'), '$1g0 = ').replace(new RegExp(`(\\+\\+|--)${n}\\b|\\b${n}(\\+\\+|--)`, 'g'), 'g0++')} }`; }
    if (q === 10) return `switch ((${int(1)}) & 3) { case 0: g0 += 3; case 1: g0 ^= 5; break; case 2: { g0--; break; } default: g0 = g0 * 7 + 1; } ${show({ n: 'g0', t: 'int' })}`;
    return `{ S s = {${rnd(99)}, ${rnd(9)}.5f, {1, 2, ${rnd(9)}}}, z = s; z.a += ${int(1)}; s.c[${rnd(3)}] = ${fit('uint8_t', int(1))}; int *p = &g0; *p += z.a - s.sum(${rnd(9)}); arr[${rnd(7)}] = ${int(2)}; P(z.a); P(s.sum(1)); P(arr[${rnd(7)}]); P((int)sizeof(S)); ${show({ n: 'g0', t: 'int' })} }`;
  };
  const body = []; for (let k = 0; k < 45; k++) body.push('  ' + stmt(2, 1));
  return `#define K1 (3 + 4)
enum E { E0, E1 = 40, E2 };
struct S { int16_t a; float b; uint8_t c[3]; CE int sum(int k) const { return a + (int)b + c[0] + c[1] * k + c[2]; } };
struct World {
  int g0 = 5, n = 0, k = 0; int arr[7] = {1, -2, 30000, 4}; int o[600] = {0};
  CE void P(int v) { if (k < 600) o[k++] = v; }
  CE int f0(int a, int b) { return a - b * 2; }
  CE uint8_t f1(uint8_t a, int8_t b) { n++; return a + b + n; }
  CE long f2(uint16_t a, unsigned b) { if (a > b) return a; return b >> 1; }
  CE void run() {
${body.map(b => '  ' + b).join('\n')}
  }
};
`;
}
// The second kind of program: templates, operators, lists, texts, lambdas, inheritance   (node cpp-compare.js 60 4 new)
function modern() {
  let id = 0; const n = (a, b) => String(a + rnd(b - a + 1)), nums = k => Array.from({ length: k }, () => n(-50, 50)).join(', '), name = p => p + id++, T = () => pick(['int', 'int16_t', 'uint8_t', 'float']), num = t => t === 'float' ? n(0, 40) + '.5f' : n(0, 99);
  const parts = [
    () => { const v = name('v'), k = 3 + rnd(6); return `std::vector<int> ${v} = {${nums(k)}}; ${v}.push_back(${n(0, 99)}); ${rnd(2) ? `std::sort(${v}.begin(), ${v}.end());` : `std::sort(${v}.begin(), ${v}.end(), [](int a, int b) { return a > b; });`} for (int x : ${v}) P(x); ${v}.erase(${v}.begin() + ${rnd(k)}); ${v}.insert(${v}.begin() + 1, ${n(1, 9)}); for (auto &x : ${v}) x *= ${n(2, 5)}; auto w = ${v}; w[0] = 7; P(${v}[0]); P(w[0]); P((int)${v}.size()); P(${v}.back()); P(std::count_if(${v}.begin(), ${v}.end(), [](int x) { return x > ${n(-5, 60)}; })); P(*std::max_element(${v}.begin(), ${v}.end()));`; },
    () => { const a = name('a'), k = 2 + rnd(5); return `std::array<int16_t, ${k}> ${a} = {${nums(k)}}; std::reverse(${a}.begin(), ${a}.end()); int s = 0; for (auto x : ${a}) { s = s * 3 + x; P(s); } P((int)${a}.size()); P((int)sizeof(${a})); auto q = std::find(${a}.begin(), ${a}.end(), ${a}[${rnd(k)}]); P((int)(q - ${a}.begin()));`; },
    () => { const t = T(), b = name('b'); return `Box<${t}> ${b}(${num(t)}); ${b}.set(${b}.get() + ${n(1, 90)}); P((int)(${b}.get() * 10)); P((int)sizeof(${b})); Box<${t}> c = ${b}; c.set(${num(t)}); P((int)${b}.get()); P((int)big(${b}.get(), c.get()));`; },
    () => { const a = name('p'), b = name('p'); return `V2 ${a}(${n(-9, 9)}, ${n(-9, 9)}), ${b}(${n(-9, 9)}, 4); V2 c = ${a} + ${b} * ${n(2, 6)}; c += ${a}; P(c.x); P(c.y); P(${a} == ${b}); P(${a} != ${b}); P((-c).x); P(c[1]); c[0] = 5; P(c.x); P(${a} < ${b}); ++c; P(c.x); P((c++).x); P(c.x); P(c(3)); P(${n(1, 9)} * c.x); P((int)(c ? 1 : 0));`; },
    () => { const s = name('s'), w = pick(['toto', 'robot ready', 'a-b-c', 'esp32']); return `std::string ${s} = "${w}"; ${s} += '${pick(['x', 'y'])}'; ${s}.append("${pick(['ab', 'hello'])}"); P((int)${s}.size()); P((int)${s}.find("o")); P(${s}[${rnd(4)}]); P((int)${s}.substr(${rnd(3)}, ${n(1, 4)}).size()); P(${s}.substr(1, 3) == "oto"); P(${s} < "p"); P(${s}.back()); std::string u = ${s} + "!"; P((int)u.length()); for (char c : u) P(c);`; },
    () => { const c = name('k'); return `int ${c} = ${n(1, 20)}; auto f = [${c}](int x) { return x * ${c}; }; auto g = [&](int x) { ${c} += x; return ${c} * 0.5f; }; ${c} = ${n(30, 50)}; P(f(3)); P((int)(g(5) * 10)); P(${c}); P(f(3)); auto h = [=]() { return ${c} + 1.25f; }; ${c}++; P((int)(h() * 100));`; },
    () => { const q = pick(['Sq', 'Ci']); return `${q} o(${n(1, 30)}); const Shape *s = &o; P(s->area()); P(s->twice()); P((int)sizeof(Shape) > 0);`; },
    () => { const t = pick(['int', 'int16_t']), k = n(2, 6); return `Ring<${t}, ${k}> r; for (int i = 0; i < ${n(1, 12)}; i++) r.add(i * ${n(1, 7)}); P(r.sum()); P(r.at(0)); P(r.n); P((int)sizeof(r));`; },
    () => `Out::In i; i.a = ${n(1, 9)}; Out o; o.in = i; o.in.a++; P(i.a); P(o.in.a); P(o.sum(${n(1, 9)})); struct L { int a = 3; int b[2] = {1, 2}; } l; l.b[1] += ${n(1, 9)}; L m = l; m.a = 9; P(l.a); P(l.b[1]); P(m.b[1]);`,
    () => `auto p = std::make_pair(${n(1, 9)}, ${n(1, 9)}.5f); std::pair<int, int> q = {${n(1, 9)}, ${n(1, 9)}}; std::swap(q.first, q.second); P(p.first); P((int)(p.second * 10)); P(q.first); P(q.second); P(big<int>(${n(1, 9)}, 5)); P((int)(mix(${n(1, 9)}, 2.5f) * 100)); P(fact<${n(2, 7)}>()); int e[4] = {${nums(4)}}; P(total(e)); P(ns::three(${n(1, 9)}));`,
    () => { const v = name('m'); return `std::vector<std::vector<int>> ${v}(${n(2, 4)}, std::vector<int>(3, ${n(1, 9)})); ${v}[1][2] = ${n(10, 99)}; ${v}.push_back({1, 2}); int s = 0; for (const auto &r : ${v}) for (int x : r) s += x; P(s); P((int)${v}.back().size()); std::vector<V2> ps; ps.push_back(V2(1, 2)); ps.push_back({${n(3, 9)}, 4}); V2 z(0, 0); for (auto &x : ps) z += x; P(z.x); P(z.y); ps.pop_back(); P((int)ps.size()); P(ps.empty());`; },
    () => `Packed k = {${n(1, 9)}, ${n(1, 99)}, 5}; P((int)sizeof(Packed)); P((int)sizeof(Loose)); P(k.b + k.a); Mode m = Mode::B; P((int)m); switch (m) { case Mode::A: P(1); break; case Mode::B: P(2); break; } Opt o; P(o.x + o.y); Opt p2{${n(1, 9)}}; P(p2.x + p2.y); int &r = p2.y; r = 77; P(p2.y); int *ptr = &p2.x; ptr[0] += 2; P(p2.x);`,
  ];
  const body = Array.from({ length: 9 }, () => '{ ' + pick(parts)() + ' }');
  return `template <typename T> class Box { T v; public: CE Box(T a) : v(a) {} CE T get() const { return v; } CE void set(T a); };
template <typename T> CE void Box<T>::set(T a) { v = a; }
template <typename T> CE T big(T a, T b) { return a > b ? a : b; }
template <typename A, typename B> CE auto mix(A a, B b) { return a * b; }
template <int N> CE int fact() { int r = 1; for (int i = 2; i <= N; i++) r *= i; return r; }
template <typename T, int N> CE int total(T (&a)[N]) { int s = 0; for (int i = 0; i < N; i++) s += a[i]; return s; }
template <typename T, int N = 4> struct Ring { T d[N] = {}; int n = 0; CE void add(T x) { d[n % N] = x; n++; } CE T at(int i) const { return d[i]; } CE int sum() const { int s = 0; for (T x : d) s += x; return s; } };
struct V2 { int x, y; CE V2(int a, int b) : x(a), y(b) {} CE V2 operator+(const V2 &o) const { return V2(x + o.x, y + o.y); } CE V2 operator*(int k) const { return V2(x * k, y * k); } CE V2 &operator+=(const V2 &o) { x += o.x; y += o.y; return *this; } CE bool operator==(const V2 &o) const { return x == o.x && y == o.y; } CE bool operator!=(const V2 &o) const { return !(*this == o); } CE V2 operator-() const { return V2(-x, -y); } CE int &operator[](int i) { return i ? y : x; } CE V2 &operator++() { x++; return *this; } CE V2 operator++(int) { V2 t = *this; x += 10; return t; } CE int operator()(int k) const { return x * k + y; } CE explicit operator bool() const { return x != 0; } };
CE bool operator<(const V2 &a, const V2 &b) { return a.x < b.x; }
struct Shape { CE virtual int area() const = 0; CE int twice() const { return area() * 2; } CE virtual ~Shape() {} };
struct Sq : Shape { int a; CE Sq(int x) : a(x) {} CE int area() const override { return a * a; } };
struct Ci final : public Shape { int r; CE Ci(int x) : r(x) {} CE int area() const override { return r * r * 3; } };
struct Out { struct In { int a = 1; int8_t b = 2; }; In in; int k = 5; CE int sum(int z) const { return in.a + in.b + k * z; } };
struct Packed { int16_t a; uint8_t b; uint8_t c; }; struct Loose { uint8_t a; int b; uint8_t c; double d; };
enum class Mode : uint8_t { A = 3, B = 9 }; struct Opt { int x = 4; int y = 6; };
namespace ns { CE int two(int a) { return a * 2; } CE int three(int a) { return two(a) + a; } }
struct World {
  int g0 = 5, n = 0, k = 0; int arr[7] = {1, -2, 30000, 4}; int o[600] = {0};
  CE void P(int v) { if (k < 600) o[k++] = v; }
  CE void run() {
${body.map(b => '    ' + b).join('\n')}
  }
};
`;
}
const NEW = process.argv[4] === 'new', count = +process.argv[2] || 50, dir = process.env.REUSE || fs.mkdtempSync(path.join(os.tmpdir(), 'cppcmp-')), win = process.platform === 'win32', VC = 'C:\\Program Files (x86)\\Microsoft Visual Studio\\18\\BuildTools\\VC\\Auxiliary\\Build\\vcvars32.bat';
const LIB = NEW ? '#include <vector>\n#include <array>\n#include <string>\n#include <algorithm>\n#include <utility>\n' : '', head = LIB + '#include <cstdint>\n#include <stddef.h>\n#define CE constexpr\n', tail = '\nconstexpr World go() { World w; w.run(); return w; }\nextern const World answer; constexpr World answer = go();\n';
const progs = Array.from({ length: count }, NEW ? modern : program); progs.forEach((p, i) => fs.writeFileSync(path.join(dir, `p${i}.cpp`), head + p + tail));
if (process.env.REUSE) { /* compiled before */ } else if (win) { fs.writeFileSync(path.join(dir, 'go.bat'), `@call "${VC}" >nul 2>nul\r\n@cd /d "${dir}"\r\n@cl /nologo /J /std:c++20 /constexpr:steps9000000 /w /FA /c p*.cpp >log.txt 2>&1\r\n`); try { execFileSync('cmd.exe', ['/c', path.join(dir, 'go.bat')], { stdio: 'inherit' }); } catch (e) { /* the log says it */ } }
else progs.forEach((p, i) => { try { execFileSync('g++', ['-m32', '-msse2', '-mfpmath=sse', '-malign-double', /* without these g++ works floats out with 80 bits and lets a double begin at every 4th byte: no ESP32 does that */ '-funsigned-char', '-fwrapv', '-fpermissive', '-w', '-std=c++20', '-S', '-o', `p${i}.asm`, `p${i}.cpp`], { cwd: dir, stdio: 'pipe' }); } catch (e) { fs.appendFileSync(path.join(dir, 'log.txt'), String(e.stderr)); } });
// The finished numbers stand in the assembler listing, as the first bytes of "answer"
function numbers(i) {
  const f = path.join(dir, `p${i}.asm`); if (!fs.existsSync(f)) return null; const b = []; let on = false;
  for (const l of fs.readFileSync(f, 'latin1').split('\n')) {
    let m; if (win) { if (/^\?answer@/.test(l)) on = true; else if (on && !/^\s+(DD|DB|DW|ORG)\b/.test(l)) break; if (!on) continue; m = /\b(DD|DB|DW|ORG)\s+(.*)$/.exec(l.trim()); if (!m) continue; if (m[1] === 'ORG') { for (let k = parseInt(/\+\s*([\da-fA-F]+)/.exec(m[2])[1], 10); k > 0; k--) b.push(0); continue; } const z = { DD: 4, DW: 2, DB: 1 }[m[1]]; for (const x of m[2].split(',')) { const q = x.trim().replace(/\s*;.*/, ''), v = /[hH]$/.test(q) ? parseInt(q, 16) : parseInt(q, 10); for (let k = 0; k < z; k++) b.push(Math.floor((v < 0 ? v + 4294967296 : v) / 2 ** (8 * k)) & 255); } }
    else { if (/^answer:/.test(l)) { on = true; continue; } if (!on) continue; m = /^\s+\.(long|value|byte|zero)\s+(-?\d+)/.exec(l); if (!m) break; if (m[1] === 'zero') { for (let k = 0; k < +m[2]; k++) b.push(0); continue; } const v = +m[2]; for (let k = 0; k < { long: 4, value: 2, byte: 1 }[m[1]]; k++) b.push(Math.floor((v < 0 ? v + 4294967296 : v) / 2 ** (8 * k)) & 255); }
  }
  if (b.length < 640) return null; const w = new DataView(Uint8Array.from(b).buffer), at = k => w.getInt32(k * 4, true), k = at(2); return Array.from({ length: k }, (_, q) => at(10 + q));
}
let bad = 0, lines = 0, skipped = 0; const board = { board: 'esp32', parts: [], pins: {}, wifi: false };
progs.forEach((p, i) => {
  const want = numbers(i); if (!want) { skipped++; return; } let got, s = '';
  try { const b = B.make({ 'p.ino': LIB + '#define CE\n' + p + 'World w;\nvoid setup() { Serial.begin(115200); w.run(); for (int i = 0; i < w.k; i++) Serial.println(w.o[i]); }\nvoid loop() { delay(1000); }\n' }, 'p.ino', board); Object.defineProperty(b, 'serial', { get: () => '', set: v => { s += v; } }); b.run(50); if (b.error) throw Error(b.error.line + ': ' + b.error.msg); got = s.trim().split(/\s+/).map(Number); } catch (e) { got = ['ERROR ' + (e.line || '') + ' ' + e.message]; }
  const n = want.findIndex((w, k) => w !== got[k]); lines += want.length; if (n >= 0 || got.length !== want.length) { bad++; if (bad < 6) { fs.writeFileSync(path.join(os.tmpdir(), `cppbad${bad}.ino`), p); console.log(`program ${i}: number ${n}: real ${want[n]}, here ${got[n] === undefined ? got[0] : got[n]} (kept as cppbad${bad}.ino)`); } }
});
console.log(`${count - skipped} programs, ${lines} numbers compared, ${bad} programs differ${skipped ? ', ' + skipped + ' did not compile there' : ''}`); if (skipped && fs.existsSync(path.join(dir, 'log.txt'))) console.log(fs.readFileSync(path.join(dir, 'log.txt'), 'utf8').split('\n').filter(l => /error|note/.test(l)).slice(0, 6).join('\n'));
if (!process.env.KEEP) fs.rmSync(dir, { recursive: true, force: true }); else console.log(dir); process.exit(bad || skipped > count / (win ? 4 : 10) ? 1 : 0);
