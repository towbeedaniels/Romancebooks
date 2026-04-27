import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { supabase } from './supabase'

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

        let query = supabase.from('User').select('*')
        
        if (credentials.email) {
          query = query.eq('email', credentials.email)
        } else if (credentials.name) {
          query = query.ilike('name', credentials.name)
        }

        const { data: user, error } = await query.maybeSingle()

        if (error) {
          throw new Error('User not found')
        }
        
        if (!user) {
          throw new Error('Invalid credentials')
        }

        // Verify password (in production, use Supabase Auth for proper password handling)
        // For now, we'll assume passwords are stored hashed and we're using a simple comparison
        // In the future, migrate to Supabase Auth for secure password handling
        const isValid = credentials.password === user.password || await comparePassword(credentials.password, user.password)
        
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
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = (user as any).role
        token.walletBalance = (user as any).walletBalance
        token.createdAt = (user as any).createdAt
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

async function comparePassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
  // For Supabase Auth, you'd use supabase.auth.signInWithPassword
  // For now, simple comparison (in production, use proper hashing)
  return plainPassword === hashedPassword
}