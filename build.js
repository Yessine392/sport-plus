// Assemble l'application dans dist/ :  node build.js
//   dist/forge.html           page autonome (à ouvrir via un serveur local)
//   dist/forge-artifact.html  même page sans <html>/<head>/<body>, pour un artifact claude.ai
const fs = require('fs'), path = require('path');
process.chdir(__dirname);
const read = (f) => fs.readFileSync(f, 'utf8');

// exercices : un JSON par fichier ; _ordre.json fixe l'ordre, les nouveaux fichiers vont à la fin
const files = fs.readdirSync('exercises').filter(f => f.endsWith('.json') && f[0] !== '_');
const byId = {};
for (const f of files) {
  const e = JSON.parse(read('exercises/' + f));
  if (e.id !== f.slice(0, -5)) throw new Error(`exercises/${f} : "id" doit valoir le nom du fichier`);
  byId[e.id] = e;
}
const order = JSON.parse(read('exercises/_ordre.json')).filter(id => byId[id]);
const ids = [...order, ...Object.keys(byId).filter(id => !order.includes(id)).sort()];
const data = 'const EXERCISES = ' + JSON.stringify(ids.map(id => byId[id])) + ';';

const body = [read('src/shell_head.html'), read('src/shell_body.html'),
  '<script>', read('src/head3d.js'), read('src/body3d.js'), '</script>', '<script>', data, '</script>', read('src/shell_js.html')].join('\n');

fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/forge-artifact.html', body);
const i = body.indexOf('</style>') + '</style>'.length;
fs.writeFileSync('dist/forge.html',
  '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="UTF-8">\n' +
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="theme-color" content="#08090B">\n' +
  '<script>window.__threeBase = "three/";</script>\n' +          // three.js servi localement : la 3D marche hors ligne
  body.slice(0, i) + '\n</head>\n<body>' + body.slice(i) + '\n</body>\n</html>\n');

for (const d of ['img', 'gv', 'three']) {
  fs.rmSync('dist/' + d, { recursive: true, force: true });
  fs.cpSync('assets/' + d, 'dist/' + d, { recursive: true });
}
fs.copyFileSync('assets/body.wasm', 'dist/body.wasm');

// contrôles : syntaxe du moteur de l'app, cohérence des programmes
const { execFileSync } = require('child_process');
const engine = body.split('<script>').pop().split('</script>')[0];
fs.writeFileSync('dist/.check.js', 'const EXERCISES=[];' + engine);
execFileSync(process.execPath, ['--check', 'dist/.check.js'], { stdio: 'inherit' });
fs.rmSync('dist/.check.js');
console.log(`${ids.length} exercices, ${ids.filter(id => byId[id].move3d).length} en 3D — syntaxe OK`);
execFileSync(process.execPath, [path.join('tools', 'verify.js'), 'dist/forge.html'], { stdio: 'inherit' });
