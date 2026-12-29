import { $, pic, NAMES, api } from './shared.js';
const token = location.hash.slice(1); let sure = false;
try {
  const p = await api('mine', { token });
  $('msg').hidden = true; $('it').hidden = false; $('img').src = pic(p.sticker); $('img').alt = NAMES[p.sticker]; $('text').textContent = p.text;
  $('state').textContent = p.state === 'wait' ? 'Waiting to be read.' : p.state === 'hidden' ? 'Hidden for now while someone looks at it.' : p.likes ? "It's on the pile, and someone has liked it." : "It's on the pile.";
} catch (e) { $('msg').textContent = e.message; }
$('del').onclick = async () => {
  if (!sure) { sure = true; $('del').textContent = 'Delete it for good?'; return; }
  try { await api('mine/delete', { token }); $('it').hidden = true; $('msg').hidden = false; $('msg').textContent = "It's gone. Take care of yourself."; } catch (e) { $('msg').hidden = false; $('msg').textContent = e.message; }
};
