import { $, api } from './shared.js';
const { contact } = await api('pile');
if (contact) { $('mailto').textContent = contact; $('mailto').href = 'mailto:' + contact; $('contact').hidden = false; }
