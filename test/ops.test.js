import test from 'node:test';
import assert from 'node:assert/strict';
import { mockClassify, parseModelJson, classify, pickProvider } from '../src/llm.js';
import { slaStatus, summarize } from '../src/sla.js';
import { Store } from '../src/store.js';
import { createServer } from '../src/server.js';

test('mock classifies complaint as high urgency', () => {
  const r = mockClassify('The room is dirty and the AC is not working');
  assert.equal(r.category, 'complaint'); assert.equal(r.urgency, 'high');
});
test('parseModelJson extracts and sanitises JSON', () => {
  const r = parseModelJson('Sure: {"category":"banana","urgency":"high","reply":"Hi"}');
  assert.equal(r.category, 'other'); assert.equal(r.urgency, 'high');
});
test('classify uses LLM response when key set', async () => {
  const fake = async () => ({ ok: true, json: async () => ({ content: [{ text: '{"category":"booking","urgency":"low","reply":"ok"}' }] }) });
  const r = await classify('x', { fetchImpl: fake, env: { ANTHROPIC_API_KEY: 'k' } });
  assert.equal(r.source, 'llm:anthropic'); assert.equal(r.category, 'booking');
});
test('classify uses Grok when XAI_API_KEY is set', async () => {
  let url;
  const fake = async u => { url = u; return { ok: true, json: async () => ({ choices: [{ message: { content: '{"category":"complaint","urgency":"high","reply":"sorry"}' } }] }) }; };
  const r = await classify('x', { fetchImpl: fake, env: { XAI_API_KEY: 'k' } });
  assert.equal(r.source, 'llm:grok'); assert.equal(r.category, 'complaint'); assert.match(url, /api\.x\.ai/);
});
test('classify uses Groq when GROQ_API_KEY is set and sends the gpt-oss model', async () => {
  let url, body;
  const fake = async (u, o) => { url = u; body = JSON.parse(o.body); return { ok: true, json: async () => ({ choices: [{ message: { content: '{"category":"question","urgency":"low","reply":"hi"}' } }] }) }; };
  const r = await classify('x', { fetchImpl: fake, env: { GROQ_API_KEY: 'k' } });
  assert.equal(r.source, 'llm:groq'); assert.match(url, /api\.groq\.com/); assert.equal(body.model, 'openai/gpt-oss-120b');
});
test('pickProvider honours LLM_PROVIDER, then falls back by key order', () => {
  assert.equal(pickProvider({}), null);
  assert.equal(pickProvider({ XAI_API_KEY: 'a', GROQ_API_KEY: 'b' }), 'groq');
  assert.equal(pickProvider({ XAI_API_KEY: 'a', GROQ_API_KEY: 'b', LLM_PROVIDER: 'grok' }), 'grok');
  assert.equal(pickProvider({ GROQ_API_KEY: 'b', LLM_PROVIDER: 'anthropic' }), 'groq');
});
test('classify falls back to rules on API failure', async () => {
  const fake = async () => ({ ok: false, status: 500 });
  const r = await classify('Is breakfast included?', { fetchImpl: fake, env: { ANTHROPIC_API_KEY: 'k' } });
  assert.equal(r.source, 'mock-fallback');
});
test('sla status transitions', () => {
  const now = Date.now(); const t = m => new Date(now - m * 60000).toISOString();
  assert.equal(slaStatus({ urgency: 'high', receivedAt: t(5) }, now), 'ok');
  assert.equal(slaStatus({ urgency: 'high', receivedAt: t(13) }, now), 'at_risk');
  assert.equal(slaStatus({ urgency: 'high', receivedAt: t(16) }, now), 'breached');
  assert.equal(slaStatus({ urgency: 'high', receivedAt: t(99), resolvedAt: 'x' }, now), 'resolved');
  assert.equal(summarize([{ urgency: 'normal', receivedAt: t(1) }], now).ok, 1);
});
test('HTTP API ingests, lists and resolves', async () => {
  const store = new Store(null);
  const srv = createServer(store).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const c = await (await fetch(base + '/messages', { method: 'POST', body: JSON.stringify({ from: 'a@b.c', text: 'urgent: refund please' }) })).json();
  assert.equal(c.category, 'payment');
  assert.equal((await (await fetch(base + '/messages')).json()).length, 1);
  assert.equal((await fetch(base + `/messages/${c.id}/resolve`, { method: 'POST' })).status, 200);
  assert.equal((await (await fetch(base + '/summary')).json()).resolved, 1);
  const bad = await fetch(base + '/messages', { method: 'POST', body: '{}' });
  assert.equal(bad.status, 400);
  srv.close();
});
