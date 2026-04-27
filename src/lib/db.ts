import { supabase } from './supabase'
import { createServerClient } from './supabase'

// User operations
export const userService = {
  async findByEmail(email: string) {
    const { data, error } = await supabase
      .from('User')
      .select('*')
      .eq('email', email)
      .single()
    
    if (error && error.code !== 'PGRST116') throw error
    return data
  },

  async findByUsername(username: string) {
    const { data, error } = await supabase
      .from('User')
      .select('*')
      .ilike('name', username)
      .single()
    
    if (error && error.code !== 'PGRST116') throw error
    return data
  },

  async findById(id: string) {
    const { data, error } = await supabase
      .from('User')
      .select('*')
      .eq('id', id)
      .single()
    
    if (error && error.code !== 'PGRST116') throw error
    return data
  },

  async create(userData: { email: string; password: string; name: string }) {
    const { data, error } = await supabase
      .from('User')
      .insert({
        email: userData.email,
        password: userData.password,
        name: userData.name,
        role: 'USER',
        walletBalance: 0
      })
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async updateBalance(userId: string, amount: number, increment: boolean) {
    const { data, error } = await supabase
      .from('User')
      .update({ 
        walletBalance: increment 
          ? { increment: amount } 
          : { decrement: amount }
      })
      .eq('id', userId)
      .select()
      .single()
    
    if (error) throw error
    return data
  }
}

// Book operations
export const bookService = {
  async findMany(published?: boolean) {
    let query = supabase.from('Book').select('*, Chapter(id, number, title)')
    if (published !== undefined) {
      query = query.eq('"isPublished"', published)
    }
    const { data, error } = await query.order('"createdAt"', { ascending: false })
    if (error) throw error
    return (data || []).map((book: any) => ({
      ...book,
      chapters: book.Chapter || [],
      Chapter: undefined
    }))
  },

  async findById(id: string) {
    const { data: book, error } = await supabase
      .from('Book')
      .select('*, Chapter(*)')
      .eq('id', id)
      .single()
    
    if (error) throw error
    return {
      ...book,
      chapters: (book as any).Chapter || [],
      Chapter: undefined
    }
  },

  async create(bookData: { title: string; author: string; description: string; price?: number; isFree?: boolean }) {
    const { data, error } = await supabase
      .from('Book')
      .insert({
        ...bookData,
        price: bookData.price || 100,
        isFree: bookData.isFree || false,
        "isPublished": false
      })
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async update(id: string, bookData: any) {
    const { data, error } = await supabase
      .from('Book')
      .update(bookData)
      .eq('id', id)
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async delete(id: string) {
    const { error } = await supabase
      .from('Book')
      .delete()
      .eq('id', id)
    
    if (error) throw error
  }
}

// Chapter operations
export const chapterService = {
  async findByBookId(bookId: string) {
    const { data, error } = await supabase
      .from('Chapter')
      .select('*')
      .eq('bookId', bookId)
      .order('number', { ascending: true })
    
    if (error) throw error
    return data
  },

  async findById(id: string) {
    const { data, error } = await supabase
      .from('Chapter')
      .select('*')
      .eq('id', id)
      .single()
    
    if (error && error.code !== 'PGRST116') throw error
    return data
  },

  async create(chapterData: { bookId: string; title: string; content: string; number: number }) {
    const { data, error } = await supabase
      .from('Chapter')
      .insert(chapterData)
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async update(id: string, chapterData: any) {
    const { data, error } = await supabase
      .from('Chapter')
      .update(chapterData)
      .eq('id', id)
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async delete(id: string) {
    const { error } = await supabase
      .from('Chapter')
      .delete()
      .eq('id', id)
    
    if (error) throw error
  },

  async bulkCreate(chapters: { bookId: string; title: string; content: string; number: number }[]) {
    const { data, error } = await supabase
      .from('Chapter')
      .insert(chapters)
      .select()
    
    if (error) throw error
    return data
  },

  async getLastChapter(bookId: string) {
    const { data, error } = await supabase
      .from('Chapter')
      .select('*')
      .eq('bookId', bookId)
      .order('number', { ascending: false })
      .limit(1)
      .single()
    
    if (error && error.code !== 'PGRST116') throw error
    return data
  }
}

// Purchase operations
export const purchaseService = {
  async findByUserAndBook(userId: string, bookId: string) {
    const { data, error } = await supabase
      .from('Purchase')
      .select('*, Book(*)')
      .eq('userId', userId)
      .eq('bookId', bookId)
      .single()
    
    if (error && error.code !== 'PGRST116') throw error
    if (data) {
      (data as any).book = (data as any).Book || null
      delete (data as any).Book
    }
    return data
  },

  async findByUser(userId: string) {
    const { data, error } = await supabase
      .from('Purchase')
      .select('*, Book(*)')
      .eq('userId', userId)
      .order('"createdAt"', { ascending: false })
    
    if (error) throw error
    return (data || []).map((p: any) => ({
      ...p,
      book: p.Book || null,
      Book: undefined
    }))
  },

  async create(purchaseData: { userId: string; bookId: string }) {
    const { data, error } = await supabase
      .from('Purchase')
      .insert(purchaseData)
      .select()
      .single()
    
    if (error) throw error
    return data
  }
}

// Wallet transaction operations
export const walletService = {
  async findByUser(userId: string) {
    const { data, error } = await supabase
      .from('WalletTransaction')
      .select('*')
      .eq('userId', userId)
      .order('"createdAt"', { ascending: false })
      .limit(50)
    
    if (error) throw error
    return data
  },

  async findByReference(reference: string) {
    const { data, error } = await supabase
      .from('WalletTransaction')
      .select('*')
      .eq('reference', reference)
      .single()
    
    if (error && error.code !== 'PGRST116') throw error
    return data
  },

  async create(transactionData: { userId: string; amount: number; type: string; reference: string; status: string }) {
    const { data, error } = await supabase
      .from('WalletTransaction')
      .insert(transactionData)
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async updateStatus(reference: string, status: string) {
    const { data, error } = await supabase
      .from('WalletTransaction')
      .update({ status })
      .eq('reference', reference)
      .select()
      .single()
    
    if (error) throw error
    return data
  }
}

// Utility function to check if username is available
export const usernameService = {
  async checkAvailable(username: string) {
    const { data, error } = await supabase
      .from('User')
      .select('id')
      .ilike('name', username)
      .limit(1)
    
    if (error) throw error
    return data.length === 0
  }
}