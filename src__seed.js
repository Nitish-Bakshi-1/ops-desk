// Demo data so the hosted page is not empty on a cold start.
export async function seed(store) {
  if (store.items.length) return;
  const ago = m => new Date(Date.now() - m * 60000).toISOString();
  const rows = [
    ['whatsapp', '+61 400 000 001', 'Hi, do you have a room available for 2 nights from Friday?', 20],
    ['email', 'guest@example.com', 'The air conditioner is not working and I need it fixed urgently', 40],
    ['whatsapp', '+61 400 000 002', 'Can I get an invoice for my payment last week?', 300],
    ['email', 'events@example.com', 'What time is check-out tomorrow?', 5],
    ['whatsapp', '+61 400 000 003', 'Table for six tonight please, is there availability?', 12]
  ];
  for (const [channel, from, text, m] of rows) await store.ingest({ channel, from, text, receivedAt: ago(m) });
}
