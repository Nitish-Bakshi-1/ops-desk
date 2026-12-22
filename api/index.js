import { createServer } from '../src/server.js';
import { Store } from '../src/store.js';
import { seed } from '../src/seed.js';

// In-memory store: resets on cold start. Fine for a demo; swap for Postgres/Supabase in production.
const store = new Store(null);
const ready = seed(store);
const server = createServer(store);

export default async function handler(req, res) {
  await ready;
  server.emit('request', req, res);
}
