// node make-libraries.js library_index.json heads.json : writes libraries.txt, the short list of every library of the Arduino library manager.
// library_index.json (only the newest version of each) comes from https://downloads.arduino.cc/libraries/library_index.json ; heads.json: {name: [header files]},
// read from the ZIPs, because many libraries say their headers wrongly or not at all. One line each: name TAB owner TAB version TAB KB TAB headers (* = name.h) TAB not for ESP32? TAB the ZIP, if its address does not follow the rule.
const fs = require('fs'), path = require('path'), { address } = require('./libs.js'), [list, heads] = process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f, 'utf8'))), out = [];
for (const x of list) {
  const own = x.url.replace('https://downloads.arduino.cc/libraries/', '').split('/').slice(0, -1).join('/').replace(/^github\.com\//, ''), h = [...new Set((x.providesIncludes || []).concat(heads[x.name] || []).map(s => s.trim()).filter(s => /^[\w./+ -]{1,80}$/.test(s)))].slice(0, 30), name = x.name.trim(), alone = h.length === 1 && h[0] === name + '.h';
  const l = { name, own, version: x.version }, here = (x.architectures || ['*']).some(a => a === '*' || /esp32/i.test(a)), row = [name, own, x.version, Math.max(1, Math.round(x.size / 1e3)), alone ? '*' : h.join(','), here ? '' : 1, address(l) === x.url ? '' : x.url.split('/').pop()]; if (row.some(v => /[\t\n]/.test(String(v)))) throw Error(name); out.push(row.join('\t').replace(/\t+$/, ''));
}
out.sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : 1); fs.writeFileSync(path.join(__dirname, 'libraries.txt'), out.join('\n') + '\n'); console.log(out.length, 'libraries', fs.statSync(path.join(__dirname, 'libraries.txt')).size, 'bytes');
