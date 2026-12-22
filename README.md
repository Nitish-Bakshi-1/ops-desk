# ops-desk

A small Node.js service I built as a sample for a full-stack AI automation role. It is not client work.

It takes incoming guest or customer messages (WhatsApp, email), calls an LLM API to classify each one (booking, complaint, payment, question), sets an urgency, and drafts a reply. It then tracks response-time SLAs and flags messages that are at risk or overdue, so an operator can see what needs attention first.

## Run

    npm run demo     # offline demo, no key needed
    npm test         # 9 tests
    npm start        # REST API on :3000

Set `GROQ_API_KEY` (free tier, default model `openai/gpt-oss-120b`), `XAI_API_KEY` (Grok) or `ANTHROPIC_API_KEY` to use a real model. If several are set, Groq is used first; set `LLM_PROVIDER=groq|grok|anthropic` to choose, and `LLM_MODEL` to change the model. Without a key, or if the API call fails, a rule-based fallback is used so no message is dropped.

## API

- `POST /messages` `{channel, from, text}` classifies, drafts a reply and stores it
- `GET /messages?sla=breached` lists messages with their SLA state
- `GET /summary` counts by SLA state
- `POST /messages/:id/resolve` marks a message resolved

## Notes

- No dependencies, Node 20+. Storage is a JSON file; swap `Store` for Postgres or Supabase for production.
- Model output is parsed defensively and validated before use.
- Drafted replies are suggestions for a human to approve, not auto-sent.
