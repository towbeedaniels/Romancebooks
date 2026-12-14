// Generates typographic romance covers (900x1350) for every book in
// scripts/content/books.json into public/covers/<slug>.jpg (via macOS `sips`
// rasterising the SVG), falling back to .svg when sips cannot convert.
//
// Why typographic: research on Dreame/Galatea/GoodNovel shows covers are the
// #1 click driver and must stay legible at thumbnail size — a bold serif
// title, one focal composition and genre colour-coding beat busy artwork.
import { readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync } from 'fs'
import { spawnSync } from 'child_process'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const books = JSON.parse(readFileSync(join(root, 'scripts/content/books.json'), 'utf8')).books
const outDir = join(root, 'public/covers')
mkdirSync(outDir, { recursive: true })

// slug -> [gradient from, gradient to, ink, accent]
const PALETTES = {
  'billionaires-lagos-bride': ['#101A3A', '#22356B', '#FFFFFF', '#E8B34B'],
  'enemy-in-the-boardroom': ['#0B2E35', '#14655B', '#FFFFFF', '#F2C14E'],
  'second-chance-in-enugu': ['#3E2A12', '#8A5A1E', '#FFF6E8', '#FFC978'],
  'married-to-the-governors-son': ['#0B2E1F', '#14532D', '#FFFFFF', '#E8B34B'],
  'falling-for-mr-adeyemi': ['#2B1A2E', '#5B2A4A', '#FFFFFF', '#FFB3C7'],
  'the-pastors-daughter': ['#43310A', '#8C6D1F', '#FFFBE9', '#F5D67B'],
  'love-phcn-lagos-traffic': ['#0E3A3A', '#17877B', '#FFFFFF', '#FFB703'],
  'his-secret-heir': ['#16283F', '#33506E', '#FFFFFF', '#F4A261'],
  'drive-me-crazy': ['#073B4C', '#118AB2', '#FFFFFF', '#FFD166'],
  'wedding-planners-dilemma': ['#123524', '#2E7D5B', '#FFFFFF', '#F7CAD9'],
  'letters-from-kaduna': ['#2C1437', '#5E2750', '#FFFFFF', '#E9C46A'],
  'scarred-love-redeemed': ['#22301E', '#556B2F', '#FFFFFF', '#EDE0D4'],
  'the-last-witness': ['#161616', '#4A0E0E', '#FFFFFF', '#E4572E'],
  'echoes-of-tomorrow': ['#0D1B4C', '#1E5AA8', '#FFFFFF', '#4CC9F0'],
  'the-ember-throne': ['#0E2C1E', '#1F6B4A', '#FFFFFF', '#E8B34B'],
  'death-in-the-bookshop': ['#241016', '#5E2B33', '#FFF6E8', '#E9C46A'],
  'build-wealth-nigerian-way': ['#0B3D2E', '#12805C', '#FFFFFF', '#F2C14E'],
  'the-quiet-mind': ['#3E4A3D', '#8A9B84', '#FFFFFF', '#FFF3D6'],
  'japa-dreams': ['#123B4F', '#1F7A8C', '#FFFFFF', '#F2C14E'],
  'petrol-and-promises': ['#3A1F0D', '#B85C1E', '#FFFFFF', '#FFD23F'],
  'yaba-tech-love': ['#141E4D', '#2743B8', '#FFFFFF', '#4CC9F0'],
  'last-brt-home': ['#06231B', '#0E5A3C', '#FFFFFF', '#E8B34B'],
  'owambe-countdown': ['#BE5A35', '#8F3B1D', '#FFF6E9', '#F7C59F'],
  'due-by-morning': ['#232A30', '#3C5874', '#F7F3EC', '#BE5A35'],
}
const FALLBACK = ['#1A1A2E', '#3A3A5E', '#FFFFFF', '#E11B54']

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function wrap(text, maxChars) {
  const words = text.split(/\s+/)
  const lines = []
  let line = ''
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line) {
      lines.push(line)
      line = word
    } else {
      line = (line + ' ' + word).trim()
    }
  }
  if (line) lines.push(line)
  return lines
}

function coverSvg(book) {
  const [from, to, ink, accent] = PALETTES[book.slug] || FALLBACK
  const titleSize = book.title.length > 30 ? 74 : book.title.length > 20 ? 88 : 104
  const maxChars = Math.floor(720 / (titleSize * 0.68))
  const titleLines = wrap(book.title, maxChars)
  const lineHeight = titleSize * 1.18
  const startY = 650 - ((titleLines.length - 1) * lineHeight) / 2
  const titleTexts = titleLines
    .map((l, i) => `<text x="450" y="${startY + i * lineHeight}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="bold" font-size="${titleSize}" fill="${ink}">${esc(l)}</text>`)
    .join('\n')
  const tagLines = wrap((book.tags || []).join('  ·  '), 36).slice(0, 2)
  const tagY = 1010
  const tags = tagLines
    .map((l, i) => `<text x="450" y="${tagY + i * 52}" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" fill="${ink}" opacity="0.85">${esc(l)}</text>`)
    .join('')
  const titleBottom = startY + (titleLines.length - 1) * lineHeight

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1350" viewBox="0 0 900 1350">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
<rect width="900" height="1350" fill="url(#bg)"/>
<circle cx="770" cy="170" r="260" fill="${accent}" opacity="0.14"/>
<circle cx="110" cy="1180" r="300" fill="${accent}" opacity="0.10"/>
<rect x="38" y="38" width="824" height="1274" fill="none" stroke="${accent}" stroke-width="3" opacity="0.9"/>
<rect x="52" y="52" width="796" height="1246" fill="none" stroke="${accent}" stroke-width="1" opacity="0.55"/>
<text x="450" y="180" text-anchor="middle" font-family="Arial, sans-serif" font-size="31" letter-spacing="8" fill="${accent}">${esc(book.genre.toUpperCase())}</text>
<line x1="300" y1="225" x2="415" y2="225" stroke="${accent}" stroke-width="2"/>
<polygon points="450,214 464,225 450,236 436,225" fill="${accent}"/>
<line x1="485" y1="225" x2="600" y2="225" stroke="${accent}" stroke-width="2"/>
${titleTexts}
<line x1="330" y1="${titleBottom + 80}" x2="570" y2="${titleBottom + 80}" stroke="${accent}" stroke-width="2"/>
${tags}
<text x="450" y="1235" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="34" letter-spacing="8" fill="${accent}" opacity="0.95">GEESTORY</text>
</svg>`
}

let made = 0
for (const book of books) {
  const svgPath = join(outDir, `${book.slug}.svg`)
  const pngPath = join(outDir, `${book.slug}.png`)
  const webpPath = join(outDir, `${book.slug}.webp`)
  writeFileSync(svgPath, coverSvg(book))
  const resPng = spawnSync('sips', ['-s', 'format', 'png', '-Z', '900', svgPath, '--out', pngPath], { encoding: 'utf8' })
  const resWebp = resPng.status === 0 && existsSync(pngPath)
    ? spawnSync('/opt/homebrew/bin/cwebp', ['-q', '75', '-quiet', pngPath, '-o', webpPath], { encoding: 'utf8' })
    : null
  if (resWebp && resWebp.status === 0 && existsSync(webpPath)) {
    unlinkSync(svgPath)
    unlinkSync(pngPath)
    console.log(`cover  ${book.slug}.webp`)
  } else {
    console.log(`cover  ${book.slug}.svg (webp conversion unavailable, keeping SVG)`)
  }
  made++
}
console.log(`Generated ${made} covers in public/covers/`)
