import "next-auth"
import "next-auth/jwt"
import { DefaultSession } from "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      role: string
      walletBalance: number
    } & DefaultSession["user"]
  }

  interface User {
    role: string
    walletBalance: number
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string
    role: string
    walletBalance: number
  }
}