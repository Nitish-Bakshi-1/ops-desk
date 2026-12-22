// SLA rules: minutes allowed before a message counts as overdue.
export const SLA_MINUTES = { high: 15, normal: 60, low: 240 };

export function slaStatus(msg, now = Date.now()) {
  if (msg.resolvedAt) return 'resolved';
  const ageMin = (now - new Date(msg.receivedAt).getTime()) / 60000;
  const limit = SLA_MINUTES[msg.urgency] ?? 60;
  if (ageMin > limit) return 'breached';
  if (ageMin > limit * 0.75) return 'at_risk';
  return 'ok';
}

export function summarize(messages, now = Date.now()) {
  const out = { total: messages.length, ok: 0, at_risk: 0, breached: 0, resolved: 0 };
  for (const m of messages) out[slaStatus(m, now)]++;
  return out;
}
