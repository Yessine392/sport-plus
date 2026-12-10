// Assemble l'application dans dist/ :  node build.js
//   dist/forge.html           page autonome (à ouvrir via un serveur local)
//   dist/index.html           la même, servie à la racine du site (Vercel) et installable (PWA)
//   dist/forge-artifact.html  même page sans <html>/<head>/<body>, pour un artifact claude.ai
const fs = require('fs'), path = require('path');
process.chdir(__dirname);
const read = (f) => fs.readFileSync(f, 'utf8');

// exercices : un JSON par fichier ; _ordre.json fixe l'ordre, les nouveaux fichiers vont à la fin
const files = fs.readdirSync('exercises').filter(f => f.endsWith('.json') && f[0] !== '_');
const byId = {}, figs = {};                       // figs : pictogrammes SVG dessinés à partir du bloc "fig"
const { figSvgs } = require('./src/fig2d.js');
for (const f of files) {
  const e = JSON.parse(read('exercises/' + f));
  if (e.id !== f.slice(0, -5)) throw new Error(`exercises/${f} : "id" doit valoir le nom du fichier`);
  if (process.env.FORGE_NO_GV) delete e.gv;        // FORGE_NO_GV=1 : site publié sans les animations Gym visual
  if (e.fig) { figs[e.id] = figSvgs(e.fig); if (!e.img.length) e.img = figs[e.id].map((_, k) => `fig/${e.id}/${k}.svg`); delete e.fig; }
  byId[e.id] = e;
}
const order = JSON.parse(read('exercises/_ordre.json')).filter(id => byId[id]);
const ids = [...order, ...Object.keys(byId).filter(id => !order.includes(id)).sort()];
const data = 'const EXERCISES = ' + JSON.stringify(ids.map(id => byId[id])) + ';';
// le coach (src/coach.js) entre dans le même script que le moteur, juste avant son démarrage
// src/pwa.js (installation, rappels, hors ligne) suit le coach
const du = d => fs.statSync(d).isDirectory() ? fs.readdirSync(d).reduce((a, f) => a + du(path.join(d, f)), 0) : fs.statSync(d).size;
const offMB = Math.round((du('assets/img') + (process.env.FORGE_NO_GV ? 0 : du('assets/gv')) + du('assets/three') + du('assets/body.wasm')) / 1048576);
const engineJs = () => { const js = read('src/shell_js.html'), at = js.indexOf('/* ─────────── INIT');
  return js.slice(0, at) + read('src/coach.js') + '\n' + read('src/pwa.js').replace('__OFFMB__', offMB) + '\n' + js.slice(at); };
// site : le moteur 3D (tête comprise) est un fichier à part, chargé à la première vue 3D ; artifact : tout dans la page
const b3dJs = '(function(){var m=window.Body3D&&window.Body3D.MOVES;\n' + read('src/head3d.js') + '\n' + read('src/body3d.js') + '\nif(m)Object.assign(Body3D.MOVES,m);})();\n';
const b3dFile = 'b3d.' + require('crypto').createHash('sha1').update(b3dJs).digest('hex').slice(0, 8) + '.js';
const page = (d, web) => [read('src/shell_head.html'), read('src/ui.html'), read('src/shell_body.html'),
  '<script>', web ? `window.Body3D={MOVES:{}};window.__b3dSrc=${JSON.stringify(b3dFile)};` : read('src/head3d.js') + '\n' + read('src/body3d.js'), '</script>',
  '<script>', d, '</script>', '<script>', read('src/progress.js'), '</script>', engineJs()].join('\n');
const body = page(data, true);

// artifact : pas de fichier à côté, les pictogrammes sont intégrés à la page
const uri = s => 'data:image/svg+xml,' + encodeURIComponent(s);
const dataArt = 'const EXERCISES = ' + JSON.stringify(ids.map(id => figs[id] && byId[id].img[0].startsWith('fig/') ? { ...byId[id], img: figs[id].map(uri) } : byId[id])) + ';';
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/forge-artifact.html', page(dataArt));
const i = body.indexOf('</style>') + '</style>'.length;
fs.writeFileSync('dist/forge.html',
  '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="UTF-8">\n' +
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="theme-color" content="#08090B" id="themecolor">\n' +
  '<meta name="description" content="FORGE : séances guidées, bibliothèque d\'exercices et suivi de progression, sans compte ni matériel imposé.">\n' +
  '<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" type="image/png" href="icon-192.png">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n' +
  '<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<meta name="apple-mobile-web-app-title" content="FORGE">\n' +
  '<script>window.__threeBase = "three/";</script>\n' +          // three.js servi localement : la 3D marche hors ligne
  '<script>if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));</script>\n' +
  body.slice(0, i) + '\n</head>\n<body>' + body.slice(i) + '\n</body>\n</html>\n');
fs.copyFileSync('dist/forge.html', 'dist/index.html');

for (const d of ['img', 'gv', 'three']) {
  fs.rmSync('dist/' + d, { recursive: true, force: true });
  if (d === 'gv' && process.env.FORGE_NO_GV) continue;
  fs.cpSync('assets/' + d, 'dist/' + d, { recursive: true });
}
fs.copyFileSync('assets/body.wasm', 'dist/body.wasm');
for (const f of fs.readdirSync('dist')) if (/^b3d\..*\.js$/.test(f)) fs.rmSync('dist/' + f);
fs.writeFileSync('dist/' + b3dFile, b3dJs);
fs.rmSync('dist/fig', { recursive: true, force: true });
for (const [id, list] of Object.entries(figs)) {
  fs.mkdirSync('dist/fig/' + id, { recursive: true });
  list.forEach((s, k) => fs.writeFileSync(`dist/fig/${id}/${k}.svg`, s));
}

// PWA : icônes, manifeste, service worker (la version change à chaque build, ce qui renouvelle le cache de la page)
for (const f of fs.readdirSync('assets/pwa')) fs.copyFileSync('assets/pwa/' + f, 'dist/' + f);
fs.writeFileSync('dist/manifest.webmanifest', JSON.stringify({
  name: 'FORGE — Sport +', short_name: 'FORGE', description: "Séances guidées, bibliothèque d'exercices et suivi de progression.",
  id: './', lang: 'fr', dir: 'ltr', start_url: './', scope: './', display: 'standalone', display_override: ['standalone', 'minimal-ui'],
  orientation: 'portrait', background_color: '#08090B', theme_color: '#08090B', categories: ['health', 'fitness', 'sports'],
  shortcuts: [
    { name: 'Explorer les exercices', short_name: 'Exercices', url: './?go=lib', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
    { name: 'Mes progrès', short_name: 'Stats', url: './?go=stats', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
    { name: 'Régler mes rappels', short_name: 'Rappels', url: './?go=rem', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
  ],
  screenshots: fs.readdirSync('assets/pwa').filter(f => f.startsWith('screen-')).sort().map(f => {
    const wide = f.includes('wide');
    return { src: f, sizes: wide ? '1280x800' : '780x1688', type: 'image/' + f.split('.').pop().replace('jpg', 'jpeg'), form_factor: wide ? 'wide' : 'narrow', label: 'FORGE' };
  }),
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 1));
const ver = require('crypto').createHash('sha1').update(body).digest('hex').slice(0, 10);
fs.writeFileSync('dist/sw.js', read('src/sw.js').replace('__BUILD__', ver).replace('__B3D__', b3dFile));

// contrôles : syntaxe du moteur de l'app, cohérence des programmes
const { execFileSync } = require('child_process');
const engine = body.split('<script>').pop().split('</script>')[0];
fs.writeFileSync('dist/.check.js', 'const EXERCISES=[];' + read('src/progress.js') + engine);
execFileSync(process.execPath, ['--check', 'dist/.check.js'], { stdio: 'inherit' });
fs.rmSync('dist/.check.js');
console.log(`${ids.length} exercices, ${ids.filter(id => byId[id].move3d).length} en 3D — syntaxe OK`);
execFileSync(process.execPath, [path.join('tools', 'verify.js'), 'dist/forge.html'], { stdio: 'inherit' });
