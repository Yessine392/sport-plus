const fs = require('fs');
const h = fs.readFileSync(process.argv[2] || 'dist/forge.html', 'utf8');
const parts = h.split('<script>');
const dataJs = parts.find(p => p.trim().startsWith('const EXERCISES')).split('</script>')[0];
const engine = parts[parts.length - 1].split('</script>')[0];
const i = engine.indexOf('const PROGRAMS');
const j = engine.indexOf('/* ─────────── ÉTAT');

const EXERCISES = (0, eval)(dataJs + '; EXERCISES');
const PROGRAMS = (0, eval)(engine.slice(i, j) + '; PROGRAMS');

const ids = new Set(EXERCISES.map(e => e.id));
const used = new Set();
let bad = [], total = 0;
for (const [mode, list] of Object.entries(PROGRAMS)) {
  for (const p of list) {
    for (const v of p.variants) {
      if (v.e.length < 6) bad.push(`COURT ${p.id}/${v.n} = ${v.e.length} exos`);
      for (const id of v.e) {
        total++; used.add(id);
        const ex = EXERCISES.find(e => e.id === id);
        if (!ex) { bad.push(`INTROUVABLE ${mode}/${p.id}/${v.n} -> ${id}`); continue; }
        if (!ex.modes.includes(mode)) bad.push(`MAUVAIS MODE ${mode}/${p.id}/${v.n} -> ${id} (modes=${ex.modes})`);
      }
    }
  }
}
const progCount = Object.values(PROGRAMS).flat().length;
const varCount = Object.values(PROGRAMS).flat().reduce((s, p) => s + p.variants.length, 0);
console.log(`Exercices: ${EXERCISES.length} (${EXERCISES.filter(e => e.img.length).length} illustres)`);
console.log(`Programmes: ${progCount} | Variantes: ${varCount} | References: ${total}`);
console.log(`Exercices jamais utilises en programme: ${[...ids].filter(x => !used.has(x)).length}`);
console.log(`PROBLEMES: ${bad.length}`);
bad.forEach(b => console.log('  -', b));
