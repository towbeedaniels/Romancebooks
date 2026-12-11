import { neon } from '@neondatabase/serverless'
import { readFile } from 'node:fs/promises'

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Run with: node --env-file=.env.local scripts/create-tables.mjs')
  process.exit(1)
}

const sql = neon(process.env.DATABASE_URL)
const schema = await readFile(new URL('../neon-schema.sql', import.meta.url), 'utf8')

// Strip full-line SQL comments BEFORE splitting: comments may contain
// semicolons (e.g. "gating: anchor …; maxChapterReached …") which would
// otherwise split a comment into a bogus statement fragment.
const schemaNoComments = schema.replace(/^--.*$/gm, '')

const statements = schemaNoComments
  .split(';')
  .map((s) => s.trim())
  .filter(Boolean)

for (const statement of statements) {
  await sql.query(statement)
}

console.log(`Applied ${statements.length} statements from neon-schema.sql`)
