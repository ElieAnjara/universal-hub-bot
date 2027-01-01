# Universal Hub Bot

A multilingual (Malagasy / French) customer-service and sales bot template for
**WhatsApp Business Cloud API** and **Facebook Messenger**, with a mobile
dashboard, a web catalogue, human-assistance tickets, and an optional
compliant prospecting module. Built to run on free tiers:
**Cloudflare Workers** (recommended) or **Netlify Functions**.

> This is a generic open-source template. All products, prices, links and
> branding in this repository are **examples** — replace them with your own.

## Features

- **Natural conversation first** — intent detection before product search,
  per-client context (product, language, history), spelling-tolerant search.
- **Interactive catalogue** — categories, paginated product lists, product
  sheets with price / duration / how-it-works, and a buy button linking to
  your shop. Plus a static web catalogue (`catalogue.html`).
- **Languages** — Malagasy and French menus, persisted per client.
- **Human assistance** — clients can request a human; a ticket is created,
  the bot pauses for that client, and your team replies from the dashboard.
- **Mobile dashboard** — tickets, recent clients, reports, channel pauses
  and a manual/automatic control panel, protected by `DASHBOARD_KEY`.
- **Messenger channel** — same catalogue and logic on a Facebook Page.
- **Prospecting module (optional, compliant)** — collect and qualify B2B
  prospects from public professional sources, draft emails for human
  validation, follow-ups with opt-out. **Emails are paused by default**
  (collect-only) and are only sent after human validation.
- **Optional AI replies** — any OpenAI-compatible API via `AI_API_KEY`;
  the built-in intent engine works without it.

## Quick start (Cloudflare Workers)

```bash
cd cloudflare
node build-worker.mjs          # generates worker.mjs from the sources
npx wrangler kv namespace create BOT_KV   # put the id in wrangler.toml
npx wrangler secret put ACCESS_TOKEN
npx wrangler secret put APP_SECRET
npx wrangler secret put VERIFY_TOKEN
npx wrangler secret put PHONE_NUMBER_ID
npx wrangler secret put DASHBOARD_KEY
npx wrangler deploy
```

Then, in the Meta app dashboard, set the WhatsApp webhook to
`https://<your-worker>.workers.dev/webhook` with your `VERIFY_TOKEN`,
and subscribe to the `messages` field. For Messenger, set the Page webhook
to `/messenger` and add the `PAGE_ACCESS_TOKEN` secret.

## Alternative: Netlify

Deploy the repository root on Netlify (`netlify.toml` is included), set the
same environment variables in the Netlify UI, and point the Meta webhook to
`https://<your-site>.netlify.app/webhook`. A minimal standalone Node version
is also included (`bot.cjs`, run with `node --env-file=.env bot.cjs`).

## Environment variables

See [`.env.example`](.env.example). Never commit real values.

| Variable | Required | Purpose |
|---|---|---|
| `ACCESS_TOKEN` | yes | WhatsApp Cloud API permanent token |
| `APP_SECRET` | yes | Meta app secret (webhook signature check) |
| `VERIFY_TOKEN` | yes | Webhook verification token you choose |
| `PHONE_NUMBER_ID` | yes | WhatsApp phone number ID from Meta |
| `DASHBOARD_KEY` | yes | Private key protecting `/dashboard`, `/prospection`, `/crm` |
| `PAGE_ACCESS_TOKEN` | Messenger | Facebook Page access token |
| `PUBLIC_BASE_URL` | no | Public URL of your deployment (catalogue button) |
| `GRAPH_VERSION` | no | Meta Graph API version (e.g. `v21.0`) |
| `AI_API_KEY` / `AI_MODEL` / `AI_BASE_URL` | no | Optional OpenAI-compatible AI replies |
| `BREVO_API_KEY` / `PROSP_EMAIL_FROM` | no | Prospecting/report emails (validated drafts only) |
| `EXA_API_KEY` | no | Prospecting web search |
| `ALERT_EMAIL_TO` / `REPORT_EMAIL` | no | Ticket/report alert recipients |

## Customise your catalogue

Edit the `PRODUCTS` and `DETAILS` arrays at the top of
`netlify/functions/webhook.mjs` (name, price, link, stock, duration,
how-it-works), update `catalogue-data.json` / `products.example.json` for
the web catalogue, then re-run `node cloudflare/build-worker.mjs` and
redeploy. Branding strings ("Your Shop", `example.com`) are plain text —
search and replace them with your shop name and domain.

## Tests

```bash
cd cloudflare && node build-worker.mjs
for t in test/*.mjs; do node "$t"; done
```

Tests run fully offline with dummy credentials — no real secret is needed.

## Security

- Secrets live **only** in environment variables / Worker secrets, never in
  code. The dashboard refuses access when `DASHBOARD_KEY` is unset.
- Webhook signatures are verified with `APP_SECRET` (HMAC-SHA256).
- Never commit `.env` (it is in `.gitignore`). If a secret was ever
  committed or shared, rotate it — removing it from the latest commit is
  not enough, it stays in Git history.
- The bot never asks clients for PINs, OTPs or passwords, and never
  invents prices, promotions or payment confirmations.

## License

[MIT](LICENSE) © ElieAnjara
