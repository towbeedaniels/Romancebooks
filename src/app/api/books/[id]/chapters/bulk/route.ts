import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: bookId } = await params
    const { chapters: rawChapters } = await request.json()

    const { data: lastChapter } = await supabase
      .from('Chapter')
      .select('number')
      .eq('bookId', bookId)
      .order('number', { ascending: false })
      .limit(1)
      .single()
    
    let startNumber = lastChapter ? lastChapter.number + 1 : 1
    
    const chapters: { title: string; content: string; number: number }[] = []
    
    const chapterPattern = /^Chapter\s+(\d+)[:\s]*(.+)$/i
    const lines = rawChapters.split('\n')
    
    let currentChapter: { title: string; content: string; number: number } | null = null
    
    for (const line of lines) {
      const match = line.match(chapterPattern)
      if (match) {
        if (currentChapter) {
          chapters.push(currentChapter)
        }
        currentChapter = {
          title: `Chapter ${match[1]}: ${match[2].trim()}`,
          content: '',
          number: startNumber++
        }
      } else if (currentChapter) {
        currentChapter.content += (currentChapter.content ? '\n' : '') + line
      }
    }
    
    if (currentChapter) {
      chapters.push(currentChapter)
    }
    
    if (chapters.length === 0) {
      chapters.push({
        title: 'Full Book',
        content: rawChapters,
        number: startNumber
      })
    }
    
    const { data: createdChapters, error } = await supabase
      .from('Chapter')
      .insert(chapters.map(ch => ({
        bookId: bookId,
        title: ch.title,
        content: ch.content,
        number: ch.number
      })))
      .select()
    
    if (error) throw error
    
    return NextResponse.json(createdChapters)
  } catch (error: any) {
    console.error('Bulk import chapters error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}