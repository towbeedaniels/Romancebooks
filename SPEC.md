# Geestory - Nigeria's All-Genre Bookstore

## 1. Project Overview

**Project Name:** Geestory  
**Type:** Web Application (Reading Platform)  
**Core Functionality:** A micro-transaction based bookstore where users load wallet balance (₦100 per book) and read stories in every genre — romance, thriller, fantasy, sci-fi, business, self-help and more.  
**Target Users:** Book lovers in Nigeria looking for affordable digital reading across every genre.

---

## 2. Tech Stack

- **Frontend:** Next.js 14 (App Router)
- **Backend:** Next.js API Routes
- **Database:** PostgreSQL on Neon (`@neondatabase/serverless`)
- **Authentication:** NextAuth.js
- **Payments:** Paystack (for wallet top-ups)
- **Styling:** CSS Modules with custom design

---

## 3. UI/UX Specification

### Color Palette
- **Primary:** #E11B54 (Romantic Red/Pink)
- **Secondary:** #1A1A2E (Deep Navy)
- **Accent:** #F4A261 (Warm Gold)
- **Background:** #FFF8F5 (Warm White)
- **Text Primary:** #1A1A2E
- **Text Secondary:** #6B7280
- **Success:** #10B981
- **Error:** #EF4444
- **Border:** #E5E7EB

### Typography
- **Headings:** "Playfair Display", serif
- **Body/Reading:** "Merriweather", serif
- **UI Elements:** "DM Sans", sans-serif

### Layout Structure
- **Max Width:** 1200px centered
- **Spacing Scale:** 4px base (4, 8, 12, 16, 24, 32, 48, 64)

### Responsive Breakpoints
- **Mobile:** < 640px
- **Tablet:** 640px - 1024px
- **Desktop:** > 1024px

---

## 4. Database Schema

> Implemented as SQL in `neon-schema.sql` (Neon Postgres). The Prisma-style blocks below document the intended shape.

### User
```prisma
model User {
  id            String    @id @default(cuid())
  email         String    @unique
  name          String?
  password      String
  role          Role      @default(USER)
  walletBalance Float     @default(0)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  purchases     Purchase[]
  walletTransactions WalletTransaction[]
}
```

### Book
```prisma
model Book {
  id          String    @id @default(cuid())
  title       String
  author      String
  description String
  coverImage  String?
  price       Float     @default(100)
  isPublished Boolean  @default(false)
  isFree      Boolean  @default(false)  // First 2-3 chapters free
  createdAt   DateTime  @default(now())
  updatedAt  DateTime  @updatedAt
  chapters   Chapter[]
  purchases  Purchase[]
}
```

### Chapter
```prisma
model Chapter {
  id        String   @id @default(cuid())
  bookId    String
  book      Book     @relation(fields: [bookId], references: [id])
  number    Int
  title     String
  content   String   @db.Text
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

### Purchase
```prisma
model Purchase {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  bookId    String
  book      Book     @relation(fields: [bookId], references: [id])
  createdAt DateTime @default(now())
  
  @@unique([userId, bookId])
}
```

### WalletTransaction
```prisma
model WalletTransaction {
  id          String   @id @default(cuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  amount      Float
  type        TransactionType
  reference   String   @unique
  status      TransactionStatus @default(PENDING)
  createdAt   DateTime @default(now())
}

enum Role {
  USER
  ADMIN
}

enum TransactionType {
  DEPOSIT
  PURCHASE
  REFUND
}

enum TransactionStatus {
  PENDING
  COMPLETED
  FAILED
}
```

---

## 5. Core Features

### 5.1 Authentication
- Email/password registration and login
- Role-based access (USER, ADMIN)
- Session management with NextAuth.js

### 5.2 Wallet System
- Users can load wallet balance via Paystack
- Balance display in navbar
- Transaction history view
- Auto-deduct ₦100 when unlocking a book

### 5.3 Book Management (Admin)
- Create/edit books with title, author, description, cover
- Bulk chapter paste - system auto-detects chapter titles
- Rich text editor for manual chapter input
- Publish/unpublish books
- Set free preview chapters (first 2-3 free)

### 5.4 Book Reading
- Clean, distraction-free reader
- Chapter navigation
- Progress tracking
- Font size adjustment
- Dark/light mode
- Reading progress indicator

### 5.5 User Features
- Browse available books
- View book details and chapters
- Purchase books (if has sufficient balance)
- Read purchased books
- View purchase history
- Wallet top-up

---

## 6. Pages Structure

### Public Pages
- `/` - Home page with featured books
- `/books` - All books listing
- `/books/[id]` - Book details
- `/login` - Login page
- `/register` - Registration page

### Protected Pages
- `/read/[bookId]` - Book reader (requires purchase)
- `/dashboard` - User dashboard
- `/wallet` - Wallet management

### Admin Pages
- `/admin/books` - Manage books
- `/admin/books/new` - Create new book
- `/admin/books/[id]/edit` - Edit book
- `/admin/transactions` - View all transactions

---

## 7. API Routes

### Auth
- `POST /api/auth/register` - Register new user
- `POST /api/auth/[...nextauth]` - NextAuth handlers

### Books
- `GET /api/books` - List books
- `GET /api/books/[id]` - Get book details
- `POST /api/books` - Create book (admin)
- `PUT /api/books/[id]` - Update book (admin)
- `DELETE /api/books/[id]` - Delete book (admin)

### Chapters
- `GET /api/books/[id]/chapters` - Get chapters
- `POST /api/books/[id]/chapters` - Add chapter (admin)
- `PUT /api/chapters/[id]` - Update chapter (admin)
- `DELETE /api/chapters/[id]` - Delete chapter (admin)

### Purchases
- `POST /api/purchases` - Purchase a book
- `GET /api/purchases` - User's purchases

### Wallet
- `POST /api/wallet/deposit` - Initiate deposit
- `GET /api/wallet/transactions` - Transaction history

---

## 8. Acceptance Criteria

1. User can register and login
2. User can load wallet balance via Paystack
3. User can browse and view book details
4. User can purchase a book (₦100 deducted from wallet)
5. User can read purchased books with clean reader UI
6. Admin can create books and paste bulk chapters
7. System auto-detects chapters from pasted text
8. First 2-3 chapters are free preview
9. User can view wallet balance and transactions
10. Responsive design works on mobile and desktop

---

## 9. Security Considerations

- Password hashing with bcrypt
- JWT sessions
- Role-based authorization
- Input validation
- SQL injection prevention via parameterized queries
- Rate limiting on auth endpoints

---

## 10. Future Enhancements (Not in MVP)

- Reading progress synchronization
- Book recommendations
- Bookmarking
- Notes and highlights
- Push notifications for new books
- Referral system with bonuses
- Author profiles
- Book ratings and reviews
- Subscription plans