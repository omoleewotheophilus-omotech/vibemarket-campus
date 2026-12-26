# VibeMarket — Your Campus. Your Marketplace.

A mobile-first student marketplace for campuses across Lagos, Nigeria
(LASUSTECH, UNILAG, LASU, LASUED, YABATECH, Pan-Atlantic, Caleb, Augustine,
Anchor, FCET Akoka, NOUN Lagos, and more). Prices in Nigerian Naira (₦).
Built from scratch with Next.js — not Lovable.

Buyers discover real products, visit seller storefronts (`/store/[slug]`),
save favourites, message sellers in-app (buyers start conversations; sellers
reply), place orders in-app, upload a payment screenshot after paying the
seller directly, and track the order on a visual timeline. Sellers publish
listings immediately (no approval, verification optional), manage products
and orders, share payment instructions/bank details in chat or on the order,
and confirm payment only after checking their own bank account.

**VibeMarket does not process or guarantee payments.** No payment gateway,
wallets, escrow, or commission. A payment screenshot never auto-marks an
order paid — only the seller confirms.

## Stack
- Next.js (App Router) + TypeScript + Tailwind CSS
- Auth: email/password (scrypt hashing), signed httpOnly session cookie
- Data: table-like collections in one JSON document
  (`users, stores, products, orders, conversations, messages, notifications,
  savedProducts, reports, verificationSubmissions, reviews, productViews, campuses`)
  - Production: **private Vercel Blob** store (`BLOB_READ_WRITE_TOKEN`, set
    automatically when the store is connected to the Vercel project)
  - Local/dev/test: JSON file at `DATA_FILE` (default `./data.json`)
- Images: compressed client-side, stored as size-limited data URLs in records
- PWA: manifest, generated 192/512 icons, service worker caching only public
  static assets + offline page (never API/private data), standalone display

## Run locally
```bash
npm install
cp .env.example .env.local   # set AUTH_SECRET
npm run dev
```

## Environment variables
| Var | Purpose |
|---|---|
| `AUTH_SECRET` | Required in production. Signs session cookies. Never commit it. |
| `BLOB_READ_WRITE_TOKEN` | Production data store (private Vercel Blob). Set by connecting the Blob store. |
| `DATA_FILE` | Local/test only: path to JSON data file. Overrides Blob when set. |
| `SMTP_HOST/PORT/USER/PASS/FROM` | Optional. Enables transactional email: 6-digit email-verification codes on registration + password-reset links. **Dormant until set:** without SMTP, no codes are sent and verification enforcement (gating store creation, product listing/editing, starting conversations, placing orders) stays OFF; the admin overview warns about this. The moment the SMTP vars exist, sending + gating turn on automatically. Accounts created before verification existed are grandfathered as verified. Gmail example: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=<gmail>`, `SMTP_PASS=<Google app password>`, `SMTP_FROM=VibeMarket <gmail>`. Enter the app password only in Vercel/Google — never commit it or paste it in chat. |
| `MAIL_OUTBOX_FILE` | Local/test only: capture outgoing mail as JSON lines at this path instead of sending (used by E2E to read verification codes). Ignored in production. |
| `APP_URL` | Optional. Base URL used in reset emails. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | Web Push notifications (VAPID). Generate one key pair, set all three in Vercel Production env (`VAPID_SUBJECT=mailto:officialvibemarket@gmail.com`). Public key is browser-safe; private key stays secret. Dormant until set. Users enable per device from the banner, profile, or seller dashboard; iOS requires the installed home-screen app (16.4+). |
| `PUSH_OUTBOX_FILE` | Local/test only: capture push payloads as JSON lines instead of sending (E2E dispatch assertions). |
| `CRON_SECRET` | Optional. Enables `POST /api/cron/seller-digest` (Bearer or `x-cron-secret` header) for an external weekly cron. Without it, due seller digests/nudges send lazily when the full admin opens Analytics, or via Admin → Analytics → “Send weekly seller digest now”. |

## Tests
```bash
npm run build
DATA_FILE=/tmp/vm-test.json AUTH_SECRET=test npm start &  # then:
BASE_URL=http://localhost:3000 npm run test:e2e
```
The E2E script exercises seller/buyer registration, store + product creation,
discovery, saving, ordering (incl. idempotency), buyer-initiated chat, web-push subscription CRUD/auth isolation + dispatch
(seller-initiated chat is rejected), payment screenshot upload → seller
confirmation, fulfilment → completion, notifications, authorization checks
(other users cannot read orders/threads/proofs), and campus filtering.

## Homepage hero showcase — fair rotation
The hero rotates real listed products (2x2 tiles, crossfade every 3s, pause on
hover/touch, static with prefers-reduced-motion, pool refreshed every 60s so a
new listing joins without a reload). Selection (`src/lib/showcase.ts`) is
round-robin across stores: round 1 takes at most one product per store, round
2 a second, and so on — a store with 40 listings cannot fill the hero while
another waits. Inside each round, listings under 24h / 7d / 30d old get a
decaying recency boost and stores opened in the last 14 days get a new-seller
boost, so a new seller's first product enters the first cycle near the front
even among 200+ listings, then settles into the normal rotation as the boost
decays. Views count only a little (capped). Pool capped at 24. "Recently
added" uses the same fairness idea (max 2 per store while others wait).

## Growth features
- **Seller onboarding checklist** (dashboard + profile): steps derived from real state (verify email, create store, logo + description, 1st/3rd product, share link, notifications), progress %, next-step CTA, dismiss remembered, celebratory completion.
- **Founding Sellers:** first 50 stores by creation order get a Founding Seller badge automatically (storefront, product seller card, store/product cards). Full admin can grant/revoke/reset founding and feature/unfeature stores (Admin → Stores, audit-logged); featured stores/products appear on the homepage and campus pages, hidden when none are featured.
- **Seller re-engagement:** weekly digest of real last-7-days views/visits/messages/orders/reviews + one tip (in-app + push + email when SMTP configured), max once/7 days per seller, opt-out in Profile. Sellers with products but 14+ days inactive get a nudge max once/14 days. Zero-activity digests are honestly labelled.
- **Admin backup/export** (Admin → Backup, full admin only): full JSON export + users/stores/products/orders CSVs. Password hashes, tokens, payment screenshots, verification documents and image data are excluded. Export only — no automatic restore. Downloads are audit-logged; the file contains personal data, store it safely.

## Known limitations & migration path
- **Blob JSON concurrency:** writes are serialized per server process with
  read-modify-write of one document. Fine for launch scale; under heavy
  concurrent traffic across instances, a write could overwrite another.
  Migrate to Postgres (e.g. Neon/Vercel Postgres) with one table per
  collection and row-level checks mirroring the API authorization, then move
  images to Blob storage with URLs instead of data URLs.
- **Data-URL images:** capped (~450KB each after compression, max 6/product)
  to keep the JSON document manageable.
- **Email verification + password reset** need SMTP env vars (above). Until then verification is dormant: nobody is gated and no codes are sent.
- **Verification:** submissions are stored privately as `pending`; there is
  deliberately no admin account/approval UI yet, so no verified badges are
  shown until a genuine review process exists.
- Reviews are completed-order only; ratings are never fabricated.

## Admin
- **Full admin:** `omoleewotheophilus@gmail.com`, claimed via one-time code at
  `/admin/claim` (only the SHA-256 hash lives in `ADMIN_CLAIM_CODE_HASH` env;
  the code is disabled after first use and should be rotated/removed then).
  Registering with that email alone grants nothing until the claim succeeds.
- **Sub admin:** seeded account "Aira (Sub Admin)" (`aira@vibemarket.local`),
  password stored only as a scrypt hash. Moderation only: reports, hide/remove
  listings, warn/suspend users, verification review. Cannot change roles,
  touch the full admin, or delete users. Full admin can reset its password
  from `/admin` → Users.
- Full admin: everything, incl. store removal, user deletion, promote/demote
  sub admins, dispute/order view, platform stats.
- Verification approval in `/admin` is the **only** path to a verified badge.
- Every admin action is written to the audit log (actor, role, action, target).

## SEO & Google Search Console

Canonical domain: https://vibemarket.com.ng (www redirects to apex).
Implemented: metadataBase + canonicals, Open Graph/Twitter cards (`/opengraph-image`, generated from code),
dynamic product/store metadata, `/sitemap.xml` (static pages, categories, real
stores/products), `/robots.txt` (private areas disallowed), and JSON-LD
(Organization/WebSite+SearchAction, Product, Store, BreadcrumbList) from real data only.

To verify in Google Search Console (owner account officialvibemarket@gmail.com):
1. Add a URL-prefix property for `https://vibemarket.com.ng`.
2. Choose the HTML tag method and copy only the token value.
3. Set `GOOGLE_SITE_VERIFICATION=<token>` in Vercel Production env and redeploy
   (the meta tag is emitted automatically; token is not a password).
4. Click Verify in Search Console, then submit `sitemap.xml`.
Alternative: a Domain property needs a DNS TXT record at HostAfrica instead.
