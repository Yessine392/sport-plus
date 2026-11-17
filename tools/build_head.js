// Fabrique src/head3d.js : la tête (peau, yeux, cils) du modèle MakeHuman, CC0.
//   node tools/build_head.js <dossier>
// Le dossier contient base.obj et les fichiers .target listés dans SHAPE, pris dans
// https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data (3dobjs/ et targets/).
const fs = require('fs'), path = require('path');
const dir = process.argv[2];

// forme du visage : fichier de forme → dosage
const SHAPE = { 'caucasian-male-young': 1, 'head-square': 0.45, 'chin-bones-incr': 0.6, 'chin-width-incr': 0.45, 'chin-prominent-incr': 0.35 };
const TOP = 1.722, HEIGHT = 0.244, BACK = -0.102;        // où poser la tête sur le mannequin (mètres) : sommet, menton→sommet, arrière du crâne

const V = [], G = {}; let g = '';
for (const l of fs.readFileSync(path.join(dir, 'base.obj'), 'utf8').split('\n')) {
  if (l.startsWith('v ')) V.push(l.split(/\s+/).slice(1, 4).map(Number));
  else if (l.startsWith('g ')) g = l.slice(2).trim();
  else if (l.startsWith('f ')) (G[g] = G[g] || []).push(l.split(/\s+/).slice(1).map(t => parseInt(t) - 1));
}
for (const [name, w] of Object.entries(SHAPE))
  for (const l of fs.readFileSync(path.join(dir, name + '.target'), 'utf8').split('\n')) {
    if (!l.trim() || l[0] === '#') continue;
    const [i, x, y, z] = l.trim().split(/\s+/).map(Number);
    V[i][0] += x * w; V[i][1] += y * w; V[i][2] += z * w;
  }

// menton, puis coupe : on garde ce qui est au-dessus, plus haut sur la nuque, sans les épaules (décimètres)
const all = [...new Set(G.body.flat())];
const zf = Math.max(...all.filter(i => V[i][1] > 6).map(i => V[i][2]));
const chin = Math.min(...all.filter(i => V[i][1] > 5.5 && V[i][2] > zf - 0.45 && Math.abs(V[i][0]) < 0.2).map(i => V[i][1]));
const CUT = (v) => Math.abs(v[0]) > 0.62 && v[1] < chin + 0.1 ? 99 : Math.max(chin - 0.25, chin - 0.05 - 0.45 * v[2]);

// placement : même échelle sur les trois axes, calée sur le menton, le sommet et l'arrière du crâne
const head = all.filter(i => V[i][1] > CUT(V[i]));
const top = Math.max(...head.map(i => V[i][1]));
const S = HEIGHT / (top - chin);
const back = Math.min(...head.filter(i => V[i][1] > chin + 1).map(i => V[i][2]));
const T = [0, TOP - top * S, BACK - back * S];
const m = (v) => v.map((x, k) => x * S + T[k]);

function part(groups, cut) {
  const map = new Map(), pos = [], idx = [];
  const id = (i) => { if (!map.has(i)) { map.set(i, pos.length / 3); pos.push(...m(V[i]).map(x => Math.round(x * 1e4))); } return map.get(i); };
  for (const n of groups) for (const f of G[n]) {
    if (cut && f.some(i => V[i][1] < CUT(V[i]))) continue;
    for (let k = 1; k < f.length - 1; k++) idx.push(id(f[0]), id(f[k]), id(f[k + 1]));   // quadrilatères → triangles
  }
  const b64 = (a) => Buffer.from(a.buffer).toString('base64');
  console.log(groups[0], pos.length / 3, 'sommets', idx.length / 3, 'triangles');
  return { p: b64(Int16Array.from(pos)), i: b64(Uint16Array.from(idx)) };
}
// repères du visage, pour peindre iris, sourcils, lèvres et implantation des cheveux
const eyeIds = [...new Set(G['helper-l-eye'].flat())].map(i => m(V[i]));
const mid = (k) => (Math.min(...eyeIds.map(v => v[k])) + Math.max(...eyeIds.map(v => v[k]))) / 2;
const eye = [mid(0), mid(1), mid(2), (Math.max(...eyeIds.map(v => v[1])) - Math.min(...eyeIds.map(v => v[1]))) / 2];
const lipBand = head.map(i => m(V[i])).filter(v => Math.abs(v[0]) < 0.004 && v[1] < eye[1] - 0.060 && v[1] > eye[1] - 0.095);
const lip = lipBand.reduce((a, v) => v[2] > a[2] ? v : a);            // point le plus avancé sous le nez, sur l'axe : les lèvres
const r5 = (a) => a.map(x => +x.toFixed(5));
console.log('échelle', S.toFixed(4), 'œil', r5(eye), 'lèvres', r5(lip));

const lashes = Object.keys(G).filter(n => /^helper-[lr]-eyelashes/.test(n));
const out = { unit: 1e-4, eye: r5(eye), lip: r5(lip), skin: part(['body'], true), eyes: part(['helper-l-eye', 'helper-r-eye'], false), lashes: part(lashes, false) };
fs.writeFileSync(path.join(__dirname, '..', 'src', 'head3d.js'),
  '/* Tête du mannequin : MakeHuman, CC0. Fichier généré par tools/build_head.js, ne pas éditer. */\nwindow.HEAD3D = ' + JSON.stringify(out) + ';\n');
