# Geestory Serial Production Checklist

Run for **every chapter** before it is published. Roles: AI drafts → assistant
runs this checklist as editor → user spot-checks and approves → publish.

## A. Before drafting

- [ ] Series bible updated: character names, ages, traits, voice locked;
      timeline, locations, secrets ledger current.
- [ ] Chapter outline written: this chapter's job, how the previous threshold
      is paid in the opening pages, the new threshold it must end on.
- [ ] News/economy note added (see §E): one current Nigerian hook for this
      chapter and how it is fictionalised into the plot.
- [ ] Target length set (free chapters ≥2,000 words; paid chapters ≥2,500 words, target 2,500–3,500) and POV/tense confirmed locked.

## B. Drafting rules

- [ ] Short, mobile-friendly paragraphs; new line per speaker in dialogue.
- [ ] Nigerian voice is natural: English with Pidgin/Yoruba/Igbo code-switching
      where a real person would switch — never forced, never caricature.
- [ ] Local detail is current: prices, places, transport, data/POS realities.
- [ ] Ending is a threshold moment (see `docs/suspense-engine.md`), not a
      summary, sleep, or resolved scene.
- [ ] At least one clock visibly advances; at least one irreversible change.

## C. Grammar & wording pass (editor gate — do not skip)

- [ ] Tense never slips mid-scene; POV never slips mid-chapter.
- [ ] Subject–verb agreement checked sentence by sentence in key passages.
- [ ] Pronouns, names, ages and relationships match the bible exactly
      (no drift between chapters: "Aunty Bisi" is always Aunty Bisi).
- [ ] Spelling is consistent British/Nigerian English (organise, behaviour,
      realise) — no mixed US spellings (organize/behavior) in the same book.
- [ ] Dialogue punctuation correct: comma before closing quote, new paragraph
      per speaker, question/exclamation marks inside quotes where spoken.
- [ ] No repeated word/phrase in adjacent sentences; search for the chapter's
      most-used filler words and halve them.
- [ ] AI-tell filler stripped: "delve", "tapestry", "in conclusion",
      "little did she know" (unless used ironically, once), over-formal
      connective phrases ("Furthermore,", "Moreover,") in narration voice.
- [ ] Money formatted consistently: ₦100, ₦2,500 (comma separators), "kobo"
      only where natural in dialogue.
- [ ] Nigerian diacritics correct where used: ẹ̀ ọ́ ṣ ị ụ — and consistent
      (either a name carries its diacritic every time or never).
- [ ] Numbers, dates, times and amounts match the ledger (rent shortfall,
      deposit due, chapter-to-chapter arithmetic re-added by hand).
- [ ] Read the chapter aloud (or text-to-speech in your head): any sentence
      you stumble on gets rewritten. Shorter wins on mobile.

## D. Continuity & suspense gate

- [ ] Continuity checked against the previous 3 chapters and the ledger.
- [ ] Previous chapter's threshold is paid in this chapter's opening pages.
- [ ] Cliffhanger honoured: the question the reader paid to answer is answered,
      then a bigger question opens.
- [ ] Suspense gate (engine doc §): one-sentence compulsion test on the last
      line; clock advanced; irreversible change; ledger updated.
- [ ] Weak chapters are regenerated/rewritten, never published to keep cadence.
      A missed drop day is cheaper than a filler chapter.

## E. Weekly Nigerian news & economy scan (30 minutes)

Scan and note anything that can pressure a clock in the next two weeks:

- Fuel/petrol price changes and transport-cost knock-ons
- ₦/$ rate movements, inflation prints, CBN rate decisions
- Minimum-wage and salary-arrears stories
- PHCN/electricity tariffs and outage patterns
- Data/airtime price changes, POS/banking charges
- Japa/emigration policy news (visa rules, deportations, embassy queues)
- School fees season, rent-law news, festive-season price surges
- Football/Afrobeats moments only if a character would plausibly react

Rules for using news:
- [ ] Fictionalise: composite places/businesses, altered details.
- [ ] No real private individuals as characters; no defamatory claims about
      named people, parties or companies.
- [ ] The story must make complete sense to a reader who saw no news.
      News is pressure and texture, never required homework.
- [ ] Date-stamp the scan note in the bible ("checked 2026-12-11: fuel ₦…").
- [ ] Trending slang expires fast — maximum one trending phrase per serial,
      and only in dialogue from a character who would say it.

## F. Publish QC

- [ ] Chapter title matches the outline; chapter number sequential.
- [ ] Word count in range; file saved under `scripts/content/<slug>/`.
- [ ] `books.json` entry updated (tags/genre/description if changed); cover
      regenerated if title/tags changed (`npm run db:covers`).
- [ ] Seeded (`npm run db:seed`) and read once on the live reader page.
- [ ] Scheduled into the daily drop; notifications will surface it to readers
      in Currently Reading / the bell automatically.

## G. Weekly metrics review (15 minutes)

- [ ] Free→paid conversion at first paid chapter.
- [ ] Average chapters bought per payer; total paid vs cap.
- [ ] Drop-off chapter (where `maxChapterReached` stalls) — a stall right
      after a supposed cliffhanger means the hook failed: rewrite the pattern,
      not just the chapter.
- [ ] Gist Room chatter: which thresholds readers quote = hooks that work.
