# RomanceBooks

Next.js 14 (App Router) romance-novel store for Nigeria. Postgres on Neon
(`@neondatabase/serverless`, `src/lib/neon.ts`), NextAuth credentials auth,
Opay cashier deposits. Run `npm run dev`; `npm run db:setup` applies
`neon-schema.sql`; `npm run db:seed` seeds the 12-book sample shelf from
`scripts/content/`.

## Visual language

Source of truth: `src/app/globals.css` (all tokens + global classes),
`src/app/*/page.module.css` per page, `src/components/ui/` primitives.
Recorded from code as of the Neon migration; do not invent new values.

### Colour
- Brand: `--primary` #E11B54, hover `--primary-dark` #C71648, soft
  `--primary-light` #FF4D7A, tint `--primary-50` rgba(225,27,84,0.08)
- Ink: `--secondary`/`--text-primary` #1A1A2E, muted `--text-secondary`
  #6B7280, faint `--text-tertiary` #9CA3AF, inverse `#FFFFFF`
- Surface: `--background` #FFF8F5 (warm cream), `--background-alt` #FEF6F3,
  `--surface`/`--white` #FFFFFF
- Accent: `--accent` #F4A261 (sparing; badges/highlights only)
- Border: `--border` #E5E7EB, `--border-light` #F3F4F6

### Type
- Headings: `--font-heading` Playfair Display, serif
- Reading/body prose: `--font-body` Merriweather, serif (reader only)
- UI: `--font-ui` DM Sans, sans-serif
- Scale tokens `--text-xs` .75rem → `--text-5xl` 3rem, fluidly reduced at
  breakpoints in globals.css. Reference tokens, never raw px sizes.

### Spacing
- 4px scale: `--space-1` .25rem doubling steps to `--space-20` (5rem).
- Container: `.container` global class; section rhythm `--space-16/20`.

### Radii, borders, shadows
- Radii: `--radius-sm` 4 / `md` 8 / `lg` 12 / `xl` 16 / `2xl` 24 / `full`
- Borders: 1px `--border` everywhere; pills/badges use `--radius-full`.
- Shadows: `--shadow-xs…2xl` soft greys; `--shadow-glow` rose, hero only.

### Components
- Buttons: global `.btn` + variants (`.btn-primary` rose/white text,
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

### Dark mode
- No global theme toggle. The reader has a local `.dark` variant
  (`read/[bookId]/page.module.css`) with its own ink values, persisted
  with font size in localStorage `reader-prefs`.

### Absent by design
- No gradient chrome (generated cover art + hero glow are the exceptions).
- No fake social proof — stats on the home hero are live counts.
- No coins/gamification/streaks; chrome stays quiet so covers lead.

_Captured by opencode from 71e8a3b on 2026-12-11._
