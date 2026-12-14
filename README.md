# Geestory - Nigeria's All-Genre Bookstore

Read books in every genre — thrillers, romance, fantasy, sci-fi, business and more — for ₦100 a book, or ₦100 a chapter on serial stories (first chapters free). Load your wallet, pay per book or chapter (no monthly subscription), and read instantly on any device, online or off.

Reading requires a free account: purchases, reading progress, Currently Reading, and new-chapter notifications all hang off your signed-in account, so your place in every book follows you across devices. Anonymous visitors can browse the catalog and see chapter titles, reading times, and prices — chapter content itself is only served to signed-in readers.

## Features

- **Wallet top-up via Paystack** — hosted checkout with signed-webhook + API status cross-verification before any credit is applied (see Payments below)
- **Login-required reading** — the API strips chapter content for anonymous callers (even free previews); signed-in readers get content, and every page turn syncs to their account
- **Free previews** — admins set a per-book free chapter count; signed-in readers can sample before paying
- **Offline library** — "Save offline" on any book stores its readable chapters on-device (IndexedDB via Dexie); the reader falls back to the cache when the network is unreachable
- **Progress sync** — chapter, paragraph anchor, percent, furthest chapter reached, and read-through state sync to Postgres (debounced from the reader); localStorage stays the instant layer
- **Read-state badges** — ✓ Read / Continue / New chapter on the book page; Continue · Ch N of M and Finished ✓ on book cards
- **New-chapter notifications** — navbar bell (badge + dropdown) for readable chapters beyond the furthest chapter you've reached; no web-push yet, polling is fetch-on-load
- **Chapter Gist Rooms** — spoiler-safe discussion scoped to a single chapter, gated by the same access as reading it plus your furthest-reached chapter
- **Reader settings** — 8 fonts with deep Nigerian diacritic support (Charis SIL, Gentium Plus, Literata, Merriweather, Inter, Questrial, Andika, Atkinson Hyperlegible), 4 themes (Warm Paper, Ochre Sepia, Evening Slate, Midnight Ink) + Auto match-device, line-height presets (1.45/1.65/1.85), width presets (55/68/80ch), justified toggle, and a brightness slider — all persisted, with legacy prefs migrated automatically
- **Listen mode** — on-device text-to-speech with speed control and a sleep timer; no audio downloads
- **Glossary tap lookup** — tap a Nigerian Pidgin / Yoruba / Igbo / Hausa word in the reader for a lightweight offline meaning card
- **Quote cards** — select any passage to generate a branded PNG in your active reader theme, downloadable or shareable to WhatsApp/X/native share
- **Book Management** — admins create books with genre, trope tags, free-preview count, and bulk-paste chapter import
- **Password reset** — emailed reset links when SMTP is configured; logged to the server console in development when it isn't
- **PWA** — installable manifest + Serwist service worker (production only) precaching the app shell and runtime-caching covers and fonts

## Catalog

The seed ships a 22-book / 81-chapter sample shelf (all original demo text, replaceable via the admin panel): 18 originals across romance, thriller, sci-fi, fantasy, mystery, business and self-development — flagships *The Billionaire's Lagos Bride* and *Enemy in the Boardroom* extended to 7 chapters each — plus four news-informed Nigerian stories: *Japa Dreams* (Drama), *Petrol & Promises* (Contemporary Romance), *Yaba Tech Love* (Tech Romance), and *Last BRT Home* (Commute Romance). Covers are generated typographic WebP art at 12–16KB each.

## Tech Stack

- **Frontend:** Next.js 14 (App Router), TypeScript, CSS Modules
- **PWA:** Serwist service worker + web app manifest; Dexie (IndexedDB) offline cache
- **Database:** PostgreSQL on Neon (`@neondatabase/serverless`)
- **Auth:** NextAuth credentials with bcrypt password hashing; Google/Facebook OAuth providers activate automatically when their env vars are set
- **Payments:** Paystack hosted checkout (env-gated — deposits return 503 until the secret key is configured)

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Set up the database and environment

Create a Neon project (or use an existing Postgres database) and create `.env.local` in the project root:

```bash
cp .env.example .env.local
```

Fill in at least:

```bash
# Pooled connection string from your Neon project (Project → Connection details → Pooled)
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"
NEXTAUTH_SECRET="generate one with: openssl rand -hex 32"
NEXTAUTH_URL="http://localhost:3000"
```

Apply the schema (idempotent — safe to re-run):

```bash
npm run db:setup        # Applied 23 statements from neon-schema.sql
# or: psql "$DATABASE_URL" -f neon-schema.sql
```

Generate covers and seed the sample catalog:

```bash
npm run db:covers       # typographic covers → public/covers/*.webp (via sips + cwebp)
npm run db:seed         # 24 books / 97 chapters from scripts/content/
```

### 3. Optional integrations (all env-gated)

**Payments (Paystack)** — deposits return 503 until the secret key is set. Test keys (`pk_test_…`/`sk_test_…`) work in Paystack test mode; live keys settle real money. In the Paystack dashboard (Settings → API Keys & Webhooks), point the webhook URL at `<NEXTAUTH_URL>/api/wallet/callback`:

```bash
PAYSTACK_PUBLIC_KEY=""
PAYSTACK_SECRET_KEY=""
# Optional: whsec_… webhook signing secret, if your dashboard issues one
PAYSTACK_WEBHOOK_SECRET=""
```

**Social login (Google/Facebook)** — buttons appear automatically once credentials exist; until then they're hidden. Register these redirect URIs with your providers: `<NEXTAUTH_URL>/api/auth/callback/google` and `<NEXTAUTH_URL>/api/auth/callback/facebook`.

```bash
GOOGLE_ID=""
GOOGLE_SECRET=""
FACEBOOK_ID=""
FACEBOOK_SECRET=""
```

**Email (SMTP)** — optional; without it, password-reset links are logged to the server console (development only):

```bash
SMTP_HOST=""
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASS=""
SMTP_FROM="Geestory <no-reply@geestory.example>"
```

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Make yourself an admin

Register an account, then promote it directly in SQL:

```sql
UPDATE "User" SET role = 'ADMIN' WHERE email = 'you@example.com';
```

## Project Structure

```
src/
  app/
    page.tsx                 # Home: hero (cover-art backdrop), genres, shelves, Currently Reading
    books/                   # Catalog with search/genre/trope filters + progress badges
    books/[id]/              # Book detail: stats, synopsis, chapters, Save offline
    read/[bookId]/           # Reader: settings drawer, TTS, glossary, quote cards, gist rooms
    dashboard/               # Library: purchases, wallet, transactions, deposit return handling
    admin/                   # Book management + transactions
    auth/                    # Sign in / register (+ OAuth buttons when configured)
    forgot-password/         # Password reset request
    reset-password/          # Password reset form
    manifest.ts              # PWA manifest
    api/
      auth/                  # NextAuth + register + username checks + password reset
      books/                 # CRUD, chapters, bulk import, gist rooms
      purchases/             # Atomic wallet purchase (balance + purchase + ledger in one transaction)
      wallet/                # Paystack initiation, verify-on-return, signed webhook, transaction history
      progress/              # Reading progress sync (incl. readThrough, maxChapterReached)
      notifications/         # New-chapter notifications for the navbar bell
  components/                # Navbar (bell), MobileTabBar, GistRoom, ListenBar, UI primitives
  lib/
    neon.ts                  # Neon serverless client (DATABASE_URL)
    offline.ts               # Dexie offline library
    glossary.ts              # Nigerian Pidgin/Yoruba/Igbo/Hausa lookup dictionary
    quoteCard.ts             # Canvas quote-card generator (1200×630 PNG)
    paystack.ts              # Paystack initialize/verify/webhook-signature verification
    wallet-deposit.ts        # Exactly-once wallet credit settlement (webhook + return share this)
    auth.ts                  # NextAuth options (credentials + env-gated OAuth)
    mailer.ts                # SMTP mailer (console fallback in dev)
    db.ts                    # Data services used by admin/routes
scripts/
  create-tables.mjs          # Schema applier (npm run db:setup)
  generate-covers.mjs        # Cover generator (npm run db:covers)
  seed-sample.mjs            # Catalog seeder (npm run db:seed)
  content/                   # Sample catalog: books.json + chapter markdown (NFC-normalized read path)
neon-schema.sql              # Postgres schema source of truth
```

## How reading, payments, and progress fit together

1. **Sign in is required to read.** Anonymous calls to the book/chapter APIs return chapter metadata only (`content: null, locked: true, requiresLogin: true`) — even for free previews — so every read is tied to an account.
2. **Top up:** dashboard → amount (min ₦100) → a `PENDING` wallet transaction is created and you’re redirected to Paystack’s hosted checkout.
3. **Pay:** complete checkout on Paystack’s hosted page (card, bank transfer, USSD).
4. **Return:** you land back on `/dashboard?reference=…`; the dashboard asks the server to verify with Paystack and the balance shown is re-fetched from the server (never optimistically faked in the UI).
5. **Credit:** Paystack posts a signed webhook to `/api/wallet/callback`; the server verifies the HMAC signature *and* cross-checks payment status with Paystack’s verify API, verifies the amount and currency match, then credits the wallet exactly once (idempotent on retries). No credit ever lands on an unverified callback or redirect.
6. **Unlock:** paying ₦100 for a book atomically deducts the wallet, records the purchase, and writes the ledger entry in one transaction — the account then owns the book on every device.
7. **Read anywhere:** progress (chapter, paragraph anchor, percent, furthest chapter, read-through at ≥90% scroll) syncs to the account in the background; offline copies saved on one device stay on that device.

## Deployment

The app is not yet deployed. To deploy (e.g. on Vercel), set the same environment variables from `.env.example` in the host’s dashboard — `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL` are required; payments, social login, and SMTP stay off until their credentials are present. `.env.local` is gitignored and never deployed.

## License

MIT
