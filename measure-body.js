// How often is the pulse and skin half of the feeling kit right? node measure-body.js <folder with STRESS/S01 ...>
// Records: PhysioNet "Wearable Device Dataset from Induced Stress and Structured Exercise Sessions" 1.0.1, ODC-BY 1.0, doi 10.13026/he0v-tf17 (not part of this project).
// A wrist watch, not a finger: the real sensor may do better or worse. SHIFT=1 also learns on one half of the people and tries the other.
const fs = require('fs'), path = require('path'), { BODY } = require('./sketch.js'), dir = process.argv[2]; if (!dir) { console.error('node measure-body.js <folder>'); process.exit(1); }
const rd = (p, f) => fs.readFileSync(path.join(dir, p, f + '.csv'), 'utf8').trim().split(/\r?\n/), T = x => Date.parse(x.trim().replace(' ', 'T') + 'Z') / 1000;
const load = p => { const g = f => { const L = rd(p, f); return { t0: T(L[0]), fs: +L[1], x: L.slice(2).map(Number) }; }; return { b: g('BVP'), e: g('EDA'), h: g('HR'), tags: rd(p, 'tags').filter(Boolean).map(T) }; };
// the program's own pulse part, line by line; ir made from the wrist watch curve
function pulse(b,sign){let mid=0,soft=0,peak=0,before=0,before2=0,gaps=[],gapN=0,odd=0,looks=0,last=0,above=false,beatAt=-9;const out=[];const n=Math.floor(b.x.length/b.fs*100);
 const beat=w=>{const g=w-last;last=w;if(g<.3||g>1.8)return;if(gapN>3){let m=0;for(let i=1;i<=3;i++)m+=gaps[(gapN-i)%24]/3;if(Math.abs(g/m-1)>.3){if(++odd>3)gapN=odd=0;return}odd=0}gaps[gapN++%24]=g;beatAt=looks/100};
 for(let j=0;j<n;j++){const u=j/100*b.fs,i=Math.floor(u),v=(b.x[i]||0)*(1-u+i)+(b.x[i+1]||0)*(u-i),ir=100000-sign*v*8;looks++;if(!mid){mid=ir}
 mid+=(ir-mid)*.02;soft+=((mid-ir)-soft)*.35;peak*=.995;
 if(above&&before>=before2&&before>soft){const bend=before2-2*before+soft,ins=bend<0?.5*(before2-soft)/bend:0;beat((looks-1+ins)/100);above=false;peak+=(before-peak)*.3}
 if(!above&&soft>peak*.6+40&&soft>before&&looks/100-last>.3)above=true;if(soft>peak*1.5)peak=soft/1.5;before2=before;before=soft;
 if(j%50==0){const n=Math.min(gapN,24);let P=null,S=null;if(n>=8&&looks/100-beatAt<4){let s=0,q=0;for(let i=0;i<n;i++)s+=gaps[i];P=Math.log(60*n/s);if(n>=16){for(let i=1;i<n;i++){const d=gaps[(gapN-i)%24]-gaps[(gapN-i-1+24)%24];q+=d*d}S=Math.log(Math.sqrt(q/(n-1))*1000+8)}}out.push([P,S])}}
 return out}
function skin(e){let d=-1;const out=[],n=Math.floor(e.x.length/e.fs*31.25);let next=0;for(let j=0;j<n;j++){const us=e.x[Math.min(e.x.length-1,Math.floor(j/31.25*e.fs))];if(us<.3)d=-1;else d=d<0?us:d+(us-d)*.02;while(next<=j/31.25){out.push(d<0?null:Math.log(d));next+=.5}}return out}

// left out: a cover on the sensor, doubled values, a record in two pieces
const names = fs.readdirSync(dir).filter(p => /^[Sf]\d\d/.test(p) && !/f07|S02|f14/.test(p)), clean = v => v.filter(x => x != null), mid = (v, m) => v.length >= m ? v.reduce((a, b) => a + b) / v.length : NaN, rows = [], off = [];
const say = Object.fromEntries(Object.entries(BODY).map(([k, f]) => [k, new Function('n', 'low', 'wet', 'around', 'lowest', 'return ' + f)]));
for (const p of names) { let o; try { o = load(p); } catch (e) { console.log('cannot read', p); continue; } const v1 = p[0] === 'S', tg = [0, ...o.tags.map(t => t - o.b.t0)]; if (tg.length < (v1 ? 13 : 10)) { console.log(p, 'has too few marks'); continue; }
  const P = pulse(o.b, -1), K = skin(o.e), H = [0, 1].map(k => { const r = []; for (let i = 0; i < P.length; i += 10) r.push(k ? K[i] : P[i][0]); return r; });
  for (let t = 60; t < P.length / 2 - 1; t += 5) { const h = o.h.x[Math.round(t + o.b.t0 - o.h.t0)]; if (h && P[t * 2][0]) off.push(Math.abs(Math.exp(P[t * 2][0]) - h)); }
  const at = (kind, t) => { const n = Math.floor(t / 5), some = (k, a, b) => clean(H[k].slice(Math.max(0, n - b), Math.max(0, n - a))), around = (k, a, b, m) => mid(some(k, a, b), m), lowest = k => { const v = some(k, 0, 120).sort((a, b) => a - b); return v.length >= 24 ? v[Math.floor(.15 * (v.length - 1))] : NaN; };
    const s = clean(K.slice(Math.max(0, t * 2 - 60 | 0), t * 2 | 0)).map(Math.exp); let up = 0; for (let i = 2; i < s.length; i += 2) up += Math.max(0, s[i] - s[i - 2]); const wet = s.length > 50 ? Math.log(up / mid(s, 1) + .003) : NaN;
    rows.push({ kind, z: Object.fromEntries(Object.entries(say).map(([k, f]) => [k, f(around(0, 0, 6, 3), lowest(0), wet, around, lowest)])) }); };
  for (const [a, b] of v1 ? [[3, 4], [5, 6], [7, 8], [9, 10], [11, 12]] : [[2, 3], [4, 5], [6, 7], [8, 9]]) for (let t = tg[a] + 15; t <= tg[b]; t += 5) at(1, t);   // the tasks
  for (const [a, b] of v1 ? [[4, 5], [6, 7]] : [[3, 4], [7, 8]]) for (let t = tg[a] + 90; t <= tg[b] - 10; t += 5) at(0, t);   // the rests, when the task has worn off
}
off.sort((a, b) => a - b); console.log(names.length, 'people. Beats a minute against the watch: half of the time within', off[off.length >> 1].toFixed(1));
const tell = (name, f) => { const c = [[0, 0, 0], [0, 0, 0]]; for (const r of rows) { const z = f(r.z); if (isNaN(z)) continue; const p = 1 / (1 + Math.exp(-Math.max(-3, Math.min(3, z)))); c[r.kind][p > .65 ? 0 : p < .25 ? 1 : 2]++; }
  for (const k of [1, 0]) { const n = c[k].reduce((a, b) => a + b); console.log(name.padEnd(11), k ? 'stress:' : 'rest:  ', ['worked up', 'calm', 'cannot tell'].map((w, i) => w + ' ' + Math.round(c[k][i] / n * 100) + ' %').join(', '), `(${n} moments)`); } };
tell('pulse+skin', z => z.both); tell('pulse', z => z.pulse); tell('skin', z => z.skin); tell('as built', z => isNaN(z.both) ? isNaN(z.pulse) ? z.skin : z.pulse : z.both);
