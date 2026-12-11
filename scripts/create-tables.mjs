import { neon } from '@neondatabase/serverless'
import { readFile } from 'node:fs/promises'

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Run with: node --env-file=.env.local scripts/create-tables.mjs')
  process.exit(1)
}

const sql = neon(process.env.DATABASE_URL)
const schema = await readFile(new URL('../neon-schema.sql', import.meta.url), 'utf8')

const statements = schema
  .split(';')
  .map((s) => s.trim())
  .filter(Boolean)
  // Strip leading SQL comments from each chunk so they don't trip the parser
  .map((s) => s.replace(/^--[^\n]*\n/gm, '').trim())
  .filter(Boolean)

for (const statement of statements) {
  await sql.query(statement)
}

console.log(`Applied ${statements.length} statements from neon-schema.sql`)
