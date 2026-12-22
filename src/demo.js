import { Store } from './store.js';
import { slaStatus, summarize } from './sla.js';

const store = new Store(null);
const ago = m => new Date(Date.now() - m * 60000).toISOString();
const samples = [
  { channel: 'whatsapp', from: '+61400000001', text: 'Hi, do you have a room available for 2 nights from Friday?', receivedAt: ago(20) },
  { channel: 'email', from: 'guest@example.com', text: 'The air conditioner is not working and I need it fixed urgently', receivedAt: ago(40) },
  { channel: 'whatsapp', from: '+61400000002', text: 'Can I get an invoice for my payment last week?', receivedAt: ago(300) },
  { channel: 'email', from: 'ops@example.com', text: 'What time is check-out tomorrow?', receivedAt: ago(5) }
];
for (const s of samples) await store.ingest(s);
for (const m of store.items) console.log(`[${slaStatus(m).padEnd(8)}] ${m.urgency.padEnd(6)} ${m.category.padEnd(9)} (${m.source}) ${m.text}\n          draft: ${m.reply}`);
console.log('\nSummary:', summarize(store.items));
