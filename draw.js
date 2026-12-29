// Draws the robot: parts, board and every signal wire. Nothing from the visitor becomes markup, only text.
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg', COL = ['#ffd23f', '#6cc5ff', '#ff9f5a', '#c9a7ff', '#7fe0a3', '#f4f1e8'];
  const s = (tag, at, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); n.append(...kids); return n; };
  // Cuts a name at a word if that leaves enough of it, else at a letter. The width is measured, not guessed.
  const pen = document.createElement('canvas').getContext('2d');
  function short(t, room) {
    pen.font = '600 13px ' + getComputedStyle(document.body).fontFamily; const fits = x => pen.measureText(x).width <= room; if (fits(t)) return t;
    const L = [...t]; let n = L.length; while (n > 1 && !fits(L.slice(0, n).join('') + '…')) n--;
    const word = L.slice(0, n + 1).join('').replace(/\s+\S*$/, ''); return word.length >= n / 2 && word.length <= n ? word : L.slice(0, n).join('') + '…';
  }
  function draw(d, W, bad, label) {
    const narrow = W < 700, gap = narrow ? 8 : 14, bw = narrow ? Math.floor((W - 8) * 0.44) : 200, line = 22;
    const boxes = [], all = RR.wires(d); let at = 0, c = 0;
    d.parts.forEach((p, i) => { const P = RR.part(p), units = P.chain || !Object.keys(P.pins).length ? 1 : p.n; for (let u = 0; u < units; u++) {
      const w = all.slice(at, at + Object.keys(P.pins).length); at += w.length;
      boxes.push({ name: P.name.replace(/ \(.*\)/, '') || '?', tag: units > 1 ? String(u + 1) : p.n > 1 ? '×' + p.n : '', w, h: 30 + Math.max(w.length, 0) * line + (w.length ? 6 : 0) });
    } });
    // The two sides get about the same height; on a phone everything is on the left.
    const side = [[], []], tall = [0, 0]; for (const b of boxes) { const k = narrow ? 0 : tall[0] <= tall[1] ? 0 : 1; b.y = tall[k]; tall[k] += b.h + gap; side[k].push(b); }
    const pads = side.map(l => { const m = []; for (const b of l) for (const w of b.w) { const v = d.pins[w.key]; if (v != null && !m.includes(v)) m.push(v); } return m; });
    const bh = 64 + Math.max(pads[0].length, pads[1].length, 3) * line, H = Math.max(tall[0] - gap, tall[1] - gap, bh) + 4;
    const bW = narrow ? Math.floor(W * 0.3) : 210, bx = narrow ? W - bW - 2 : (W - bW) / 2, by = Math.max(2, (H - bh) / 2);
    const svg = s('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': label });
    const wires = s('g', { fill: 'none', 'stroke-linecap': 'round' }), top = s('g', {}), marks = s('g', {});
    const padY = (k, v) => by + 58 + pads[k].indexOf(v) * line;
    side.forEach((l, k) => { const x = k ? W - bw - 2 : 2, y0 = Math.max(0, (H - (tall[k] - gap)) / 2);
      for (const b of l) {
        const box = s('svg', { x, y: y0 + b.y + 1, width: bw, height: b.h }), end = b.tag ? bw - 34 : bw - 8;
        box.append(s('rect', { x: .75, y: .75, width: bw - 1.5, height: b.h - 1.5, rx: 5, class: 'pbox' }), s('svg', { x: 0, y: 0, width: end, height: 30 }, s('text', { x: 11, y: 20, class: 'pname' }, short(b.name, end - 12))));
        if (b.tag) box.append(s('text', { x: bw - 10, y: 20, 'text-anchor': 'end', class: 'ptag' }, b.tag));
        b.w.forEach((w, j) => {
          const v = d.pins[w.key], y = 40 + j * line, colour = COL[c++ % COL.length], stop = bad[w.key] === 'stop';
          box.append(s('text', { x: k ? 18 : bw - 18, y: y + 4, 'text-anchor': k ? 'start' : 'end', class: 'prole' }, w.role.toUpperCase()), s('circle', { cx: k ? 7 : bw - 7, cy: y, r: 3.5, fill: v == null ? 'none' : colour, stroke: colour, 'stroke-width': 1.5 }));
          if (v == null) return;
          const via = w.kind === 'i' && (RR.PARTS[w.part] || {}).fiveVoltOut;
          const X1 = k ? x + 7 : x + bw - 7, Y1 = y0 + b.y + 1 + y, X2 = k ? bx + bW - 9 : bx + 9, Y2 = padY(k, v), m = (X1 + X2) / 2;
          const path = 'M' + X1 + ' ' + Y1 + 'C' + m + ' ' + Y1 + ' ' + m + ' ' + Y2 + ' ' + X2 + ' ' + Y2;
          wires.append(s('path', { d: path, stroke: '#0a2a23', 'stroke-width': 6 }), s('path', { d: path, stroke: stop ? '#ff7a6e' : colour, 'stroke-width': stop ? 4 : 2.75, 'stroke-dasharray': stop ? '7 7' : 'none', class: stop ? 'faulty' : 'fine' }));
          if (via) marks.append(s('rect', { x: m - 13, y: (Y1 + Y2) / 2 - 6, width: 26, height: 12, rx: 3, fill: '#e9dcc0', stroke: '#0a2a23', 'stroke-width': 1.5 }), ...['#7a4a1e', '#12181b', '#c5423a'].map((f, q) => s('rect', { x: m - 7 + q * 6, y: (Y1 + Y2) / 2 - 5, width: 2.5, height: 10, fill: f })));
        });
        top.append(box);
      } });
    const B = RR.BOARDS[d.board], board = s('g', {}, s('rect', { x: bx, y: by, width: bW, height: bh, rx: 7, class: 'board' }), s('rect', { x: bx + bW / 2 - 17, y: by - 1, width: 34, height: 13, rx: 2, fill: '#c3ccd0' }));
    board.append(s('svg', { x: bx, y: by + 14, width: bW, height: 30 }, s('text', { x: bW / 2, y: 20, 'text-anchor': 'middle', class: 'bname' }, B.name.replace(/ \(.*\)/, ''))));
    svg.append(board, wires, marks, top);
    pads.forEach((l, k) => l.forEach(v => { const y = padY(k, v), x = k ? bx + bW - 9 : bx + 9; svg.append(s('circle', { cx: x, cy: y, r: 5, fill: '#d9b356', stroke: '#12181b', 'stroke-width': 2 }), s('text', { x: k ? x - 12 : x + 12, y: y + 4.5, 'text-anchor': k ? 'end' : 'start', class: 'gpio' }, (narrow ? '' : 'GPIO ') + v)); }));
    return svg;
  }
  window.RD = { draw };
})();
