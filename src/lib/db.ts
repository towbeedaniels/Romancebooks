import { sql } from './neon'

// User operations
export const userService = {
  async findByEmail(email: string) {
    const rows = await sql`SELECT * FROM "User" WHERE email = ${email} LIMIT 1`
    return rows[0] || null
  },

  async findByUsername(username: string) {
    const rows = await sql`SELECT * FROM "User" WHERE name ILIKE ${username} LIMIT 1`
    return rows[0] || null
  },

  async findById(id: string) {
    const rows = await sql`SELECT * FROM "User" WHERE id = ${id} LIMIT 1`
    return rows[0] || null
  },

  async create(userData: { email: string; password: string; name: string }) {
    const rows = await sql`
      INSERT INTO "User" (email, password, name, role, "walletBalance")
      VALUES (${userData.email}, ${userData.password}, ${userData.name}, 'USER', 0)
      RETURNING *`
    return rows[0]
  },

  async updateBalance(userId: string, amount: number, increment: boolean) {
    const rows = increment
      ? await sql`UPDATE "User" SET "walletBalance" = "walletBalance" + ${amount}, "updatedAt" = now() WHERE id = ${userId} RETURNING *`
      : await sql`UPDATE "User" SET "walletBalance" = "walletBalance" - ${amount}, "updatedAt" = now() WHERE id = ${userId} RETURNING *`
    return rows[0]
  }
}

// Book operations
const BOOK_COLUMNS = ['title', 'author', 'description', 'coverImage', 'price', 'isFree', 'isPublished', 'genre', 'freeChapterCount', 'tags']

export const bookService = {
  async findMany(published?: boolean) {
    const chapterSelect = `COALESCE((
      SELECT jsonb_agg(c ORDER BY c.number)
      FROM (SELECT id, number, title FROM "Chapter" WHERE "bookId" = b.id) c
    ), '[]'::jsonb) AS chapters`

    const rows = published === undefined
      ? await sql.query(`SELECT b.*, ${chapterSelect} FROM "Book" b ORDER BY b."createdAt" DESC`)
      : await sql.query(`SELECT b.*, ${chapterSelect} FROM "Book" b WHERE b."isPublished" = $1 ORDER BY b."createdAt" DESC`, [published])
    return rows
  },

  async findById(id: string) {
    const bookRows = await sql`SELECT * FROM "Book" WHERE id = ${id} LIMIT 1`
    const book = bookRows[0]
    if (!book) return null
    const chapters = await sql`SELECT * FROM "Chapter" WHERE "bookId" = ${id} ORDER BY number ASC`
    return { ...book, chapters }
  },

  async create(bookData: { title: string; author: string; description: string; coverImage?: string | null; price?: number; isFree?: boolean; genre?: string | null; freeChapterCount?: number; tags?: string[] }) {
    const rows = await sql`
      INSERT INTO "Book" (title, author, description, "coverImage", price, "isFree", "isPublished", genre, "freeChapterCount", tags)
      VALUES (${bookData.title}, ${bookData.author}, ${bookData.description}, ${bookData.coverImage ?? null}, ${bookData.price || 100}, ${bookData.isFree || false}, false, ${bookData.genre ?? null}, ${bookData.freeChapterCount || 0}, ${bookData.tags || []})
      RETURNING *`
    return rows[0]
  },

  async update(id: string, bookData: Record<string, unknown>) {
    const sets: string[] = []
    const values: unknown[] = []
    for (const col of BOOK_COLUMNS) {
      if (bookData[col] !== undefined) {
        values.push(bookData[col])
        sets.push(`"${col}" = $${values.length}`)
      }
    }
    if (sets.length === 0) return bookService.findById(id)
    values.push(id)
    const rows = await sql.query(
      `UPDATE "Book" SET ${sets.join(', ')}, "updatedAt" = now() WHERE id = $${values.length} RETURNING *`,
      values as never[]
    )
    return rows[0]
  },

  async delete(id: string) {
    await sql`DELETE FROM "Book" WHERE id = ${id}`
  }
}

// Chapter operations
export const chapterService = {
  async findByBookId(bookId: string) {
    return sql`SELECT * FROM "Chapter" WHERE "bookId" = ${bookId} ORDER BY number ASC`
  },

  async findById(id: string) {
    const rows = await sql`SELECT * FROM "Chapter" WHERE id = ${id} LIMIT 1`
    return rows[0] || null
  },

  async create(chapterData: { bookId: string; title: string; content: string; number: number }) {
    const rows = await sql`
      INSERT INTO "Chapter" ("bookId", title, content, number)
      VALUES (${chapterData.bookId}, ${chapterData.title}, ${chapterData.content}, ${chapterData.number})
      RETURNING *`
    return rows[0]
  },

  async update(id: string, chapterData: Record<string, unknown>) {
    const sets: string[] = []
    const values: unknown[] = []
    for (const col of ['title', 'content', 'number']) {
      if (chapterData[col] !== undefined) {
        values.push(chapterData[col])
        sets.push(`"${col}" = $${values.length}`)
      }
    }
    if (sets.length === 0) return chapterService.findById(id)
    values.push(id)
    const rows = await sql.query(
      `UPDATE "Chapter" SET ${sets.join(', ')}, "updatedAt" = now() WHERE id = $${values.length} RETURNING *`,
      values as never[]
    )
    return rows[0]
  },

  async delete(id: string) {
    await sql`DELETE FROM "Chapter" WHERE id = ${id}`
  },

  async bulkCreate(chapters: { bookId: string; title: string; content: string; number: number }[]) {
    if (chapters.length === 0) return []
    const results = await sql.transaction(
      chapters.map((ch) => sql`
        INSERT INTO "Chapter" ("bookId", title, content, number)
        VALUES (${ch.bookId}, ${ch.title}, ${ch.content}, ${ch.number})
        RETURNING *`)
    )
    return results.flat()
  },

  async getLastChapter(bookId: string) {
    const rows = await sql`SELECT * FROM "Chapter" WHERE "bookId" = ${bookId} ORDER BY number DESC LIMIT 1`
    return rows[0] || null
  }
}

// Purchase operations
export const purchaseService = {
  async findByUserAndBook(userId: string, bookId: string) {
    const rows = await sql`
      SELECT p.id, p."userId", p."bookId", p."createdAt", to_jsonb(b) AS book
      FROM "Purchase" p JOIN "Book" b ON b.id = p."bookId"
      WHERE p."userId" = ${userId} AND p."bookId" = ${bookId}
      LIMIT 1`
    return rows[0] || null
  },

  async findByUser(userId: string) {
    return sql`
      SELECT p.id, p."userId", p."bookId", p."createdAt", to_jsonb(b) AS book
      FROM "Purchase" p JOIN "Book" b ON b.id = p."bookId"
      WHERE p."userId" = ${userId}
      ORDER BY p."createdAt" DESC`
  },

  async create(purchaseData: { userId: string; bookId: string }) {
    const rows = await sql`
      INSERT INTO "Purchase" ("userId", "bookId")
      VALUES (${purchaseData.userId}, ${purchaseData.bookId})
      RETURNING *`
    return rows[0]
  }
}

// Wallet transaction operations
export const walletService = {
  async findByUser(userId: string) {
    return sql`SELECT * FROM "WalletTransaction" WHERE "userId" = ${userId} ORDER BY "createdAt" DESC LIMIT 50`
  },

  async findByReference(reference: string) {
    const rows = await sql`SELECT * FROM "WalletTransaction" WHERE reference = ${reference} LIMIT 1`
    return rows[0] || null
  },

  async create(transactionData: { userId: string; amount: number; type: string; reference: string; status: string }) {
    const rows = await sql`
      INSERT INTO "WalletTransaction" ("userId", amount, type, reference, status)
      VALUES (${transactionData.userId}, ${transactionData.amount}, ${transactionData.type}, ${transactionData.reference}, ${transactionData.status})
      RETURNING *`
    return rows[0]
  },

  async updateStatus(reference: string, status: string) {
    const rows = await sql`UPDATE "WalletTransaction" SET status = ${status} WHERE reference = ${reference} RETURNING *`
    return rows[0]
  }
}

// Utility function to check if username is available
export const usernameService = {
  async checkAvailable(username: string) {
    const rows = await sql`SELECT id FROM "User" WHERE name ILIKE ${username} LIMIT 1`
    return rows.length === 0
  }
}
