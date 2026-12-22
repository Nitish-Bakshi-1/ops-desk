// LLM client. Uses the Anthropic Messages API when ANTHROPIC_API_KEY is set,
// otherwise a deterministic rule-based mock so the project runs offline.
const SYSTEM = `You triage guest/customer messages for a small hospitality business.
Reply with JSON only: {"category":"booking|complaint|payment|question|other","urgency":"low|normal|high","reply":"<short polite draft reply>"}`;

export function mockClassify(text) {
  const t = text.toLowerCase();
  let category = 'other';
  if (/(book|reserv|room|table|availability)/.test(t)) category = 'booking';
  if (/(refund|invoice|charge|payment|paid|price)/.test(t)) category = 'payment';
  if (/(\?|how |what |when |where |do you)/.test(t) && category === 'other') category = 'question';
  if (/(complain|terrible|dirty|rude|broken|not working|unacceptable|disappointed)/.test(t)) category = 'complaint';
  const urgency = /(urgent|asap|immediately|now|today|tonight)/.test(t) || category === 'complaint' ? 'high' : 'normal';
  const replies = {
    booking: 'Thank you for your message. We are checking availability and will confirm your booking shortly.',
    complaint: 'We are sorry about this. A team member is looking into it now and will contact you shortly.',
    payment: 'Thanks for getting in touch. We are reviewing the payment details and will update you soon.',
    question: 'Thanks for your question. Here is what we can tell you, and we will follow up if more detail is needed.',
    other: 'Thank you for your message. A team member will get back to you soon.'
  };
  return { category, urgency, reply: replies[category] };
}

export function parseModelJson(raw) {
  const m = String(raw).match(/\{[\s\S]*\}/);
  if (!m) throw new Error('no JSON in model output');
  const o = JSON.parse(m[0]);
  const okCat = ['booking', 'complaint', 'payment', 'question', 'other'];
  const okUrg = ['low', 'normal', 'high'];
  return {
    category: okCat.includes(o.category) ? o.category : 'other',
    urgency: okUrg.includes(o.urgency) ? o.urgency : 'normal',
    reply: typeof o.reply === 'string' ? o.reply.slice(0, 600) : ''
  };
}

async function callAnthropic(text, { fetchImpl, env }) {
  const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: env.LLM_MODEL || 'claude-haiku-4-5', max_tokens: 300, system: SYSTEM, messages: [{ role: 'user', content: text }] })
  });
  if (!res.ok) throw new Error('LLM HTTP ' + res.status);
  const data = await res.json();
  return data.content?.[0]?.text ?? '';
}

// xAI (Grok) exposes an OpenAI-compatible chat completions endpoint.
async function callGrok(text, { fetchImpl, env }) {
  const res = await fetchImpl('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env.XAI_API_KEY },
    body: JSON.stringify({
      model: env.LLM_MODEL || 'grok-3-mini',
      max_tokens: 300,
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: text }]
    })
  });
  if (!res.ok) throw new Error('LLM HTTP ' + res.status);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

// Provider is chosen by whichever key is set: XAI_API_KEY (Grok) first, then ANTHROPIC_API_KEY.
export async function classify(text, { fetchImpl = fetch, env = process.env } = {}) {
  const provider = env.XAI_API_KEY ? 'grok' : env.ANTHROPIC_API_KEY ? 'anthropic' : null;
  if (!provider) return { ...mockClassify(text), source: 'mock' };
  try {
    const raw = provider === 'grok' ? await callGrok(text, { fetchImpl, env }) : await callAnthropic(text, { fetchImpl, env });
    return { ...parseModelJson(raw), source: 'llm:' + provider };
  } catch (err) {
    // Never let an API failure drop a customer message: fall back to rules.
    return { ...mockClassify(text), source: 'mock-fallback', error: String(err.message) };
  }
}
