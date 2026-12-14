# Geestory

Next.js 14 (App Router) all-genre bookstore for Nigeria. Postgres on Neon
(`@neondatabase/serverless`, `src/lib/neon.ts`), NextAuth credentials auth,
Paystack checkout deposits. Run `npm run dev`; `npm run db:setup` applies
`neon-schema.sql`; `npm run db:seed` seeds the 12-book sample shelf from
`scripts/content/`.

## Visual language

Source of truth: `src/app/globals.css` (all tokens + global classes),
`src/app/*/page.module.css` per page, `src/components/ui/` primitives.
Recorded from code as of the Neon migration; do not invent new values.

### Colour
- Brand: `--primary` #4A6B8A (muted slate blue), hover `--primary-dark`
  #3C5874, soft `--primary-light` #86A3BC, tint `--primary-50`
  rgba(74,107,138,0.08)
- Ink: `--secondary`/`--text-primary` #2C2C2C (charcoal), muted
  `--text-secondary` #6F6A61, faint `--text-tertiary` #9A958C, inverse `#FFFFFF`
- Surface: `--background` #F7F3EC (warm cream, low glare), `--background-alt`
  #F1EADD, `--surface`/`--white` #FFFFFF
- Accent: `--accent` #BE5A35 (terracotta; badges/progress only, white text)
- Border: `--border` #E7E0D4, `--border-light` #EFE9DD

### Type
- Headings: `--font-heading` Playfair Display, serif
- Reading/body prose: `--font-body` Merriweather, serif (reader only).
  The reader font switcher adds Charis SIL, Gentium Plus, Literata
  (serifs) and Inter, Questrial, Andika, Atkinson Hyperlegible
  (sans/accessibility) — chosen for Nigerian diacritic support
  (ẹ̀ ọ́ ṣ ị ụ ƙ ɗ); text is NFC-normalized before render.
- UI: `--font-ui` DM Sans, sans-serif
- Display: `--font-display` Ojuju (wordmark + home section titles only)
- Scale tokens `--text-xs` .75rem → `--text-5xl` 3rem, fluidly reduced at
  breakpoints in globals.css. Reference tokens, never raw px sizes.

### Spacing
- 4px scale: `--space-1` .25rem doubling steps to `--space-20` (5rem).
- Container: `.container` global class; section rhythm `--space-16/20`.

### Radii, borders, shadows
- Radii: `--radius-sm` 4 / `md` 8 / `lg` 12 / `xl` 16 / `2xl` 24 / `full`
- Borders: 1px `--border` everywhere; pills/badges use `--radius-full`.
- Shadows: `--shadow-xs…2xl` soft greys; `--shadow-glow` slate, hero only.

### Components
- Buttons: global `.btn` + variants (`.btn-primary` slate/white text,
  `.btn-outline`, sizes) in globals.css; primitives in `components/ui/`
  (`Button`, `Input`, `Skeleton`, `Toast`) mirror them.
- Inputs: global `.input` + `.label`; focus ring uses `--primary`.
- Cards: global `.card`; book cards are cover-first — cover fills the card
  (3/4 aspect, brightest element), captions quiet (title/author/chapters/
  price), badges FREE / "N FREE CH" on the cover itself.
- Trope chips: pill outline `--primary`, fill on hover/active; on the
  books page they are the filter UI (deep-linkable via `?tag=`).

### Motion
- `--transition-fast` 150ms / `base` 200ms / `slow` 300ms ease;
  `--transition-spring` for playful hover lifts. No page transitions.

### Reader themes
- No global site theme toggle. The reader has four presets (Warm
  Paper `#FAF7F2`, Ochre Sepia `#F3E9D2`, Evening Slate `#1A1D1E`,
  Midnight Ink `#000000`) plus Auto (match device), applied via
  `--reader-*` CSS variables in `read/[bookId]/page.module.css`.
- Reader settings (theme, font, size 14–26px, line-height
  1.45/1.65/1.85, width 55/68/80ch, alignment, brightness) persist
  in localStorage `reader-prefs`; legacy `{fontSize, darkMode}`
  migrates to Paper/Slate. Default line-height 1.65 so stacked
  Nigerian diacritics clear the line above.
- Tap the article to hide/show reader chrome (header/footer), with a
  "Tap for controls" pill. Home shows a dismissible Currently Reading
  side notification and honest shelves (Quick Reads ≤3 chapters, Nigerian
  Voices by place tags) — no fake trending/offline claims.
- Chapter Gist Rooms: spoiler-safe discussion scoped per chapter,
  access-gated exactly like chapter reading (locked chapters 403).
- Standout reader extras: offline TTS listen mode (on-device voices),
  tap-to-define Nigerian Pidgin/Yoruba/Igbo/Hausa glossary, and
  selection → branded WhatsApp/X quote cards in the active theme.

### Absent by design
- No gradient chrome (generated cover art + hero glow are the exceptions).
- No fake social proof — stats on the home hero are live counts.
- No coins/gamification/streaks; chrome stays quiet so covers lead.
- No user EPUB uploads yet (planned paid feature, deliberately deferred).

### Offline, PWA & progress
- PWA: manifest at `/manifest.webmanifest` (`src/app/manifest.ts`) + Serwist service worker (`src/sw.ts` → `public/sw.js`, prod-only via `next.config.mjs` withSerwistInit disabled in development); runtime CacheFirst for `/covers/` and Google Fonts.
- Offline library: Dexie/IndexedDB (`geestory-offline`, `src/lib/offline.ts`) via detail-page "Save offline" — stores readable chapters only for unpaid books (free previews); reader falls back to the cache when the API is unreachable; home shows a "Downloaded" shelf.
- Progress sync: `ReadingProgress` on Neon (chapterNumber, paragraph anchor, percent, maxChapterReached, readThrough) via debounced PUT (800ms) from the reader when signed in; localStorage stays the instant layer. `readThrough` (set at ≥90% scroll) drives ✓ Read / Continue / Finished badges on detail, books list, and home.
- New-chapter notifications: `GET /api/notifications` returns readable chapters beyond `maxChapterReached`; navbar bell shows the total as a badge with a dropdown. No web-push yet.
- Gist gating: chapter gist requires the same access as reading the chapter AND `number <= max(maxChapterReached, 1)` for purchased books (free/preview always allowed).
- Viewport notes: sticky navbar 72px desktop / 64px mobile; MobileTabBar below 768px; books filter bar sticky at top 72/64px; detail sticky buy bar sits above the tab bar at `bottom: calc(64px + safe-area)`; auth inputs keep the password eye toggle inside the field at ≤768px with 44px/40px left padding for icons.

- Reading requires an account (login-to-read): anonymous readers get chapter metadata only (titles/counts/minutes), never content — progress, purchases, Currently Reading, and notifications all hang off the signed-in account.

- shadcn/ui (hybrid): token names (--foreground/--card/--primary-foreground/--muted/--destructive/--input/--ring/--radius) aliased onto our palette in globals.css; cn() in src/lib/utils.ts; Badge/Card primitives in src/components/ui; Button gains default/destructive variants. No Tailwind/preflight (CSS Modules stay).

- Logo: Ìtàn Call mark (src/components/Logo.tsx) — open pages curling into a call arc + terracotta dot on slate; Lagos Print Editorial system (left-aligned oversized type, terracotta stickers, numbered sections, genre tones via .chipTone/.genreTone* + src/lib/genreTone.ts).

- Iconography: 24px grid, 2px stroke, round caps/joins; outline at rest, filled when selected; slate stroke by default, terracotta when active. Hero-on-dark text is warm light `#D8D2C4`. Colour discipline: 60% cream / 30% slate / 10% terracotta — terracotta is for actions and badges only.

_Captured by opencode from 5853a54 on 2026-12-11._
