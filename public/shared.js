export const $ = id => document.getElementById(id);
export const NAMES = { mug: 'chipped mug', mug2: 'pink mug', sock: 'purple sock', sock2: 'green sock', teddy: 'teddy bear', key: 'key', flower: 'wilted flower', flower2: 'blue flower', tape: 'mixtape', tape2: 'blue mixtape', hoodie: 'blue hoodie', hoodie2: 'red hoodie', ticket: 'red ticket', ticket2: 'green ticket', plant: 'dying plant', pizza: 'pizza slice', phone: 'phone', brush: 'toothbrush' };
export const pic = s => `/img/${s in NAMES ? s : 'key'}.webp`;
export async function api(path, body) {
  let r, d;
  try { r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); d = await r.json(); }
  catch { throw Object.assign(Error("We couldn't reach the site. Check your connection and try again."), { status: 0 }); }
  if (!r.ok) throw Object.assign(Error(d.error), { status: r.status, risk: d.risk });
  return d;
}
