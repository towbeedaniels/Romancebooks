/* Branded quote-card image generated on a canvas, styled in the reader's
   active theme. Used for WhatsApp / X sharing of a selected passage. */

export interface QuoteCardTheme {
  bg: string
  text: string
  accent: string
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = word
      if (lines.length === maxLines) break
    } else {
      line = test
    }
  }
  if (line && lines.length < maxLines) lines.push(line)
  if (lines.length === maxLines && words.length > 0) {
    // Signal truncation if words remain unplaced.
    const placed = lines.join(' ').split(/\s+/).length
    if (placed < words.length) lines[maxLines - 1] = lines[maxLines - 1].replace(/[….\s]+$/, '') + '…'
  }
  return lines
}

export function generateQuoteCard(opts: {
  quote: string
  title: string
  author: string
  theme: QuoteCardTheme
}): string {
  const W = 1200
  const H = 630
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  ctx.fillStyle = opts.theme.bg
  ctx.fillRect(0, 0, W, H)

  // Accent bar across the top.
  ctx.fillStyle = opts.theme.accent
  ctx.fillRect(0, 0, W, 14)

  const padX = 96
  const maxW = W - padX * 2

  ctx.fillStyle = opts.theme.text
  ctx.font = 'italic 46px Georgia, "Times New Roman", serif'
  ctx.textAlign = 'left'
  const clean = opts.quote.replace(/\s+/g, ' ').trim()
  const lines = wrapText(ctx, `"${clean}"`, maxW, 5)
  const lineHeight = 64
  const blockH = lines.length * lineHeight
  let y = Math.max(150, (H - blockH) / 2 - 20)
  for (const line of lines) {
    ctx.fillText(line, padX, y)
    y += lineHeight
  }

  // Attribution.
  ctx.font = 'italic 32px Georgia, serif'
  ctx.globalAlpha = 0.85
  ctx.fillText(`— ${opts.title} · ${opts.author}`, padX, Math.min(H - 96, y + 36))
  ctx.globalAlpha = 1

  // Brand.
  ctx.font = '700 34px Ojuju, Georgia, sans-serif'
  ctx.fillStyle = opts.theme.accent
  ctx.textAlign = 'right'
  ctx.fillText('Geestory', W - padX, H - 44)

  return canvas.toDataURL('image/png')
}
