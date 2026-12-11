import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { sql } from './neon'

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        name: { label: 'Username', type: 'text' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        if ((!credentials?.email && !credentials?.name) || !credentials?.password) {
          throw new Error('Invalid credentials')
        }

        const rows = credentials.email
          ? await sql`SELECT * FROM "User" WHERE email = ${credentials.email} LIMIT 1`
          : await sql`SELECT * FROM "User" WHERE name ILIKE ${credentials.name} LIMIT 1`

        const user = rows[0]

        if (!user) {
          throw new Error('Invalid credentials')
        }

        const isValid = await verifyPassword(credentials.password, user.password)

        if (!isValid) {
          throw new Error('Invalid password')
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          walletBalance: user.walletBalance,
          createdAt: user.createdAt
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id
        token.role = (user as any).role
        token.walletBalance = (user as any).walletBalance
        token.createdAt = (user as any).createdAt
      } else if (trigger === 'update' && token.id) {
        // Refresh wallet balance (and role) from the database so the navbar
        // and dashboard don't show stale values after purchases/deposits.
        // An explicit walletBalance passed to update() wins (dashboard
        // passes the freshly fetched DB balance right after a deposit).
        const explicit = (session as any)?.walletBalance
        if (typeof explicit === 'number') {
          token.walletBalance = explicit
        } else {
          try {
            const rows = await sql`SELECT role, "walletBalance", "createdAt" FROM "User" WHERE id = ${token.id as string} LIMIT 1`
            if (rows[0]) {
              token.role = rows[0].role
              token.walletBalance = rows[0].walletBalance
              token.createdAt = rows[0].createdAt
            }
          } catch {
            // Keep existing token values if the refresh fails
          }
        }
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        ;(session.user as { role?: string }).role = token.role as string
        ;(session.user as { walletBalance?: number }).walletBalance = token.walletBalance as number
        ;(session.user as { createdAt?: string }).createdAt = token.createdAt as string
      }
      return session
    }
  },
  pages: {
    signIn: '/auth'
  },
  session: {
    strategy: 'jwt'
  },
  secret: process.env.NEXTAUTH_SECRET
}

async function verifyPassword(plainPassword: string, storedPassword: string): Promise<boolean> {
  if (/^\$2[aby]\$\d{2}\$/.test(storedPassword)) {
    return bcrypt.compare(plainPassword, storedPassword)
  }
  // Legacy plaintext fallback (no rows like this in the new Neon database;
  // registration always hashes now).
  return plainPassword === storedPassword
}
