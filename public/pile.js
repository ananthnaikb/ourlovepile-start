import { $, NAMES, pic, api } from './shared.js';
const pile = $('pile');
let posts = [], spots = {}, seed = 7, cur = null, z = 1, sticker = null, site = '', widget = null, likes = {};
try { likes = JSON.parse(localStorage.getItem('likes') || '{}'); } catch {}
const rnd = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C3 14 2 9 4 6c2-3 6-2 8 1 2-3 6-4 8-1s1 8-8 15z" fill="#d7263d" stroke="#fff" stroke-width="2"/></svg>';

function message(big, small) {
  const d = document.createElement('div'), h = document.createElement('h2'), p = document.createElement('p');
  d.id = 'empty'; h.textContent = big; p.textContent = small; d.append(h, p); pile.replaceChildren(d);
}
function draw() {
  if (!posts.length) return message('Nothing here yet', 'Be the first to leave something.');
  const W = pile.clientWidth, H = pile.clientHeight, sz = Math.max(92, Math.min(200, Math.sqrt(W * H / posts.length) * 1.12)), r = rnd(seed), got = [], half = Math.min(W / 2 - sz * .42, H * 1.05, 560);
  pile.replaceChildren(...posts.map(p => {
    // Try a few places inside a mound shape and keep the emptiest one.
    let best, bd = -1;
    for (let k = 0; k < 24; k++) {
      const u = r() * 2 - 1, top = (H - sz * .95) * (1 - Math.abs(u) ** 2.2 * .75), x = W / 2 + u * half, y = H - sz * .52 - r() * Math.max(top, 0), d = Math.min(1e9, ...got.map(g => Math.hypot(g[0] - x, g[1] - y)));
      if (d > bd) { bd = d; best = [x, y]; }
    }
    got.push(best);
    const [x, y] = spots[p.id] || best, b = document.createElement('button'), im = new Image;
    b.className = 'st'; b.setAttribute('aria-label', 'Read the note with the ' + NAMES[p.sticker]);
    b.style.cssText = `width:${sz}px;height:${sz}px;left:${x - sz / 2}px;top:${y - sz / 2}px;z-index:${Math.round(y / 10)};--r:${(r() * 50 - 25).toFixed(1)}deg`;
    im.src = pic(p.sticker); im.alt = ''; b.append(im);
    if (likes[p.id]) b.insertAdjacentHTML('beforeend', HEART);
    let sx, sy, ox, oy, moved = false;
    b.onpointerdown = e => { sx = e.clientX; sy = e.clientY; ox = b.offsetLeft; oy = b.offsetTop; moved = false; b.setPointerCapture(e.pointerId); };
    b.onpointermove = e => {
      if (!b.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved) { if (Math.hypot(dx, dy) < 7) return; moved = true; b.style.zIndex = ++z + 100; }
      const nx = Math.max(-sz * .3, Math.min(W - sz * .7, ox + dx)), ny = Math.max(-sz * .3, Math.min(H - sz * .7, oy + dy));
      b.style.left = nx + 'px'; b.style.top = ny + 'px'; spots[p.id] = [nx + sz / 2, ny + sz / 2];
    };
    b.onclick = () => { if (moved) { moved = false; return; } open(p); };
    return b;
  }));
}
async function load() {
  $('digBtn').disabled = true;
  try { const d = await api('pile'); posts = d.posts; site = d.turnstile; seed = Math.random() * 1e9 | 0; spots = {}; draw(); }
  catch (e) { if (!posts.length) message("The pile didn't load", e.message); }
  $('digBtn').disabled = false;
}
const showLike = () => { $('likeBtn').textContent = likes[cur.id] ? 'Liked' : 'Like it'; $('likeBtn').setAttribute('aria-pressed', !!likes[cur.id]); };
function open(p) { cur = p; $('rImg').src = pic(p.sticker); $('rImg').alt = NAMES[p.sticker]; $('rText').textContent = p.text; $('reportBtn').textContent = 'Report this'; $('reportBtn').disabled = false; showLike(); $('read').showModal(); }
$('likeBtn').onclick = () => {
  const on = !likes[cur.id]; if (on) likes[cur.id] = 1; else delete likes[cur.id];
  try { localStorage.setItem('likes', JSON.stringify(likes)); } catch {}
  showLike(); draw(); api('like', { id: cur.id, on }).catch(() => {});
};
$('leaveBtn').onclick = () => $('read').close();
$('reportBtn').onclick = async () => {
  const p = cur; $('reportBtn').disabled = true;
  try { await api('report', { id: p.id }); posts = posts.filter(x => x !== p); draw(); $('read').close(); }
  catch (e) { $('reportBtn').textContent = e.message; }
};
$('digBtn').onclick = load;

const step = n => { for (const i of [1, 2, 3]) $('s' + i).hidden = i !== n; $('noteMsg').hidden = true; $('add').scrollTop = 0; };
const no = m => { $('noteMsg').textContent = m; $('noteMsg').hidden = false; $('noteMsg').scrollIntoView({ block: 'nearest' }); };
$('grid').append(...Object.keys(NAMES).map(k => {
  const b = document.createElement('button'), i = new Image; i.src = pic(k); i.alt = NAMES[k]; b.append(i);
  b.onclick = () => { sticker = k; $('made').src = pic(k); $('made').alt = NAMES[k]; step(2); human(); $('note').focus(); }; return b;
}));
function human() { // optional "are you human" check
  if (!site) return;
  if (window.turnstile) { widget === null ? widget = turnstile.render('#human', { sitekey: site }) : turnstile.reset(widget); return; }
  if (document.querySelector('script[data-ts]')) return;
  const s = document.createElement('script'); s.dataset.ts = 1; s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = human; document.head.append(s);
}
$('addBtn').onclick = () => { step(1); $('add').showModal(); };
$('addX').onclick = $('doneBtn').onclick = () => $('add').close();
$('redoBtn').onclick = () => step(1);
$('note').oninput = () => $('noteMsg').hidden = true;
$('postBtn').onclick = async () => {
  if (!$('note').value.trim()) return no('Write a few words first. Even one line is enough.');
  if (!$('adult').checked) return no('Please confirm that you are 18 or over.');
  $('postBtn').disabled = true;
  try {
    const d = await api('post', { sticker, text: $('note').value, adult: true, website: $('website').value, human: site && window.turnstile && widget !== null ? turnstile.getResponse(widget) : '' });
    $('note').value = ''; $('link').textContent = `${location.origin}/mine#${d.token}`; $('copyBtn').textContent = 'Copy the link';
    $('doneMsg').textContent = d.risk ? 'Thank you for putting that into words. It sounds really heavy, and you deserve more than a website right now. Please reach out to one of the lines below, or to someone you trust, today.' : "It's been left. It joins the pile once it's been read.";
    step(3);
  } catch (e) { no(e.message + (e.risk ? ' And if you might hurt yourself, please contact one of the lines below now.' : '')); if (site && window.turnstile && widget !== null) turnstile.reset(widget); }
  $('postBtn').disabled = false;
};
$('copyBtn').onclick = async () => { try { await navigator.clipboard.writeText($('link').textContent); $('copyBtn').textContent = 'Copied'; } catch { $('copyBtn').textContent = 'Select the link to copy it'; } };
$('read').addEventListener('click', e => { if (e.target === $('read')) $('read').close(); });
let w = 0, h = 0;
new ResizeObserver(() => { if (posts.length && (pile.clientWidth !== w || Math.abs(pile.clientHeight - h) > 60)) { w = pile.clientWidth; h = pile.clientHeight; spots = {}; draw(); } }).observe(pile);
load();
