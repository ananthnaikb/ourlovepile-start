// First, quick check on what people write. It is only a net for obvious things:
// you still read every note before it goes up.
const BAD = /\b(f+u+c+k\w*|sh[i1]t\w*|c+u+n+t\w*|b[i1]tch\w*|wh[o0]re\w*|slut\w*|d[i1]cks?|c[o0]cks?|puss(y|ies)|porn\w*|nudes?|n[i1]gg\w*|f[a4]gg?(ot)?\w*|rap(e|ed|ist)s?)\b/i;
const LINK = /(https?:|www\.|\b[\w-]+\.(com|net|org|io|co|me|app|in)\b|[\w.]+@[\w.]+|(^|\s)@\w{2,})/i;
const PHONE = /(\d[\s().+-]*){7,}/;
const RISK = /\b(kill(ing)? myself|suicid\w*|end(ing)? (my life|it all)|want to die|wish i (was|were) dead|(don'?t|do not) want to (live|be here|wake up|exist)|no reason to live|can'?t go on|self.?harm\w*|hurt(ing)? myself|cut(ting)? myself|better off without me)\b/i;

export function check(text) {
  const t = text.normalize('NFKC').replace(/[\u2018\u2019]/g, "'").replace(/[\u200b-\u200f\u2060\ufeff]/g, '');
  const risk = RISK.test(t);
  // Contact details never go through. Someone at risk is never turned away over their language.
  if (LINK.test(t) || PHONE.test(t)) return { risk, no: 'Please take out links, emails, handles and phone numbers. Nothing here should point to a real person.' };
  if (!risk && BAD.test(t)) return { risk, no: "We can't share this one as it is. Try again without the explicit words." };
  return { risk };
}
