# The Lagos Squeeze — Geestory Suspense Engine

Geestory's native serial-suspense system. It is deliberately **not** a copy of any
TV format (no split-screen clocks, no named-agent heroes). Its pressure comes from
ordinary Nigerian life, where three deadlines always run at the same time.

## The three clocks

Every serial runs three countdowns at once:

1. **Money clock** — rent, salary, debt, school fees, fuel price, hospital bill,
   POS charges. The amount is always specific and always insufficient.
2. **Heart/Family clock** — owambe wedding countdown, a mother's questions,
   a love choice that cannot wait, family expectations.
3. **Secret/Exposure clock** — a lie, a Japa plan, an unsigned/uploaded document,
   a past mistake about to surface.

**Squeeze rule:** solving one clock tightens another. Paying the rent means
borrowing from the aso-ebi contributions (heart clock worsens). Uploading the
document saves the job but exposes the protagonist's signature (secret clock).

## Chapter rules

- **Threshold endings.** A chapter ends the instant *before* a reveal, decision
  or arrival: the knock at the gate, the WhatsApp message about to be read, the
  bank alert still loading, the envelope tearing, POS "processing…". Never end
  on a summary, a sleep, or a scene that has fully resolved.
- **No-reset rule.** Every chapter irreversibly changes something: a choice is
  made, money is spent, a new person now knows the secret. If a chapter could be
  deleted without the story changing, it is filler — cut or rewrite it.
- **Payoff-next-chapter rule.** The next chapter opens by paying the previous
  threshold within the first pages, then opens a bigger loop. Hooks are never
  bait-and-switch.
- **Relief chapters still tighten.** A softer chapter must plant one small new
  pressure (a price rises, a message arrives) so momentum never fully stops.
- **Intercut squeeze.** Where two leads race the same deadline, alternate POVs
  inside the chapter so each cut lands as the other clock ticks.

## The suspense gate (run on every chapter before publish)

1. **One-sentence test:** state, in one sentence, the exact question the last
   line makes the reader pay ₦100 to answer. If you can't, rewrite the ending.
2. **Clock check:** at least one of the three clocks visibly advanced.
3. **Irreversibility check:** something happened that cannot be undone, and the
   previous chapter's threshold was paid early in this chapter.
4. **Ledger check:** the open-loop ledger in the series bible is updated
   (loops opened, loops closed, current amounts/dates).

See `docs/production-checklist.md` for the full gate, including the grammar pass.

## Pricing terms (serials)

- First chapters free (pilot standard: **first 5 free**) — the hook.
- Then **₦100 per chapter**, bought from the wallet.
- **Unlock next 5** bundle button for readers who binge.
- **Full-serial cap** (pilot standard: **₦2,000 total paid per user per serial**)
  so the total cost is never a trap. Once the cap is reached, remaining chapter
  unlocks are free.
- The paywall sits *after* the strongest free-chapter threshold, at maximum
  emotional debt.

## Implementation in code

- Schema: `Book.isSerial`, `Book.chapterPrice` (default 100), `Book.serialCap`
  (default 2000); `ChapterPurchase(userId, bookId, chapterId, number, pricePaid)`
  with `UNIQUE(userId, chapterId)`. `pricePaid` rows sum to what the reader
  actually paid; the last row absorbs any cap remainder.
- API: `POST /api/chapter-purchases` `{ bookId, mode: 'next'|'bundle'|'full' }`
  (atomic wallet deduction mirroring `/api/purchases`), `GET` lists own unlocks.
- Access: chapter reads and Gist Room allow whole-book purchases **or** a
  `ChapterPurchase` for that chapter. Gist spoiler gating
  (`number <= max(maxChapterReached, 1)`) is unchanged.
- Login-to-read is unchanged: anonymous readers never see chapter content.

## How to add a new serial

1. Write the bible in `docs/serial-pilots/<slug>.md` (clocks, characters,
   ledger, chapter outline with cliffhanger map).
2. Add the book to `scripts/content/books.json` with `isSerial: true`,
   `chapterPrice: 100`, `serialCap: 2000`, `freeChapterCount: 5`.
3. Write chapters in `scripts/content/<slug>/chapter-1.md …` (25-chapter seasons; free chapters ≥2,000 words; paid chapters ≥2,500 words, target 2,500–3,500).
4. Run the production checklist (editor pass + user spot-check).
5. Add a cover palette in `scripts/generate-covers.mjs`, then
   `npm run db:covers && npm run db:seed`.

## Measurement (existing data, no new tracking needed)

- Free→paid conversion at the first paid chapter (ChapterPurchase rows).
- Chapters bought per payer and total paid vs the cap.
- Drop-off chapter from synced progress (`maxChapterReached`).
- Return within 24h of a new chapter drop (notifications bell + progress sync).

## Pilots

- `docs/serial-pilots/owambe-countdown.md` — Lagos romance.
- `docs/serial-pilots/due-by-morning.md` — thriller.
