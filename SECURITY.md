# Security

## Reporting a problem

If you find a security problem, please **don't open a public issue**. Use GitHub's private reporting instead: on this repository, go to **Security → Report a vulnerability**. We'll reply as soon as we can.

## How the app protects you

- **API key stays on the server.** `ANTHROPIC_API_KEY` is read only by the server routes in `app/api/`. It is never sent to the browser, and `.env*` files (except `.env.example`) are ignored by git.
- **Limits on AI calls.** Every AI route checks a per-visitor limit (20 a minute, 200 a day) and a site-wide daily limit (2,000), and caps the size of what you send (questions, code, screenshots up to 3 MB). Change them in `.env.local` (see `.env.example`).
- **Timeouts.** AI requests give up after 60 seconds, so stuck calls can't pile up.
- **Input checks.** Every server route checks its input and rejects anything too large or in the wrong shape.
- **No HTML from users.** Posts, replies and AI answers are shown as plain text, never as HTML.
- **Community limits.** At most 5 new posts a minute per visitor, size limits on every field, and a cap on the whole data file. Names that look like "AppMind" are reserved.
- **Community owner tokens.** Only a hash of each post owner's token is stored, so only the person who wrote a post can delete it.
- **Security headers** are set in `next.config.ts` (no sniffing, no framing by other sites, strict referrer policy).

## Before you deploy publicly

1. **Set a monthly spending limit** on your Anthropic account. This is your best protection against surprise bills.
2. **Keep the rate limits on, and set `AI_GLOBAL_LIMIT_PER_DAY` to what you can afford.** The limits are kept in the server's memory, so they reset on restart and are per server instance. For a large public site, use a shared store (for example Redis / Upstash) in `lib/rate-limit.ts`.
3. **Set `TRUSTED_PROXY_COUNT`** to the number of proxies in front of the app (Vercel or one nginx = 1). Visitor addresses come from the `X-Forwarded-For` header, which can be faked when the app is exposed directly without a proxy.
4. **Move community data to a database** if your host has no lasting file system (see the README).
5. **There are no accounts yet.** Anyone can post in Community under any display name, and leaderboard XP is self-reported. Add sign-in before you rely on these for anything important.
6. Keep dependencies up to date (`npm audit`, `npm outdated`).
