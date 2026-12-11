const TONES = [
  'genreToneTerracotta',
  'genreToneSlate',
  'genreToneOchre',
  'genreToneSage',
  'genreTonePlum',
  'genreToneTeal',
] as const

const MATCHES: Array<[string, string]> = [
  ['Science Fiction', 'genreToneTeal'],
  ['Sci-Fi', 'genreToneTeal'],
  ['Tech', 'genreToneTeal'],
  ['Fantasy', 'genreToneSage'],
  ['Self-Development', 'genreToneSage'],
  ['Mystery', 'genreTonePlum'],
  ['Thriller', 'genreToneSlate'],
  ['Business', 'genreToneOchre'],
  ['Drama', 'genreToneOchre'],
  ['Romance', 'genreToneTerracotta'],
  ['Rom-Com', 'genreToneTerracotta'],
  ['Wedding', 'genreToneTerracotta'],
  ['Road Trip', 'genreToneSlate'],
  ['Small Town', 'genreToneSage'],
  ['Commute', 'genreToneSlate'],
  ['Long-Distance', 'genreTonePlum'],
  ['Workplace', 'genreToneSlate'],
  ['Second Chance', 'genreToneOchre'],
  ['Mafia', 'genreToneSlate'],
]

/**
 * Returns a global CSS tone class (defined in globals.css) for a genre or
 * tag name: dark ink on a pastel tint, Penguin-tribune style colour-coding.
 * Unknown names fall back to a stable hash pick so the same word always
 * gets the same colour.
 */
export function genreToneClass(name?: string | null): string {
  if (!name) return TONES[0]
  for (const [needle, tone] of MATCHES) {
    if (name.toLowerCase().includes(needle.toLowerCase())) return tone
  }
  let h = 0
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) | 0
  }
  return TONES[Math.abs(h) % TONES.length]
}
