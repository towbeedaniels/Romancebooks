# Geestory - Nigeria's All-Genre Bookstore

A micro-transaction based bookstore for every genre — romance, thriller, mystery, fantasy, sci-fi, business, self-help and more — where users load wallet balance and read for just ₦100 per book.

## Features

- **Wallet System**: Load money via Opay (real cashier checkout + verified callback), spend ₦100 per book
- **Free previews**: Admins choose how many opening chapters are free; the rest is unlocked by purchase
- **Book Management**: Admin can create books (with genre + free-preview count) and paste bulk chapters
- **Clean Reader**: Distraction-free reading experience with font controls, dark mode, and reading progress saved on-device
- **User Dashboard**: View purchases, transaction history, and continue reading
- **Password reset**: Email-based reset tokens (SMTP optional — links are logged to the server console in dev)

## Tech Stack

- Next.js 14 (App Router)
- PostgreSQL on **Neon** (`@neondatabase/serverless`)
- NextAuth.js (credentials, bcrypt-hashed passwords)
- Opay (payments)

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Set up the database (Neon)

Create a free project at [console.neon.tech](https://console.neon.tech), then copy `.env.example` to `.env.local` and fill in the pooled connection string:

```
DATABASE_URL="postgresql://USER:PASSWORD@HOST/romancebooks?sslmode=require"
NEXTAUTH_SECRET="generate with: openssl rand -hex 32"
NEXTAUTH_URL="http://localhost:3000"
```

Apply the schema (`neon-schema.sql` in the repo root):

```bash
npm run db:setup
# or, with psql:
psql "$DATABASE_URL" -f neon-schema.sql
```

### 3. Configure Opay

Add your Opay merchant credentials to `.env.local`:

```
OPAY_MERCHANT_ID=your-merchant-id
OPAY_PUBLIC_KEY=your-public-key
OPAY_SECRET_KEY=your-private-key
OPAY_CALLBACK_URL="https://your-domain.com/api/wallet/callback"
```

For the Opay sandbox, also set `OPAY_BASE_URL=https://testapi.opaycheckout.com` (defaults to the live API). Wallet deposits return `503` until the merchant id + public key are configured — balances are only credited after an Opay-signed callback *and* a server-side status cross-check.

### 4. Run development server

```bash
npm run dev
```

### 5. Create admin user

Register at `/auth`, then promote the account directly in Neon:

```sql
UPDATE "User" SET role = 'ADMIN' WHERE email = 'your@email.com';
```

## Project Structure

```
src/
├── app/
│   ├── api/          # API routes (auth, books, purchases, wallet, admin)
│   ├── admin/        # Admin pages (books, transactions)
│   ├── books/        # Book browsing + detail
│   ├── read/         # Book reader
│   ├── dashboard/    # User dashboard
│   └── forgot-password/, reset-password/
├── components/       # Reusable components
├── lib/              # neon.ts (DB client), auth.ts, opay.ts, mailer.ts, db.ts (services)
└── types/            # TypeScript types
```

## Opay Integration

The wallet deposit flow:
1. User enters amount on dashboard
2. Backend creates a `PENDING` transaction and a real Opay cashier payment
3. User is redirected to the Opay checkout page
4. Opay redirects back to `/dashboard?deposit=success` and calls the callback webhook
5. Backend verifies the callback signature, cross-checks payment status with Opay, and only then credits the balance (idempotent)

## License

MIT
