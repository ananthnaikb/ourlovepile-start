# Our Love Pile

An anonymous pile of things heartbreak left behind. People pick a drawn sticker, write a note, and like or leave what others wrote. Nothing appears until you approve it.

## Put it online

1. **Resend.** Sign up at resend.com with the email where you want notifications. Under API Keys, create one with "Sending access" and copy it. It is a password: never put it in a file here.
2. **GitHub.** Put these files in a **public** repository called `ourlovepile-start`. (It must be public for step 3. You can delete it afterwards.)
3. **Cloudflare.** Open this address with your GitHub name in it:

       https://deploy.workers.cloudflare.com/?url=https://github.com/YOUR-GITHUB-NAME/ourlovepile-start

   Connect GitHub when it asks. Name the new repository and the Worker `ourlovepile`, fill in `OWNER_EMAIL` and `RESEND_KEY`, and deploy. Cloudflare creates the database, copies the project into your new `ourlovepile` repository, and puts the site online.
4. **Try it.** Open the workers.dev address it shows, leave a sticker, then open the same address with `/desk` at the end and ask for a login link. Check spam the first time.

If Cloudflare did not ask for `OWNER_EMAIL` and `RESEND_KEY`, add them yourself: open the `ourlovepile` Worker in Cloudflare, then Settings, then Variables and Secrets. Add both with the type Secret.

From then on the `ourlovepile` repository is the real one. You can make it private. Every change you save there goes online by itself.

## Before you share it widely

- **Contact address.** Set `CONTACT_EMAIL` in `wrangler.jsonc` to an address you're happy to make public.
- **Human check.** In Cloudflare, create a Turnstile widget for your address. Put its site key in `TURNSTILE_SITE` in `wrangler.jsonc`, and add its secret as a Secret called `TURNSTILE_SECRET` on the Worker. Until then there is only a hidden trap for bots and a daily limit per visitor.
- **Your email account.** Whoever can read your email can log in to the desk, so turn on two-step login there.
- **Legal.** Have someone qualified read the About page (rules and privacy) for the places your visitors live.
- **Your own address, ourlovepile.com.** Buy it in Cloudflare under Domain Registration, so it is already in the right account. Then open the `ourlovepile` Worker, go to Settings, then Domains & Routes, and add `ourlovepile.com` as a custom domain. The workers.dev address keeps working. Private links use whichever address the person was on.
- **Email from your own address** (optional). Verify the domain in Resend and change `MAIL_FROM` in `wrangler.jsonc`.

## How it behaves

| What happens | What the site does |
|---|---|
| New note | Waits for you. One grouped email an hour |
| Note that sounds like risk | Shows the writer crisis lines, emails you at once, tops your desk |
| Report | Hides the note at once and emails you. If you put it back, it then takes three reports |
| Emails at once | At most one every 5 minutes. The rest go in the hourly email |
| Limits per visitor per day | 5 notes, 5 reports |
| Links, handles, phone numbers, slurs | Refused as people post |

The word filter in `src/filter.js` only catches obvious things in English.
