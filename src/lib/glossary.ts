export interface GlossaryEntry {
  term: string
  pronunciation: string
  meaning: string
  language: string
}

/** Offline Nigerian Pidgin / Yoruba / Igbo / Hausa mini-glossary for tap-to-define in the reader. */
const RAW: Record<string, Omit<GlossaryEntry, 'term'>> = {
  // Nigerian Pidgin
  abeg: { pronunciation: 'ah-BEG', meaning: 'Please — a softener ("I beg").', language: 'Pidgin' },
  abi: { pronunciation: 'ah-BEE', meaning: '"Or?" / "Right?" — a question tag at the end of a sentence.', language: 'Pidgin' },
  danfo: { pronunciation: 'DAN-foh', meaning: 'The yellow minibus taxis of Lagos roads.', language: 'Pidgin' },
  okada: { pronunciation: 'oh-KAH-dah', meaning: 'A motorcycle taxi.', language: 'Pidgin' },
  wahala: { pronunciation: 'wah-HAH-lah', meaning: 'Trouble; a problem; stress.', language: 'Pidgin' },
  palava: { pronunciation: 'pah-LAH-vah', meaning: 'Trouble; a fuss or brouhaha.', language: 'Pidgin' },
  shey: { pronunciation: 'shay', meaning: '"Is it true that…?" — starts a surprised question.', language: 'Pidgin' },
  sha: { pronunciation: 'shah', meaning: 'Emphasis particle: "after all", "indeed".', language: 'Pidgin' },
  sabi: { pronunciation: 'sah-BEE', meaning: 'To know; know-how ("I sabi" = I know / I can do it).', language: 'Pidgin' },
  kukuma: { pronunciation: 'koo-KOO-mah', meaning: 'After all; in the first place.', language: 'Pidgin' },
  jare: { pronunciation: 'JAH-reh', meaning: '"Come on" / "please" — a softener.', language: 'Pidgin' },
  ehen: { pronunciation: 'eh-HEN', meaning: 'Ah-ha / I see — a sound of sudden realization.', language: 'Pidgin' },
  dey: { pronunciation: 'day', meaning: '"To be / to exist" ("E dey fine" = it is fine).', language: 'Pidgin' },
  yeye: { pronunciation: 'YEH-yeh', meaning: 'Nonsense; useless (mild insult).', language: 'Pidgin' },

  // Yoruba
  pele: { pronunciation: 'PEH-leh', meaning: '"Sorry" — a sympathy greeting (Pele o).', language: 'Yoruba' },
  kaabo: { pronunciation: 'KAH-boh', meaning: 'Welcome.', language: 'Yoruba' },
  eku: { pronunciation: 'EH-koo', meaning: '"Well done" greeting — as in "Ẹ kú iṣẹ́" (well done for your work).', language: 'Yoruba' },
  ese: { pronunciation: 'EH-sheh', meaning: 'Thank you (Ẹ ṣé).', language: 'Yoruba' },
  barka: { pronunciation: 'BAR-kah', meaning: 'A greeting of respect / blessings (also used in Hausa).', language: 'Yoruba · Hausa' },

  // Igbo
  biko: { pronunciation: 'BEE-koh', meaning: 'Please (Biko nu).', language: 'Igbo' },
  daalu: { pronunciation: 'DAH-loo', meaning: 'Thank you (Daalụ).', language: 'Igbo' },
  ndewo: { pronunciation: 'NDEH-woh', meaning: 'Hello — the reply greeting.', language: 'Igbo' },
  kedu: { pronunciation: 'KEH-doo', meaning: 'Hello — begins "Kedu ka ị mere?" (How are you?).', language: 'Igbo' },
  nno: { pronunciation: 'N-noh', meaning: 'Welcome (Nno nu).', language: 'Igbo' },

  // Hausa
  sannu: { pronunciation: 'SAH-noo', meaning: 'Hello — a respectful greeting.', language: 'Hausa' },
  lafiya: { pronunciation: 'lah-FEE-yah', meaning: 'Peace / well-being ("Lafiya lau" = all is well).', language: 'Hausa' },
  gode: { pronunciation: 'GOH-deh', meaning: '"Thank you" — as in "Na gode".', language: 'Hausa' },
  yawwa: { pronunciation: 'YOW-wah', meaning: 'Okay — "all right".', language: 'Hausa' },

  // Food & culture
  agbada: { pronunciation: 'ah-GBAH-dah', meaning: 'A flowing, grand robe worn at ceremonies.', language: 'Culture' },
  asoebi: { pronunciation: 'ah-so-EH-bee', meaning: 'Matching family cloth/outfits worn for a celebration (Aso Ẹbi).', language: 'Culture' },
  owambe: { pronunciation: 'oh-WAM-beh', meaning: 'A lavish Nigerian party celebration.', language: 'Culture' },
  gele: { pronunciation: 'GEH-leh', meaning: 'A traditional women\u2019s head tie.', language: 'Culture' },
  amala: { pronunciation: 'ah-MAH-lah', meaning: 'Smooth yam-flour swallow, often with ewedu and gbegiri.', language: 'Food' },
  ewedu: { pronunciation: 'eh-WEH-doo', meaning: 'Jute-leaf soup, a Yoruba classic.', language: 'Food' },
  suya: { pronunciation: 'SOO-yah', meaning: 'Spicy grilled meat skewers with yaji spice.', language: 'Food' },
  moimoi: { pronunciation: 'moy-MOY', meaning: 'Steamed bean pudding (mọin-mọin).', language: 'Food' },
  akara: { pronunciation: 'ah-KAH-rah', meaning: 'Crisp fried bean cakes, often eaten with pap/ogì.', language: 'Food' },
  garri: { pronunciation: 'GAR-ree', meaning: 'Roasted cassava flakes; also made into ẹba.', language: 'Food' },
  eba: { pronunciation: 'EH-bah', meaning: 'Garri dough kneaded into a swallow for soups.', language: 'Food' },
  fufu: { pronunciation: 'FOO-foo', meaning: 'Soft fermented cassava (or plantain) dough.', language: 'Food' },
  kilishi: { pronunciation: 'kee-LEE-shee', meaning: 'Spiced, sun-dried meat (Hausa delicacy).', language: 'Food' },
  masa: { pronunciation: 'MAH-sah', meaning: 'A spongy Hausa rice cake.', language: 'Food' },
  chinchin: { pronunciation: 'CHIN-chin', meaning: 'Crunchy fried dough snack, often at celebrations.', language: 'Food' },
  puffpuff: { pronunciation: 'puff-puff', meaning: 'Sweet, airy fried dough balls.', language: 'Food' },
  zobo: { pronunciation: 'ZOH-boh', meaning: 'A deep-red hibiscus drink.', language: 'Food' },
  kunu: { pronunciation: 'KOO-noo', meaning: 'A nourishing Hausa millet drink.', language: 'Food' },
  tuwo: { pronunciation: 'TOO-woh', meaning: 'A stiff Hausa porridge eaten with soups.', language: 'Food' },
  danwake: { pronunciation: 'dan-WAH-keh', meaning: 'A Hausa dumpling dish with vegetable sauce.', language: 'Food' },
}

const DISPLAY_TERMS: Record<string, string> = {
  asoebi: 'Aso Ẹbi',
  moimoi: 'Mọin-mọin',
  ese: 'Ẹ ṣé',
  daalu: 'Daalụ',
}

function normalizeKey(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/[ɓƁ]/g, 'b')
    .replace(/[ɗƊ]/g, 'd')
    .replace(/[ƙƘ]/g, 'k')
    .replace(/[ƴƳ]/g, 'y')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

export function lookupGlossaryTerm(rawWord: string): GlossaryEntry | null {
  const key = normalizeKey(rawWord)
  const entry = RAW[key]
  if (!entry) return null
  return { term: DISPLAY_TERMS[key] || rawWord, ...entry }
}
