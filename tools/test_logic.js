/* Teste computeStats (calcul de la serie) sur des historiques connus. */
const DAY = 864e5;
function dayKey(ts){ const d=new Date(ts); return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate(); }
function computeStats(hist){
  const h=hist;
  const days=[...new Set(h.map(x=>dayKey(x.d)))];
  let streak=0;
  const t=new Date(); t.setHours(0,0,0,0);
  let cur=new Date(t);
  if(!days.includes(dayKey(cur))) cur.setDate(cur.getDate()-1);
  while(days.includes(dayKey(cur))){ streak++; cur.setDate(cur.getDate()-1); }
  const sorted=[...days].map(k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m,d).getTime();}).sort((a,b)=>a-b);
  let best=0,run=0,prev=null;
  sorted.forEach(ts=>{ if(prev!==null && ts-prev<=DAY*1.5) run++; else run=1; prev=ts; best=Math.max(best,run); });
  const week=h.filter(x=>x.d>=new Date().setHours(0,0,0,0)-6*DAY);
  return {total:h.length, mins:h.reduce((s,x)=>s+x.m,0), streak, best, week:week.length, weekMins:week.reduce((s,x)=>s+x.m,0)};
}
const now = Date.now();
const mk = (daysAgo, m=20) => ({d: new Date(new Date().setHours(12,0,0,0) - daysAgo*DAY).getTime(), m});

const cases = [
  ['vide',                       [],                               {streak:0,best:0,week:0}],
  ['aujourd hui seulement',      [mk(0)],                          {streak:1,best:1,week:1}],
  ['hier seulement',             [mk(1)],                          {streak:1,best:1,week:1}],
  ['3 jours d affilee',          [mk(0),mk(1),mk(2)],              {streak:3,best:3,week:3}],
  ['serie cassee il y a 3j',     [mk(3),mk(4),mk(5)],              {streak:0,best:3,week:3}],
  ['2 seances le meme jour',     [mk(0,15),mk(0,25)],              {streak:1,best:1,week:2}],
  ['trou au milieu',             [mk(0),mk(1),mk(3),mk(4)],        {streak:2,best:2,week:4}],
  ['hors fenetre 7j',            [mk(0),mk(9)],                    {streak:1,best:1,week:1}],
];
let fails=0;
for(const [name, hist, exp] of cases){
  const r = computeStats(hist);
  const ok = Object.entries(exp).every(([k,v]) => r[k]===v);
  if(!ok) fails++;
  console.log(`${ok?'OK  ':'ECHEC'} ${name.padEnd(26)} streak=${r.streak} best=${r.best} week=${r.week}${ok?'':'  attendu '+JSON.stringify(exp)}`);
}
// minutes cumulees
const r = computeStats([mk(0,20),mk(1,35)]);
console.log((r.mins===55?'OK   ':'ECHEC')+' minutes cumulees            = '+r.mins);
if(r.mins!==55) fails++;
console.log(fails ? `\n${fails} test(s) en echec` : '\nTous les tests passent');
process.exit(fails?1:0);
