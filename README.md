# Tapto

A link-in-bio page builder like Linktree. One page for all your links, plus tips, product sales, email sign-ups,
bookings, videos and music, 12 themes, analytics, a QR code, your own domain (Pro) and an AI page builder.
Zero dependencies (Node 18+). Data lives in `DATA_DIR/db.json`, uploaded pictures in `DATA_DIR/files`.

## Environment
| Variable | What it does |
| --- | --- |
| `PUBLIC_URL` | e.g. `https://tapto.shipvolta.com` |
| `DATA_DIR` | where data is kept (use a persistent volume) |
| `STRIPE_SECRET_KEY` | Tapto Pro subscriptions (`PRO_PRICE`, default 6; `CURRENCY`, default usd) |
| `STRIPE_CONNECT=1` | creators get paid through Stripe Connect Express; `FEE_FREE` (default 5) % fee on Free, 0% on Pro. Without it, creators paste their own Stripe key and pay no Tapto fee |
| `RESEND_API_KEY`, `MAIL_FROM` | password reset, receipts, "you got a tip" emails |
| `MINIMAX_API_KEY` | "Build my page with AI" |
| `SHIPVOLTA_API_KEY` | custom domains for Pro pages |

## Tests
`node tools/api-test.js` (70 checks, fake Stripe and Linktree) and `python3 tools/ui-test.py` (Playwright, 37 checks).
