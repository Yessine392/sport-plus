// Compte et copie en ligne des données FORGE, sur Neon (Postgres). Variable d'environnement : DATABASE_URL.
// GET : lire ses données · PUT {data} : les enregistrer · POST {action} : signup, login, logout, delete.
const crypto = require('crypto');
const { Pool } = require('pg');
let pool, ready;
const db = () => pool || (pool = new Pool({ connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL, max: 2 }));
const q = (sql, p) => db().query(sql, p);
const setup = () => ready || (ready = q(`
  create table if not exists forge_users (id bigserial primary key, email text unique not null, pw text not null,
    fails int not null default 0, lock_until timestamptz, created_at timestamptz not null default now());
  create table if not exists forge_sessions (token text primary key, user_id bigint not null references forge_users(id) on delete cascade,
    created_at timestamptz not null default now());
  create table if not exists forge_data (user_id bigint primary key references forge_users(id) on delete cascade,
    data jsonb not null, updated_at timestamptz not null default now());`).catch(e => { ready = null; throw e; }));

const hash = (pw, salt) => new Promise((ok, ko) => crypto.scrypt(pw, salt, 32, (e, k) => e ? ko(e) : ok(k.toString('hex'))));
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
async function newSession(uid){
  const t = crypto.randomBytes(32).toString('base64url');
  await q('insert into forge_sessions (token, user_id) values ($1, $2)', [sha(t), uid]);
  return t;
}
async function who(req){
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || ''); if(!m) return null;
  const r = await q('select u.id, u.email from forge_sessions s join forge_users u on u.id = s.user_id where s.token = $1', [sha(m[1])]);
  return r.rows[0] ? { ...r.rows[0], tok: sha(m[1]) } : null;
}
async function body(req){
  if(req.body && typeof req.body === 'object') return req.body;
  if(typeof req.body === 'string') return JSON.parse(req.body || '{}');
  let s = ''; for await (const c of req) s += c; return s ? JSON.parse(s) : {};
}
const send = (res, code, o) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(o)); };

module.exports = async (req, res) => {
  try{
    await setup();
    if(req.method === 'GET'){
      const u = await who(req); if(!u) return send(res, 401, { error: 'session' });
      const r = await q('select data, updated_at from forge_data where user_id = $1', [u.id]);
      return send(res, 200, { email: u.email, data: r.rows[0] ? r.rows[0].data : null });
    }
    const b = await body(req);
    if(req.method === 'PUT'){
      const u = await who(req); if(!u) return send(res, 401, { error: 'session' });
      if(!b.data || typeof b.data !== 'object' || !Array.isArray(b.data.hist)) return send(res, 400, { error: 'format' });
      await q(`insert into forge_data (user_id, data, updated_at) values ($1, $2, now())
        on conflict (user_id) do update set data = excluded.data, updated_at = now()`, [u.id, b.data]);
      return send(res, 200, { ok: true });
    }
    if(req.method !== 'POST') return send(res, 405, { error: 'méthode' });
    if(b.action === 'signup' || b.action === 'login'){
      const email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return send(res, 400, { error: 'email' });
      if(pw.length < 8 || pw.length > 200) return send(res, 400, { error: 'password' });
      if(b.action === 'signup'){
        const salt = crypto.randomBytes(16).toString('hex');
        const r = await q('insert into forge_users (email, pw) values ($1, $2) on conflict (email) do nothing returning id', [email, salt + ':' + await hash(pw, salt)]);
        if(!r.rows[0]) return send(res, 409, { error: 'exists' });
        return send(res, 200, { token: await newSession(r.rows[0].id), email });
      }
      const r = await q('select id, pw, fails, lock_until from forge_users where email = $1', [email]), u = r.rows[0];
      if(u && u.lock_until && new Date(u.lock_until) > new Date()) return send(res, 429, { error: 'locked' });
      const [salt, h] = u ? u.pw.split(':') : ['x', ''];
      const good = u && crypto.timingSafeEqual(Buffer.from(await hash(pw, salt), 'hex'), Buffer.from(h, 'hex'));
      if(!good){
        if(u) await q(`update forge_users set fails = fails + 1, lock_until = case when fails + 1 >= 5 then now() + interval '15 minutes' end where id = $1`, [u.id]);
        return send(res, 401, { error: 'bad' });
      }
      await q('update forge_users set fails = 0, lock_until = null where id = $1', [u.id]);
      return send(res, 200, { token: await newSession(u.id), email });
    }
    const u = await who(req); if(!u) return send(res, 401, { error: 'session' });
    if(b.action === 'logout'){ await q('delete from forge_sessions where token = $1', [u.tok]); return send(res, 200, { ok: true }); }
    if(b.action === 'delete'){ await q('delete from forge_users where id = $1', [u.id]); return send(res, 200, { ok: true }); }
    return send(res, 400, { error: 'action' });
  }catch(e){
    console.error(e);
    return send(res, 500, { error: 'serveur' });
  }
};
