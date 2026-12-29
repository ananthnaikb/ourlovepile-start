import { check } from './filter.js';

const STICKERS = new Set('mug mug2 sock sock2 teddy key flower flower2 tape tape2 hoodie hoodie2 ticket ticket2 plant pizza phone brush'.split(' '));
const HOUR = 3600e3, DAY = 24 * HOUR;

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });
class Stop extends Error { constructor(status, message) { super(message); this.status = status; } }
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(24)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

// A random secret, made once and kept in the database.
let salt;
async function getSalt(env) {
  if (salt) return salt;
  await env.DB.prepare("INSERT OR IGNORE INTO settings (k,v) VALUES ('salt',?)").bind(random()).run();
  return salt = (await env.DB.prepare("SELECT v FROM settings WHERE k='salt'").first()).v;
}
// We never store an internet address: only a scrambled version that changes every day.
async function visitor(req, env) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(await getSalt(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const day = new Date().toISOString().slice(0, 10);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(day + (req.headers.get('cf-connecting-ip') || 'local')))).slice(0, 32);
}
// Counts one use of k. True while it is within the limit.
async function within(env, k, limit, ms) {
  const now = Date.now();
  const r = await env.DB.prepare('INSERT INTO hits (k,n,until) VALUES (?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN until<?3 THEN 1 ELSE n+1 END, until=CASE WHEN until<?3 THEN ?2 ELSE until END RETURNING n').bind(k, now + ms, now).first();
  return r.n <= limit;
}

async function mail(env, subject, text) {
  if (!env.RESEND_KEY || !env.OWNER_EMAIL) { console.error('Email is not set up: add RESEND_KEY and OWNER_EMAIL.'); return false; }
  const r = await fetch(env.MAIL_API || 'https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [env.OWNER_EMAIL], subject, text }) });
  if (!r.ok) console.error('Email failed', r.status, (await r.text()).slice(0, 300));
  return r.ok;
}
// Straight away, but at most one every 5 minutes. Anything held back goes in the hourly email.
async function urgent(env, origin, id, why) {
  if (!await within(env, 'mail:urgent', 1, 5 * 60e3)) return;
  if (await mail(env, 'URGENT: Our Love Pile needs you', `${why}\n\nOpen the approval desk:\n${origin}/desk`))
    await env.DB.prepare('UPDATE posts SET told=1 WHERE id=?').bind(id).run();
}

async function isOwner(req, env) {
  const c = /(?:^|;\s*)desk=([0-9a-f]{48})/.exec(req.headers.get('cookie') || '');
  if (!c) return false;
  return !!await env.DB.prepare("SELECT 1 FROM keys WHERE h=? AND kind='session' AND until>?").bind(await sha(c[1]), Date.now()).first();
}
const cookie = (v, age, url) => `desk=${v}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${age}${url.protocol === 'https:' ? '; Secure' : ''}`;

async function api(req, env, ctx) {
  const url = new URL(req.url), path = url.pathname.slice(5), db = env.DB, now = Date.now();

  if (req.method === 'GET') {
    if (path === 'pile') {
      const cols = "SELECT id,sticker,text FROM posts WHERE state='up'", from = Math.random();
      const a = (await db.prepare(cols + ' AND shuffle>=? ORDER BY shuffle LIMIT 40').bind(from).all()).results;
      const b = a.length < 40 ? (await db.prepare(cols + ' AND shuffle<? ORDER BY shuffle LIMIT ?').bind(from, 40 - a.length).all()).results : [];
      return json({ posts: [...a, ...b], turnstile: env.TURNSTILE_SITE || '', contact: env.CONTACT_EMAIL || '' });
    }
    if (path === 'desk') {
      if (!await isOwner(req, env)) throw new Stop(401, 'Please log in.');
      const list = await db.prepare("SELECT id,sticker,text,state,risk,reports,made FROM posts WHERE state IN ('wait','hidden') ORDER BY risk DESC, state='hidden' DESC, made LIMIT 100").all();
      const up = await db.prepare("SELECT id,sticker,text,made FROM posts WHERE state='up' ORDER BY made DESC LIMIT 100").all();
      return json({ waiting: list.results, up: up.results });
    }
    throw new Stop(404, 'Not found.');
  }
  if (req.method !== 'POST') throw new Stop(405, 'Not allowed.');
  if (req.headers.get('origin') !== url.origin) throw new Stop(403, 'Not allowed.');
  const raw = await req.text();
  if (raw.length > 8000) throw new Stop(413, 'That is too long.');
  let body; try { body = JSON.parse(raw || '{}'); } catch { throw new Stop(400, 'Something went wrong. Please try again.'); }
  if (!body || typeof body !== 'object') throw new Stop(400, 'Something went wrong. Please try again.');
  const str = v => typeof v === 'string' ? v : '';

  if (path === 'post') {
    const text = str(body.text).trim(), who = await visitor(req, env);
    if (str(body.website)) return json({ ok: true, token: random() }); // hidden box that only bots fill in
    if (!STICKERS.has(body.sticker)) throw new Stop(400, 'Pick a sticker first.');
    if (!text) throw new Stop(400, 'Write a few words first. Even one line is enough.');
    if (text.length > 400) throw new Stop(400, 'That is a little long. Keep it under 400 characters.');
    if (body.adult !== true) throw new Stop(400, 'Please confirm that you are 18 or over.');
    const { no, risk } = check(text);
    if (no) return json({ error: no, risk }, 422);
    if (env.TURNSTILE_SITE && env.TURNSTILE_SECRET) {
      const r = await (await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: str(body.human) }) })).json();
      if (!r.success) throw new Stop(400, "We couldn't check that you're human. Please try again.");
    }
    if (!await within(env, 'post:' + who, 5, DAY)) return json({ error: "You've left a few things today. Come back tomorrow for more.", risk }, 429);
    const id = crypto.randomUUID(), token = random();
    await db.prepare('INSERT INTO posts (id,sticker,text,risk,shuffle,token,made) VALUES (?,?,?,?,?,?,?)').bind(id, body.sticker, text, risk ? 1 : 0, Math.random(), await sha(token), now).run();
    if (risk) ctx.waitUntil(urgent(env, url.origin, id, 'Someone left a note that sounds like they may be at risk. They were shown crisis lines. Please read it as soon as you can.'));
    return json({ ok: true, token, risk });
  }

  if (path === 'like') {
    if (!await within(env, 'like:' + await visitor(req, env), 300, DAY)) return json({ ok: true });
    await db.prepare(`UPDATE posts SET likes=MAX(0,likes+${body.on === false ? -1 : 1}) WHERE id=? AND state='up'`).bind(str(body.id)).run();
    return json({ ok: true });
  }

  if (path === 'report') {
    const who = await visitor(req, env), id = str(body.id);
    if (!await within(env, 'report:' + who, 5, DAY)) throw new Stop(429, "You've sent a few reports today. We'll look at those first.");
    if (await within(env, `report:${who}:${id}`, 1, DAY)) {
      // One report hides a note. Once you have put it back, it takes three.
      const r = await db.prepare("UPDATE posts SET reports=reports+1, state=CASE WHEN cleared=0 OR reports>=2 THEN 'hidden' ELSE state END, told=0 WHERE id=? AND state='up' RETURNING state").bind(id).first();
      if (r?.state === 'hidden') ctx.waitUntil(urgent(env, url.origin, id, 'A note was reported. It is hidden from the pile until you decide.'));
    }
    return json({ ok: true });
  }

  if (path === 'mine' || path === 'mine/delete') {
    if (!await within(env, 'mine:' + await visitor(req, env), 60, HOUR)) throw new Stop(429, 'Too many tries. Please wait an hour.');
    const h = await sha(str(body.token));
    if (path === 'mine/delete') { await db.prepare('DELETE FROM posts WHERE token=?').bind(h).run(); return json({ ok: true }); }
    const p = await db.prepare('SELECT sticker,text,state,likes FROM posts WHERE token=?').bind(h).first();
    if (!p) throw new Stop(404, 'There is nothing here any more. It was taken back or removed.');
    return json(p);
  }

  if (path === 'login') { // always mails you, never whoever asked
    if (!await within(env, 'login:' + await visitor(req, env), 3, HOUR) || !await within(env, 'login', 10, HOUR)) throw new Stop(429, 'Too many tries. Please wait an hour.');
    const t = random();
    await db.prepare("INSERT INTO keys (h,kind,until) VALUES (?,'login',?)").bind(await sha(t), now + 15 * 60e3).run();
    if (!await mail(env, 'Your login link for Our Love Pile', `Open this to get to your approval desk. It works once, for 15 minutes:\n${url.origin}/desk#${t}\n\nIf you didn't ask for this, ignore it.`)) throw new Stop(502, "The email couldn't be sent. Check the email settings.");
    return json({ ok: true });
  }
  if (path === 'login/finish') {
    const k = await db.prepare("DELETE FROM keys WHERE h=? AND kind='login' AND until>? RETURNING h").bind(await sha(str(body.token)), now).first();
    if (!k) throw new Stop(401, 'That link is used or too old. Ask for a new one.');
    const s = random();
    await db.prepare("INSERT INTO keys (h,kind,until) VALUES (?,'session',?)").bind(await sha(s), now + 7 * DAY).run();
    return json({ ok: true }, 200, { 'set-cookie': cookie(s, 7 * 86400, url) });
  }

  if (path === 'desk' || path === 'logout') {
    if (!await isOwner(req, env)) throw new Stop(401, 'Please log in.');
    if (path === 'logout') { await db.prepare("DELETE FROM keys WHERE kind='session'").run(); return json({ ok: true }, 200, { 'set-cookie': cookie('', 0, url) }); }
    const id = str(body.id);
    if (body.do === 'approve') await db.prepare("UPDATE posts SET cleared=CASE WHEN state='hidden' THEN 1 ELSE cleared END, reports=0, state='up' WHERE id=?").bind(id).run();
    else if (body.do === 'remove') await db.prepare('DELETE FROM posts WHERE id=?').bind(id).run();
    else throw new Stop(400, 'Unknown action.');
    return json({ ok: true });
  }
  throw new Stop(404, 'Not found.');
}

export default {
  async fetch(req, env, ctx) {
    if (!new URL(req.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await api(req, env, ctx); }
    catch (e) {
      if (e instanceof Stop) return json({ error: e.message }, e.status);
      console.error(e.message); // never the note itself
      return json({ error: 'Something went wrong on our side. Please try again.' }, 500);
    }
  },
  async scheduled(event, env) {
    const now = Date.now(), db = env.DB;
    await db.batch([db.prepare('DELETE FROM hits WHERE until<?').bind(now), db.prepare('DELETE FROM keys WHERE until<?').bind(now)]);
    const { results } = await db.prepare("SELECT id,risk,state FROM posts WHERE told=0 AND state IN ('wait','hidden') LIMIT 100").all();
    if (!results.length) return;
    const n = results.length, hot = results.filter(p => p.risk || p.state === 'hidden').length;
    const ok = await mail(env, `${hot ? 'URGENT: ' : ''}${n === 100 ? '100 or more' : n} ${n === 1 ? 'sticker is' : 'stickers are'} waiting`,
      `${hot ? `${hot} of these may involve someone at risk, or were reported. Please look at those first.\n\n` : ''}Open the approval desk and log in to read them.`);
    if (ok) await db.batch(results.map(p => db.prepare('UPDATE posts SET told=1 WHERE id=?').bind(p.id)));
  }
};
