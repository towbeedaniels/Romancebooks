const https = require('https');

const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, supabaseUrl);
    const options = {
      hostname: url.hostname,
      port: 443,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'apikey': serviceKey,
        'Authorization': `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        'Prefer': method === 'POST' ? 'return=minimal' : 'return=representation'
      }
    };

    if (body) {
      options.headers['Content-Length'] = Buffer.byteLength(JSON.stringify(body));
    }

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 400) {
          reject(new Error(`HTTP ${res.statusCode}: ${data}`));
        } else {
          resolve(data ? JSON.parse(data) : null);
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function createTables() {
  console.log('Creating tables...\n');

  // Enable UUID extension
  try {
    await makeRequest('POST', '/rest/v1/', { 
      query: "CREATE EXTENSION IF NOT EXISTS \"uuid-ossp\";" 
    });
  } catch (e) {
    // Ignore - extension might already exist
  }

  // Create tables using POST to /rest/v1/ (table creation via DDL)
  const tables = [
    {
      name: 'User',
      columns: [
        { name: 'id', type: 'uuid', default: 'gen_random_uuid()' },
        { name: 'email', type: 'text' },
        { name: 'name', type: 'text' },
        { name: 'password', type: 'text' },
        { name: 'role', type: 'text', default: "'USER'" },
        { name: 'wallet_balance', type: 'float8', default: '0' },
        { name: 'created_at', type: 'timestamp', default: 'now()' },
        { name: 'updated_at', type: 'timestamp', default: 'now()' }
      ]
    },
    {
      name: 'Book',
      columns: [
        { name: 'id', type: 'uuid', default: 'gen_random_uuid()' },
        { name: 'title', type: 'text' },
        { name: 'author', type: 'text' },
        { name: 'description', type: 'text' },
        { name: 'cover_image', type: 'text' },
        { name: 'price', type: 'float8', default: '100' },
        { name: 'is_published', type: 'boolean', default: 'false' },
        { name: 'is_free', type: 'boolean', default: 'false' },
        { name: 'created_at', type: 'timestamp', default: 'now()' },
        { name: 'updated_at', type: 'timestamp', default: 'now()' }
      ]
    },
    {
      name: 'Chapter',
      columns: [
        { name: 'id', type: 'uuid', default: 'gen_random_uuid()' },
        { name: 'book_id', type: 'uuid' },
        { name: 'number', type: 'int4' },
        { name: 'title', type: 'text' },
        { name: 'content', type: 'text' },
        { name: 'created_at', type: 'timestamp', default: 'now()' },
        { name: 'updated_at', type: 'timestamp', default: 'now()' }
      ]
    },
    {
      name: 'Purchase',
      columns: [
        { name: 'id', type: 'uuid', default: 'gen_random_uuid()' },
        { name: 'user_id', type: 'uuid' },
        { name: 'book_id', type: 'uuid' },
        { name: 'created_at', type: 'timestamp', default: 'now()' }
      ]
    },
    {
      name: 'WalletTransaction',
      columns: [
        { name: 'id', type: 'uuid', default: 'gen_random_uuid()' },
        { name: 'user_id', type: 'uuid' },
        { name: 'amount', type: 'float8' },
        { name: 'type', type: 'text' },
        { name: 'reference', type: 'text' },
        { name: 'status', type: 'text', default: "'PENDING'" },
        { name: 'created_at', type: 'timestamp', default: 'now()' }
      ]
    }
  ];

  for (const table of tables) {
    console.log(`Creating ${table.name}...`);
    try {
      // Create table using table definition endpoint
      await makeRequest('POST', `/rest/v1/${table.name}`, {
        query: `CREATE TABLE IF NOT EXISTS "${table.name}" (${table.columns.map(c => 
          `"${c.name}" ${c.type}${c.default ? ` DEFAULT ${c.default}` : ''}`
        ).join(', ')})`
      });
      console.log(`  ✓ ${table.name} created`);
    } catch (e) {
      console.log(`  ✗ ${table.name}: ${e.message}`);
    }
  }

  console.log('\nDone! Note: Supabase requires SQL queries to create tables via pg_catalog.');
  console.log('Please run the SQL below in your Supabase SQL Editor:\n');
  
  console.log(`
-- Run this in Supabase SQL Editor:

CREATE TABLE IF NOT EXISTS "User" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  password TEXT NOT NULL,
  role TEXT DEFAULT 'USER',
  wallet_balance FLOAT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "Book" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  description TEXT NOT NULL,
  cover_image TEXT,
  price FLOAT DEFAULT 100,
  is_published BOOLEAN DEFAULT false,
  is_free BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "Chapter" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID REFERENCES "Book"(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  title TEXT NOT NULL,
  content TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "Purchase" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES "User"(id) ON DELETE CASCADE,
  book_id UUID REFERENCES "Book"(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, book_id)
);

CREATE TABLE IF NOT EXISTS "WalletTransaction" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES "User"(id) ON DELETE CASCADE,
  amount FLOAT NOT NULL,
  type TEXT NOT NULL,
  reference TEXT UNIQUE NOT NULL,
  status TEXT DEFAULT 'PENDING',
  created_at TIMESTAMP DEFAULT NOW()
);
  `);
}

createTables().catch(console.error)