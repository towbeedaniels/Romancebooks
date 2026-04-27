# RomanceBooks - Nigeria's Romance Reading Platform

A micro-transaction based romance novel reading platform where users load wallet balance and read romantic stories for just ₦100 per book.

## Features

- **Wallet System**: Load money via Opay, spend ₦100 per book
- **Book Management**: Admin can create books and paste bulk chapters
- **Clean Reader**: Distraction-free reading experience with font controls
- **User Dashboard**: View purchases and transaction history

## Tech Stack

- Next.js 14 (App Router)
- PostgreSQL + Prisma
- NextAuth.js
- Opay (payments)

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Set up database (Supabase)

Update `.env` with your Supabase connection string:
```
DATABASE_URL="postgresql://postgres:[YOUR-PASSWORD]@db.[YOUR-PROJECT-REF].supabase.co:5432/postgresql"
```

Then run:

```bash
npx prisma db push
```

### 3. Configure Opay

Update the Opay values in `.env`:
```
OPAY_MERCHANT_ID=your-merchant-id
OPAY_MERCHANT_KEY=your-merchant-key
OPAY_MODE=sandbox
```

### 4. Run development server

```bash
npm run dev
```

### 5. Create admin user

Visit `/register` to create an account, then manually update the role in database:

```sql
UPDATE "User" SET role = 'ADMIN' WHERE email = 'your@email.com';
```

## Project Structure

```
src/
├── app/
│   ├── api/          # API routes
│   ├── admin/       # Admin pages
│   ├── books/       # Book browsing
│   ├── read/       # Book reader
│   ├── dashboard/   # User dashboard
│   └── login/register/
├── components/     # Reusable components
├── lib/           # Prisma, auth config
└── types/         # TypeScript types
```

## Opay Integration

The wallet deposit flow:
1. User enters amount on dashboard
2. Backend creates transaction with pending status
3..redirects to Opay payment page
4. Opay calls webhook on success
5. Backend confirms and adds to user balance

## License

MIT