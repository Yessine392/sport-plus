// Planche de contrôle des pictogrammes : node tools/fig_sheet.js [ids...] > sheet.html
const fs = require('fs'), path = require('path');
const { figSvgs } = require('../src/fig2d.js');
const dir = path.join(__dirname, '..', 'exercises');
const want = process.argv.slice(2);
let h = '<body style="margin:0;font:11px sans-serif;display:grid;grid-template-columns:repeat(4,300px);gap:4px">';
for (const f of fs.readdirSync(dir).sort()) {
  if (f[0] === '_') continue;
  const e = JSON.parse(fs.readFileSync(path.join(dir, f)));
  if (!e.fig || (want.length && !want.includes(e.id))) continue;
  for (const [k, s] of figSvgs(e.fig).entries())
    h += `<div style="position:relative;border:1px solid #ccc"><b style="position:absolute;color:red">${e.id} ${k}</b><img style="width:300px;display:block" src="data:image/svg+xml,${encodeURIComponent(s)}"></div>`;
}
process.stdout.write(h + '</body>');
