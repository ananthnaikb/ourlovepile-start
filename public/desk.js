import { $, pic, api } from './shared.js';
const say = t => { $('msg').textContent = t; $('msg').hidden = !t; };
const button = (t, f, c = '') => { const b = document.createElement('button'); b.textContent = t; b.className = c; b.onclick = f; return b; };
function row(p, up) {
  const d = document.createElement('div'), i = new Image, r = document.createElement('div'), w = document.createElement('p'), t = document.createElement('p'), a = document.createElement('div');
  d.className = 'item'; i.src = pic(p.sticker); i.alt = ''; w.className = 'small'; a.className = 'row'; t.textContent = p.text;
  w.textContent = (up ? '' : (p.risk ? 'Read first: this person may be at risk. ' : '') + (p.state === 'hidden' ? 'Reported and hidden. ' : '')) + new Date(p.made).toLocaleString();
  const act = what => async () => { try { await api('desk', { id: p.id, do: what }); await show(); } catch (e) { say(e.message); } };
  if (!up) a.append(button(p.state === 'hidden' ? 'Put it back' : 'Approve', act('approve'), 'go'));
  const rm = button('Remove', () => { rm.textContent = 'Remove for good?'; rm.onclick = act('remove'); });
  a.append(rm); r.append(w, t, a); d.append(i, r); return d;
}
const none = t => { const p = document.createElement('p'); p.textContent = t; return p; };
async function show() {
  try {
    const d = await api('desk'); say(''); $('login').hidden = true; $('desk').hidden = false;
    $('list').replaceChildren(...d.waiting.length ? d.waiting.map(p => row(p)) : [none('Nothing is waiting.')]);
    $('up').replaceChildren(...d.up.length ? d.up.map(p => row(p, true)) : [none('The pile is empty.')]);
  } catch (e) { $('desk').hidden = true; $('login').hidden = false; if (e.status !== 401) say(e.message); }
}
$('send').onclick = async () => { $('send').disabled = true; try { await api('login', {}); say('Sent. Check your email, then open the link on this device.'); } catch (e) { say(e.message); $('send').disabled = false; } };
$('out').onclick = async () => { await api('logout', {}).catch(() => {}); show(); };
// A press is needed, so that a mail app that opens links by itself can't use the link up.
const token = location.hash.slice(1);
if (token) {
  history.replaceState(null, '', '/desk'); $('login').hidden = false; $('send').hidden = true; $('enter').hidden = false;
  $('enter').onclick = async () => { try { await api('login/finish', { token }); show(); } catch (e) { say(e.message); $('enter').hidden = true; $('send').hidden = false; } };
} else show();
